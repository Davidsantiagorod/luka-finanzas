import { useState } from 'react'
import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from 'lucide-react'
import type { Category, PayCycle, Profile, Transaction } from '../types'
import { evaluateAdvisor, type TrafficLight } from '../lib/advisor'
import { formatMoney, getMonthLabel } from '../lib/format'

interface CoachViewProps {
  profile: Profile
  categories: Category[]
  transactions: Transaction[]
  selectedMonth: string
  onChangePayCycle: (cycle: PayCycle) => Promise<void>
  onOpenSettings: () => void
}

const LIGHT_STYLES: Record<
  TrafficLight,
  { bg: string; border: string; accent: string; badge: string; label: string }
> = {
  green: {
    bg: '#F1FBF3',
    border: 'rgba(34, 197, 94, 0.22)',
    accent: '#16A34A',
    badge: '#DCFCE7',
    label: 'Saludable',
  },
  yellow: {
    bg: '#FEF9EA',
    border: 'rgba(245, 158, 11, 0.28)',
    accent: '#D97706',
    badge: '#FEF3C7',
    label: 'Precaución',
  },
  red: {
    bg: '#FEF2F2',
    border: 'rgba(239, 68, 68, 0.26)',
    accent: '#DC2626',
    badge: '#FEE2E2',
    label: 'Alerta',
  },
}

