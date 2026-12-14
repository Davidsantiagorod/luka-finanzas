# LUKA — Finanzas Responsables

Aplicación web progresiva (**PWA**) optimizada para **iPhone (iOS Safari)** para llevar finanzas personales de forma simple, visual y responsable.

## Características
- **Inicio minimalista:** Balance mensual, totales de ingresos/gastos y barras proporcionales por categoría.
- **Semáforo Financiero (Quincenal / Mensual):** Evalúa tu ritmo de gasto frente al tiempo transcurrido del periodo (`🟢 Saludable`, `🟡 Precaución`, `🔴 Alerta`), calcula tu tope diario disponible y proyecta el cierre del periodo.
- **Alertas en vivo:** Al registrar un gasto ves al instante cómo afecta tu semáforo antes de guardar.
- **Finanzas responsables:** Regla 50 / 30 / 20 (Necesidades vs Deseos vs Ahorro), límites por categoría, metas de ahorro y exportación a CSV.
- **Cuentas privadas en la nube:** Autenticación y Row Level Security (RLS) con **Supabase**.

## Stack
- React + TypeScript + Vite + `vite-plugin-pwa`
- Supabase (Auth + PostgreSQL + RLS)
- Vercel (Hosting HTTPS)

## Configuración local
1. Instala dependencias:
   ```bash
   npm install
   ```
2. Copia `.env.example` a `.env.local` y coloca tus credenciales de Supabase (`VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`).
3. Ejecuta el esquema SQL de `supabase/schema.sql` en el SQL Editor de tu proyecto Supabase.
4. Inicia en desarrollo:
   ```bash
   npm run dev
   ```
