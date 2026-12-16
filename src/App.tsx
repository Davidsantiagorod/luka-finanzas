import { useCallback, useEffect, useState } from 'react'
import { AddTransactionSheet } from './components/AddTransactionSheet'
import { AnalyticsView } from './components/AnalyticsView'
import { AuthScreen } from './components/AuthScreen'
import { BottomNav } from './components/BottomNav'
import { CoachView } from './components/CoachView'
import { HomeView } from './components/HomeView'
import { MovementsView } from './components/MovementsView'
import { SettingsModal } from './components/SettingsModal'
import { SplashLoader } from './components/SplashLoader'
import { WHATS_NEW_KEY, WhatsNewBanner } from './components/WhatsNewBanner'
import {
  contributeSavingsGoal,
  createCategory,
  createSavingsGoal,
  createTransaction,
  deleteSavingsGoal,
  deleteTransaction,
  loadUserData,
  updateCategoryLimit,
  updateProfile,
} from './lib/dataService'
import { getCurrentYearMonth } from './lib/format'
import { evaluateAdvisor } from './lib/advisor'
import { notifyTrafficLightAlert } from './lib/pushNotifications'
import { isSupabaseConfigured, supabase } from './lib/supabase'
import type { Category, Profile, SavingsGoal, TabId, Transaction, TransactionType } from './types'

