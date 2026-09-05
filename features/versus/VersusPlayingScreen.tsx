'use client'

import { useState } from 'react'
import PanoramaViewer from '@/features/game/PanoramaViewer'
import FloorPlanMap from '@/features/game/FloorPlanMap'
import type { Floor, Building } from '@/lib/constants'
import { ggArt, ggIcon } from '@/lib/ggAssets'
import { UserAvatar } from '@/components/UserAvatar'
import { GGMatchIntro } from '@/components/gg'
import { MODIFIERS, type ModifierKey } from '@/lib/gameSettings'
import { BotTauntBubble } from '@/features/versus/BotTauntBubble'
import { ChatPanel } from '@/features/versus/ChatPanel'
import { LeaveConfirmModal } from '@/features/versus/VersusConfirmModals'
import { ModIcon, MAP_THUMBNAIL_SRC } from '@/features/versus/versusMeta'
import { CARD, PINK, PLATE, TAPE, YELLOW, hpColor } from '@/features/versus/versusTheme'
import type { ChatMsg, RoomState } from '@/features/versus/versusTypes'

/* eslint-disable @next/next/no-img-element -- the design's flat icon art is
   served straight from /public at fixed sizes; the optimiser would add a
   request per glyph for no benefit. Matches components/gg. */

// ── Playing screen ─────────────────────────────────────────────────────────

interface VersusPlayingScreenProps {
  room: RoomState | null
  username: string
  currentPanorama: { imageUrl: string; initialYaw: number } | null
  activeModifiers: ModifierKey[]
  restriction: string
  activeBotKey: string | null
  botTaunt: { botKey: string; text: string } | null
  socketDisconnected: boolean
  showLeaveConfirm: boolean
  setShowLeaveConfirm: (v: boolean) => void
  leaveRoom: () => void
  roundNumber: number
  totalRounds: number
  showHp: boolean
  timeLeft: number | null
  showChat: boolean
  setShowChat: (v: boolean) => void
  gamemode: string
  showMap: boolean
  openMap: () => void
  setShowMap: (v: boolean) => void
  hasGuessed: boolean
  hasOpenedMap: boolean
  handleGuess: (x: number, y: number, floor: Floor, building: Building) => void
  chat: ChatMsg[]
  localMutes: Set<string>
  sendChat: (text: string) => void
}

