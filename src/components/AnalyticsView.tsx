import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import type { Category, Profile, SavingsGoal, Transaction } from '../types'
import { formatMoney, getMonthLabel, getRecentMonths } from '../lib/format'

interface AnalyticsViewProps {
  profile: Profile
  categories: Category[]
  transactions: Transaction[]
  goals: SavingsGoal[]
  selectedMonth: string
  onCreateGoal: (payload: { name: string; emoji: string; target_amount: number }) => Promise<void>
  onContributeGoal: (goalId: string, newAmount: number) => Promise<void>
  onDeleteGoal: (goalId: string) => Promise<void>
}

export function AnalyticsView({
  profile,
  categories,
  transactions,
  goals,
  selectedMonth,
  onCreateGoal,
  onContributeGoal,
  onDeleteGoal,
}: AnalyticsViewProps) {
  const currency = profile.currency
  const [newGoalOpen, setNewGoalOpen] = useState(false)
  const [goalName, setGoalName] = useState('')
  const [goalEmoji, setGoalEmoji] = useState('🎯')
  const [goalTarget, setGoalTarget] = useState('')
  const [abonoGoalId, setAbonoGoalId] = useState<string | null>(null)
  const [abonoAmount, setAbonoAmount] = useState('')

  const monthTx = transactions.filter((t) => t.occurred_on.startsWith(selectedMonth))
  const income = monthTx.filter((t) => t.type === 'income').reduce((a, b) => a + b.amount, 0)
  const expense = monthTx.filter((t) => t.type === 'expense').reduce((a, b) => a + b.amount, 0)
  const needs = monthTx
    .filter((t) => t.type === 'expense' && t.is_essential)
    .reduce((a, b) => a + b.amount, 0)
  const wants = monthTx
    .filter((t) => t.type === 'expense' && !t.is_essential)
    .reduce((a, b) => a + b.amount, 0)
  const saved = Math.max(0, income - expense)

  const base = income > 0 ? income : Math.max(expense, 1)
  const needsPct = Math.round((needs / base) * 100)
  const wantsPct = Math.round((wants / base) * 100)
  const savedPct = income > 0 ? Math.max(0, Math.round((saved / income) * 100)) : 0

  // Presupuesto mensual
  const budgetPct =
    profile.monthly_budget > 0 ? Math.min(100, Math.round((expense / profile.monthly_budget) * 100)) : 0
  const overBudget = profile.monthly_budget > 0 && expense > profile.monthly_budget

  // Tendencia últimos 6 meses
  const last6 = getRecentMonths(6).reverse()
  const monthlySeries = last6.map((ym) => {
    const txs = transactions.filter((t) => t.occurred_on.startsWith(ym))
    const inc = txs.filter((t) => t.type === 'income').reduce((a, b) => a + b.amount, 0)
    const exp = txs.filter((t) => t.type === 'expense').reduce((a, b) => a + b.amount, 0)
    return { ym, label: getMonthLabel(ym).slice(0, 3), inc, exp }
  })
  const maxSeriesVal = Math.max(1, ...monthlySeries.flatMap((m) => [m.inc, m.exp]))

  // Categorías con límite definido
  const limitedCategories = categories
    .filter((c) => c.type === 'expense' && c.monthly_limit > 0)
    .map((c) => {
      const spent = monthTx
        .filter((t) => t.type === 'expense' && t.category_id === c.id)
        .reduce((a, b) => a + b.amount, 0)
      return { ...c, spent, pct: Math.min(100, Math.round((spent / c.monthly_limit) * 100)) }
    })

  const handleAddGoal = async (e: React.FormEvent) => {
    e.preventDefault()
    const target = Number(goalTarget)
    if (!goalName.trim() || !target || target <= 0) return
    await onCreateGoal({ name: goalName.trim(), emoji: goalEmoji || '🎯', target_amount: target })
    setGoalName('')
    setGoalTarget('')
    setNewGoalOpen(false)
  }

  const handleAbono = async (goal: SavingsGoal) => {
    const add = Number(abonoAmount)
    if (!add || add <= 0) return
    await onContributeGoal(goal.id, goal.current_amount + add)
    setAbonoGoalId(null)
    setAbonoAmount('')
  }

  return (
    <div style={{ padding: '14px 20px 28px' }}>
      <header style={{ marginBottom: 18 }}>
        <div style={{ fontSize: 12, color: '#8A8A8E', textTransform: 'capitalize' }}>
          {getMonthLabel(selectedMonth)}
        </div>
        <h2 style={{ margin: '2px 0 0', fontSize: 24, fontWeight: 700, letterSpacing: '-0.02em' }}>
          Finanzas responsables
        </h2>
      </header>

      {/* Regla 50 / 30 / 20 */}
      <section
        style={{
          background: '#F7F7F8',
          borderRadius: 20,
          padding: 16,
          marginBottom: 16,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <span style={{ fontSize: 13, fontWeight: 600 }}>Regla 50 / 30 / 20</span>
          <span style={{ fontSize: 12, color: '#8A8A8E' }}>Sobre tus ingresos</span>
        </div>

        {/* Barra segmentada */}
        <div
          style={{
            height: 12,
            borderRadius: 999,
            background: '#E5E5EA',
            overflow: 'hidden',
            display: 'flex',
            marginBottom: 14,
          }}
        >
          <div style={{ width: `${Math.min(100, needsPct)}%`, background: '#0A3622' }} />
          <div style={{ width: `${Math.min(100, wantsPct)}%`, background: '#F59E0B' }} />
          <div style={{ width: `${Math.min(100, savedPct)}%`, background: '#00C46A' }} />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
          <div style={{ background: '#FFFFFF', borderRadius: 12, padding: '10px' }}>
            <div style={{ fontSize: 11, color: '#8A8A8E' }}>Necesidades (50%)</div>
            <div className="tabular" style={{ fontSize: 15, fontWeight: 700, marginTop: 2 }}>
              {needsPct}%
            </div>
            <div className="tabular" style={{ fontSize: 11, color: '#34C759' }}>
              {formatMoney(needs, currency)}
            </div>
          </div>
          <div style={{ background: '#FFFFFF', borderRadius: 12, padding: '10px' }}>
            <div style={{ fontSize: 11, color: '#8A8A8E' }}>Deseos (30%)</div>
            <div className="tabular" style={{ fontSize: 15, fontWeight: 700, marginTop: 2 }}>
              {wantsPct}%
            </div>
            <div className="tabular" style={{ fontSize: 11, color: '#FF9F0A' }}>
              {formatMoney(wants, currency)}
            </div>
          </div>
          <div style={{ background: '#FFFFFF', borderRadius: 12, padding: '10px' }}>
            <div style={{ fontSize: 11, color: '#8A8A8E' }}>Ahorro ({profile.savings_goal_pct}%)</div>
            <div className="tabular" style={{ fontSize: 15, fontWeight: 700, marginTop: 2 }}>
              {savedPct}%
            </div>
            <div className="tabular" style={{ fontSize: 11, color: '#007AFF' }}>
              {formatMoney(saved, currency)}
            </div>
          </div>
        </div>
      </section>

      {/* Presupuesto Global Mensual */}
      {profile.monthly_budget > 0 && (
        <section
          style={{
            background: overBudget ? '#FEECEB' : '#FFFFFF',
            border: '1px solid rgba(0,0,0,0.06)',
            borderRadius: 20,
            padding: 16,
            marginBottom: 16,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
            <span style={{ fontSize: 13, fontWeight: 600 }}>Tope de gasto mensual</span>
            <span className="tabular" style={{ fontSize: 13, fontWeight: 600, color: overBudget ? '#DC2626' : '#111111' }}>
              {budgetPct}%
            </span>
          </div>
          <div style={{ height: 8, borderRadius: 999, background: '#E5E5EA', overflow: 'hidden', marginBottom: 8 }}>
            <div
              style={{
                width: `${budgetPct}%`,
                height: '100%',
                background: overBudget ? '#EF4444' : budgetPct > 80 ? '#F59E0B' : '#111111',
                borderRadius: 999,
              }}
            />
          </div>
          <div className="tabular" style={{ fontSize: 12, color: '#6E6E73' }}>
            Gastado {formatMoney(expense, currency)} de {formatMoney(profile.monthly_budget, currency)}
          </div>
        </section>
      )}

      {/* Límites por categoría */}
      {limitedCategories.length > 0 && (
        <section style={{ marginBottom: 18 }}>
          <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.07em', color: '#8A8A8E', marginBottom: 10 }}>
            PRESUPUESTOS POR CATEGORÍA
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {limitedCategories.map((c) => {
              const exceeded = c.spent > c.monthly_limit
              return (
                <div
                  key={c.id}
                  style={{
                    background: '#FFFFFF',
                    border: '1px solid rgba(0,0,0,0.06)',
                    borderRadius: 16,
                    padding: '12px 14px',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <span style={{ fontSize: 14, fontWeight: 500 }}>
                      {c.emoji} {c.name}
                    </span>
                    <span className="tabular" style={{ fontSize: 13, color: exceeded ? '#DC2626' : '#555558' }}>
                      {formatMoney(c.spent, currency)} / {formatMoney(c.monthly_limit, currency)}
                    </span>
                  </div>
                  <div style={{ height: 6, borderRadius: 999, background: '#F0F0F2', overflow: 'hidden' }}>
                    <div
                      style={{
                        width: `${c.pct}%`,
                        height: '100%',
                        background: exceeded ? '#EF4444' : '#111111',
                        borderRadius: 999,
                      }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </section>
      )}

      {/* Tendencia últimos 6 meses */}
      <section
        style={{
          background: '#FFFFFF',
          border: '1px solid rgba(0,0,0,0.06)',
          borderRadius: 20,
          padding: 16,
          marginBottom: 18,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <span style={{ fontSize: 13, fontWeight: 600 }}>Últimos 6 meses</span>
          <div style={{ display: 'flex', gap: 10, fontSize: 11, color: '#8A8A8E' }}>
            <span>🟢 Ingresos</span>
            <span>🟡 Gastos</span>
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 8, alignItems: 'end', height: 90 }}>
          {monthlySeries.map((m) => (
            <div key={m.ym} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
              <div style={{ display: 'flex', alignItems: 'flex-end', gap: 3, height: 64 }}>
                <div
                  style={{
                    width: 8,
                    height: `${Math.max(4, Math.round((m.inc / maxSeriesVal) * 60))}px`,
                    background: '#34C759',
                    borderRadius: 4,
                  }}
                />
                <div
                  style={{
                    width: 8,
                    height: `${Math.max(4, Math.round((m.exp / maxSeriesVal) * 60))}px`,
                    background: '#F59E0B',
                    borderRadius: 4,
                  }}
                />
              </div>
              <span style={{ fontSize: 11, color: '#8A8A8E', textTransform: 'capitalize' }}>{m.label}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Metas de Ahorro */}
      <section>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <span style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.07em', color: '#8A8A8E' }}>
            METAS DE AHORRO
          </span>
          <button
            type="button"
            onClick={() => setNewGoalOpen((v) => !v)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              border: 'none',
              background: '#F2F2F4',
              borderRadius: 999,
              padding: '5px 10px',
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <Plus size={14} /> Nueva meta
          </button>
        </div>

        {newGoalOpen && (
          <form
            onSubmit={handleAddGoal}
            style={{
              background: '#F7F7F8',
              borderRadius: 16,
              padding: 12,
              marginBottom: 12,
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div style={{ display: 'grid', gridTemplateColumns: '52px 1fr', gap: 8 }}>
              <input
                type="text"
                value={goalEmoji}
                onChange={(e) => setGoalEmoji(e.target.value)}
                maxLength={2}
                style={{ border: '1px solid rgba(0,0,0,0.08)', borderRadius: 10, padding: 8, textAlign: 'center', fontSize: 18 }}
              />
              <input
                type="text"
                placeholder="Nombre de la meta (ej. Fondo emergencia)"
                value={goalName}
                onChange={(e) => setGoalName(e.target.value)}
                required
                style={{ border: '1px solid rgba(0,0,0,0.08)', borderRadius: 10, padding: '8px 10px', fontSize: 14 }}
              />
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                type="number"
                placeholder="Objetivo ($)"
                value={goalTarget}
                onChange={(e) => setGoalTarget(e.target.value)}
                required
                style={{ flex: 1, border: '1px solid rgba(0,0,0,0.08)', borderRadius: 10, padding: '8px 10px', fontSize: 14 }}
              />
              <button
                type="submit"
                style={{
                  border: 'none',
                  borderRadius: 10,
                  background: '#111111',
                  color: '#FFFFFF',
                  padding: '8px 14px',
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Crear
              </button>
            </div>
          </form>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {goals.map((g) => {
            const pct = Math.min(100, Math.round((g.current_amount / g.target_amount) * 100))
            return (
              <div
                key={g.id}
                style={{
                  background: '#FFFFFF',
                  border: '1px solid rgba(0,0,0,0.06)',
                  borderRadius: 18,
                  padding: 14,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <div style={{ fontSize: 15, fontWeight: 600 }}>
                    {g.emoji} {g.name}
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteGoal(g.id)}
                    style={{ border: 'none', background: 'transparent', color: '#AEAEB2', cursor: 'pointer' }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>

                <div style={{ height: 8, borderRadius: 999, background: '#EFF6F1', overflow: 'hidden', marginBottom: 8 }}>
                  <div style={{ width: `${pct}%`, height: '100%', background: '#00C46A', borderRadius: 999 }} />
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="tabular" style={{ fontSize: 12, color: '#6E6E73' }}>
                    {formatMoney(g.current_amount, currency)} / {formatMoney(g.target_amount, currency)} ({pct}%)
                  </span>

                  {abonoGoalId === g.id ? (
                    <div style={{ display: 'flex', gap: 6 }}>
                      <input
                        type="number"
                        placeholder="Abono"
                        value={abonoAmount}
                        onChange={(e) => setAbonoAmount(e.target.value)}
                        style={{ width: 88, border: '1px solid rgba(0,0,0,0.12)', borderRadius: 8, padding: '4px 8px', fontSize: 12 }}
                      />
                      <button
                        type="button"
                        onClick={() => handleAbono(g)}
                        style={{ border: 'none', borderRadius: 8, background: '#111111', color: '#fff', padding: '4px 10px', fontSize: 12, cursor: 'pointer' }}
                      >
                        OK
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setAbonoGoalId(g.id)}
                      style={{
                        border: 'none',
                        borderRadius: 999,
                        background: '#E6FAEF',
                        color: '#0A3622',
                        padding: '5px 10px',
                        fontSize: 12,
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      + Abonar
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}
