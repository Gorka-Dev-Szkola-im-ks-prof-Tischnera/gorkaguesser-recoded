'use client'

import type { RefObject } from 'react'
import type { Session } from 'next-auth'
import Link from 'next/link'
import { ggArt, ggIcon } from '@/lib/ggAssets'
import { GGGrain } from '@/components/gg'
import BotPicker from '@/features/versus/BotPicker'
import { ArenaGridBG } from '@/features/versus/VersusDecor'
import { CreateRoomModal, type RoomFormValues } from '@/features/versus/CreateRoomModal'
import { QuickMatchPanel } from '@/features/versus/QuickMatchPanel'
import { RoomCard } from '@/features/versus/RoomCard'
import { CARD, GHOST_BTN, SKETCH, SOLID_BTN, PINK_TEXT_SHADOW } from '@/features/versus/versusTheme'
import type { Phase, RoomInfo } from '@/features/versus/versusTypes'
import type { Gamemode, QuickMatchMode } from '@/lib/versusTypes'

/* eslint-disable @next/next/no-img-element -- the design's flat icon art is
   served straight from /public at fixed sizes; the optimiser would add a
   request per glyph for no benefit. Matches components/gg. */

// ── Browser / Quick-match screen ──────────────────────────────────────────────

interface VersusBrowserScreenProps {
  phase: Phase
  session: Session | null
  showCreateModal: boolean
  setShowCreateModal: (v: boolean) => void
  createRoom: (values: RoomFormValues) => void
  /** A create is in flight: the modal's button waits for the ack. */
  creatingRoom?: boolean
  quickMatchQueueCount: number
  handleCancelQuickMatch: () => void
  handleQuickMatchBot: () => void
  showBotPicker: boolean
  setShowBotPicker: (v: boolean) => void
  playerElo: number
  suggestedBotKey: string | null
  botPickerReason: string | null
  botBusy: boolean
  /** `gamemode`: Klasyk or Pojedynek, picked in the bot sheet. */
  handlePickBot: (botKey: string, gamemode?: Gamemode) => void
  error: string
  setError: (v: string) => void
  roomCodeInputRef: RefObject<HTMLInputElement | null>
  joinRoom: (code: string) => void
  fetchRooms: () => void
  loadingRooms: boolean
  availableRooms: RoomInfo[]
  copied: boolean
  setCopied: (v: boolean) => void
  /** Queue for a quick match in Klasyk or Blitz. */
  handleQuickMatch: (mode?: QuickMatchMode) => void
  /** The queue this tab is waiting in, while `phase` is 'quick-match'. */
  quickMode?: QuickMatchMode
  openBotPicker: (reason?: string) => void
}

