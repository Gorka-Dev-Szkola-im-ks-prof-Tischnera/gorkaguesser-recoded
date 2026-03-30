'use client'

interface TitleBadgeProps {
  name: string
  effect?: string | null
  size?: 'sm' | 'md'
}

const BASE = 'inline-flex items-center font-bold rounded-md select-none relative overflow-hidden'
const SIZE = { sm: 'text-[10px] px-1.5 py-0.5', md: 'text-xs px-2 py-0.5' }

export default function TitleBadge({ name, effect, size = 'sm' }: TitleBadgeProps) {
  const sz = SIZE[size]

  if (!effect) {
    return (
      <span className={`${BASE} ${sz} bg-violet-600 text-white`}>
        {name}
      </span>
    )
  }

  if (effect === 'glow') {
    return (
      <>
        <style>{`
          @keyframes glowPulse {
            0%, 100% { box-shadow: 0 0 6px 1px #a78bfa, 0 0 2px #a78bfa; }
            50% { box-shadow: 0 0 14px 4px #a78bfa, 0 0 6px #c4b5fd; }
          }
        `}</style>
        <span
          className={`${BASE} ${sz} bg-violet-700 text-white`}
          style={{ animation: 'glowPulse 2s ease-in-out infinite' }}
        >
          {name}
        </span>
      </>
    )
  }

  if (effect === 'shiny') {
    return (
      <>
        <style>{`
          @keyframes shinySweep {
            0% { background-position: -200% center; }
            100% { background-position: 200% center; }
          }
        `}</style>
        <span
          className={`${BASE} ${sz} text-white`}
          style={{
            background: 'linear-gradient(90deg, #7c3aed 35%, #c4b5fd 50%, #7c3aed 65%)',
            backgroundSize: '200% auto',
            animation: 'shinySweep 2.5s linear infinite',
          }}
        >
          {name}
        </span>
      </>
    )
  }

  if (effect === 'rainbow') {
    return (
      <>
        <style>{`
          @keyframes rainbowShift {
            0% { background-position: 0% 50%; }
            50% { background-position: 100% 50%; }
            100% { background-position: 0% 50%; }
          }
        `}</style>
        <span
          className={`${BASE} ${sz} text-white`}
          style={{
            background: 'linear-gradient(90deg, #f87171, #fb923c, #facc15, #4ade80, #38bdf8, #a78bfa, #f472b6, #f87171)',
            backgroundSize: '300% 300%',
            animation: 'rainbowShift 3s linear infinite',
          }}
        >
          {name}
        </span>
      </>
    )
  }

  if (effect === 'particles') {
    const dots = [
      { top: '-4px', left: '20%', delay: '0s', dur: '1.4s' },
      { top: '-4px', right: '20%', delay: '0.3s', dur: '1.6s' },
      { bottom: '-4px', left: '30%', delay: '0.6s', dur: '1.5s' },
      { bottom: '-4px', right: '30%', delay: '0.9s', dur: '1.3s' },
    ]
    return (
      <>
        <style>{`
          @keyframes sparkle {
            0%, 100% { opacity: 0.2; transform: scale(0.6); }
            50% { opacity: 1; transform: scale(1.4); }
          }
        `}</style>
        <span className={`${BASE} ${sz} bg-violet-700 text-white`} style={{ overflow: 'visible' }}>
          {dots.map((d, i) => (
            <span
              key={i}
              className="absolute rounded-full pointer-events-none"
              style={{
                width: 5,
                height: 5,
                background: '#c4b5fd',
                boxShadow: '0 0 4px 1px #a78bfa',
                animation: `sparkle ${d.dur} ${d.delay} ease-in-out infinite`,
                ...d,
              }}
            />
          ))}
          {name}
        </span>
      </>
    )
  }

  // Fallback
  return (
    <span className={`${BASE} ${sz} bg-violet-600 text-white`}>
      {name}
    </span>
  )
}
