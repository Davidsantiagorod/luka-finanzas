import { useState } from 'react'
import { Search, Trash2, X } from 'lucide-react'
import type { Category, CurrencyCode, Transaction } from '../types'
import { formatMoney, formatShortDate, getMonthLabel } from '../lib/format'

interface MovementsViewProps {
  categories: Category[]
  transactions: Transaction[]
  currency: CurrencyCode
  selectedMonth: string
  categoryFilter: string | null
  onClearCategoryFilter: () => void
  onDeleteTransaction: (id: string) => void
}

type FilterMode = 'all' | 'expense' | 'income' | 'essential' | 'want'

export function MovementsView({
  categories,
  transactions,
  currency,
  selectedMonth,
  categoryFilter,
  onClearCategoryFilter,
  onDeleteTransaction,
}: MovementsViewProps) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<FilterMode>('all')

  const monthTx = transactions.filter((t) => t.occurred_on.startsWith(selectedMonth))

  const filtered = monthTx.filter((tx) => {
    if (categoryFilter && tx.category_id !== categoryFilter) return false
    if (filter === 'expense' && tx.type !== 'expense') return false
    if (filter === 'income' && tx.type !== 'income') return false
    if (filter === 'essential' && (tx.type !== 'expense' || !tx.is_essential)) return false
    if (filter === 'want' && (tx.type !== 'expense' || tx.is_essential)) return false

    if (query.trim()) {
      const cat = categories.find((c) => c.id === tx.category_id)
      const haystack = `${tx.note} ${cat?.name ?? ''}`.toLowerCase()
      if (!haystack.includes(query.trim().toLowerCase())) return false
    }
    return true
  })

  const activeCategory = categoryFilter ? categories.find((c) => c.id === categoryFilter) : null

  return (
    <div style={{ padding: '14px 20px 24px' }}>
      <header style={{ marginBottom: 16 }}>
        <div style={{ fontSize: 12, color: '#8A8A8E', textTransform: 'capitalize' }}>
          {getMonthLabel(selectedMonth)}
        </div>
        <h2 style={{ margin: '2px 0 0', fontSize: 24, fontWeight: 700, letterSpacing: '-0.02em' }}>
          Movimientos
        </h2>
      </header>

      {/* Buscador */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          background: '#F2F2F4',
          borderRadius: 14,
          padding: '10px 12px',
          marginBottom: 12,
        }}
      >
        <Search size={16} color="#8A8A8E" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar por nota o categoría..."
          style={{
            flex: 1,
            border: 'none',
            background: 'transparent',
            outline: 'none',
            fontSize: 14,
            color: '#111111',
          }}
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            style={{ border: 'none', background: 'transparent', padding: 0, cursor: 'pointer', color: '#8A8A8E' }}
          >
            <X size={15} />
          </button>
        )}
      </div>

      {/* Filtro de categoría activo si vino desde Home */}
      {activeCategory && (
        <div style={{ marginBottom: 10 }}>
          <button
            type="button"
            onClick={onClearCategoryFilter}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              border: 'none',
              borderRadius: 999,
              background: activeCategory.color,
              padding: '6px 12px',
              fontSize: 13,
              fontWeight: 500,
              cursor: 'pointer',
            }}
          >
            <span>{activeCategory.emoji}</span>
            <span>{activeCategory.name}</span>
            <X size={14} />
          </button>
        </div>
      )}

      {/* Chips de filtro */}
      <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 10, marginBottom: 8 }}>
        {(
          [
            ['all', 'Todos'],
            ['expense', 'Gastos'],
            ['income', 'Ingresos'],
            ['essential', 'Necesidades'],
            ['want', 'Deseos'],
          ] as [FilterMode, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setFilter(id)}
            style={{
              border: 'none',
              borderRadius: 999,
              padding: '7px 13px',
              fontSize: 13,
              fontWeight: 500,
              whiteSpace: 'nowrap',
              cursor: 'pointer',
              background: filter === id ? '#0A3622' : '#EFF6F1',
              color: filter === id ? '#FFFFFF' : '#4A5D52',
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Lista */}
      {filtered.length === 0 ? (
        <div
          style={{
            background: '#F7F7F8',
            borderRadius: 16,
            padding: '28px 16px',
            textAlign: 'center',
            color: '#8A8A8E',
            fontSize: 14,
          }}
        >
          No hay movimientos que coincidan con este filtro.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {filtered.map((tx) => {
            const cat = categories.find((c) => c.id === tx.category_id)
            const isIncome = tx.type === 'income'
            return (
              <div
                key={tx.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '12px 14px',
                  borderRadius: 16,
                  background: '#F9F9FB',
                  border: '1px solid rgba(0,0,0,0.04)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                  <div
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 12,
                      background: cat?.color ?? (isIncome ? '#EAF9ED' : '#F2F2F4'),
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 19,
                      flexShrink: 0,
                    }}
                  >
                    {cat?.emoji ?? (isIncome ? '💵' : '💸')}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: 15,
                        fontWeight: 500,
                        color: '#111111',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {tx.note || cat?.name || (isIncome ? 'Ingreso' : 'Gasto')}
                    </div>
                    <div style={{ fontSize: 12, color: '#8A8A8E', marginTop: 2 }}>
                      {cat?.name ?? 'General'} · {formatShortDate(tx.occurred_on)}
                      {!isIncome && (
                        <span style={{ marginLeft: 6 }}>
                          · {tx.is_essential ? 'Esencial' : 'Deseo'}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
                  <span
                    className="tabular"
                    style={{
                      fontSize: 15,
                      fontWeight: 600,
                      color: isIncome ? '#22C55E' : '#111111',
                    }}
                  >
                    {isIncome ? `+${formatMoney(tx.amount, currency)}` : `-${formatMoney(tx.amount, currency)}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeleteTransaction(tx.id)}
                    aria-label="Eliminar movimiento"
                    style={{
                      border: 'none',
                      background: 'transparent',
                      color: '#AEAEB2',
                      cursor: 'pointer',
                      padding: 4,
                      display: 'flex',
                    }}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