export function CoachView({
  profile,
  categories,
  transactions,
  selectedMonth,
  onChangePayCycle,
  onOpenSettings,
}: CoachViewProps) {
  const cycle: PayCycle = profile.pay_cycle ?? 'monthly'
  const currentDay = new Date().getDate()
  const [half, setHalf] = useState<1 | 2>(currentDay >= 15 ? 2 : 1)

  const report = evaluateAdvisor({
    profile,
    categories,
    transactions,
    selectedMonth,
    cycle,
    biweeklyHalf: cycle === 'biweekly' ? half : undefined,
  })

  const currency = profile.currency
  const style = LIGHT_STYLES[report.light]
  const barWidth = Math.min(100, Math.max(0, report.spentPct))

  return (
    <div style={{ padding: '14px 20px 28px' }}>
      <header
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          marginBottom: 16,
        }}
      >
        <div>
          <div style={{ fontSize: 12, color: '#8A8A8E', textTransform: 'capitalize' }}>
            {getMonthLabel(selectedMonth)} · {report.periodLabel}
          </div>
          <h2 style={{ margin: '2px 0 0', fontSize: 24, fontWeight: 700, letterSpacing: '-0.02em' }}>
            Semáforo y guía
          </h2>
        </div>
      </header>

      {/* Selector Mensual / Quincenal */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 6,
          background: '#F2F2F4',
          padding: 4,
          borderRadius: 14,
          marginBottom: cycle === 'biweekly' ? 8 : 16,
        }}
      >
        <button
          type="button"
          onClick={() => onChangePayCycle('biweekly')}
          style={{
            border: 'none',
            borderRadius: 10,
            padding: '9px',
            fontSize: 13,
            fontWeight: 600,
            cursor: 'pointer',
            background: cycle === 'biweekly' ? '#FFFFFF' : 'transparent',
            color: cycle === 'biweekly' ? '#111111' : '#8A8A8E',
            boxShadow: cycle === 'biweekly' ? '0 2px 6px rgba(0,0,0,0.06)' : 'none',
          }}
        >
          Quincenal
        </button>
        <button
          type="button"
          onClick={() => onChangePayCycle('monthly')}
          style={{
            border: 'none',
            borderRadius: 10,
            padding: '9px',
            fontSize: 13,
            fontWeight: 600,
            cursor: 'pointer',
            background: cycle === 'monthly' ? '#FFFFFF' : 'transparent',
            color: cycle === 'monthly' ? '#111111' : '#8A8A8E',
            boxShadow: cycle === 'monthly' ? '0 2px 6px rgba(0,0,0,0.06)' : 'none',
          }}
        >
          Mensual
        </button>
      </div>

      {cycle === 'biweekly' && (
        <div style={{ display: 'flex', gap: 6, marginBottom: 16 }}>
          <button
            type="button"
            onClick={() => setHalf(1)}
            style={{
              flex: 1,
              border: 'none',
              borderRadius: 999,
              padding: '7px 10px',
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
              background: half === 1 ? '#0A3622' : '#EFF6F1',
              color: half === 1 ? '#FFFFFF' : '#4A5D52',
            }}
          >
            1.ª Quincena (1–14)
          </button>
          <button
            type="button"
            onClick={() => setHalf(2)}
            style={{
              flex: 1,
              border: 'none',
              borderRadius: 999,
              padding: '7px 10px',
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
              background: half === 2 ? '#0A3622' : '#EFF6F1',
              color: half === 2 ? '#FFFFFF' : '#4A5D52',
            }}
          >
            2.ª Quincena (15–fin)
          </button>
        </div>
      )}

      {/* Tarjeta Hero Semáforo */}
      <section
        style={{
          background: style.bg,
          border: `1px solid ${style.border}`,
          borderRadius: 22,
          padding: 18,
          marginBottom: 14,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          {/* Semáforo de 3 luces */}
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              background: '#1C1C1E',
              padding: '7px 12px',
              borderRadius: 999,
            }}
          >
            <span
              style={{
                width: 12,
                height: 12,
                borderRadius: 999,
                background: report.light === 'red' ? '#EF4444' : '#4B2323',
                boxShadow: report.light === 'red' ? '0 0 10px #EF4444' : 'none',
              }}
            />
            <span
              style={{
                width: 12,
                height: 12,
                borderRadius: 999,
                background: report.light === 'yellow' ? '#F59E0B' : '#4A3A1E',
                boxShadow: report.light === 'yellow' ? '0 0 10px #F59E0B' : 'none',
              }}
            />
            <span
              style={{
                width: 12,
                height: 12,
                borderRadius: 999,
                background: report.light === 'green' ? '#22C55E' : '#1E3A28',
                boxShadow: report.light === 'green' ? '0 0 10px #22C55E' : 'none',
              }}
            />
          </div>

          <span
            style={{
              fontSize: 12,
              fontWeight: 700,
              color: style.accent,
              background: style.badge,
              padding: '5px 10px',
              borderRadius: 999,
            }}
          >
            {style.label}
          </span>
        </div>

        <div style={{ fontSize: 19, fontWeight: 700, color: '#111111', marginBottom: 4 }}>
          {report.headline}
        </div>
        <div style={{ fontSize: 13.5, color: '#4A4A4F', lineHeight: 1.45, marginBottom: 16 }}>
          {report.subheadline}
        </div>

        {/* Barra de consumo vs marca de tiempo transcurrido */}
        {report.effectiveBudget > 0 ? (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#555558', marginBottom: 6 }}>
              <span className="tabular">Gastado: {report.spentPct}%</span>
              <span className="tabular">Tiempo del periodo: {report.timePct}%</span>
            </div>
            <div
              style={{
                position: 'relative',
                height: 10,
                borderRadius: 999,
                background: 'rgba(0,0,0,0.08)',
                overflow: 'visible',
              }}
            >
              <div
                style={{
                  width: `${barWidth}%`,
                  height: '100%',
                  borderRadius: 999,
                  background: style.accent,
                  transition: 'width 0.3s ease',
                }}
              />
              {/* Marcador de día actual */}
              <div
                title={`Hoy (${report.timePct}% del periodo)`}
                style={{
                  position: 'absolute',
                  left: `${Math.min(98, Math.max(2, report.timePct))}%`,
                  top: -3,
                  bottom: -3,
                  width: 3,
                  borderRadius: 999,
                  background: '#111111',
                }}
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#8A8A8E', marginTop: 6 }}>
              <span className="tabular">{formatMoney(report.periodExpense, currency)}</span>
              <span className="tabular">Tope: {formatMoney(report.effectiveBudget, currency)}</span>
            </div>

            {report.budgetSource === 'income' && report.savingsTargetAmount > 0 && (
              <div
                className="tabular"
                style={{
                  marginTop: 10,
                  padding: '8px 10px',
                  borderRadius: 12,
                  background: 'rgba(255,255,255,0.72)',
                  fontSize: 11.5,
                  color: '#3B4C42',
                  display: 'flex',
                  justifyContent: 'space-between',
                }}
              >
                <span>Ahorro reservado ({profile.savings_goal_pct}%):</span>
                <strong>{formatMoney(report.savingsTargetAmount, currency)}</strong>
              </div>
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={onOpenSettings}
            style={{
              border: 'none',
              borderRadius: 12,
              background: '#111111',
              color: '#FFFFFF',
              padding: '10px 14px',
              fontSize: 13,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Definir tope mensual en Configuración
          </button>
        )}
      </section>

      {/* Métricas de Ritmo Diario */}
      <section style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 18 }}>
        <div
          style={{
            background: '#FFFFFF',
            border: '1px solid rgba(0,0,0,0.06)',
            borderRadius: 18,
            padding: 14,
          }}
        >
          <div style={{ fontSize: 11, color: '#8A8A8E', marginBottom: 4 }}>Puedes gastar / día</div>
          <div className="tabular" style={{ fontSize: 20, fontWeight: 700, color: '#111111' }}>
            {formatMoney(report.dailyAllowance, currency)}
          </div>
          <div style={{ fontSize: 11, color: '#8A8A8E', marginTop: 2 }}>
            Quedan {report.remainingDays} días
          </div>
        </div>

        <div
          style={{
            background: '#FFFFFF',
            border: '1px solid rgba(0,0,0,0.06)',
            borderRadius: 18,
            padding: 14,
          }}
        >
          <div style={{ fontSize: 11, color: '#8A8A8E', marginBottom: 4 }}>Ritmo de Ocio / día</div>
          <div
            className="tabular"
            style={{
              fontSize: 20,
              fontWeight: 700,
              color:
                report.effectiveBudget > 0 && report.projectedEndSpend > report.effectiveBudget
                  ? '#DC2626'
                  : '#111111',
            }}
          >
            {formatMoney(report.currentDailyPace, currency)}
          </div>
          <div className="tabular" style={{ fontSize: 11, color: '#8A8A8E', marginTop: 2 }}>
            Cierre est.: {formatMoney(report.projectedEndSpend, currency)}
          </div>
        </div>
      </section>

      {/* Desglose Necesidades vs Ocio */}
      <section
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 10,
          marginBottom: 18,
        }}
      >
        <div
          style={{
            background: '#F4F8F5',
            borderRadius: 14,
            padding: '10px 12px',
          }}
        >
          <div style={{ fontSize: 11, color: '#5B6D63' }}>✅ Necesidades (fijos)</div>
          <div className="tabular" style={{ fontSize: 15, fontWeight: 700, color: '#0A3622', marginTop: 2 }}>
            {formatMoney(report.essentialExpense, currency)}
          </div>
        </div>
        <div
          style={{
            background: '#FEF9EA',
            borderRadius: 14,
            padding: '10px 12px',
          }}
        >
          <div style={{ fontSize: 11, color: '#8A6A1C' }}>✨ Ocio / Deseos</div>
          <div className="tabular" style={{ fontSize: 15, fontWeight: 700, color: '#92400E', marginTop: 2 }}>
            {formatMoney(report.wantsExpense, currency)}
          </div>
        </div>
      </section>

      {/* Recomendaciones */}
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
          RECOMENDACIONES PARA TI
        </div>

        {report.recommendations.length === 0 ? (
          <div
            style={{
              background: '#F7F7F8',
              borderRadius: 16,
              padding: 18,
              fontSize: 13,
              color: '#8A8A8E',
              textAlign: 'center',
            }}
          >
            Registra tus ingresos y gastos del periodo para recibir recomendaciones personalizadas.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {report.recommendations.map((rec) => {
              const Icon =
                rec.tone === 'red'
                  ? ShieldAlert
                  : rec.tone === 'yellow'
                    ? AlertTriangle
                    : rec.tone === 'green'
                      ? CheckCircle2
                      : Info
              const iconColor =
                rec.tone === 'red'
                  ? '#DC2626'
                  : rec.tone === 'yellow'
                    ? '#D97706'
                    : rec.tone === 'green'
                      ? '#16A34A'
                      : '#007AFF'

              return (
                <div
                  key={rec.id}
                  style={{
                    display: 'flex',
                    gap: 12,
                    alignItems: 'flex-start',
                    background: '#F9F9FB',
                    border: '1px solid rgba(0,0,0,0.05)',
                    borderRadius: 18,
                    padding: 14,
                  }}
                >
                  <Icon size={20} color={iconColor} style={{ flexShrink: 0, marginTop: 1 }} />
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 600, color: '#111111', marginBottom: 3 }}>
                      {rec.title}
                    </div>
                    <div style={{ fontSize: 13, color: '#555558', lineHeight: 1.45 }}>
                      {rec.detail}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
