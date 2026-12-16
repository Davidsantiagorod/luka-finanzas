import { useEffect, useState } from 'react'
import { Bell, Download, LogOut, Smartphone, X } from 'lucide-react'
import type { Category, CurrencyCode, Profile, Transaction, TransactionType } from '../types'
import {
  enablePushNotifications,
  getPushPreferences,
  isPushSupported,
  sendTestPush,
  updatePushPreference,
  type PushPrefs,
} from '../lib/pushNotifications'

interface SettingsModalProps {
  profile: Profile
  categories: Category[]
  transactions: Transaction[]
  isLocalMode: boolean
  userEmail: string | null
  onClose: () => void
  onUpdateProfile: (patch: Partial<Profile>) => Promise<void>
  onCreateCategory: (payload: {
    name: string
    emoji: string
    type: TransactionType
    color: string
    monthly_limit: number
  }) => Promise<void>
  onUpdateCategoryLimit: (categoryId: string, limit: number) => Promise<void>
  onSignOut: () => Promise<void>
}

const PASTEL_PALETTE = ['#F9EBE4', '#EDF0F7', '#FBECEB', '#FAF0E6', '#F2F5EA', '#EEF4FA', '#F5EEF8', '#EAF9ED']

export function SettingsModal({
  profile,
  categories,
  transactions,
  isLocalMode,
  userEmail,
  onClose,
  onUpdateProfile,
  onCreateCategory,
  onUpdateCategoryLimit,
  onSignOut,
}: SettingsModalProps) {
  const [displayName, setDisplayName] = useState(profile.display_name)
  const [currency, setCurrency] = useState<CurrencyCode>(profile.currency)
  const [monthlyBudget, setMonthlyBudget] = useState(String(profile.monthly_budget || ''))
  const [savingsGoalPct, setSavingsGoalPct] = useState(String(profile.savings_goal_pct))
  const [savedNotice, setSavedNotice] = useState(false)

  // Nueva categoría
  const [catName, setCatName] = useState('')
  const [catEmoji, setCatEmoji] = useState('🛍️')
  const [catType, setCatType] = useState<TransactionType>('expense')
  const [catColor, setCatColor] = useState(PASTEL_PALETTE[0])

  // Notificaciones Push iPhone
  const [pushPrefs, setPushPrefs] = useState<PushPrefs>({
    subscribed: false,
    notify_traffic_light: true,
    notify_daily_summary: true,
    notify_cycle_close: true,
  })
  const [pushStatus, setPushStatus] = useState<string | null>(null)
  const [pushLoading, setPushLoading] = useState(false)

  useEffect(() => {
    if (!isLocalMode) {
      getPushPreferences(profile.id).then(setPushPrefs).catch(() => {})
    }
  }, [profile.id, isLocalMode])

  const handleEnablePush = async () => {
    setPushLoading(true)
    setPushStatus(null)
    try {
      const next = await enablePushNotifications(profile.id)
      setPushPrefs(next)
      setPushStatus('✓ Alertas activadas en este dispositivo')
    } catch (err) {
      setPushStatus(err instanceof Error ? err.message : 'No se pudieron activar las alertas')
    } finally {
      setPushLoading(false)
    }
  }

  const handleTogglePref = async (key: 'notify_traffic_light' | 'notify_daily_summary' | 'notify_cycle_close') => {
    const nextVal = !pushPrefs[key]
    setPushPrefs((prev) => ({ ...prev, [key]: nextVal }))
    await updatePushPreference(profile.id, { [key]: nextVal }).catch(() => {})
  }

  const handleTestPush = async () => {
    setPushLoading(true)
    setPushStatus(null)
    try {
      await sendTestPush()
      setPushStatus('✓ Notificación de prueba enviada')
    } catch {
      setPushStatus('Aún falta activar la Edge Function de notificaciones en Supabase')
    } finally {
      setPushLoading(false)
    }
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    await onUpdateProfile({
      display_name: displayName.trim() || 'Mi Cuenta',
      currency,
      monthly_budget: Number(monthlyBudget) || 0,
      savings_goal_pct: Math.min(90, Math.max(0, Number(savingsGoalPct) || 20)),
    })
    setSavedNotice(true)
    setTimeout(() => setSavedNotice(false), 1800)
  }

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!catName.trim()) return
    await onCreateCategory({
      name: catName.trim(),
      emoji: catEmoji || '💸',
      type: catType,
      color: catColor,
      monthly_limit: 0,
    })
    setCatName('')
  }

  const handleExportCSV = () => {
    const header = 'fecha,tipo,categoria,monto,esencial,nota\n'
    const rows = transactions
      .map((t) => {
        const cat = categories.find((c) => c.id === t.category_id)?.name ?? ''
        const noteSafe = `"${(t.note || '').replace(/"/g, '""')}"`
        return `${t.occurred_on},${t.type},${cat},${t.amount},${t.is_essential},${noteSafe}`
      })
      .join('\n')
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `luka-finanzas-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet-panel" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <h3 style={{ margin: 0, fontSize: 19, fontWeight: 700 }}>Configuración</h3>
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

        {/* Estado de cuenta */}
        <div
          style={{
            background: '#F7F7F8',
            borderRadius: 14,
            padding: '10px 12px',
            marginBottom: 16,
            fontSize: 13,
            color: '#555558',
          }}
        >
          {isLocalMode
            ? 'Modo local (sin Supabase). Los datos se guardan en este dispositivo.'
            : `Conectado en la nube como ${userEmail ?? profile.display_name}`}
        </div>

        {/* Perfil y Presupuesto */}
        <form onSubmit={handleSaveProfile} style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 20 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: '#8A8A8E' }}>PERFIL Y METAS</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 96px', gap: 8 }}>
            <input
              type="text"
              placeholder="Tu nombre"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              style={{ border: '1px solid rgba(0,0,0,0.08)', borderRadius: 12, padding: '10px 12px', fontSize: 14 }}
            />
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              style={{ border: '1px solid rgba(0,0,0,0.08)', borderRadius: 12, padding: '10px 8px', fontSize: 14, background: '#fff' }}
            >
              <option value="COP">COP $</option>
              <option value="USD">USD $</option>
              <option value="MXN">MXN $</option>
              <option value="EUR">EUR €</option>
            </select>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <div>
              <label style={{ display: 'block', fontSize: 11, color: '#8A8A8E', marginBottom: 4 }}>
                Tope gasto mensual
              </label>
              <input
                type="number"
                placeholder="Ej. 2500000"
                value={monthlyBudget}
                onChange={(e) => setMonthlyBudget(e.target.value)}
                style={{ width: '100%', border: '1px solid rgba(0,0,0,0.08)', borderRadius: 12, padding: '10px 12px', fontSize: 14 }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 11, color: '#8A8A8E', marginBottom: 4 }}>
                Meta de ahorro (%)
              </label>
              <input
                type="number"
                min={0}
                max={90}
                value={savingsGoalPct}
                onChange={(e) => setSavingsGoalPct(e.target.value)}
                style={{ width: '100%', border: '1px solid rgba(0,0,0,0.08)', borderRadius: 12, padding: '10px 12px', fontSize: 14 }}
              />
            </div>
          </div>

          <button
            type="submit"
            style={{
              border: 'none',
              borderRadius: 14,
              background: '#0A3622',
              color: '#FFFFFF',
              padding: '12px',
              fontSize: 14,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {savedNotice ? '✓ Guardado' : 'Guardar configuración'}
          </button>
        </form>

        {/* Nueva categoría */}
        <form onSubmit={handleAddCategory} style={{ marginBottom: 20 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: '#8A8A8E', marginBottom: 8 }}>
            AGREGAR CATEGORÍA
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '52px 1fr 98px', gap: 8, marginBottom: 8 }}>
            <input
              type="text"
              maxLength={2}
              value={catEmoji}
              onChange={(e) => setCatEmoji(e.target.value)}
              style={{ border: '1px solid rgba(0,0,0,0.08)', borderRadius: 12, padding: 8, textAlign: 'center', fontSize: 18 }}
            />
            <input
              type="text"
              placeholder="Ej. Salud, Mascotas..."
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              style={{ border: '1px solid rgba(0,0,0,0.08)', borderRadius: 12, padding: '8px 10px', fontSize: 14 }}
            />
            <select
              value={catType}
              onChange={(e) => setCatType(e.target.value as TransactionType)}
              style={{ border: '1px solid rgba(0,0,0,0.08)', borderRadius: 12, padding: '8px', fontSize: 13, background: '#fff' }}
            >
              <option value="expense">Gasto</option>
              <option value="income">Ingreso</option>
            </select>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <div style={{ display: 'flex', gap: 6 }}>
              {PASTEL_PALETTE.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setCatColor(color)}
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: 999,
                    background: color,
                    border: catColor === color ? '2px solid #111111' : '1px solid rgba(0,0,0,0.1)',
                    cursor: 'pointer',
                  }}
                />
              ))}
            </div>
            <button
              type="submit"
              style={{
                border: 'none',
                borderRadius: 12,
                background: '#F2F2F4',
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

        {/* Límites por categoría */}
        <div style={{ marginBottom: 20 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: '#8A8A8E', marginBottom: 8 }}>
            TOPES POR CATEGORÍA (OPCIONAL)
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 160, overflowY: 'auto' }}>
            {categories
              .filter((c) => c.type === 'expense')
              .map((cat) => (
                <div
                  key={cat.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    padding: '6px 10px',
                    borderRadius: 12,
                    background: '#F9F9FB',
                  }}
                >
                  <span style={{ fontSize: 13 }}>
                    {cat.emoji} {cat.name}
                  </span>
                  <input
                    type="number"
                    defaultValue={cat.monthly_limit || ''}
                    placeholder="Sin tope"
                    onBlur={(e) => onUpdateCategoryLimit(cat.id, Number(e.target.value) || 0)}
                    style={{
                      width: 110,
                      border: '1px solid rgba(0,0,0,0.08)',
                      borderRadius: 8,
                      padding: '5px 8px',
                      fontSize: 12,
                      textAlign: 'right',
                    }}
                  />
                </div>
              ))}
          </div>
        </div>

        {/* Notificaciones Push iPhone */}
        <div style={{ marginBottom: 20 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: '#8A8A8E', marginBottom: 8 }}>
            ALERTAS EN IPHONE (NO INVASIVAS)
          </div>

          {!isPushSupported() ? (
            <div style={{ background: '#F4F8F5', borderRadius: 14, padding: 12, fontSize: 12, color: '#4A5D52' }}>
              Para activar alertas en iPhone, abre <strong>LUKA</strong> desde el ícono instalado en tu pantalla de inicio (iOS 16.4+).
            </div>
          ) : !pushPrefs.subscribed ? (
            <button
              type="button"
              onClick={handleEnablePush}
              disabled={pushLoading}
              style={{
                width: '100%',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                border: 'none',
                borderRadius: 14,
                background: '#E6FAEF',
                color: '#0A3622',
                padding: '12px',
                fontSize: 13.5,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <Bell size={16} /> {pushLoading ? 'Activando...' : 'Activar notificaciones en este iPhone'}
            </button>
          ) : (
            <div style={{ background: '#F4F8F5', borderRadius: 14, padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
              {(
                [
                  ['notify_traffic_light', '🚦 Solo si pasas a Amarillo o Rojo'],
                  ['notify_daily_summary', '☀️ Resumen suave en la mañana'],
                  ['notify_cycle_close', '🛡️ Recordatorio de cierre de quincena'],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    fontSize: 13,
                    color: '#0D1F16',
                    cursor: 'pointer',
                  }}
                >
                  <span>{label}</span>
                  <input
                    type="checkbox"
                    checked={pushPrefs[key]}
                    onChange={() => handleTogglePref(key)}
                    style={{ width: 18, height: 18, accentColor: '#0A3622' }}
                  />
                </label>
              ))}

              <button
                type="button"
                onClick={handleTestPush}
                disabled={pushLoading}
                style={{
                  marginTop: 4,
                  border: '1px solid rgba(10,54,34,0.14)',
                  borderRadius: 10,
                  background: '#FFFFFF',
                  color: '#0A3622',
                  padding: '8px',
                  fontSize: 12.5,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {pushLoading ? 'Enviando...' : 'Enviar notificación de prueba'}
              </button>
            </div>
          )}

          {pushStatus && (
            <div style={{ fontSize: 12, color: '#059669', marginTop: 6, paddingLeft: 2 }}>{pushStatus}</div>
          )}
        </div>

        {/* Guía rápida iPhone */}
        <div
          style={{
            background: '#E6FAEF',
            borderRadius: 14,
            padding: 12,
            marginBottom: 16,
            fontSize: 12,
            color: '#0A3622',
            display: 'flex',
            gap: 10,
            alignItems: 'flex-start',
          }}
        >
          <Smartphone size={18} style={{ flexShrink: 0, marginTop: 1 }} />
          <div>
            <strong>Instalar en iPhone:</strong> abre esta URL en <strong>Safari</strong>, toca el botón{' '}
            <strong>Compartir</strong> y elige <strong>&ldquo;Agregar a inicio&rdquo;</strong>.
          </div>
        </div>

        {/* Acciones finales */}
        <div style={{ display: 'flex', gap: 10 }}>
          <button
            type="button"
            onClick={handleExportCSV}
            style={{
              flex: 1,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              border: '1px solid rgba(0,0,0,0.1)',
              borderRadius: 14,
              background: '#FFFFFF',
              padding: '11px',
              fontSize: 13,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <Download size={15} /> Exportar CSV
          </button>
          <button
            type="button"
            onClick={onSignOut}
            style={{
              flex: 1,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              border: 'none',
              borderRadius: 14,
              background: '#FEECEB',
              color: '#DC2626',
              padding: '11px',
              fontSize: 13,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <LogOut size={15} /> Cerrar sesión
          </button>
        </div>
      </div>
    </div>
  )
}
