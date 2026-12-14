import type { Category, Profile, SavingsGoal, Transaction } from '../types'
import { getCurrentYearMonth, todayISO } from './format'
import { supabase } from './supabase'

const LOCAL_STORAGE_KEY = 'parker_local_store_v1'

interface LocalStore {
  profile: Profile
  categories: Category[]
  transactions: Transaction[]
  goals: SavingsGoal[]
}

function buildSeedStore(userId = 'local-user', displayName = 'Mi Cuenta'): LocalStore {
  const ym = getCurrentYearMonth()
  const cats: Category[] = [
    { id: 'cat-compras', user_id: userId, name: 'Compras', emoji: '🛒', type: 'expense', color: '#F9EBE4', monthly_limit: 500000, sort_order: 1 },
    { id: 'cat-alquiler', user_id: userId, name: 'Alquiler', emoji: '🏠', type: 'expense', color: '#EDF0F7', monthly_limit: 1200000, sort_order: 2 },
    { id: 'cat-internet', user_id: userId, name: 'Internet', emoji: '📡', type: 'expense', color: '#FBECEB', monthly_limit: 150000, sort_order: 3 },
    { id: 'cat-gimnasio', user_id: userId, name: 'Gimnasio', emoji: '💪', type: 'expense', color: '#FAF0E6', monthly_limit: 120000, sort_order: 4 },
    { id: 'cat-comida', user_id: userId, name: 'Comida', emoji: '🍽️', type: 'expense', color: '#F2F5EA', monthly_limit: 600000, sort_order: 5 },
    { id: 'cat-transporte', user_id: userId, name: 'Transporte', emoji: '🚕', type: 'expense', color: '#EEF4FA', monthly_limit: 300000, sort_order: 6 },
    { id: 'cat-salario', user_id: userId, name: 'Salario', emoji: '💵', type: 'income', color: '#EBF9EE', monthly_limit: 0, sort_order: 1 },
    { id: 'cat-extras', user_id: userId, name: 'Extras', emoji: '✨', type: 'income', color: '#EBF9EE', monthly_limit: 0, sort_order: 2 },
  ]

  const transactions: Transaction[] = [
    { id: 'tx-1', user_id: userId, category_id: 'cat-salario', type: 'income', amount: 4000000, note: 'Nómina mensual', occurred_on: `${ym}-01`, is_essential: true },
    { id: 'tx-2', user_id: userId, category_id: 'cat-compras', type: 'expense', amount: 100100, note: 'Mercado semanal', occurred_on: `${ym}-03`, is_essential: true },
    { id: 'tx-3', user_id: userId, category_id: 'cat-alquiler', type: 'expense', amount: 1000, note: 'Cuota administración', occurred_on: `${ym}-05`, is_essential: true },
    { id: 'tx-4', user_id: userId, category_id: 'cat-internet', type: 'expense', amount: 100, note: 'Plan fibra hogar', occurred_on: `${ym}-07`, is_essential: true },
    { id: 'tx-5', user_id: userId, category_id: 'cat-gimnasio', type: 'expense', amount: 55, note: 'Suscripción mensual', occurred_on: todayISO(), is_essential: false },
  ]

  const goals: SavingsGoal[] = [
    { id: 'goal-1', user_id: userId, name: 'Fondo de Emergencia', emoji: '🛡️', target_amount: 10000000, current_amount: 3500000, deadline: null },
    { id: 'goal-2', user_id: userId, name: 'Viaje con amigos', emoji: '✈️', target_amount: 3000000, current_amount: 850000, deadline: null },
  ]

  return {
    profile: {
      id: userId,
      display_name: displayName,
      currency: 'COP',
      monthly_budget: 2800000,
      savings_goal_pct: 20,
    },
    categories: cats,
    transactions,
    goals,
  }
}

function readLocalStore(userId: string): LocalStore {
  const key = `${LOCAL_STORAGE_KEY}_${userId}`
  const raw = localStorage.getItem(key)
  if (!raw) {
    const seed = buildSeedStore(userId)
    localStorage.setItem(key, JSON.stringify(seed))
    return seed
  }
  return JSON.parse(raw) as LocalStore
}

function writeLocalStore(userId: string, store: LocalStore): void {
  const key = `${LOCAL_STORAGE_KEY}_${userId}`
  localStorage.setItem(key, JSON.stringify(store))
}

export async function loadUserData(userId: string, isLocalMode: boolean) {
  if (isLocalMode || !supabase) {
    return readLocalStore(userId)
  }

  const [profileRes, categoriesRes, txRes, goalsRes] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
    supabase.from('categories').select('*').eq('user_id', userId).order('sort_order', { ascending: true }),
    supabase.from('transactions').select('*').eq('user_id', userId).order('occurred_on', { ascending: false }).order('created_at', { ascending: false }),
    supabase.from('savings_goals').select('*').eq('user_id', userId).order('created_at', { ascending: true }),
  ])

  if (profileRes.error) throw profileRes.error
  if (categoriesRes.error) throw categoriesRes.error
  if (txRes.error) throw txRes.error
  if (goalsRes.error) throw goalsRes.error

  const profile: Profile = profileRes.data ?? {
    id: userId,
    display_name: 'Mi Cuenta',
    currency: 'COP',
    monthly_budget: 0,
    savings_goal_pct: 20,
  }

  return {
    profile,
    categories: (categoriesRes.data ?? []) as Category[],
    transactions: (txRes.data ?? []).map((t) => ({ ...t, amount: Number(t.amount) })) as Transaction[],
    goals: (goalsRes.data ?? []).map((g) => ({
      ...g,
      target_amount: Number(g.target_amount),
      current_amount: Number(g.current_amount),
    })) as SavingsGoal[],
  }
}