export function VersusBrowserScreen({
  phase, session, showCreateModal, setShowCreateModal, createRoom, creatingRoom = false,
  quickMatchQueueCount, handleCancelQuickMatch, handleQuickMatchBot,
  showBotPicker, setShowBotPicker, playerElo, suggestedBotKey, botPickerReason, botBusy, handlePickBot,
  error, setError, roomCodeInputRef, joinRoom, fetchRooms, loadingRooms, availableRooms,
  copied, setCopied, handleQuickMatch, quickMode = 'standard', openBotPicker,
}: VersusBrowserScreenProps) {
  return (
    <div className="gg-swap-in relative overflow-hidden bg-[var(--gg-paper)]" style={{ height: 'var(--gg-stage-h)' }}>
      {/* `gg-swap-in` is a one-shot 200 ms opacity fade on mount, which is how a
          phase change reads as a transition rather than a cut. It is on the
          screen's own root and not on a wrapper in versus/page.tsx on purpose:
          a wrapper would be an unpositioned element with opacity < 1, i.e. a
          stacking context at z-0, and the fullscreen screens inside it would
          spend those 200 ms painting underneath the z-50 navbar. */}
      <ArenaGridBG />
      {showCreateModal && (
        <CreateRoomModal
          onClose={() => setShowCreateModal(false)}
          onSubmit={(values) => createRoom(values)}
          busy={creatingRoom}
        />
      )}
      {phase === 'quick-match' && (
        <QuickMatchPanel
          queueCount={quickMatchQueueCount}
          mode={quickMode}
          onSwitchMode={(m) => handleQuickMatch(m)}
          onCancel={handleCancelQuickMatch}
          onPlayBot={handleQuickMatchBot}
        />
      )}
      {showBotPicker && (
        <BotPicker
          playerElo={playerElo}
          suggestedKey={suggestedBotKey}
          reason={botPickerReason ?? undefined}
          busy={botBusy}
          onPick={handlePickBot}
          onClose={() => { setShowBotPicker(false); handleCancelQuickMatch() }}
        />
      )}

      <div className="relative z-10 h-full overflow-y-auto">
        <div className="mx-auto max-w-[1180px] px-4 py-6 sm:px-8">

          {/* Banner */}
          <div className="relative mb-6 -rotate-[0.3deg] overflow-hidden border-[3px] border-[var(--gg-edge)] shadow-[0_0_0_3px_var(--gg-halo),6px_7px_0_var(--gg-shadow)]">
            <img src={ggArt('bannerY2k')} alt="" aria-hidden draggable={false} className="block h-[110px] w-full object-cover" />
            <img
              src={ggArt('vs')}
              alt=""
              aria-hidden
              draggable={false}
              className="absolute right-5 top-1/2 w-[112px] max-w-none -translate-y-1/2 -rotate-6"
              style={{ filter: 'drop-shadow(3px 4px 0 rgb(0 0 0 / 0.45))' }}
            />
            <Link
              href="/home"
              className="gg-tape absolute left-3 top-3 bg-[var(--gg-yellow)] text-[#141118] no-underline"
            >
              ← Wróć
            </Link>
          </div>

          {/* Title row */}
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1
                className="m-0 font-display text-[clamp(2.1rem,4.6vw,3.25rem)] uppercase leading-none tracking-[1px] text-[var(--gg-ink)]"
                style={{ textShadow: '3px 3px 0 var(--gg-purple)' }}
              >
                Versus
              </h1>
              <p className="mt-1.5 font-ui text-[15px] text-[var(--gg-muted)]">
                Multiplayer na żywo · 8 trybów · do 10 graczy w pokoju
              </p>
            </div>
            <div className="flex flex-wrap gap-3.5">
              <button onClick={() => handleQuickMatch('standard')} className={`${SOLID_BTN} min-h-11 px-5 py-2.5 text-[15px]`} style={PINK_TEXT_SHADOW}>
                <img src={ggIcon('ui', 'lightning-bolt')} alt="" aria-hidden draggable={false} className="mr-2 inline-block w-4" />
                Szybka gra
              </button>
              {/* Blitz has its own queue: 20 s rounds, the speed factor. */}
              <button
                onClick={() => handleQuickMatch('blitz')}
                className={`${GHOST_BTN} min-h-11 px-4 py-2.5`}
                title="Szybka gra w trybie Blitz: rundy po 20 s, szybszy strzał to więcej punktów"
              >
                <img src={ggIcon('nature', 'lightning')} alt="" aria-hidden draggable={false} className="mr-2 inline-block w-4" />
                Szybki Blitz
              </button>
              <button onClick={() => openBotPicker()} className={`${GHOST_BTN} min-h-11 px-4 py-2.5`}>
                <img src={ggArt('vs')} alt="" aria-hidden draggable={false} className="mr-2 inline-block w-4" />
                Graj z botem
              </button>
              <button onClick={() => setShowCreateModal(true)} className="gg-chrome min-h-11 cursor-pointer px-5 py-2.5 font-display text-sm uppercase tracking-[2px]">
                Stwórz pokój
              </button>
            </div>
          </div>

          {error && (
            <div className="mb-4 flex items-center gap-2 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] px-4 py-2.5 font-ui text-sm font-bold text-white shadow-[3px_4px_0_var(--gg-shadow)]">
              <img src={ggIcon('ui', 'bubble-alert')} alt="" aria-hidden draggable={false} className="w-5 shrink-0" />
              {error}
              <button onClick={() => setError('')} aria-label="Zamknij" className="ml-auto cursor-pointer border-0 bg-transparent font-mono text-lg font-bold text-white">×</button>
            </div>
          )}

          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
            {/* Room list */}
            <div className="flex flex-col gap-4">
              {/* Join by code */}
              <div className={`flex flex-wrap items-center gap-3 px-3.5 py-3 ${CARD} -rotate-[0.3deg]`}>
                <input
                  ref={roomCodeInputRef}
                  type="text"
                  placeholder="KOD POKOJU (NP. ABC123)"
                  aria-label="Kod pokoju"
                  maxLength={6}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && e.currentTarget.value) joinRoom(e.currentTarget.value.toUpperCase())
                  }}
                  className="min-w-[180px] flex-1 border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] px-3.5 py-2.5 font-mono text-xs font-bold uppercase tracking-[2px] text-[var(--gg-ink)] outline-none transition-colors duration-150 placeholder:text-[var(--gg-meta)] focus:border-solid focus:border-[var(--gg-pink)]"
                />
                <button
                  onClick={() => { const v = roomCodeInputRef.current?.value; if (v) joinRoom(v.toUpperCase()) }}
                  className="cursor-pointer rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-5 py-2.5 font-display text-sm uppercase tracking-[1px] text-[#141118] shadow-[3px_4px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-0.5 active:translate-y-0.5"
                >
                  Dołącz
                </button>
                <button
                  onClick={fetchRooms}
                  title="Odśwież listę"
                  aria-label="Odśwież listę pokoi"
                  className="cursor-pointer border-0 bg-transparent p-0"
                >
                  <img
                    src={ggIcon('ui', 'refresh')}
                    alt=""
                    aria-hidden
                    draggable={false}
                    className="block w-9 transition-transform duration-300 hover:rotate-180"
                    style={{ filter: 'var(--gg-inkart) drop-shadow(2px 3px 0 var(--gg-shadow))', animation: loadingRooms ? 'ggspin 1s linear infinite' : undefined }}
                  />
                </button>
              </div>

              <div className="flex items-center gap-3">
                <span className="gg-meta">Aktywne pokoje · {availableRooms.length}</span>
                <span className="gg-rule flex-1" />
              </div>

              {availableRooms.length === 0 ? (
                <div className={`flex flex-col items-center gap-2.5 px-5 py-12 text-center ${SKETCH} bg-[var(--gg-card)]`}>
                  <img src={ggIcon('emoji', 'ghost')} alt="" aria-hidden draggable={false} className="w-16 opacity-75" />
                  <span className="font-hand text-[26px] text-[var(--gg-muted)]">pusto tu…</span>
                  <span className="gg-meta">Brak aktywnych pokoi. Stwórz swój i wybierz tryb albo spróbuj szybkiej gry!</span>
                </div>
              ) : (
                availableRooms.map((r, i) => <RoomCard key={r.code} room={r} onJoin={joinRoom} index={i} />)
              )}
            </div>

            {/* Aside */}
            <aside className="flex flex-col gap-5">
              {/* Arena stats */}
              <div className="relative min-h-[200px] overflow-hidden rotate-[0.5deg] border-[3px] border-[var(--gg-edge)] bg-[#140B20] shadow-[0_0_0_3px_var(--gg-halo),7px_8px_0_var(--gg-shadow)]">
                <GGGrain className="absolute inset-0" colors={['#7B2FF2', '#B18FE0', '#FF3D9A']} back="#140B20" intensity={0.55} />
                <img
                  src={ggIcon('ui', 'shield')}
                  alt=""
                  aria-hidden
                  draggable={false}
                  className="absolute bottom-2.5 right-2.5 w-[68px]"
                  style={{ filter: 'drop-shadow(4px 5px 0 rgb(0 0 0 / 0.35))', animation: 'ggfloat 4s ease-in-out infinite' }}
                />
                <div className="relative p-5">
                  <span className="font-mono text-[11px] font-bold uppercase tracking-[2px] text-[#CDB9F2]">Arena · na żywo</span>
                  <div className="my-2 font-display text-[26px] uppercase tracking-[1px] text-white" style={{ textShadow: '3px 3px 0 var(--gg-purple)' }}>
                    Versus
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2.5">
                    <div>
                      <div className="font-num text-[26px] leading-none text-[var(--gg-yellow)]" style={{ textShadow: '2px 2px 0 rgb(0 0 0 / 0.4)' }}>
                        {availableRooms.length}
                      </div>
                      <div className="mt-1 font-ui text-[11px] text-[#E7DBFA]">pokoi aktywnych</div>
                    </div>
                    <div>
                      <div className="font-num text-[26px] leading-none text-[var(--gg-lime)]" style={{ textShadow: '2px 2px 0 rgb(0 0 0 / 0.4)' }}>
                        {availableRooms.reduce((s, r) => s + r.currentPlayers, 0)}
                      </div>
                      <div className="mt-1 font-ui text-[11px] text-[#E7DBFA]">graczy w pokojach</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Referral invite */}
              {session?.user?.name && (
                <div className={`relative -rotate-[0.5deg] p-4 ${CARD}`}>
                  <img
                    src={ggArt('sparkleBlack')}
                    alt=""
                    aria-hidden
                    draggable={false}
                    className="gg-inkart absolute right-2.5 top-2.5 w-[26px] opacity-60"
                  />
                  <div className="mb-2 flex items-center gap-2.5">
                    <img src={ggIcon('emoji', 'fist-bump')} alt="" aria-hidden draggable={false} className="w-8" />
                    <span className="font-hand text-[22px] text-[var(--gg-pink)]">Zaproś ziomka!</span>
                  </div>
                  <p className="m-0 mb-3 font-ui text-xs leading-relaxed text-[var(--gg-muted)]">
                    Zagrajcie razem: za każde zaproszenie wpada +50 🪙 i +10 💎.
                  </p>
                  <div className="mb-3 truncate select-all border-2 border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] px-2 py-1.5 font-mono text-[11px] text-[var(--gg-muted)]">
                    {typeof window !== 'undefined' ? window.location.origin : ''}/register/referral/{session.user.name}
                  </div>
                  <button
                    onClick={async () => {
                      const url = `${window.location.origin}/register/referral/${session?.user?.name ?? ''}`
                      try {
                        await navigator.clipboard.writeText(url)
                        setCopied(true)
                        setTimeout(() => setCopied(false), 2000)
                      } catch { /* ignore */ }
                    }}
                    className="w-full cursor-pointer border-[3px] border-[var(--gg-edge)] bg-[var(--gg-lime)] py-2.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#141118] shadow-[3px_4px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-0.5 active:translate-y-0.5"
                  >
                    {copied ? 'Skopiowano!' : 'Skopiuj link polecający'}
                  </button>
                  <Link
                    href="/referrals"
                    className="mt-2.5 block text-center font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-link)] no-underline hover:text-[var(--gg-pink)]"
                  >
                    Zobacz program poleceń →
                  </Link>
                </div>
              )}
            </aside>
          </div>
        </div>
      </div>
    </div>
  )
}
