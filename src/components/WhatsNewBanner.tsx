import { Sparkles, X } from 'lucide-react'

export const WHATS_NEW_KEY = 'luka_whats_new_seen_v1_2'

interface WhatsNewBannerProps {
  onDismiss: () => void
  onTryCoach: () => void
}

export function WhatsNewBanner({ onDismiss, onTryCoach }: WhatsNewBannerProps) {
  return (
    <div
      className="sheet-backdrop"
      style={{ alignItems: 'center', padding: 20 }}
      onClick={onDismiss}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 380,
          background: '#FFFFFF',
          borderRadius: 26,
          padding: 22,
          boxShadow: '0 24px 60px rgba(10, 54, 34, 0.18)',
          animation: 'slideUp 0.24s cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              background: '#E6FAEF',
              color: '#059669',
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: '0.05em',
              padding: '5px 10px',
              borderRadius: 999,
            }}
          >
            <Sparkles size={13} /> NUEVA VERSIÓN · LUKA v1.2
          </span>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Cerrar novedades"
            style={{
              width: 30,
              height: 30,
              borderRadius: 999,
              border: 'none',
              background: '#EFF6F1',
              color: '#0A3622',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <X size={15} />
          </button>
        </div>

        <h3 style={{ margin: '0 0 6px', fontSize: 21, fontWeight: 700, color: '#0A3622', letterSpacing: '-0.02em' }}>
          Ahora somos LUKA
        </h3>
        <p style={{ margin: '0 0 16px', fontSize: 13.5, color: '#5B6D63', lineHeight: 1.45 }}>
          Estrenamos identidad en tonos verdes y nuevas herramientas para cuidar tu dinero:
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 18 }}>
          <div style={{ background: '#F4F8F5', borderRadius: 14, padding: '10px 12px' }}>
            <div style={{ fontSize: 13.5, fontWeight: 600, color: '#0D1F16', marginBottom: 2 }}>
              🚦 Semáforo Quincenal o Mensual
            </div>
            <div style={{ fontSize: 12.5, color: '#4A5D52', lineHeight: 1.4 }}>
              En la pestaña de velocímetro verás si vas en verde, amarillo o rojo frente a los días que faltan.
            </div>
          </div>

          <div style={{ background: '#F4F8F5', borderRadius: 14, padding: '10px 12px' }}>
            <div style={{ fontSize: 13.5, fontWeight: 600, color: '#0D1F16', marginBottom: 2 }}>
              📅 Tope diario y proyección
            </div>
            <div style={{ fontSize: 12.5, color: '#4A5D52', lineHeight: 1.4 }}>
              Calcula cuánto puedes gastar por día y te avisa si al ritmo actual quedarías alcanzado.
            </div>
          </div>

          <div style={{ background: '#F4F8F5', borderRadius: 14, padding: '10px 12px' }}>
            <div style={{ fontSize: 13.5, fontWeight: 600, color: '#0D1F16', marginBottom: 2 }}>
              ⚡ Alerta en vivo al anotar
            </div>
            <div style={{ fontSize: 12.5, color: '#4A5D52', lineHeight: 1.4 }}>
              Al escribir un nuevo gasto con <strong>+</strong>, ves al instante cómo cambia tu semáforo antes de guardarlo.
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            onClick={onTryCoach}
            style={{
              flex: 1,
              border: 'none',
              borderRadius: 14,
              background: '#0A3622',
              color: '#FFFFFF',
              padding: '13px',
              fontSize: 14,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Ver mi semáforo
          </button>
          <button
            type="button"
            onClick={onDismiss}
            style={{
              border: 'none',
              borderRadius: 14,
              background: '#EFF6F1',
              color: '#0A3622',
              padding: '13px 16px',
              fontSize: 14,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Listo
          </button>
        </div>
      </div>
    </div>
  )
}
