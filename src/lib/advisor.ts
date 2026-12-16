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
  essentialExpense: number
  wantsExpense: number
  savingsTargetAmount: number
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

function getPreviousMonthLastDaysBounds(selectedMonth: string): { prevStart: string; prevEnd: string } {
  const [yStr, mStr] = selectedMonth.split('-')
  const year = Number(yStr)
  const month = Number(mStr) // 1..12
  const prevDate = new Date(year, month - 2, 1)
  const py = prevDate.getFullYear()
  const pm = prevDate.getMonth() + 1
  const prevLastDay = new Date(py, pm, 0).getDate()
  const ym = `${py}-${pad2(pm)}`
  return {
    prevStart: `${ym}-28`,
    prevEnd: `${ym}-${pad2(prevLastDay)}`,
  }
}

export function getPeriodBounds(
  selectedMonth: string,
  cycle: PayCycle,
  biweeklyHalf?: 1 | 2,
): {
  periodLabel: string
  half: 1 | 2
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
  let half: 1 | 2 = 1

  if (cycle === 'biweekly') {
    // En la práctica, el pago del día 15 cubre del 15 al fin de mes,
    // y el pago de fin de mes (o día 1) cubre del 1 al 14.
    half = biweeklyHalf ?? (selectedMonth === nowYM ? (todayDay >= 15 ? 2 : 1) : 1)
    if (half === 1) {
      startDay = 1
      endDay = Math.min(14, lastDayOfMonth)
      periodLabel = `1.ª quincena (1–${endDay})`
    } else {
      startDay = 15
      endDay = lastDayOfMonth
      periodLabel = `2.ª quincena (15–${lastDayOfMonth})`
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
    half,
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

  let periodIncome = periodTx
    .filter((t) => t.type === 'income')
    .reduce((acc, t) => acc + t.amount, 0)

  // Si es la 1.ª quincena (1–14) y no hay ingreso registrado entre el 1 y 14,
  // tomar ingresos recibidos al cierre del mes anterior (días 28–31) que cubren esta quincena.
  if (cycle === 'biweekly' && bounds.half === 1 && periodIncome === 0) {
    const { prevStart, prevEnd } = getPreviousMonthLastDaysBounds(selectedMonth)
    periodIncome = transactions
      .filter((t) => t.type === 'income' && t.occurred_on >= prevStart && t.occurred_on <= prevEnd)
      .reduce((acc, t) => acc + t.amount, 0)
  }

  const baseEssential = periodTx
    .filter((t) => t.type === 'expense' && t.is_essential)
    .reduce((acc, t) => acc + t.amount, 0)
  const baseWants = periodTx
    .filter((t) => t.type === 'expense' && !t.is_essential)
    .reduce((acc, t) => acc + t.amount, 0)

  const essentialExpense = baseEssential
  const wantsExpense = baseWants + Math.max(0, extraExpenseAmount)
  const periodExpense = essentialExpense + wantsExpense

  const goalPct = Math.min(90, Math.max(0, profile.savings_goal_pct))
  const savingsTargetAmount =
    periodIncome > 0 ? Math.round(periodIncome * (goalPct / 100)) : 0

  // Presupuesto efectivo: si tiene tope mensual configurado lo usa (dividido en 2 si es quincenal).
  // Si no, usa los ingresos del periodo descontando la meta de ahorro (ej. 20%).
  let effectiveBudget = 0
  let budgetSource: 'custom' | 'income' | 'none' = 'none'

  if (profile.monthly_budget > 0) {
    effectiveBudget = cycle === 'biweekly' ? profile.monthly_budget / 2 : profile.monthly_budget
    budgetSource = 'custom'
  } else if (periodIncome > 0) {
    effectiveBudget = Math.max(0, periodIncome - savingsTargetAmount)
    budgetSource = 'income'
  }

  const timePct = Math.round((bounds.elapsedDays / bounds.totalDays) * 100)
  const spentPct = effectiveBudget > 0 ? Math.round((periodExpense / effectiveBudget) * 100) : 0
  const remainingBudget = effectiveBudget - periodExpense
  const dailyAllowance = effectiveBudget > 0 ? Math.max(0, remainingBudget / bounds.remainingDays) : 0

  // Ritmo diario variable: los gastos esenciales/deuda suelen ser puntuales (no se repiten diario),
  // mientras que el ocio/deseos sí refleja el ritmo diario real de consumo.
  const currentDailyPace = wantsExpense / Math.max(1, bounds.elapsedDays)
  const projectedEndSpend = essentialExpense + currentDailyPace * bounds.totalDays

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
    (spentPct >= 88 && bounds.remainingDays > 2) ||
    (projectedEndSpend > effectiveBudget * 1.1 && spentPct >= 45)
  ) {
    light = 'red'
    const shortfall = Math.max(0, projectedEndSpend - effectiveBudget)
    headline = 'Ojo: tus gastos de ocio te pueden alcanzar'
    subheadline = `Ya pagaste ${formatMoney(essentialExpense, currency)} en necesidades y tu ritmo de ocio es ${formatMoney(currentDailyPace, currency)}/día (proyección +${formatMoney(shortfall, currency)} sobre tu límite).`
  } else if (
    (periodIncome > 0 && wantsExpense > periodIncome * 0.3) ||
    (spentPct >= 75 && spentPct > timePct + 12)
  ) {
    light = 'yellow'
    headline = 'Precaución con tus gastos de ocio'
    subheadline = `Llevas ${formatMoney(wantsExpense, currency)} en ocio/deseos. Mantén tu gasto total bajo ${formatMoney(dailyAllowance, currency)}/día.`
  } else {
    light = 'green'
    headline = 'Vas bien: ahorro del ' + goalPct + '% protegido'
    subheadline = `Descontando necesidades ya pagadas (${formatMoney(essentialExpense, currency)}) y tu ahorro, puedes gastar hasta ${formatMoney(dailyAllowance, currency)}/día.`
  }

  // Recomendaciones personalizadas
  const recommendations: Recommendation[] = []

  if (effectiveBudget > 0) {
    if (light === 'red') {
      recommendations.push({
        id: 'pace-fix',
        tone: 'red',
        title: 'Recorta gastos no esenciales hasta el cierre',
        detail:
          remainingBudget > 0
            ? `Te quedan ${formatMoney(remainingBudget, currency)} para ${bounds.remainingDays} días (${formatMoney(dailyAllowance, currency)}/día) sin tocar tu ahorro.`
            : `Ya consumiste el 100% de tu presupuesto disponible para ${bounds.periodLabel.toLowerCase()}. Evita nuevos gastos tipo Deseo.`,
      })
    } else if (light === 'yellow') {
      recommendations.push({
        id: 'pace-adjust',
        tone: 'yellow',
        title: `Ajusta tu tope diario a ${formatMoney(dailyAllowance, currency)}`,
        detail: `Tu ritmo actual es de ${formatMoney(currentDailyPace, currency)}/día. Manteniéndote en ${formatMoney(dailyAllowance, currency)}/día llegas tranquilo y proteges tu ahorro.`,
      })
    } else {
      recommendations.push({
        id: 'pace-good',
        tone: 'green',
        title: `Margen diario real: ${formatMoney(dailyAllowance, currency)}/día`,
        detail: `Te quedan ${formatMoney(remainingBudget, currency)} libres para ${bounds.remainingDays} días, ya descontando tu ahorro.`,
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
        detail: `Suma ${formatMoney(topEntry[1], currency)}. Revisa si es un pago fijo puntual o un gasto variable a controlar.`,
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
    if (currentSaved >= savingsTargetAmount) {
      recommendations.push({
        id: 'savings-ok',
        tone: 'green',
        title: `Aparta ${formatMoney(savingsTargetAmount, currency)} para tu meta (${goalPct}%)`,
        detail: `Tu presupuesto de ${formatMoney(effectiveBudget, currency)} ya tiene descontado ese ahorro para que no lo gastes por error.`,
      })
    } else {
      recommendations.push({
        id: 'savings-warn',
        tone: 'red',
        title: `Tu ahorro bajó de la meta del ${goalPct}%`,
        detail: `Te faltan ${formatMoney(Math.max(0, savingsTargetAmount - currentSaved), currency)} para cumplir tu objetivo de ahorro de este periodo.`,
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
    essentialExpense,
    wantsExpense,
    savingsTargetAmount,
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
