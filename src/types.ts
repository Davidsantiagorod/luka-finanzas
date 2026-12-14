export type TransactionType = 'income' | 'expense'
export type TabId = 'home' | 'movements' | 'analytics' | 'coach'
export type CurrencyCode = 'COP' | 'USD' | 'MXN' | 'EUR'
export type PayCycle = 'monthly' | 'biweekly'

export interface Profile {
  id: string
  display_name: string
  currency: CurrencyCode
  monthly_budget: number
  savings_goal_pct: number
  pay_cycle?: PayCycle
}

export interface Category {
  id: string
  user_id: string
  name: string
  emoji: string
  type: TransactionType
  color: string
  monthly_limit: number
  sort_order: number
}

export interface Transaction {
  id: string
  user_id: string
  category_id: string | null
  type: TransactionType
  amount: number
  note: string
  occurred_on: string // YYYY-MM-DD
  is_essential: boolean
  created_at?: string
}

export interface SavingsGoal {
  id: string
  user_id: string
  name: string
  emoji: string
  target_amount: number
  current_amount: number
  deadline: string | null
}