export function VersusPlayingScreen({
  room, username, currentPanorama, activeModifiers, restriction, activeBotKey, botTaunt,
  socketDisconnected, showLeaveConfirm, setShowLeaveConfirm, leaveRoom,
  roundNumber, totalRounds, showHp, timeLeft, showChat, setShowChat, gamemode,
  showMap, openMap, setShowMap, hasGuessed, hasOpenedMap, handleGuess,
  chat, localMutes, sendChat,
}: VersusPlayingScreenProps) {
  const allPlayersInGame = room?.players ?? []
  const myPlayerData = allPlayersInGame.find((p) => p.username === username)
  const myScore = myPlayerData?.score ?? 0
  const myHp = myPlayerData?.hp ?? 2000
  const myFrameEffect = myPlayerData?.frameEffect
  const myAvatarUrl = myPlayerData?.avatarUrl
  const sortedPlayers = [...allPlayersInGame].sort((a, b) => b.score - a.score)
  const isLowTime = timeLeft !== null && timeLeft <= 10

  // Match intro, one per round. The curtain is `pointer-events-none`, so even
  // while it is up the player can open the map and guess: the round clock is
  // already running server-side and a decoration must never cost anyone a
  // second of it. That is also why the hold is much shorter than the solo one
  // and capped against the round length.
  const [panoReady, setPanoReady] = useState(false)
  const [introDone, setIntroDone] = useState(false)
  const [introRound, setIntroRound] = useState(roundNumber)
  // A new round means a new panorama and a new viewer, so the curtain comes
  // back down. This is React's documented "adjust state when a prop changes"
  // pattern rather than an effect: resetting in an effect renders the stale
  // state once first, and the repo's lint rule rejects it for that reason.
  if (introRound !== roundNumber) {
    setIntroRound(roundNumber)
    setPanoReady(false)
    setIntroDone(false)
  }
  const introMinMs = Math.min(600, Math.round((timeLeft ?? 60) * 1000 * 0.15))

  return (
    <div className="gg-swap-in fixed inset-0 z-[100] overflow-hidden bg-[#1B1524]">
      {currentPanorama && <PanoramaViewer panoramaPath={currentPanorama.imageUrl} className="h-full w-full" modifiers={activeModifiers} gamemode={restriction as 'standard' | 'no_move' | 'no_zoom' | 'no_move_no_zoom'} initialYaw={currentPanorama.initialYaw} onReady={() => setPanoReady(true)} />}

      {!introDone && (
        <GGMatchIntro
          title={`Runda ${roundNumber}`}
          subtitle={`z ${totalRounds}`}
          chips={activeModifiers.map((m) => MODIFIERS[m].label)}
          ready={panoReady}
          minMs={introMinMs}
          ceilingMs={1800}
          onDone={() => setIntroDone(true)}
        />
      )}
      {activeBotKey && botTaunt && <BotTauntBubble botKey={botTaunt.botKey} text={botTaunt.text} />}
      <span aria-hidden className="gg-dots pointer-events-none absolute inset-0 mix-blend-overlay opacity-40" />
      <span aria-hidden className="pointer-events-none absolute inset-0" style={{ boxShadow: 'inset 0 0 140px rgb(0 0 0 / 0.7)' }} />

      {socketDisconnected && (
        <div className="absolute inset-0 z-[200] flex items-center justify-center bg-[rgb(11_7_19_/_0.8)]">
          <div className={`flex flex-col items-center gap-2 px-8 py-6 text-center ${CARD} -rotate-1`}>
            <img src={ggArt('blobBroken')} alt="" aria-hidden draggable={false} className="w-16" />
            <div className="font-display text-lg uppercase tracking-[1px] text-[var(--gg-pink)]">Utracono połączenie</div>
            <span className="gg-meta">Trwa ponowne łączenie…</span>
          </div>
        </div>
      )}
      {showLeaveConfirm && (
        <div className="absolute inset-0 z-50">
          <LeaveConfirmModal
            onLeave={leaveRoom}
            onStay={() => setShowLeaveConfirm(false)}
            message="Opuszczenie gry w trakcie rundy spowoduje rozłączenie z pokojem."
          />
        </div>
      )}

      {/* TOP LEFT: Round plate + active modifiers */}
      <div className="absolute left-3 top-3 z-10 flex flex-col items-start gap-2.5">
        <span className={`-rotate-[1.5deg] px-3.5 py-2 ${PLATE}`}>
          <span className="font-num text-base tracking-[2px] text-white">
            Runda {roundNumber}/{totalRounds}
          </span>
        </span>
        {showHp && (
          <span className={`inline-flex items-center gap-2 px-3 py-1.5 ${PLATE}`}>
            <img src={ggArt('pixelHeart')} alt="HP" draggable={false} className="w-[18px]" />
            <span className="font-num text-[15px] leading-none" style={{ color: hpColor(myHp) }}>{myHp}</span>
            <span className="font-mono text-[9px] font-bold tracking-[1px] text-[#9587AE]">HP</span>
          </span>
        )}
        {activeModifiers.length > 0 && (
          <div className="hidden max-w-[240px] flex-wrap gap-1.5 sm:flex">
            {activeModifiers.map((m) => {
              const mod = MODIFIERS[m]
              return (
                <span key={m} className={`${TAPE} -rotate-1 bg-[var(--gg-yellow)] text-[#141118]`}>
                  <ModIcon icon={mod?.icon} size={13} />
                  {mod?.label ?? m}
                </span>
              )
            })}
          </div>
        )}
      </div>

      {/* TOP CENTER: Timer */}
      {timeLeft !== null && (
        <span
          className="absolute left-1/2 top-3 z-10 -translate-x-1/2 border-[3px] border-[var(--gg-edge)] px-4 py-1.5 shadow-[0_0_0_3px_var(--gg-halo),4px_5px_0_rgb(0_0_0_/_0.45)]"
          style={{ background: isLowTime ? PINK : YELLOW, animation: 'ggtick 1s ease-in-out infinite' }}
        >
          <span className="font-num text-[22px] leading-none" style={{ color: isLowTime ? '#ffffff' : '#141118' }}>
            {String(Math.floor(timeLeft / 60)).padStart(2, '0')}:{String(timeLeft % 60).padStart(2, '0')}
          </span>
        </span>
      )}

      {/* TOP RIGHT: My score plate + chat toggle */}
      <div className="absolute right-3 top-3 z-10 flex items-center gap-2">
        <span className={`flex items-center gap-2.5 px-3 py-1.5 ${PLATE}`}>
          <span className="hidden shrink-0 sm:block">
            <UserAvatar username={username} avatarUrl={myAvatarUrl} frameEffect={myFrameEffect} size={30} />
          </span>
          <span className="min-w-0">
            <span className="hidden max-w-[90px] truncate font-mono text-[9px] font-bold uppercase tracking-[1px] text-[#9587AE] sm:block">
              Ty · {username}
            </span>
            <span className="block font-num text-base leading-none text-white">{myScore.toLocaleString('pl-PL')}</span>
          </span>
        </span>
        <button
          onClick={() => setShowChat(!showChat)}
          aria-pressed={showChat}
          aria-label="Czat"
          className={`flex h-10 w-10 cursor-pointer items-center justify-center border-[3px] border-[var(--gg-edge)] shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_rgb(0_0_0_/_0.45)] transition-transform duration-150 hover:-translate-y-0.5 ${showChat ? 'bg-[var(--gg-pink)]' : 'bg-[var(--gg-deep)]'}`}
        >
          <img src={ggIcon('hexbtn', 'chat-a')} alt="" aria-hidden draggable={false} className="w-6" />
        </button>
      </div>

      {/* RIGHT PANEL: Live leaderboard (desktop).
          Height-capped, because it shares the right-hand column with the map
          button below it — at ten players an uncapped list would grow straight
          into it. */}
      {sortedPlayers.length > 1 && (
        <div
          className="absolute z-10 hidden sm:flex sm:flex-col"
          style={{ top: '76px', right: '12px', width: '230px', maxHeight: 'calc(100dvh - 220px)' }}
        >
          <div className={`flex min-h-0 flex-col overflow-hidden ${CARD}`}>
            <div className="gg-panel-head py-2">
              <span className="flex items-center gap-2">
                <span aria-hidden className="h-2 w-2 border border-[#141118] bg-[var(--gg-pink)]" style={{ animation: 'ggpulse 2s ease-in-out infinite' }} />
                <span className="font-num text-xs tracking-[2px] text-white">Ranking na żywo</span>
              </span>
              <img src={ggIcon('fun', 'trophy')} alt="" aria-hidden draggable={false} className="w-6" />
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
            {sortedPlayers.map((p, i) => (
              <div
                key={p.socketId}
                className="flex items-center gap-2.5 border-b-2 border-dashed border-[var(--gg-rule)] px-3 py-2 last:border-b-0"
                style={{
                  background: p.username === username ? 'rgb(255 61 154 / 0.12)' : 'transparent',
                  borderLeft: p.username === username ? `4px solid ${PINK}` : undefined,
                  opacity: p.eliminated ? 0.45 : 1,
                }}
              >
                <span className="w-4 flex-none text-center font-num text-[13px] text-[var(--gg-meta)]">{i + 1}</span>
                <UserAvatar username={p.username} avatarUrl={p.avatarUrl} frameEffect={p.frameEffect} size={28} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-ui text-[13px] font-bold text-[var(--gg-ink)]">
                    {p.displayName || p.username}
                  </span>
                  {(gamemode === 'health_loss' || gamemode === 'best_score') && p.eliminated && (
                    <span className="font-mono text-[9px] font-bold uppercase tracking-[1px] text-[var(--gg-pink)]">Wyeliminowany</span>
                  )}
                </span>
                <span className="flex flex-none flex-col items-end gap-1">
                  <span className="font-num text-[13px] leading-none text-[var(--gg-yellow)]">{p.score.toLocaleString('pl-PL')}</span>
                  {gamemode === 'health_loss' && !p.eliminated && (
                    <span className="flex items-center gap-1.5">
                      <span className="relative block h-[7px] w-10 border-2 border-[var(--gg-edge)] bg-[var(--gg-track)]">
                        <span
                          className="absolute inset-y-px left-px"
                          style={{ width: `calc(${Math.max(0, Math.min(100, (p.hp / 2000) * 100))}% - 2px)`, background: hpColor(p.hp) }}
                        />
                      </span>
                      <span className="font-num text-[10px] leading-none tabular-nums" style={{ color: hpColor(p.hp) }}>{p.hp}</span>
                    </span>
                  )}
                </span>
              </div>
            ))}
            </div>
          </div>
        </div>
      )}

      {/* BOTTOM RIGHT: Map button.
          It used to sit bottom-LEFT while the panel it opens is bottom-RIGHT, so
          the map appeared to jump across the screen on the first click — and it
          disagreed with the solo and guest games, which have always had it on
          the right. Same corner, same geometry as those two now, so the panel
          grows out of the thumbnail instead of teleporting. */}
      {!showMap && (
        <button
          onClick={openMap}
          aria-label="Otwórz mapę"
          className="gg-graph absolute bottom-5 right-4 z-10 flex h-[78px] w-[78px] cursor-pointer items-center justify-center border-[3px] border-[var(--gg-edge)] p-0 shadow-[0_0_0_3px_var(--gg-halo),5px_7px_0_rgb(0_0_0_/_0.5)] transition-transform duration-150 hover:-rotate-2 hover:scale-105 sm:bottom-[18px] sm:right-[18px] sm:h-[104px] sm:w-[104px]"
        >
          <img src={MAP_THUMBNAIL_SRC} alt="" aria-hidden draggable={false} className="absolute inset-0 h-full w-full object-cover opacity-25" />
          <img src={ggArt('crosshair')} alt="" aria-hidden draggable={false} className="relative w-9 sm:w-[60px]" />
          <span className="absolute -bottom-3 left-1/2 -translate-x-1/2 -rotate-2 whitespace-nowrap border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[1px] text-[#141118]">
            Mapa
          </span>
        </button>
      )}

      {/* Map panel — full-width bottom sheet on phones, right-hand side panel on sm+ */}
      {showMap && (
        <div
          className="absolute bottom-0 right-0 z-20 flex h-[min(72dvh,560px)] w-full flex-col overflow-hidden border-[3px] border-[var(--gg-edge)] bg-[var(--gg-deep)] sm:bottom-4 sm:right-4 sm:h-[min(84dvh,760px)] sm:w-[42vw] sm:min-w-[360px] sm:max-w-[520px] sm:shadow-[0_0_0_3px_var(--gg-halo),7px_9px_0_rgb(0_0_0_/_0.55)]"
          style={{ animation: 'ggslideup 0.2s ease-out' }}
        >
          <div className="gg-panel-head shrink-0 py-2">
            <span className="flex min-w-0 items-center gap-2.5">
              <img src={ggArt('crosshair')} alt="" aria-hidden draggable={false} className="w-7 flex-none" />
              <span className="font-num text-[13px] tracking-[2px] text-white">Mapa</span>
              {!hasGuessed && (
                <span className="hidden truncate font-mono text-[9px] font-bold uppercase tracking-[1px] text-[#9587AE] sm:inline">
                  Wskaż miejsce i zatwierdź
                </span>
              )}
            </span>
            <button
              aria-label="Zamknij mapę"
              className="flex h-10 w-10 flex-none cursor-pointer items-center justify-center border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] font-mono text-lg font-bold leading-none text-[var(--gg-ink)] shadow-[2px_3px_0_rgb(0_0_0_/_0.5)] transition-colors hover:text-[var(--gg-pink)]"
              onClick={() => setShowMap(false)}
            >
              ×
            </button>
          </div>
          <FloorPlanMap
            onGuess={handleGuess}
            hasGuessed={hasGuessed}
            className="min-h-0 flex-1"
            persistKey={`versus-${room?.code ?? '?'}-${roundNumber}`}
          />
        </div>
      )}

      {/* Chat panel */}
      {showChat && (
        <div className="absolute bottom-0 right-0 top-0 z-20 flex w-full flex-col border-l-[3px] border-[var(--gg-edge)] sm:w-80">
          <ChatPanel
            messages={chat.filter((m) => !localMutes.has(m.username))}
            onSend={sendChat}
            username={username}
            onClose={() => setShowChat(false)}
            canChat={!/#guest$/.test(username)}
          />
        </div>
      )}

      {/* BOTTOM CENTER: Hint + Leave */}
      <div className="absolute bottom-4 left-4 z-10 flex flex-col items-start gap-2">
        {hasGuessed ? (
          <span className={`${TAPE} -rotate-1 bg-[var(--gg-lime)] text-[#141118]`}>
            Zgadnięto! Czekam na {allPlayersInGame.length > 2 ? 'innych' : 'przeciwnika'}…
          </span>
        ) : !hasOpenedMap ? (
          <span className={`${TAPE} rotate-1 bg-[var(--gg-yellow)] text-[#141118]`}>
            <span className="hidden sm:inline">Przeciągnij panoramę · otwórz mapę, aby wskazać</span>
            <span className="sm:hidden">Otwórz mapę, aby wskazać</span>
          </span>
        ) : null}
        <button
          onClick={() => setShowLeaveConfirm(true)}
          className="cursor-pointer border-0 border-b-[3px] border-dashed border-[#9587AE] bg-transparent px-1 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[#C2B2D8] transition-colors hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
        >
          Opuść
        </button>
      </div>
    </div>
  )
}
