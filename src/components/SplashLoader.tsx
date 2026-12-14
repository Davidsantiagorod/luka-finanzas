export function SplashLoader({ fadingOut = false }: { fadingOut?: boolean }) {
  const letters = ['L', 'U', 'K', 'A']

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 100,
        background: '#FFFFFF',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        opacity: fadingOut ? 0 : 1,
        transition: 'opacity 0.28s ease',
        pointerEvents: fadingOut ? 'none' : 'auto',
      }}
    >
      <div
        style={{
          position: 'relative',
          width: 164,
          height: 54,
          display: 'flex',
          alignItems: 'flex-end',
          paddingBottom: 4,
        }}
      >
        {/* Puntico verde que salta letra por letra y rebota al final */}
        <span className="luka-jump-dot" aria-hidden="true" />

        {/* Letras L U K A */}
        <div
          className="luka-wordmark"
          style={{
            display: 'flex',
            alignItems: 'baseline',
            fontSize: 44,
            lineHeight: 1,
          }}
        >
          {letters.map((char, idx) => (
            <span
              key={char}
              className={`luka-splash-letter luka-splash-letter-${idx}`}
              style={{
                width: 35,
                textAlign: 'center',
                display: 'inline-block',
              }}
            >
              {char}
            </span>
          ))}
        </div>
      </div>

      <span
        style={{
          marginTop: 14,
          fontSize: 12.5,
          fontWeight: 500,
          color: '#6B7C73',
          letterSpacing: '0.02em',
        }}
      >
        Tus finanzas en verde
      </span>
    </div>
  )
}
