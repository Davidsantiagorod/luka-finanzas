import { supabase } from './supabase'

const VAPID_PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined

export interface PushPrefs {
  subscribed: boolean
  notify_traffic_light: boolean
  notify_daily_summary: boolean
  notify_cycle_close: boolean
}

export function isPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'Notification' in window &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    Boolean(VAPID_PUBLIC_KEY)
  )
}

function urlBase64ToUint8Array(base64String: string): ArrayBuffer {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = window.atob(base64)
  const outputArray = new Uint8Array(rawData.length)
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i)
  }
  return outputArray.buffer
}

export async function getPushPreferences(userId: string): Promise<PushPrefs> {
  const fallback: PushPrefs = {
    subscribed: false,
    notify_traffic_light: true,
    notify_daily_summary: true,
    notify_cycle_close: true,
  }
  if (!supabase || !isPushSupported()) return fallback

  const reg = await navigator.serviceWorker.ready
  const sub = await reg.pushManager.getSubscription()
  if (!sub) return fallback

  const { data } = await supabase
    .from('push_subscriptions')
    .select('notify_traffic_light, notify_daily_summary, notify_cycle_close')
    .eq('user_id', userId)
    .eq('endpoint', sub.endpoint)
    .maybeSingle()

  if (!data) return fallback
  return {
    subscribed: true,
    notify_traffic_light: Boolean(data.notify_traffic_light),
    notify_daily_summary: Boolean(data.notify_daily_summary),
    notify_cycle_close: Boolean(data.notify_cycle_close),
  }
}

export async function enablePushNotifications(userId: string): Promise<PushPrefs> {
  if (!supabase || !isPushSupported() || !VAPID_PUBLIC_KEY) {
    throw new Error('Tu navegador no soporta notificaciones Push o falta instalar LUKA en inicio.')
  }

  const permission = await Notification.requestPermission()
  if (permission !== 'granted') {
    throw new Error('Permiso de notificaciones denegado en el dispositivo.')
  }

  const reg = await navigator.serviceWorker.ready
  let sub = await reg.pushManager.getSubscription()
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
    })
  }

  const json = sub.toJSON()
  const p256dh = json.keys?.p256dh
  const auth = json.keys?.auth
  if (!sub.endpoint || !p256dh || !auth) {
    throw new Error('No se pudieron obtener las llaves de suscripción del dispositivo.')
  }

  const { error } = await supabase.from('push_subscriptions').upsert(
    {
      user_id: userId,
      endpoint: sub.endpoint,
      p256dh,
      auth,
      notify_traffic_light: true,
      notify_daily_summary: true,
      notify_cycle_close: true,
    },
    { onConflict: 'endpoint' },
  )

  if (error) throw error

  return {
    subscribed: true,
    notify_traffic_light: true,
    notify_daily_summary: true,
    notify_cycle_close: true,
  }
}

export async function updatePushPreference(
  userId: string,
  patch: Partial<Omit<PushPrefs, 'subscribed'>>,
): Promise<void> {
  if (!supabase || !isPushSupported()) return
  const reg = await navigator.serviceWorker.ready
  const sub = await reg.pushManager.getSubscription()
  if (!sub) return

  const { error } = await supabase
    .from('push_subscriptions')
    .update(patch)
    .eq('user_id', userId)
    .eq('endpoint', sub.endpoint)

  if (error) throw error
}

export async function sendTestPush(): Promise<void> {
  if (!supabase) return
  const { error } = await supabase.functions.invoke('luka-push', {
    body: { action: 'test' },
  })
  if (error) throw error
}

export async function notifyTrafficLightAlert(payload: {
  light: 'green' | 'yellow' | 'red'
  headline: string
  subheadline: string
}): Promise<void> {
  if (!supabase) return
  try {
    await supabase.functions.invoke('luka-push', {
      body: {
        action: 'traffic_light_alert',
        ...payload,
      },
    })
  } catch {
    // Silencioso para no interrumpir el guardado de gastos
  }
}
