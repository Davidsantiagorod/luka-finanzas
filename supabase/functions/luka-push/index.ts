import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-key",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const VAPID_PUBLIC_KEY =
  Deno.env.get("VAPID_PUBLIC_KEY") ??
  "BCRpBw9tnZe9pS3E8wm8FvNI8Tq31TLHoEkcf1n4pvhXMRYXnUd9-YgVJ7iWDvlAGhcTkSNz4O4I2bRk_ux4qX8";

function formatCOP(amount: number): string {
  return "$" + new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Math.max(0, Math.round(amount)));
}

function getColombiaNow(): { year: number; month: number; day: number; ym: string } {
  // UTC-5 (Colombia)
  const col = new Date(Date.now() - 5 * 60 * 60 * 1000);
  const year = col.getUTCFullYear();
  const month = col.getUTCMonth() + 1;
  const day = col.getUTCDate();
  const ym = `${year}-${String(month).padStart(2, "0")}`;
  return { year, month, day, ym };
}

async function sendToSubscriptions(
  supabaseAdmin: ReturnType<typeof createClient>,
  subs: Array<{ id: string; endpoint: string; p256dh: string; auth: string }>,
  payload: { title: string; body: string; url?: string },
) {
  let sent = 0;
  for (const sub of subs) {
    try {
      await webpush.sendNotification(
        {
          endpoint: sub.endpoint,
          keys: { p256dh: sub.p256dh, auth: sub.auth },
        },
        JSON.stringify(payload),
      );
      sent++;
    } catch (err: unknown) {
      const status = (err as { statusCode?: number })?.statusCode;
      if (status === 404 || status === 410) {
        await supabaseAdmin.from("push_subscriptions").delete().eq("id", sub.id);
      }
    }
  }
  return sent;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const privateKey = Deno.env.get("VAPID_PRIVATE_KEY");
    if (!privateKey) {
      return new Response(
        JSON.stringify({ error: "Missing VAPID_PRIVATE_KEY secret" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    webpush.setVapidDetails("mailto:hola@luka-finanzas.app", VAPID_PUBLIC_KEY, privateKey);

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);

    const body = await req.json().catch(() => ({}));
    const action = body.action as string;

    // 1. Modo cron diario (autenticado con service_role JWT o sb_secret_)
    if (action === "daily_digest") {
      const authHeader = req.headers.get("Authorization") ?? "";
      const token = authHeader.replace(/^Bearer\s+/i, "").trim();
      const cronKey = (req.headers.get("x-cron-key") ?? "").trim();
      const candidate = token || cronKey;

      let authorized = candidate === serviceRoleKey;
      if (!authorized && candidate) {
        const check = await fetch(`${supabaseUrl}/auth/v1/admin/users?per_page=1`, {
          headers: { Authorization: `Bearer ${candidate}`, apikey: candidate },
        });
        authorized = check.ok;
      }

      if (!authorized) {
        return new Response(JSON.stringify({ error: "Unauthorized" }), {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { year, month, day, ym } = getColombiaNow();
      const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
      const isCloseReminderDay = day === 14 || day === lastDay - 1 || day === lastDay;

      const { data: subs } = await supabaseAdmin
        .from("push_subscriptions")
        .select("*")
        .or("notify_daily_summary.eq.true,notify_cycle_close.eq.true");

      if (!subs || subs.length === 0) {
        return new Response(JSON.stringify({ ok: true, sent: 0 }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Agrupar suscripciones por usuario
      const byUser = new Map<string, typeof subs>();
      for (const s of subs) {
        const list = byUser.get(s.user_id) ?? [];
        list.push(s);
        byUser.set(s.user_id, list);
      }

      let totalSent = 0;
      for (const [uid, userSubs] of byUser.entries()) {
        const { data: profile } = await supabaseAdmin
          .from("profiles")
          .select("*")
          .eq("id", uid)
          .maybeSingle();
        if (!profile) continue;

        const cycle = profile.pay_cycle === "biweekly" ? "biweekly" : "monthly";
        const startDay = cycle === "biweekly" ? (day >= 15 ? 15 : 1) : 1;
        const endDay = cycle === "biweekly" ? (day >= 15 ? lastDay : Math.min(14, lastDay)) : lastDay;
        const startDate = `${ym}-${String(startDay).padStart(2, "0")}`;
        const endDate = `${ym}-${String(endDay).padStart(2, "0")}`;
        const remainingDays = Math.max(1, endDay - day + 1);

        const { data: txs } = await supabaseAdmin
          .from("transactions")
          .select("type, amount")
          .eq("user_id", uid)
          .gte("occurred_on", startDate)
          .lte("occurred_on", endDate);

        const income = (txs ?? []).filter((t) => t.type === "income").reduce((a, b) => a + Number(b.amount), 0);
        const expense = (txs ?? []).filter((t) => t.type === "expense").reduce((a, b) => a + Number(b.amount), 0);
        const goalPct = Number(profile.savings_goal_pct ?? 20);
        const budget =
          Number(profile.monthly_budget) > 0
            ? cycle === "biweekly"
              ? Number(profile.monthly_budget) / 2
              : Number(profile.monthly_budget)
            : Math.max(0, income * (1 - goalPct / 100));

        if (budget <= 0) continue;

        const remaining = Math.max(0, budget - expense);
        const dailyAllowance = remaining / remainingDays;
        const saveAmount = Math.round(income * (goalPct / 100));

        let title = "LUKA · Tu resumen de hoy";
        let message = `Puedes gastar hasta ${formatCOP(dailyAllowance)}/día los próximos ${remainingDays} días y proteger tu ${goalPct}% de ahorro.`;

        if (isCloseReminderDay && userSubs[0]?.notify_cycle_close && saveAmount > 0) {
          title = "LUKA · Cierre de periodo";
          message = `Recuerda apartar ${formatCOP(saveAmount)} (${goalPct}%) a tu meta de ahorro. Te quedan ${formatCOP(remaining)} libres.`;
        }

        const wantDaily = userSubs.some((s) => s.notify_daily_summary || (isCloseReminderDay && s.notify_cycle_close));
        if (!wantDaily) continue;

        totalSent += await sendToSubscriptions(supabaseAdmin, userSubs, {
          title,
          body: message,
          url: "/",
        });
      }

      return new Response(JSON.stringify({ ok: true, sent: totalSent }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // 2. Acciones autenticadas de usuario (test o traffic_light_alert)
    const authHeader = req.headers.get("Authorization") ?? "";
    const supabaseUser = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const {
      data: { user },
      error: authErr,
    } = await supabaseUser.auth.getUser();

    if (authErr || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: userSubs } = await supabaseAdmin
      .from("push_subscriptions")
      .select("*")
      .eq("user_id", user.id);

    if (!userSubs || userSubs.length === 0) {
      return new Response(JSON.stringify({ ok: true, sent: 0, reason: "no_subscriptions" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "test") {
      const sent = await sendToSubscriptions(supabaseAdmin, userSubs, {
        title: "LUKA · Alertas activas",
        body: "Así se verán tus recordatorios suaves y alertas del semáforo en tu iPhone.",
        url: "/",
      });
      return new Response(JSON.stringify({ ok: true, sent }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "traffic_light_alert") {
      const light = body.light as "green" | "yellow" | "red";
      const headline = String(body.headline ?? "");
      const subheadline = String(body.subheadline ?? "");

      const enabledSubs = userSubs.filter(
        (s) => s.notify_traffic_light && s.last_light !== light && (light === "yellow" || light === "red"),
      );

      // Actualizar last_light siempre para llevar el estado real
      await supabaseAdmin
        .from("push_subscriptions")
        .update({ last_light: light })
        .eq("user_id", user.id);

      if (enabledSubs.length === 0) {
        return new Response(JSON.stringify({ ok: true, sent: 0, skipped: true }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const emoji = light === "red" ? "🔴" : "🟡";
      const sent = await sendToSubscriptions(supabaseAdmin, enabledSubs, {
        title: `${emoji} LUKA · ${headline}`,
        body: subheadline,
        url: "/",
      });

      return new Response(JSON.stringify({ ok: true, sent }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "Unknown action" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
