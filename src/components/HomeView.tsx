import { useState } from 'react'
import { ChevronDown, ChevronRight, Settings } from 'lucide-react'
import type { Category, CurrencyCode, Profile, Transaction } from '../types'
import { evaluateAdvisor } from '../lib/advisor'
import { formatMoney, getMonthLabel, getRecentMonths } from '../lib/format'

interface HomeViewProps {
  profile: Profile
  categories: Category[]
  transactions: Transaction[]
  selectedMonth: string
  onSelectMonth: (month: string) => void
  onOpenSettings: () => void
  onSelectCategoryFilter: (categoryId: string) => void
  onOpenCoach: () => void
}

export function HomeView({
  profile,
  categories,
  transactions,
  selectedMonth,
  onSelectMonth,
  onOpenSettings,
  onSelectCategoryFilter,
  onOpenCoach,
}: HomeViewProps) {
  const [monthMenuOpen, setMonthMenuOpen] = useState(false)
  const currency: CurrencyCode = profile.currency

  const monthTx = transactions.filter((t) => t.occurred_on.startsWith(selectedMonth))
  const totalIncome = monthTx
    .filter((t) => t.type === 'income')
    .reduce((acc, t) => acc + t.amount, 0)
  const totalExpense = monthTx
    .filter((t) => t.type === 'expense')
    .reduce((acc, t) => acc + t.amount, 0)
  const balance = totalIncome - totalExpense

  // Agrupar gastos por categoría
  const expenseMap = new Map<string, number>()
  for (const tx of monthTx) {
    if (tx.type !== 'expense') continue
    const key = tx.category_id ?? 'uncategorized'
    expenseMap.set(key, (expenseMap.get(key) ?? 0) + tx.amount)
  }

  const categoryRows = Array.from(expenseMap.entries())
    .map(([catId, amount]) => {
      const cat = categories.find((c) => c.id === catId)
      return {
        id: catId,
        name: cat?.name ?? 'Otros',
        emoji: cat?.emoji ?? '💸',
        color: cat?.color ?? '#F3F3F5',
        monthly_limit: cat?.monthly_limit ?? 0,
        amount,
      }
    })
    .sort((a, b) => b.amount - a.amount)

  const maxCategoryAmount = categoryRows[0]?.amount ?? 1

  // Formato del balance con el símbolo "$" en superíndice como en Parker
  const absBalanceFormatted = new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 0,
  }).format(Math.abs(Math.round(balance)))
  const symbol = currency === 'EUR' ? '€' : '$'
  const isNegative = balance < 0

  const recentMonths = getRecentMonths(12)

  // Indicador discreto de finanzas responsables
  const overBudget = profile.monthly_budget > 0 && totalExpense > profile.monthly_budget
  const advisor = evaluateAdvisor({
    profile,
    categories,
    transactions,
    selectedMonth,
    cycle: profile.pay_cycle ?? 'monthly',
  })
  const dotColor =
    advisor.light === 'red' ? '#EF4444' : advisor.light === 'yellow' ? '#F59E0B' : '#22C55E'
  const pillBg =
    advisor.light === 'red' ? '#FEF2F2' : advisor.light === 'yellow' ? '#FEF9EA' : '#F4FBF6'

  return (
    <div style={{ padding: '10px 20px 20px' }}>
      {/* Header */}
      <header
        style={{
          display: 'grid',
          gridTemplateColumns: '40px 1fr 40px',
          alignItems: 'center',
          marginBottom: 18,
        }}
      >
        <div />
        <h1
          className="luka-wordmark"
          style={{
            margin: 0,
            textAlign: 'center',
            fontSize: 28,
            lineHeight: 1,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 2,
          }}
        >
          <span>LUKA</span>
          <span
            style={{
              width: 7,
              height: 7,
              borderRadius: 999,
              background: '#00C46A',
              display: 'inline-block',
              marginTop: 10,
            }}
          />
        </h1>
        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Configuración"
          style={{
            width: 38,
            height: 38,
            borderRadius: 999,
            border: 'none',
            background: 'transparent',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            color: '#111111',
            justifySelf: 'end',
          }}
        >
          <Settings size={21} strokeWidth={2.2} />
        </button>
      </header>

      {/* Balance Principal */}
      <section style={{ textAlign: 'center', marginBottom: 18 }}>
        <div
          className="tabular"
          style={{
            display: 'inline-flex',
            alignItems: 'flex-start',
            justifyContent: 'center',
            fontSize: 40,
            fontWeight: 700,
            letterSpacing: '-0.03em',
            lineHeight: 1.08,
            color: isNegative ? '#DC2626' : '#0A3622',
          }}
        >
          <span
            style={{
              fontSize: 19,
              fontWeight: 600,
              marginTop: 5,
              marginRight: 2,
            }}
          >
            {isNegative ? `-${symbol}` : symbol}
          </span>
          <span>{absBalanceFormatted}</span>
        </div>
        <div style={{ fontSize: 13, color: '#8A8A8E', marginTop: 4 }}>Balance</div>

        {/* Selector de mes */}
        <div style={{ position: 'relative', display: 'inline-block', marginTop: 14 }}>
          <button
            type="button"
            onClick={() => setMonthMenuOpen((v) => !v)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              background: '#EFF6F1',
              border: 'none',
              borderRadius: 999,
              padding: '7px 14px',
              fontSize: 14,
              fontWeight: 600,
              color: '#0A3622',
              cursor: 'pointer',
            }}
          >
            <span>{getMonthLabel(selectedMonth)}</span>
            <ChevronDown size={15} strokeWidth={2} />
          </button>

          {monthMenuOpen && (
            <>
              <div
                onClick={() => setMonthMenuOpen(false)}
                style={{ position: 'fixed', inset: 0, zIndex: 25 }}
              />
              <div
                style={{
                  position: 'absolute',
                  top: 'calc(100% + 6px)',
                  left: '50%',
                  transform: 'translateX(-50%)',
                  width: 180,
                  maxHeight: 260,
                  overflowY: 'auto',
                  background: '#FFFFFF',
                  borderRadius: 16,
                  boxShadow: '0 14px 36px rgba(0,0,0,0.12)',
                  border: '1px solid rgba(0,0,0,0.06)',
                  padding: 6,
                  zIndex: 30,
                }}
              >
                {recentMonths.map((ym) => (
                  <button
                    key={ym}
                    type="button"
                    onClick={() => {
                      onSelectMonth(ym)
                      setMonthMenuOpen(false)
                    }}
                    style={{
                      width: '100%',
                      textAlign: 'left',
                      padding: '9px 12px',
                      border: 'none',
                      borderRadius: 10,
                      background: ym === selectedMonth ? '#F2F2F4' : 'transparent',
                      fontWeight: ym === selectedMonth ? 600 : 400,
                      fontSize: 14,
                      color: '#111111',
                      cursor: 'pointer',
                    }}
                  >
                    {getMonthLabel(ym)}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </section>

      {/* TOTALES */}
      <section style={{ marginBottom: 22 }}>
        <div
          style={{
            fontSize: 11,
            fontWeight: 600,
            letterSpacing: '0.07em',
            color: '#8A8A8E',
            marginBottom: 10,
          }}
        >
          TOTALES
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              background: '#E6FAEF',
              borderRadius: 16,
              padding: '14px 16px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: 19, lineHeight: 1 }}>💵</span>
              <span style={{ fontSize: 15, fontWeight: 600, color: '#059669' }}>Ingresos</span>
            </div>
            <span className="tabular" style={{ fontSize: 16, fontWeight: 600, color: '#059669' }}>
              {totalIncome > 0 ? `+${formatMoney(totalIncome, currency)}` : formatMoney(0, currency)}
            </span>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              background: overBudget ? '#FEECEB' : '#F4F7F5',
              borderRadius: 16,
              padding: '14px 16px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: 19, lineHeight: 1 }}>💸</span>
              <span style={{ fontSize: 15, fontWeight: 500, color: '#111111' }}>Gastos</span>
            </div>
            <span className="tabular" style={{ fontSize: 16, fontWeight: 600, color: '#111111' }}>
              {formatMoney(totalExpense, currency)}
            </span>
          </div>
        </div>

        {/* Banner Semáforo tocable */}
        <button
          type="button"
          onClick={onOpenCoach}
          className="tap-card"
          style={{
            marginTop: 10,
            width: '100%',
            border: '1px solid rgba(0,0,0,0.05)',
            borderRadius: 14,
            background: pillBg,
            padding: '10px 14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            cursor: 'pointer',
            textAlign: 'left',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
            <span
              className="live-dot"
              style={{
                width: 9,
                height: 9,
                borderRadius: 999,
                background: dotColor,
                flexShrink: 0,
              }}
            />
            <span
              style={{
                fontSize: 12.5,
                fontWeight: 600,
                color: '#111111',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {advisor.headline}
            </span>
          </div>
          <ChevronRight size={15} color="#8A8A8E" style={{ flexShrink: 0 }} />
        </button>
      </section>

      {/* CATEGORÍAS */}
      <section>
        <div
          style={{
            fontSize: 11,
            fontWeight: 600,
            letterSpacing: '0.07em',
            color: '#8A8A8E',
            marginBottom: 10,
          }}
        >
          CATEGORÍAS
        </div>

        {categoryRows.length === 0 ? (
          <div
            style={{
              background: '#F7F7F8',
              borderRadius: 16,
              padding: '22px 16px',
              textAlign: 'center',
              color: '#8A8A8E',
              fontSize: 14,
            }}
          >
            Sin gastos en {getMonthLabel(selectedMonth)}. Toca <strong>+</strong> para registrar el primero.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {categoryRows.map((row) => {
              const ratio = maxCategoryAmount > 0 ? row.amount / maxCategoryAmount : 0
              const widthPct = Math.max(36, Math.round(ratio * 100))
              const exceeded = row.monthly_limit > 0 && row.amount > row.monthly_limit

              return (
                <button
                  key={row.id}
                  type="button"
                  onClick={() => onSelectCategoryFilter(row.id)}
                  className="tap-card"
                  style={{
                    position: 'relative',
                    width: '100%',
                    border: 'none',
                    background: 'transparent',
                    padding: '14px 16px',
                    borderRadius: 16,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    cursor: 'pointer',
                    textAlign: 'left',
                    overflow: 'hidden',
                  }}
                >
                  {/* Barra de fondo proporcional estilo Parker */}
                  <div
                    style={{
                      position: 'absolute',
                      left: 0,
                      top: 0,
                      bottom: 0,
                      width: `${widthPct}%`,
                      background: row.color,
                      borderRadius: 16,
                      transition: 'width 0.35s cubic-bezier(0.22, 1, 0.36, 1)',
                    }}
                  />

                  <div
                    style={{
                      position: 'relative',
                      zIndex: 1,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                    }}
                  >
                    <span style={{ fontSize: 19, lineHeight: 1 }}>{row.emoji}</span>
                    <span style={{ fontSize: 15, fontWeight: 500, color: '#111111' }}>
                      {row.name}
                    </span>
                    {exceeded && (
                      <span
                        title="Excede presupuesto de categoría"
                        style={{
                          width: 7,
                          height: 7,
                          borderRadius: 999,
                          background: '#EF4444',
                          display: 'inline-block',
                        }}
                      />
                    )}
                  </div>

                  <span
                    className="tabular"
                    style={{
                      position: 'relative',
                      zIndex: 1,
                      fontSize: 15,
                      fontWeight: 500,
                      color: exceeded ? '#DC2626' : '#111111',
                    }}
                  >
                    {formatMoney(row.amount, currency)}
                  </span>
                </button>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
