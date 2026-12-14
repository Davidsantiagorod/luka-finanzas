-- Esquema de base de datos para Parker Finanzas (Supabase / PostgreSQL)
-- Ejecuta este script en el SQL Editor de tu proyecto Supabase.

create extension if not exists "pgcrypto";

-- 1. Perfil de usuario
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text not null default 'Usuario',
  currency text not null default 'COP',
  monthly_budget numeric(14,2) not null default 0,
  savings_goal_pct integer not null default 20 check (savings_goal_pct between 0 and 90),
  created_at timestamptz not null default now()
);

-- 2. Categorías personalizadas por usuario
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  name text not null,
  emoji text not null default '💸',
  type text not null check (type in ('income', 'expense')),
  color text not null default '#F8ECE8',
  monthly_limit numeric(14,2) not null default 0,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- 3. Movimientos (Ingresos y Gastos)
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  category_id uuid references public.categories on delete set null,
  type text not null check (type in ('income', 'expense')),
  amount numeric(14,2) not null check (amount > 0),
  note text not null default '',
  occurred_on date not null default current_date,
  is_essential boolean not null default true,
  created_at timestamptz not null default now()
);

-- 4. Metas de ahorro responsable
create table if not exists public.savings_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  name text not null,
  emoji text not null default '🎯',
  target_amount numeric(14,2) not null check (target_amount > 0),
  current_amount numeric(14,2) not null default 0 check (current_amount >= 0),
  deadline date,
  created_at timestamptz not null default now()
);

-- Índices para consultas rápidas por mes y usuario
create index if not exists idx_transactions_user_date on public.transactions (user_id, occurred_on desc);
create index if not exists idx_categories_user on public.categories (user_id, type, sort_order);
create index if not exists idx_goals_user on public.savings_goals (user_id);

-- Row Level Security (RLS): cada usuario (tú y tu amigo) solo ve y edita sus propios datos
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.transactions enable row level security;
alter table public.savings_goals enable row level security;

create policy "Users can view own profile" on public.profiles
  for select using (auth.uid() = id);
create policy "Users can update own profile" on public.profiles
  for update using (auth.uid() = id);
create policy "Users can insert own profile" on public.profiles
  for insert with check (auth.uid() = id);

create policy "Users manage own categories" on public.categories
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage own transactions" on public.transactions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage own savings goals" on public.savings_goals
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Trigger para inicializar perfil y categorías por defecto al registrarse
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, currency, monthly_budget, savings_goal_pct)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)),
    'COP',
    0,
    20
  )
  on conflict (id) do nothing;

  insert into public.categories (user_id, name, emoji, type, color, sort_order) values
    (new.id, 'Compras', '🛒', 'expense', '#F9EBE4', 1),
    (new.id, 'Alquiler', '🏠', 'expense', '#EDF0F7', 2),
    (new.id, 'Internet', '📡', 'expense', '#FBECEB', 3),
    (new.id, 'Gimnasio', '💪', 'expense', '#FAF0E6', 4),
    (new.id, 'Comida', '🍽️', 'expense', '#F2F5EA', 5),
    (new.id, 'Transporte', '🚕', 'expense', '#EEF4FA', 6),
    (new.id, 'Ocio', '🎬', 'expense', '#F5EEF8', 7),
    (new.id, 'Salario', '💵', 'income', '#EBF9EE', 1),
    (new.id, 'Extras', '✨', 'income', '#EBF9EE', 2);

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
