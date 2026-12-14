import type { Category, CurrencyCode, PayCycle, Profile, Transaction } from '../types'
import { formatMoney } from './format'

export type TrafficLight = 'green' | 'yellow' | 'red'

export interface Recommendation {
  id: string
  tone: TrafficLight | 'info'
  title: string
  detail: string
}

export interface AdvisorReport {
  cycle: PayCycle
  periodLabel: string
  startDate: string
  endDate: string
  totalDays: number
  elapsedDays: number
  remainingDays: number
  periodIncome: number
  periodExpense: number
  effectiveBudget: number
  budgetSource: 'custom' | 'income' | 'none'
  spentPct: number
  timePct: number
  remainingBudget: number
  dailyAllowance: number
  currentDailyPace: number
  projectedEndSpend: number
  light: TrafficLight
  headline: string
  subheadline: string
  recommendations: Recommendation[]
}

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

export function getPeriodBounds(
  selectedMonth: string,
  cycle: PayCycle,
  biweeklyHalf?: 1 | 2,
): {
  periodLabel: string
  startDate: string
  endDate: string
  totalDays: number
  elapsedDays: number
  remainingDays: number
} {
  const [yStr, mStr] = selectedMonth.split('-')
  const year = Number(yStr)
  const month = Number(mStr) // 1..12
  const lastDayOfMonth = new Date(year, month, 0).getDate()

  const now = new Date()
  const nowYM = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}`
  const todayDay = now.getDate()

  let startDay = 1
  let endDay = lastDayOfMonth
  let periodLabel = 'Mes completo'

  if (cycle === 'biweekly') {
    const half: 1 | 2 = biweeklyHalf ?? (selectedMonth === nowYM ? (todayDay <= 15 ? 1 : 2) : 1)
    if (half === 1) {
      startDay = 1
      endDay = Math.min(15, lastDayOfMonth)
      periodLabel = '1.ª quincena (1–15)'
    } else {
      startDay = 16
      endDay = lastDayOfMonth
      periodLabel = `2.ª quincena (16–${lastDayOfMonth})`
    }
  }

  const totalDays = endDay - startDay + 1
  let elapsedDays = totalDays

  if (selectedMonth === nowYM) {
    if (todayDay < startDay) {
      elapsedDays = 1
    } else if (todayDay <= endDay) {
      elapsedDays = todayDay - startDay + 1
    } else {
      elapsedDays = totalDays
    }
  } else if (selectedMonth > nowYM) {
    elapsedDays = 1
  }

  const remainingDays = Math.max(1, totalDays - elapsedDays + 1)

  return {
    periodLabel,
    startDate: `${selectedMonth}-${pad2(startDay)}`,
    endDate: `${selectedMonth}-${pad2(endDay)}`,
    totalDays,
    elapsedDays,
    remainingDays,
  }
}

export function evaluateAdvisor(params: {
  profile: Profile
  categories: Category[]
  transactions: Transaction[]
  selectedMonth: string
  cycle: PayCycle
  biweeklyHalf?: 1 | 2
  extraExpenseAmount?: number
}): AdvisorReport {
  const {
    profile,
    categories,
    transactions,
    selectedMonth,
    cycle,
    biweeklyHalf,
    extraExpenseAmount = 0,
  } = params

  const currency: CurrencyCode = profile.currency
  const bounds = getPeriodBounds(selectedMonth, cycle, biweeklyHalf)

  const periodTx = transactions.filter(
    (t) => t.occurred_on >= bounds.startDate && t.occurred_on <= bounds.endDate,
  )

  const periodIncome = periodTx
    .filter((t) => t.type === 'income')
    .reduce((acc, t) => acc + t.amount, 0)

  const baseExpense = periodTx
    .filter((t) => t.type === 'expense')
    .reduce((acc, t) => acc + t.amount, 0)

  const periodExpense = baseExpense + Math.max(0, extraExpenseAmount)

  // Presupuesto efectivo: si tiene tope mensual configurado lo usa (dividido en 2 si es quincenal).
  // Si no, usa los ingresos del periodo menos su meta de ahorro (ej. 20%).
  let effectiveBudget = 0
  let budgetSource: 'custom' | 'income' | 'none' = 'none'

  if (profile.monthly_budget > 0) {
    effectiveBudget = cycle === 'biweekly' ? profile.monthly_budget / 2 : profile.monthly_budget
    budgetSource = 'custom'
  } else if (periodIncome > 0) {
    const saveFactor = 1 - Math.min(90, Math.max(0, profile.savings_goal_pct)) / 100
    effectiveBudget = periodIncome * saveFactor
    budgetSource = 'income'
  }

  const timePct = Math.round((bounds.elapsedDays / bounds.totalDays) * 100)
  const spentPct = effectiveBudget > 0 ? Math.round((periodExpense / effectiveBudget) * 100) : 0
  const remainingBudget = effectiveBudget - periodExpense
  const dailyAllowance = effectiveBudget > 0 ? Math.max(0, remainingBudget / bounds.remainingDays) : 0
  const currentDailyPace = periodExpense / Math.max(1, bounds.elapsedDays)
  const projectedEndSpend = currentDailyPace * bounds.totalDays

  // Lógica del semáforo
  let light: TrafficLight = 'green'
  let headline = 'Vas en verde, ritmo saludable'
  let subheadline = 'Tus gastos van bien controlados para este periodo.'

  if (effectiveBudget <= 0) {
    light = periodExpense > 0 ? 'yellow' : 'green'
    headline =
      periodExpense > 0
        ? 'Registra tu ingreso o tope mensual'
        : 'Sin movimientos aún en este periodo'
    subheadline =
      'Define un tope en Configuración o registra tu ingreso para calcular tu ritmo diario.'
  } else if (periodExpense > effectiveBudget) {
    light = 'red'
    const excess = periodExpense - effectiveBudget
    headline = 'Alerta roja: ya superaste tu límite'
    subheadline = `Te pasaste por ${formatMoney(excess, currency)} en ${bounds.periodLabel.toLowerCase()}.`
  } else if (
    spentPct >= 88 && bounds.remainingDays > 2 ||
    (projectedEndSpend > effectiveBudget * 1.12 && spentPct >= 50)
  ) {
    light = 'red'
    const shortfall = Math.max(0, projectedEndSpend - effectiveBudget)
    headline = 'Ojo: vas a quedar alcanzado'
    subheadline = `Si sigues gastando ${formatMoney(currentDailyPace, currency)}/día, cerrarías con ${formatMoney(shortfall, currency)} por encima de tu límite.`
  } else if (spentPct > timePct + 12 || spentPct >= 75) {
    light = 'yellow'
    headline = 'Precaución: ritmo acelerado'
    subheadline = `Llevas el ${spentPct}% del presupuesto en el ${timePct}% del tiempo. Baja a ${formatMoney(dailyAllowance, currency)}/día.`
  } else {
    light = 'green'
    headline = 'Excelente ritmo financiero'
    subheadline = `Puedes gastar hasta ${formatMoney(dailyAllowance, currency)}/día los próximos ${bounds.remainingDays} días.`
  }

  // Recomendaciones personalizadas
  const recommendations: Recommendation[] = []

  if (effectiveBudget > 0) {
    if (light === 'red') {
      recommendations.push({
        id: 'pace-fix',
        tone: 'red',
        title: `Recorta gastos no esenciales hasta el cierre`,
        detail:
          remainingBudget > 0
            ? `Solo te quedan ${formatMoney(remainingBudget, currency)} para ${bounds.remainingDays} días (${formatMoney(dailyAllowance, currency)}/día).`
            : `Ya consumiste el 100% de tu presupuesto de ${bounds.periodLabel.toLowerCase()}. Evita nuevos gastos tipo Deseo.`,
      })
    } else if (light === 'yellow') {
      recommendations.push({
        id: 'pace-adjust',
        tone: 'yellow',
        title: `Ajusta tu tope diario a ${formatMoney(dailyAllowance, currency)}`,
        detail: `Tu ritmo actual es de ${formatMoney(currentDailyPace, currency)}/día. Reduciéndolo un poco llegas tranquilo al final del periodo.`,
      })
    } else {
      recommendations.push({
        id: 'pace-good',
        tone: 'green',
        title: `Margen diario saludable: ${formatMoney(dailyAllowance, currency)}/día`,
        detail: `Llevas ${spentPct}% gastado habiendo pasado el ${timePct}% del periodo. Vas muy bien.`,
      })
    }
  }

  // Categoría con mayor peso en el periodo
  const catTotals = new Map<string, number>()
  for (const t of periodTx) {
    if (t.type !== 'expense') continue
    const key = t.category_id ?? 'other'
    catTotals.set(key, (catTotals.get(key) ?? 0) + t.amount)
  }
  const topEntry = Array.from(catTotals.entries()).sort((a, b) => b[1] - a[1])[0]
  if (topEntry && periodExpense > 0) {
    const topCat = categories.find((c) => c.id === topEntry[0])
    const topPct = Math.round((topEntry[1] / periodExpense) * 100)
    if (topPct >= 40) {
      recommendations.push({
        id: 'top-cat',
        tone: topPct >= 65 ? 'yellow' : 'info',
        title: `${topCat?.emoji ?? '💸'} ${topCat?.name ?? 'Una categoría'} concentra el ${topPct}% de tus gastos`,
        detail: `Suma ${formatMoney(topEntry[1], currency)}. Revisa si hay gastos hormiga o algo que puedas optimizar ahí.`,
      })
    }
  }

  // Balance Necesidades vs Deseos
  const wants = periodTx
    .filter((t) => t.type === 'expense' && !t.is_essential)
    .reduce((acc, t) => acc + t.amount, 0)
  if (periodExpense > 0 && wants / periodExpense > 0.35) {
    const wantsPct = Math.round((wants / periodExpense) * 100)
    recommendations.push({
      id: 'wants-high',
      tone: 'yellow',
      title: `El ${wantsPct}% de tus gastos son "Deseos"`,
      detail: `Has gastado ${formatMoney(wants, currency)} en gustos. La regla responsable recomienda mantenerlos bajo el 30%.`,
    })
  }

  // Recordatorio de ahorro
  if (periodIncome > 0) {
    const currentSaved = periodIncome - periodExpense
    const targetSave = periodIncome * (profile.savings_goal_pct / 100)
    if (currentSaved >= targetSave) {
      recommendations.push({
        id: 'savings-ok',
        tone: 'green',
        title: `Meta de ahorro protegida (${profile.savings_goal_pct}%)`,
        detail: `Aparta ${formatMoney(targetSave, currency)} a tus metas apenas recibas tu pago para no gastarlos sin querer.`,
      })
    } else {
      recommendations.push({
        id: 'savings-warn',
        tone: 'red',
        title: `Tu ahorro bajó de la meta del ${profile.savings_goal_pct}%`,
        detail: `Te faltan ${formatMoney(Math.max(0, targetSave - currentSaved), currency)} para cumplir tu objetivo de ahorro de este periodo.`,
      })
    }
  }

  return {
    cycle,
    periodLabel: bounds.periodLabel,
    startDate: bounds.startDate,
    endDate: bounds.endDate,
    totalDays: bounds.totalDays,
    elapsedDays: bounds.elapsedDays,
    remainingDays: bounds.remainingDays,
    periodIncome,
    periodExpense,
    effectiveBudget,
    budgetSource,
    spentPct,
    timePct,
    remainingBudget,
    dailyAllowance,
    currentDailyPace,
    projectedEndSpend,
    light,
    headline,
    subheadline,
    recommendations,
  }
}
