'use client'

import { getProfileTheme } from '@/lib/profileThemes'

/** Small 64×64 preview — used inside shop grid cards */
export function ThemePreviewMini({ name }: { name: string }) {
  const t = getProfileTheme(name)
  return (
    <div
      className={`w-full h-full relative overflow-hidden rounded-xl${t.animatedBgClass ? ` ${t.animatedBgClass}` : ''}`}
      style={t.animatedBgClass ? undefined : t.backgroundStyle}
    >
      {/* Mini card — z-[2] to stay above animated ::after layer */}
      <div
        className="absolute inset-[6px] rounded-lg border flex flex-col gap-1 p-1.5 z-[2]"
        style={{ backgroundColor: t.cardBg, borderColor: t.cardBorder }}
      >
        {/* Accent bar */}
        <div className="h-1.5 rounded-full w-3/4" style={{ backgroundColor: t.accentBg }} />
        {/* Text lines */}
        <div className="h-1 rounded-full w-full opacity-40" style={{ backgroundColor: t.accentBg }} />
        <div className="h-1 rounded-full w-1/2 opacity-25" style={{ backgroundColor: t.accentBg }} />
      </div>
      {/* Accent dot + inner dot bottom-left */}
      <div className="absolute bottom-1.5 left-1.5 flex gap-1 z-[2]">
        <div className="w-2.5 h-2.5 rounded-full ring-1 ring-white/10" style={{ backgroundColor: t.accentBg }} />
        <div className="w-2.5 h-2.5 rounded-full ring-1 ring-white/10" style={{ backgroundColor: t.innerBg }} />
      </div>
    </div>
  )
}

/** Full-width ~192px preview — used in shop modal image area */
export function ThemePreviewFull({ name }: { name: string }) {
  const t = getProfileTheme(name)
  return (
    <div
      className={`w-full h-48 relative overflow-hidden${t.animatedBgClass ? ` ${t.animatedBgClass}` : ''}`}
      style={t.animatedBgClass ? undefined : t.backgroundStyle}
    >
      {/* All preview UI sits above the animated ::after layer */}
      <div className="absolute inset-0 z-[2]">
        {/* Banner gradient strip */}
        <div className="absolute top-0 inset-x-0 h-[72px]" style={{ background: t.bannerGradient }} />

        {/* Theme name — centered at top, clear of the close button on the right */}
        <div
          className="absolute top-3 left-0 right-10 text-center text-sm font-bold tracking-wide drop-shadow px-4 truncate"
          style={{ color: t.badgeText }}
        >
          {name}
        </div>

        {/* Mock avatar */}
        <div
          className="absolute top-[40px] left-5 w-12 h-12 rounded-full flex items-center justify-center text-lg font-black text-white/80"
          style={{
            backgroundColor: t.innerBg,
            boxShadow: `0 0 0 3px ${t.avatarOutlineRing}, 0 0 0 5px ${t.avatarRingColor}`,
          }}
        >
          G
        </div>

        {/* Level badge */}
        <div
          className="absolute top-[82px] left-9 text-[9px] font-bold px-1.5 py-0.5 rounded-full"
          style={{ backgroundColor: t.badgeBg, color: t.badgeText }}
        >
          Lv. 12
        </div>

        {/* Mock username */}
        <div
          className="absolute top-[50px] left-20 text-sm font-bold drop-shadow"
          style={{ color: t.badgeText }}
        >
          Gracz
        </div>

        {/* Mock card */}
        <div
          className="absolute bottom-3 left-4 right-4 rounded-xl border p-3 space-y-1.5"
          style={{ backgroundColor: t.cardBg, borderColor: t.cardBorder }}
        >
          <div className="h-1.5 w-2/3 rounded-full" style={{ backgroundColor: t.accentBg, opacity: 0.85 }} />
          <div className="h-1.5 w-full rounded-full" style={{ backgroundColor: t.accentBg, opacity: 0.3 }} />
          <div className="h-1.5 w-1/2 rounded-full" style={{ backgroundColor: t.accentBg, opacity: 0.2 }} />
          <div
            className="mt-1 h-5 w-16 rounded-lg flex items-center justify-center"
            style={{ backgroundColor: t.accentBg }}
          >
            <span className="text-[8px] font-bold" style={{ color: t.accentText }}>
              Załóż
            </span>
          </div>
        </div>

        {/* Bottom color palette strip */}
        <div className="absolute bottom-0 right-3 flex gap-1 pb-1">
          {[t.accentBg, t.cardBg, t.innerBg, t.badgeBg].map((c, i) => (
            <div
              key={i}
              className="w-3 h-3 rounded-full ring-1 ring-white/15"
              style={{ backgroundColor: c }}
            />
          ))}
        </div>
      </div>
    </div>
  )
}
