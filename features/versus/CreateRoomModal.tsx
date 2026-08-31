'use client'

import { useState } from 'react'
import { MODIFIERS, type ModifierKey } from '@/lib/gameSettings'
import { GGModal } from '@/components/gg'
import { PINK, PINK_TEXT_SHADOW, PURPLE, SLIDER_CSS, SOLID_BTN, pickClass } from '@/features/versus/versusTheme'
import { GAMEMODE_META, ModIcon, RESTRICTION_META } from '@/features/versus/versusMeta'
import { SettingSlider } from '@/features/versus/SettingSlider'

/* eslint-disable @next/next/no-img-element -- the design's flat icon art is
   served straight from /public at fixed sizes; the optimiser would add a
   request per glyph for no benefit. Matches components/gg. */

// ── Create Room Modal ─────────────────────────────────────────────────────────

interface CreateRoomModalProps {
  onClose: () => void
  onCreate: (opts: { name: string; maxPlayers: number; isPrivate: boolean; gamemode: string; restriction: string; rounds: number; timePerRound: number; modifiers: ModifierKey[]; guessStress: boolean; guessStressPercent: number }) => void
  submitLabel?: string
  title?: string
}

export function CreateRoomModal({ onClose, onCreate, submitLabel = 'Stwórz pokój', title = 'Stwórz pokój' }: CreateRoomModalProps) {
  const [name, setName] = useState('')
  const [maxPlayers, setMaxPlayers] = useState(10)
  // TODO: re-enable ad-gated slot unlock when rewarded ads are live
  // const [slotUnlocked, setSlotUnlocked] = useState(false)
  // const [showSlotAdModal, setShowSlotAdModal] = useState(false)
  const [isPrivate, setIsPrivate] = useState(false)
  const [gamemode, setGamemode] = useState<keyof typeof GAMEMODE_META>('standard')
  const [restriction, setRestriction] = useState<keyof typeof RESTRICTION_META>('none')
  const [rounds, setRounds] = useState(5)
  const [time, setTime] = useState(60)
  const [modifiers, setModifiers] = useState<ModifierKey[]>([])
  const [guessStress, setGuessStress] = useState(false)
  const [guessStressPercent, setGuessStressPercent] = useState(25)

  function toggleModifier(key: ModifierKey) {
    setModifiers((prev) => prev.includes(key) ? prev.filter((m) => m !== key) : [...prev, key])
  }

  return (
    <GGModal
      title={title}
      onClose={onClose}
      width={560}
      footer={
        <>
          <button
            onClick={onClose}
            className="cursor-pointer border-0 border-b-[3px] border-dashed border-[var(--gg-rule)] bg-transparent px-1 py-2 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)] transition-colors hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
          >
            Anuluj
          </button>
          <button
            onClick={() => onCreate({ name: name || 'Pokój', maxPlayers, isPrivate, gamemode, restriction, rounds, timePerRound: time, modifiers, guessStress, guessStressPercent })}
            className={`${SOLID_BTN} -rotate-1 px-7 py-3 text-[17px] tracking-[1.5px]`}
            style={PINK_TEXT_SHADOW}
          >
            {submitLabel}
          </button>
        </>
      }
    >
      <style>{SLIDER_CSS}</style>
      <div className="flex flex-col gap-5 p-5">
          {/* Room name */}
          <div>
            <span className="gg-meta mb-2 block">Nazwa pokoju</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={32}
              aria-label="Nazwa pokoju"
              placeholder="Górka ze znajomymi"
              className="w-full border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] px-3.5 py-2.5 font-ui text-[15px] font-bold text-[var(--gg-ink)] outline-none transition-colors duration-150 placeholder:text-[var(--gg-meta)] focus:border-solid focus:border-[var(--gg-pink)]"
            />
          </div>

          {/* Max players slider */}
          <SettingSlider
            label="Gracze"
            min={2}
            max={10}
            value={maxPlayers}
            onChange={setMaxPlayers}
            format={(v) => `${v} graczy`}
          />
          {/* TODO: ad-gated slot unlock — re-enable when rewarded ads are live
          {!slotUnlocked ? (
            <button
              type="button"
              onClick={() => setShowSlotAdModal(true)}
              className="w-full flex items-center gap-2.5 p-3 rounded-xl transition-colors text-sm"
              style={{ background: 'rgba(251,191,36,0.06)', border: '1px solid rgba(251,191,36,0.25)', color: '#fbbf24' }}
            >
              <PlayCircle className="h-4 w-4 shrink-0" />
              <span className="font-medium">Odblokuj do 10 graczy — obejrzyj reklamę</span>
            </button>
          ) : (
            <p className="flex items-center gap-1.5 text-xs text-emerald-400">
              <CheckCircle className="h-3.5 w-3.5" />
              Odblokowane dla tej sesji
            </p>
          )}
          {showSlotAdModal && (
            <RewardedAdModal
              adSlotId="REWARDED_SLOT_ID"
              rewardLabel="Odblokowanie pokoju (do 10 graczy)"
              onReward={() => { setSlotUnlocked(true); setMaxPlayers(Math.max(maxPlayers, 4)); setShowSlotAdModal(false) }}
              onClose={() => setShowSlotAdModal(false)}
            />
          )}
          */}

          {/* Rounds slider */}
          <SettingSlider
            label="Rundy"
            min={3}
            max={10}
            value={rounds}
            onChange={setRounds}
            format={(v) => `${v} rund`}
          />

          {/* Time slider */}
          <SettingSlider
            label="Czas na rundę"
            min={15}
            max={180}
            step={15}
            value={time}
            onChange={setTime}
            format={(v) => v >= 60 ? `${v / 60}min` : `${v}s`}
          />

          {/* Game mode */}
          <div>
            <span className="gg-meta mb-2 block">Tryb gry</span>
            <div className="grid grid-cols-3 gap-2.5">
              {(Object.entries(GAMEMODE_META) as [keyof typeof GAMEMODE_META, typeof GAMEMODE_META[keyof typeof GAMEMODE_META]][]).map(([k, meta]) => {
                const active = gamemode === k
                return (
                  <button
                    key={k}
                    onClick={() => setGamemode(k)}
                    className={pickClass(active, 'flex flex-col items-center gap-2 px-2 py-3.5 text-center')}
                    style={active ? { background: meta.color, color: '#141118' } : undefined}
                  >
                    <img src={meta.icon} alt="" aria-hidden draggable={false} className="w-12" />
                    <span className="font-ui text-[13px] font-bold leading-tight">{meta.label}</span>
                  </button>
                )
              })}
            </div>
            <p className="mt-2 text-center font-ui text-xs text-[var(--gg-meta)]">{GAMEMODE_META[gamemode].desc}</p>
          </div>

          {/* Restriction */}
          <div>
            <span className="gg-meta mb-2 block">Tryb panoramy</span>
            <div className="grid grid-cols-2 gap-2.5">
              {(Object.entries(RESTRICTION_META) as [keyof typeof RESTRICTION_META, typeof RESTRICTION_META[keyof typeof RESTRICTION_META]][]).map(([k, meta]) => {
                const active = restriction === k
                return (
                  <button
                    key={k}
                    onClick={() => setRestriction(k)}
                    className={pickClass(active, 'flex flex-col gap-0.5 p-3 text-left')}
                    style={active ? { background: meta.color, color: meta.ink } : undefined}
                  >
                    <span className="font-ui text-[13px] font-bold">{meta.label}</span>
                    <span className="font-ui text-[10px] opacity-80">{meta.desc}</span>
                    {meta.gemBonus > 0 && (
                      <span className="font-mono text-[10px] font-bold">+{meta.gemBonus}% 💎</span>
                    )}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Modifiers */}
          <div>
            <span className="gg-meta mb-2 block">Modyfikatory</span>
            <div className="grid grid-cols-2 gap-2.5">
              {(Object.entries(MODIFIERS) as [ModifierKey, typeof MODIFIERS[ModifierKey]][]).map(([key, conf]) => {
                const active = modifiers.includes(key)
                return (
                  <button
                    key={key}
                    onClick={() => toggleModifier(key)}
                    className={pickClass(active, 'flex flex-col gap-1 p-2.5 text-left')}
                    style={active ? { background: PURPLE, color: '#ffffff' } : undefined}
                  >
                    <span className="flex items-center gap-1.5">
                      <ModIcon icon={conf.icon} size={19} />
                      <span className="font-ui text-[13px] font-bold">{conf.label}</span>
                    </span>
                    <span className="font-mono text-[10px] font-bold opacity-80">
                      +{Math.round(conf.xpBoost * 100)}% XP · +{Math.round(conf.coinsBoost * 100)}% 🪙
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Guess Stress toggle */}
          <div className="flex flex-col gap-3">
            <button
              type="button"
              aria-pressed={guessStress}
              onClick={() => setGuessStress((v) => !v)}
              className={`inline-flex cursor-pointer items-center gap-2.5 self-start px-3.5 py-2.5 font-mono text-[11px] font-bold uppercase tracking-[1px] transition-all duration-150 ${
                guessStress
                  ? '-rotate-1 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-lime)] text-[#141118] shadow-[0_0_0_2px_var(--gg-halo),3px_3px_0_var(--gg-edge)]'
                  : 'border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] text-[var(--gg-muted)]'
              }`}
            >
              <span
                aria-hidden
                className="h-3.5 w-3.5 flex-none border-[3px]"
                style={{
                  background: guessStress ? '#141118' : 'transparent',
                  borderColor: guessStress ? '#141118' : 'var(--gg-sketch)',
                }}
              />
              Guess Stress
            </button>
            <p className="m-0 font-ui text-xs text-[var(--gg-muted)]">Zgadnięcie skraca czas pozostałym graczom</p>
            {guessStress && (
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="gg-meta">Skrócenie czasu po zgadnięciu</span>
                  <span className="font-num text-base text-[var(--gg-pink)]">−{guessStressPercent}%</span>
                </div>
                <input
                  type="range" min={5} max={75} step={5}
                  value={guessStressPercent}
                  aria-label="Skrócenie czasu po zgadnięciu"
                  onChange={(e) => setGuessStressPercent(Number(e.target.value))}
                  className="slider-thumb h-3.5 w-full cursor-pointer appearance-none border-2 border-[var(--gg-edge)] outline-none"
                  style={{ background: `linear-gradient(to right, ${PINK} ${((guessStressPercent - 5) / 70) * 100}%, var(--gg-track) ${((guessStressPercent - 5) / 70) * 100}%)` }}
                />
                <div className="mt-1 flex justify-between">
                  <span className="gg-meta">5%</span><span className="gg-meta">75%</span>
                </div>
              </div>
            )}
          </div>

          {/* Private toggle */}
          <button
            type="button"
            aria-pressed={isPrivate}
            onClick={() => setIsPrivate(!isPrivate)}
            className={`inline-flex cursor-pointer items-center gap-2.5 self-start px-3.5 py-2.5 font-mono text-[11px] font-bold uppercase tracking-[1px] transition-all duration-150 ${
              isPrivate
                ? '-rotate-1 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-lime)] text-[#141118] shadow-[0_0_0_2px_var(--gg-halo),3px_3px_0_var(--gg-edge)]'
                : 'border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] text-[var(--gg-muted)]'
            }`}
          >
            <span
              aria-hidden
              className="h-3.5 w-3.5 flex-none border-[3px]"
              style={{
                background: isPrivate ? '#141118' : 'transparent',
                borderColor: isPrivate ? '#141118' : 'var(--gg-sketch)',
              }}
            />
            Prywatny pokój · tylko po kodzie
          </button>
      </div>
    </GGModal>
  )
}
