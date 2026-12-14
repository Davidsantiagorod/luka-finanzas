import { useState } from 'react'
import { isSupabaseConfigured, supabase } from '../lib/supabase'

export function AuthScreen() {
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const handleSupabaseAuth = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!supabase) return
    setError(null)
    setNotice(null)
    setLoading(true)

    try {
      if (mode === 'login') {
        const { error: err } = await supabase.auth.signInWithPassword({ email, password })
        if (err) throw err
      } else {
        const { data, error: err } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: { display_name: displayName.trim() || email.split('@')[0] },
          },
        })
        if (err) throw err
        if (!data.session) {
          setNotice('Cuenta creada. Revisa tu correo para confirmar e iniciar sesión.')
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error de autenticación')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className="app-shell"
      style={{
        justifyContent: 'center',
        padding: '32px 24px',
        paddingBottom: '48px',
      }}
    >
      <div style={{ textAlign: 'center', marginBottom: 32 }}>
        <h1
          className="luka-wordmark"
          style={{
            margin: 0,
            fontSize: 40,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 3,
          }}
        >
          <span>LUKA</span>
          <span
            style={{
              width: 9,
              height: 9,
              borderRadius: 999,
              background: '#00C46A',
              display: 'inline-block',
              marginTop: 14,
            }}
          />
        </h1>
        <p style={{ margin: '8px 0 0', fontSize: 14, color: '#6B7C73' }}>
          Tus finanzas personales en verde y bajo control
        </p>
      </div>

      {isSupabaseConfigured ? (
        <form onSubmit={handleSupabaseAuth} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 6,
              background: '#F2F2F4',
              padding: 4,
              borderRadius: 14,
              marginBottom: 4,
            }}
          >
            <button
              type="button"
              onClick={() => setMode('login')}
              style={{
                border: 'none',
                borderRadius: 10,
                padding: '9px',
                fontSize: 14,
                fontWeight: 600,
                cursor: 'pointer',
                background: mode === 'login' ? '#FFFFFF' : 'transparent',
                color: mode === 'login' ? '#111111' : '#8A8A8E',
              }}
            >
              Iniciar sesión
            </button>
            <button
              type="button"
              onClick={() => setMode('signup')}
              style={{
                border: 'none',
                borderRadius: 10,
                padding: '9px',
                fontSize: 14,
                fontWeight: 600,
                cursor: 'pointer',
                background: mode === 'signup' ? '#FFFFFF' : 'transparent',
                color: mode === 'signup' ? '#111111' : '#8A8A8E',
              }}
            >
              Crear cuenta
            </button>
          </div>

          {mode === 'signup' && (
            <input
              type="text"
              placeholder="Tu nombre"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              required
              style={{ border: '1px solid rgba(0,0,0,0.1)', borderRadius: 14, padding: '13px 14px', fontSize: 15 }}
            />
          )}

          <input
            type="email"
            placeholder="Correo electrónico"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            style={{ border: '1px solid rgba(0,0,0,0.1)', borderRadius: 14, padding: '13px 14px', fontSize: 15 }}
          />
          <input
            type="password"
            placeholder="Contraseña (mín. 6 caracteres)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={6}
            style={{ border: '1px solid rgba(0,0,0,0.1)', borderRadius: 14, padding: '13px 14px', fontSize: 15 }}
          />

          {error && (
            <div style={{ background: '#FEECEB', color: '#DC2626', padding: '10px 12px', borderRadius: 12, fontSize: 13 }}>
              {error}
            </div>
          )}
          {notice && (
            <div style={{ background: '#EAF9ED', color: '#16A34A', padding: '10px 12px', borderRadius: 12, fontSize: 13 }}>
              {notice}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            style={{
              marginTop: 4,
              border: 'none',
              borderRadius: 16,
              background: '#0A3622',
              color: '#FFFFFF',
              padding: '14px',
              fontSize: 15,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {loading ? 'Conectando...' : mode === 'login' ? 'Entrar' : 'Registrarme'}
          </button>
        </form>
      ) : (
        <div
          style={{
            background: '#FEECEB',
            borderRadius: 20,
            padding: 18,
            fontSize: 13,
            color: '#DC2626',
            lineHeight: 1.5,
            textAlign: 'center',
          }}
        >
          Falta configurar las credenciales de Supabase en las variables de entorno.
        </div>
      )}
    </div>
  )
}
