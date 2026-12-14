import { useState } from 'react'
import { X } from 'lucide-react'
import type { Category, Profile, Transaction, TransactionType } from '../types'
import { evaluateAdvisor } from '../lib/advisor'
import { todayISO } from '../lib/format'

interface AddTransactionSheetProps {
  profile: Profile
  categories: Category[]
  transactions: Transaction[]
  onClose: () => void
  onSubmit: (payload: {
    type: TransactionType
    amount: number
    category_id: string | null
    note: string
    occurred_on: string
    is_essential: boolean
  }) => Promise<void>
}

export function AddTransactionSheet({
  profile,
  categories,
  transactions,
  onClose,
  onSubmit,
}: AddTransactionSheetProps) {
  const [type, setType] = useState<TransactionType>('expense')
  const [amountStr, setAmountStr] = useState('')
  const [note, setNote] = useState('')
  const [occurredOn, setOccurredOn] = useState(todayISO())
  const [isEssential, setIsEssential] = useState(true)
  const [saving, setSaving] = useState(false)

  const visibleCategories = categories.filter((c) => c.type === type)
  const [selectedCatId, setSelectedCatId] = useState<string | null>(
    () => visibleCategories[0]?.id ?? null,
  )

  const handleTypeSwitch = (nextType: TransactionType) => {
    setType(nextType)
    const first = categories.find((c) => c.type === nextType)
    setSelectedCatId(first?.id ?? null)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const cleanNum = Number(amountStr.replace(/[^\d.]/g, ''))
    if (!cleanNum || cleanNum <= 0) return
    setSaving(true)
    try {
      await onSubmit({
        type,
        amount: cleanNum,
        category_id: selectedCatId,
        note: note.trim(),
        occurred_on: occurredOn,
        is_essential: type === 'income' ? true : isEssential,
      })
      onClose()
    } finally {
      setSaving(false)
    }
  }

  const numericAmount = Number(amountStr.replace(/[^\d.]/g, '')) || 0
  const livePreview =
    type === 'expense' && numericAmount > 0
      ? evaluateAdvisor({
          profile,
          categories,
          transactions,
          selectedMonth: occurredOn.slice(0, 7),
          cycle: profile.pay_cycle ?? 'monthly',
          extraExpenseAmount: numericAmount,
        })
      : null

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet-panel" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <h3 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>Nuevo movimiento</h3>
          <button
            type="button"
            onClick={onClose}
            style={{
              width: 32,
              height: 32,
              borderRadius: 999,
              border: 'none',
              background: '#F2F2F4',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          {/* Toggle Gasto / Ingreso */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 6,
              background: '#F2F2F4',
              padding: 4,
              borderRadius: 14,
              marginBottom: 18,
            }}
          >
            <button
              type="button"
              onClick={() => handleTypeSwitch('expense')}
              style={{
                border: 'none',
                borderRadius: 10,
                padding: '9px 0',
                fontSize: 14,
                fontWeight: 600,
                cursor: 'pointer',
                background: type === 'expense' ? '#FFFFFF' : 'transparent',
                color: type === 'expense' ? '#111111' : '#8A8A8E',
                boxShadow: type === 'expense' ? '0 2px 6px rgba(0,0,0,0.06)' : 'none',
              }}
            >
              💸 Gasto
            </button>
            <button
              type="button"
              onClick={() => handleTypeSwitch('income')}
              style={{
                border: 'none',
                borderRadius: 10,
                padding: '9px 0',
                fontSize: 14,
                fontWeight: 600,
                cursor: 'pointer',
                background: type === 'income' ? '#FFFFFF' : 'transparent',
                color: type === 'income' ? '#22C55E' : '#8A8A8E',
                boxShadow: type === 'income' ? '0 2px 6px rgba(0,0,0,0.06)' : 'none',
              }}
            >
              💵 Ingreso
            </button>
          </div>

          {/* Monto */}
          <div style={{ marginBottom: 18, textAlign: 'center' }}>
            <label style={{ display: 'block', fontSize: 12, color: '#8A8A8E', marginBottom: 4 }}>
              Monto
            </label>
            <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
              <span style={{ fontSize: 22, fontWeight: 600, color: '#8A8A8E' }}>$</span>
              <input
                type="number"
                inputMode="decimal"
                step="any"
                autoFocus
                required
                placeholder="0"
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                className="tabular"
                style={{
                  width: 190,
                  border: 'none',
                  outline: 'none',
                  fontSize: 36,
                  fontWeight: 700,
                  textAlign: 'center',
                  color: type === 'income' ? '#22C55E' : '#111111',
                  background: 'transparent',
                }}
              />
            </div>
          </div>

          {/* Alerta Semáforo en tiempo real al registrar gasto */}
          {livePreview && livePreview.effectiveBudget > 0 && (
            <div
              style={{
                marginBottom: 14,
                padding: '10px 12px',
                borderRadius: 12,
                background:
                  livePreview.light === 'red'
                    ? '#FEF2F2'
                    : livePreview.light === 'yellow'
                      ? '#FEF9EA'
                      : '#F1FBF3',
                border:
                  livePreview.light === 'red'
                    ? '1px solid rgba(239,68,68,0.22)'
                    : livePreview.light === 'yellow'
                      ? '1px solid rgba(245,158,11,0.25)'
                      : '1px solid rgba(34,197,94,0.2)',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                fontSize: 12.5,
                color: '#111111',
              }}
            >
              <span
                style={{
                  width: 9,
                  height: 9,
                  borderRadius: 999,
                  flexShrink: 0,
                  background:
                    livePreview.light === 'red'
                      ? '#EF4444'
                      : livePreview.light === 'yellow'
                        ? '#F59E0B'
                        : '#22C55E',
                }}
              />
              <div>
                <strong>{livePreview.headline}:</strong> {livePreview.subheadline}
              </div>
            </div>
          )}

          {/* Categorías */}
          <div style={{ marginBottom: 16 }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: '#8A8A8E', marginBottom: 8 }}>
              Categoría
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {visibleCategories.map((cat) => {
                const active = selectedCatId === cat.id
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCatId(cat.id)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      padding: '8px 12px',
                      borderRadius: 999,
                      border: active ? '1.5px solid #111111' : '1px solid rgba(0,0,0,0.06)',
                      background: active ? cat.color : '#F7F7F8',
                      fontSize: 13,
                      fontWeight: active ? 600 : 500,
                      color: '#111111',
                      cursor: 'pointer',
                    }}
                  >
                    <span>{cat.emoji}</span>
                    <span>{cat.name}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Clasificación responsable: Necesidad vs Deseo */}
          {type === 'expense' && (
            <div style={{ marginBottom: 16 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: '#8A8A8E', marginBottom: 8 }}>
                Finanzas responsables
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <button
                  type="button"
                  onClick={() => setIsEssential(true)}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 12,
                    border: isEssential ? '1.5px solid #111111' : '1px solid rgba(0,0,0,0.08)',
                    background: isEssential ? '#F2F5EA' : '#FFFFFF',
                    fontSize: 13,
                    fontWeight: 500,
                    cursor: 'pointer',
                  }}
                >
                  ✅ Necesidad (50%)
                </button>
                <button
                  type="button"
                  onClick={() => setIsEssential(false)}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 12,
                    border: !isEssential ? '1.5px solid #111111' : '1px solid rgba(0,0,0,0.08)',
                    background: !isEssential ? '#FAF0E6' : '#FFFFFF',
                    fontSize: 13,
                    fontWeight: 500,
                    cursor: 'pointer',
                  }}
                >
                  ✨ Deseo / Gusto (30%)
                </button>
              </div>
            </div>
          )}

          {/* Nota y Fecha */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 132px', gap: 10, marginBottom: 20 }}>
            <input
              type="text"
              placeholder="Nota (opcional)"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              style={{
                border: '1px solid rgba(0,0,0,0.08)',
                borderRadius: 12,
                padding: '11px 12px',
                fontSize: 14,
                outline: 'none',
              }}
            />
            <input
              type="date"
              value={occurredOn}
              onChange={(e) => setOccurredOn(e.target.value)}
              style={{
                border: '1px solid rgba(0,0,0,0.08)',
                borderRadius: 12,
                padding: '11px 10px',
                fontSize: 13,
                outline: 'none',
              }}
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            style={{
              width: '100%',
              padding: '14px',
              borderRadius: 16,
              border: 'none',
              background: '#0A3622',
              color: '#FFFFFF',
              fontSize: 15,
              fontWeight: 600,
              cursor: saving ? 'wait' : 'pointer',
              opacity: saving ? 0.7 : 1,
            }}
          >
            {saving ? 'Guardando...' : type === 'income' ? 'Guardar ingreso' : 'Guardar gasto'}
          </button>
        </form>
      </div>
    </div>
  )
}