export async function createTransaction(
  userId: string,
  isLocalMode: boolean,
  input: Omit<Transaction, 'id' | 'user_id' | 'created_at'>,
): Promise<Transaction> {
  if (isLocalMode || !supabase) {
    const store = readLocalStore(userId)
    const item: Transaction = {
      id: `tx-${crypto.randomUUID()}`,
      user_id: userId,
      ...input,
      created_at: new Date().toISOString(),
    }
    store.transactions = [item, ...store.transactions]
    writeLocalStore(userId, store)
    return item
  }

  const { data, error } = await supabase
    .from('transactions')
    .insert({ user_id: userId, ...input })
    .select()
    .single()

  if (error) throw error
  return { ...data, amount: Number(data.amount) } as Transaction
}

export async function deleteTransaction(userId: string, isLocalMode: boolean, txId: string): Promise<void> {
  if (isLocalMode || !supabase) {
    const store = readLocalStore(userId)
    store.transactions = store.transactions.filter((t) => t.id !== txId)
    writeLocalStore(userId, store)
    return
  }

  const { error } = await supabase.from('transactions').delete().eq('id', txId).eq('user_id', userId)
  if (error) throw error
}

export async function updateProfile(userId: string, isLocalMode: boolean, patch: Partial<Profile>): Promise<Profile> {
  if (isLocalMode || !supabase) {
    const store = readLocalStore(userId)
    store.profile = { ...store.profile, ...patch }
    writeLocalStore(userId, store)
    return store.profile
  }

  const { data, error } = await supabase
    .from('profiles')
    .upsert({ id: userId, ...patch })
    .select()
    .single()

  if (error) throw error
  return data as Profile
}

export async function createCategory(
  userId: string,
  isLocalMode: boolean,
  input: Omit<Category, 'id' | 'user_id' | 'sort_order'>,
): Promise<Category> {
  if (isLocalMode || !supabase) {
    const store = readLocalStore(userId)
    const item: Category = {
      id: `cat-${crypto.randomUUID()}`,
      user_id: userId,
      sort_order: store.categories.length + 1,
      ...input,
    }
    store.categories = [...store.categories, item]
    writeLocalStore(userId, store)
    return item
  }

  const { data, error } = await supabase
    .from('categories')
    .insert({ user_id: userId, ...input })
    .select()
    .single()

  if (error) throw error
  return data as Category
}

export async function updateCategoryLimit(
  userId: string,
  isLocalMode: boolean,
  categoryId: string,
  monthly_limit: number,
): Promise<void> {
  if (isLocalMode || !supabase) {
    const store = readLocalStore(userId)
    store.categories = store.categories.map((c) => (c.id === categoryId ? { ...c, monthly_limit } : c))
    writeLocalStore(userId, store)
    return
  }

  const { error } = await supabase
    .from('categories')
    .update({ monthly_limit })
    .eq('id', categoryId)
    .eq('user_id', userId)

  if (error) throw error
}

export async function createSavingsGoal(
  userId: string,
  isLocalMode: boolean,
  input: Omit<SavingsGoal, 'id' | 'user_id'>,
): Promise<SavingsGoal> {
  if (isLocalMode || !supabase) {
    const store = readLocalStore(userId)
    const item: SavingsGoal = {
      id: `goal-${crypto.randomUUID()}`,
      user_id: userId,
      ...input,
    }
    store.goals = [...store.goals, item]
    writeLocalStore(userId, store)
    return item
  }

  const { data, error } = await supabase
    .from('savings_goals')
    .insert({ user_id: userId, ...input })
    .select()
    .single()

  if (error) throw error
  return {
    ...data,
    target_amount: Number(data.target_amount),
    current_amount: Number(data.current_amount),
  } as SavingsGoal
}

export async function contributeSavingsGoal(
  userId: string,
  isLocalMode: boolean,
  goalId: string,
  newAmount: number,
): Promise<void> {
  if (isLocalMode || !supabase) {
    const store = readLocalStore(userId)
    store.goals = store.goals.map((g) => (g.id === goalId ? { ...g, current_amount: newAmount } : g))
    writeLocalStore(userId, store)
    return
  }

  const { error } = await supabase
    .from('savings_goals')
    .update({ current_amount: newAmount })
    .eq('id', goalId)
    .eq('user_id', userId)

  if (error) throw error
}

export async function deleteSavingsGoal(userId: string, isLocalMode: boolean, goalId: string): Promise<void> {
  if (isLocalMode || !supabase) {
    const store = readLocalStore(userId)
    store.goals = store.goals.filter((g) => g.id !== goalId)
    writeLocalStore(userId, store)
    return
  }

  const { error } = await supabase.from('savings_goals').delete().eq('id', goalId).eq('user_id', userId)
  if (error) throw error
}