export function App() {
  const [userId, setUserId] = useState<string | null>(null)
  const [userEmail, setUserEmail] = useState<string | null>(null)
  const [isLocalMode, setIsLocalMode] = useState<boolean>(false)
  const [authReady, setAuthReady] = useState<boolean>(!isSupabaseConfigured)

  const [profile, setProfile] = useState<Profile | null>(null)
  const [categories, setCategories] = useState<Category[]>([])
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [goals, setGoals] = useState<SavingsGoal[]>([])
  const [loadingData, setLoadingData] = useState(false)

  const [activeTab, setActiveTab] = useState<TabId>('home')
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentYearMonth())
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null)
  const [addOpen, setAddOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [showSplash, setShowSplash] = useState(true)
  const [splashFading, setSplashFading] = useState(false)
  const [showWhatsNew, setShowWhatsNew] = useState<boolean>(
    () => !localStorage.getItem(WHATS_NEW_KEY),
  )

  useEffect(() => {
    const fadeTimer = setTimeout(() => setSplashFading(true), 1400)
    const hideTimer = setTimeout(() => setShowSplash(false), 1680)
    return () => {
      clearTimeout(fadeTimer)
      clearTimeout(hideTimer)
    }
  }, [])

  const dismissWhatsNew = () => {
    localStorage.setItem(WHATS_NEW_KEY, '1')
    setShowWhatsNew(false)
  }

  // Escuchar sesión de Supabase si está configurado
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setAuthReady(true)
      return
    }

    supabase.auth.getSession().then(({ data }) => {
      if (data.session?.user) {
        setUserId(data.session.user.id)
        setUserEmail(data.session.user.email ?? null)
        setIsLocalMode(false)
      }
      setAuthReady(true)
    })

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        setUserId(session.user.id)
        setUserEmail(session.user.email ?? null)
        setIsLocalMode(false)
      } else {
        setUserId(null)
        setUserEmail(null)
      }
    })

    return () => {
      sub.subscription.unsubscribe()
    }
  }, [])

  const refreshData = useCallback(async (uid: string, local: boolean) => {
    setLoadingData(true)
    try {
      const data = await loadUserData(uid, local)
      setProfile(data.profile)
      setCategories(data.categories)
      setTransactions(data.transactions)
      setGoals(data.goals)
    } finally {
      setLoadingData(false)
    }
  }, [])

  useEffect(() => {
    if (userId) {
      refreshData(userId, isLocalMode)
    }
  }, [userId, isLocalMode, refreshData])

  const handleSignOut = async () => {
    setSettingsOpen(false)
    if (!isLocalMode && supabase) {
      await supabase.auth.signOut()
    }
    setUserId(null)
    setIsLocalMode(false)
    setProfile(null)
  }

  const handleAddTransaction = async (payload: {
    type: TransactionType
    amount: number
    category_id: string | null
    note: string
    occurred_on: string
    is_essential: boolean
  }) => {
    if (!userId) return
    const created = await createTransaction(userId, isLocalMode, payload)
    const nextTransactions = [created, ...transactions]
    setTransactions(nextTransactions)
    setSelectedMonth(created.occurred_on.slice(0, 7))

    if (!isLocalMode && payload.type === 'expense' && profile) {
      const report = evaluateAdvisor({
        profile,
        categories,
        transactions: nextTransactions,
        selectedMonth: created.occurred_on.slice(0, 7),
        cycle: profile.pay_cycle ?? 'monthly',
      })
      void notifyTrafficLightAlert({
        light: report.light,
        headline: report.headline,
        subheadline: report.subheadline,
      })
    }
  }

  const handleDeleteTransaction = async (txId: string) => {
    if (!userId) return
    await deleteTransaction(userId, isLocalMode, txId)
    setTransactions((prev) => prev.filter((t) => t.id !== txId))
  }

  const handleUpdateProfile = async (patch: Partial<Profile>) => {
    if (!userId) return
    const updated = await updateProfile(userId, isLocalMode, patch)
    setProfile(updated)
  }

  const handleCreateCategory = async (payload: {
    name: string
    emoji: string
    type: TransactionType
    color: string
    monthly_limit: number
  }) => {
    if (!userId) return
    const created = await createCategory(userId, isLocalMode, payload)
    setCategories((prev) => [...prev, created])
  }

  const handleUpdateCategoryLimit = async (catId: string, limit: number) => {
    if (!userId) return
    await updateCategoryLimit(userId, isLocalMode, catId, limit)
    setCategories((prev) => prev.map((c) => (c.id === catId ? { ...c, monthly_limit: limit } : c)))
  }

  const handleCreateGoal = async (payload: { name: string; emoji: string; target_amount: number }) => {
    if (!userId) return
    const created = await createSavingsGoal(userId, isLocalMode, {
      ...payload,
      current_amount: 0,
      deadline: null,
    })
    setGoals((prev) => [...prev, created])
  }

  const handleContributeGoal = async (goalId: string, newAmount: number) => {
    if (!userId) return
    await contributeSavingsGoal(userId, isLocalMode, goalId, newAmount)
    setGoals((prev) => prev.map((g) => (g.id === goalId ? { ...g, current_amount: newAmount } : g)))
  }

  const handleDeleteGoal = async (goalId: string) => {
    if (!userId) return
    await deleteSavingsGoal(userId, isLocalMode, goalId)
    setGoals((prev) => prev.filter((g) => g.id !== goalId))
  }

  if (showSplash || !authReady) {
    return <SplashLoader fadingOut={splashFading && authReady} />
  }

  if (!userId) {
    return <AuthScreen />
  }

  if (loadingData && !profile) {
    return <SplashLoader />
  }

  const safeProfile: Profile = profile ?? {
    id: userId,
    display_name: 'Mi Cuenta',
    currency: 'COP',
    monthly_budget: 0,
    savings_goal_pct: 20,
  }

  return (
    <div className="app-shell">
      <main key={activeTab} className="view-enter">
        {activeTab === 'home' && (
          <HomeView
            profile={safeProfile}
            categories={categories}
            transactions={transactions}
            selectedMonth={selectedMonth}
            onSelectMonth={setSelectedMonth}
            onOpenSettings={() => setSettingsOpen(true)}
            onSelectCategoryFilter={(catId) => {
              setCategoryFilter(catId)
              setActiveTab('movements')
            }}
            onOpenCoach={() => setActiveTab('coach')}
          />
        )}

        {activeTab === 'movements' && (
          <MovementsView
            categories={categories}
            transactions={transactions}
            currency={safeProfile.currency}
            selectedMonth={selectedMonth}
            categoryFilter={categoryFilter}
            onClearCategoryFilter={() => setCategoryFilter(null)}
            onDeleteTransaction={handleDeleteTransaction}
          />
        )}

        {activeTab === 'coach' && (
          <CoachView
            profile={safeProfile}
            categories={categories}
            transactions={transactions}
            selectedMonth={selectedMonth}
            onChangePayCycle={(cycle) => handleUpdateProfile({ pay_cycle: cycle })}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        )}

        {activeTab === 'analytics' && (
          <AnalyticsView
            profile={safeProfile}
            categories={categories}
            transactions={transactions}
            goals={goals}
            selectedMonth={selectedMonth}
            onCreateGoal={handleCreateGoal}
            onContributeGoal={handleContributeGoal}
            onDeleteGoal={handleDeleteGoal}
          />
        )}
      </main>

      <BottomNav
        activeTab={activeTab}
        onSelectTab={(tab) => {
          if (tab !== 'movements') setCategoryFilter(null)
          setActiveTab(tab)
        }}
        onAddClick={() => setAddOpen(true)}
      />

      {addOpen && (
        <AddTransactionSheet
          profile={safeProfile}
          categories={categories}
          transactions={transactions}
          onClose={() => setAddOpen(false)}
          onSubmit={handleAddTransaction}
        />
      )}

      {settingsOpen && (
        <SettingsModal
          profile={safeProfile}
          categories={categories}
          transactions={transactions}
          isLocalMode={isLocalMode}
          userEmail={userEmail}
          onClose={() => setSettingsOpen(false)}
          onUpdateProfile={handleUpdateProfile}
          onCreateCategory={handleCreateCategory}
          onUpdateCategoryLimit={handleUpdateCategoryLimit}
          onSignOut={handleSignOut}
        />
      )}

      {showWhatsNew && (
        <WhatsNewBanner
          onDismiss={dismissWhatsNew}
          onTryCoach={() => {
            dismissWhatsNew()
            setActiveTab('coach')
          }}
        />
      )}
    </div>
  )
}

export default App
