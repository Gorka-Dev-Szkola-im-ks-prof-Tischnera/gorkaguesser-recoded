'use client'

import { ggArt, ggIcon } from '@/lib/ggAssets'
import { MODIFIERS, type ModifierKey } from '@/lib/gameSettings'
import { ArenaGridBG, VsDivider } from '@/features/versus/VersusDecor'
import { PlayerLobbyCard } from '@/features/versus/PlayerLobbyCard'
import { CreateRoomModal } from '@/features/versus/CreateRoomModal'
import { BanModal, LeaveConfirmModal } from '@/features/versus/VersusConfirmModals'
import { ChatPanel } from '@/features/versus/ChatPanel'
import { LobbyCountdown } from '@/features/versus/LobbyCountdown'
import { GAMEMODE_META, ModIcon, RESTRICTION_META } from '@/features/versus/versusMeta'
import { CARD, SKETCH, TAPE } from '@/features/versus/versusTheme'
import type { ChatMsg, RoomState } from '@/features/versus/versusTypes'

/* eslint-disable @next/next/no-img-element -- the design's flat icon art is
   served straight from /public at fixed sizes; the optimiser would add a
   request per glyph for no benefit. Matches components/gg. */

// ── Lobby screen ───────────────────────────────────────────────────────────

/*
 * The `lobby` phase of /versus. Purely presentational: every piece of state
 * and every socket emit lives in app/(app)/versus/page.tsx and comes in as a
 * prop, so this file never touches the socket. That split is deliberate (see
 * docs/archive/code-quality-report-2026-08.md): the page owns the protocol,
 * the screens own the layout.
 *
 * Who can do what here: the host changes settings and kicks/mutes players;
 * everyone else can suggest settings (the host accepts or ignores), toggle
 * ready and chat. Admins and moderators also get a ban action in the player
 * menu. When everyone is ready the server starts a short countdown
 * (lobbyCountdownEndsAt) and then the game.
 */

interface VersusLobbyScreenProps {
  room: RoomState | null
  roomCode: string
  username: string
  isHost: boolean
  isAdmin?: boolean
  isModerator?: boolean
  localMutes: Set<string>
  openMenuFor: string | null
  setOpenMenuFor: (u: string | null) => void
  handleKickPlayer: (u: string) => void
  handleMutePlayer: (u: string) => void
  handleLocalMutePlayer: (u: string) => void
  banModalTarget: string | null
  setBanModalTarget: (u: string | null) => void
  handleBanPlayer: (days: number | null, reason: string) => void
  showSettingsModal: boolean
  setShowSettingsModal: (v: boolean) => void
  onSettingsSubmit: (opts: { name: string; maxPlayers: number; isPrivate: boolean; gamemode: string; restriction: string; rounds: number; timePerRound: number; modifiers: ModifierKey[]; guessStress: boolean; guessStressPercent: number }) => void
  copied: boolean
  copyCode: () => void
  showChat: boolean
  setShowChat: (v: boolean) => void
  chat: ChatMsg[]
  sendChat: (text: string) => void
  socketDisconnected: boolean
  showLeaveConfirm: boolean
  setShowLeaveConfirm: (v: boolean) => void
  leaveRoom: () => void
  error: string
  isMutedByHost: boolean
  settingsSuggestion: { fromUsername: string; settings: Partial<Pick<RoomState['settings'], 'gamemode' | 'rounds' | 'timePerRound' | 'modifiers'>> } | null
  setSettingsSuggestion: (v: null) => void
  handleAcceptSuggestion: () => void
  lobbyCountdownEndsAt: number | null
  xpBonus: number
  handleReady: (ready: boolean) => void
  showHp: boolean
}

export function VersusLobbyScreen({
  room, roomCode, username, isHost, isAdmin, isModerator, localMutes,
  openMenuFor, setOpenMenuFor, handleKickPlayer, handleMutePlayer, handleLocalMutePlayer,
  banModalTarget, setBanModalTarget, handleBanPlayer,
  showSettingsModal, setShowSettingsModal, onSettingsSubmit,
  copied, copyCode, showChat, setShowChat, chat, sendChat,
  socketDisconnected, showLeaveConfirm, setShowLeaveConfirm, leaveRoom,
  error, isMutedByHost, settingsSuggestion, setSettingsSuggestion, handleAcceptSuggestion,
  lobbyCountdownEndsAt, xpBonus, handleReady, showHp,
}: VersusLobbyScreenProps) {
  const players = room?.players ?? []
  const maxPlayers = room?.settings?.maxPlayers ?? 8
  const isTwoPlayer = maxPlayers === 2
  const readyCount = players.filter((p) => p.ready).length
  const roomGamemode = room?.settings?.gamemode ?? 'standard'
  const modeMeta = GAMEMODE_META[roomGamemode as keyof typeof GAMEMODE_META] ?? GAMEMODE_META.standard
  const restrictionKey = (room?.settings?.restriction ?? 'none') as keyof typeof RESTRICTION_META
  const restrictMeta = RESTRICTION_META[restrictionKey] ?? RESTRICTION_META.none
  const emptySlots = Math.max(0, maxPlayers - players.length)
  const roundsLabel = `${room?.settings?.rounds ?? 5} rund`
  const timeLabel = room?.settings?.timePerRound
    ? (room.settings.timePerRound >= 60 ? `${room.settings.timePerRound / 60} min / runda` : `${room.settings.timePerRound} s / runda`)
    : 'bez limitu czasu'
  const myEntry = room?.players.find((p) => p.username === username)

  return (
    <div className="gg-swap-in relative flex flex-col bg-[var(--gg-paper)]" style={{ height: 'calc(100dvh - 3.5rem)' }}>
      <ArenaGridBG />
      {socketDisconnected && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-[rgb(11_7_19_/_0.8)]">
          <div className={`flex flex-col items-center gap-2 px-8 py-6 text-center ${CARD} -rotate-1`}>
            <img src={ggArt('blobBroken')} alt="" aria-hidden draggable={false} className="w-16" />
            <div className="font-display text-lg uppercase tracking-[1px] text-[var(--gg-pink)]">Utracono połączenie</div>
            <span className="gg-meta">Trwa ponowne łączenie…</span>
          </div>
        </div>
      )}
      {showLeaveConfirm && (
        <LeaveConfirmModal onLeave={leaveRoom} onStay={() => setShowLeaveConfirm(false)} />
      )}
      {banModalTarget && (
        <BanModal targetUsername={banModalTarget} onConfirm={handleBanPlayer} onCancel={() => setBanModalTarget(null)} />
      )}
      {showSettingsModal && (
        <CreateRoomModal
          onClose={() => setShowSettingsModal(false)}
          title={isHost ? 'Ustawienia pokoju' : 'Zaproponuj ustawienia'}
          submitLabel={isHost ? 'Zapisz' : 'Zaproponuj hostowi'}
          onCreate={(opts) => {
            onSettingsSubmit(opts)
            setShowSettingsModal(false)
          }}
        />
      )}

      <div className="relative z-10 h-full overflow-y-auto">
        <div className="mx-auto max-w-[1180px] px-4 py-6 sm:px-8">

          {/* ── Header ── */}
          <div className="mb-6 flex flex-wrap items-center gap-3.5">
            <h1
              className="m-0 font-display text-[clamp(1.6rem,3.6vw,2.5rem)] uppercase leading-none tracking-[1px] text-[var(--gg-ink)]"
              style={{ textShadow: '3px 3px 0 var(--gg-purple)' }}
            >
              Lobby
            </h1>
            <button
              onClick={copyCode}
              title="Skopiuj link zaproszenia"
              className="gg-tape cursor-pointer bg-[var(--gg-yellow)] font-mono text-[12px] tracking-[2px] text-[#141118] shadow-[3px_3px_0_var(--gg-shadow)]"
            >
              {copied ? 'Skopiowano!' : `Kod: ${roomCode}`}
            </button>
            <span className="inline-flex items-center gap-1.5 border-2 border-dashed border-[var(--gg-sketch)] px-2.5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)]">
              <img src={ggIcon('object', 'lock')} alt="" aria-hidden draggable={false} className="w-3.5" />
              Pokój prywatny
            </span>
            <span className="flex-1" />
            <span className="inline-flex items-center gap-1.5 font-num text-[15px] text-[var(--gg-ink)]">
              <img src={ggIcon('emoji', 'smiley')} alt="" aria-hidden draggable={false} className="w-[18px]" />
              {players.length}/{maxPlayers}
            </span>
            <span className="font-num text-[15px] text-[var(--gg-ink)]">{readyCount}/{players.length} gotowych</span>
            <button
              onClick={copyCode}
              className="cursor-pointer border-[3px] border-[var(--gg-edge)] bg-[var(--gg-lime)] px-3.5 py-2 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[#141118] shadow-[3px_4px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-0.5 active:translate-y-0.5"
            >
              {copied ? 'Skopiowano!' : 'Zaproś'}
            </button>
            <button
              onClick={() => setShowChat(!showChat)}
              aria-pressed={showChat}
              aria-label="Czat"
              className={`relative flex h-[38px] w-[38px] cursor-pointer items-center justify-center border-[3px] border-[var(--gg-edge)] shadow-[2px_3px_0_var(--gg-shadow)] transition-transform duration-150 hover:-translate-y-0.5 ${showChat ? 'bg-[var(--gg-pink)]' : 'bg-[var(--gg-card)]'}`}
            >
              <img src={ggIcon('hexbtn', 'chat-a')} alt="" aria-hidden draggable={false} className="w-6" />
              {chat.filter((m) => !m.isSystem).length > 0 && !showChat && (
                <span className="absolute -right-1.5 -top-1.5 h-2.5 w-2.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-pink)]" />
              )}
            </button>
            <button
              onClick={() => setShowLeaveConfirm(true)}
              className="cursor-pointer border-0 border-b-[3px] border-dashed border-[var(--gg-rule)] bg-transparent px-1 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)] transition-colors hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
            >
              Opuść
            </button>
          </div>

          {error && (
            <p className="mb-4 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] px-4 py-2.5 font-ui text-sm font-bold text-white shadow-[3px_4px_0_var(--gg-shadow)]">
              {error}
            </p>
          )}

          <div className={`grid items-start gap-6 ${showChat ? 'lg:grid-cols-[minmax(0,1fr)_320px]' : ''}`}>
            {/* ── Main column ── */}
            <div className="flex flex-col gap-5">

              {isMutedByHost && (
                <div className={`flex items-center gap-2.5 px-4 py-3 ${CARD} -rotate-[0.3deg]`}>
                  <img src={ggIcon('ui', 'bubble-no-tools')} alt="" aria-hidden draggable={false} className="w-6 shrink-0" />
                  <p className="m-0 font-ui text-xs font-bold text-[var(--gg-pink)]">
                    Zostałeś wyciszony przez hosta. Twoje wiadomości nie są widoczne dla innych.
                  </p>
                </div>
              )}

              {settingsSuggestion && isHost && (
                <div className={`flex flex-col gap-2 px-4 py-3 ${CARD} rotate-[0.3deg]`}>
                  <p className="m-0 font-ui text-[13px] font-bold text-[var(--gg-ink)]">
                    <span className="text-[var(--gg-pink)]">{settingsSuggestion.fromUsername}</span> proponuje zmianę ustawień:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {settingsSuggestion.settings.gamemode && (
                      <span className={`${TAPE} bg-[var(--gg-yellow)] text-[#141118]`}>
                        Tryb: {GAMEMODE_META[settingsSuggestion.settings.gamemode as keyof typeof GAMEMODE_META]?.label ?? settingsSuggestion.settings.gamemode}
                      </span>
                    )}
                    {settingsSuggestion.settings.rounds && (
                      <span className={`${TAPE} bg-[var(--gg-paper)] text-[var(--gg-ink)]`}>Rundy: {settingsSuggestion.settings.rounds}</span>
                    )}
                    {settingsSuggestion.settings.timePerRound !== undefined && (
                      <span className={`${TAPE} bg-[var(--gg-paper)] text-[var(--gg-ink)]`}>
                        Czas: {settingsSuggestion.settings.timePerRound > 0 ? `${settingsSuggestion.settings.timePerRound}s` : '∞'}
                      </span>
                    )}
                    {settingsSuggestion.settings.modifiers?.length ? (
                      <span className={`${TAPE} bg-[var(--gg-purple)] text-white`}>
                        Modyfikatory: {settingsSuggestion.settings.modifiers.map((m) => MODIFIERS[m]?.label).join(', ')}
                      </span>
                    ) : null}
                  </div>
                  <div className="flex gap-3 pt-1">
                    <button
                      onClick={handleAcceptSuggestion}
                      className="cursor-pointer border-[3px] border-[var(--gg-edge)] bg-[var(--gg-lime)] px-3.5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[#141118] shadow-[2px_3px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-y-0.5"
                    >
                      Zastosuj
                    </button>
                    <button
                      onClick={() => setSettingsSuggestion(null)}
                      className="cursor-pointer border-0 border-b-[3px] border-dashed border-[var(--gg-rule)] bg-transparent px-1 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)] hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
                    >
                      Odrzuć
                    </button>
                  </div>
                </div>
              )}

              {lobbyCountdownEndsAt && <LobbyCountdown endsAt={lobbyCountdownEndsAt} />}

              {players.length >= 2 && (
                <div className={`flex items-center gap-3 px-4 py-3 ${CARD} rotate-[0.3deg]`}>
                  <img src={ggIcon('fun', 'gift')} alt="" aria-hidden draggable={false} className="w-7 shrink-0" />
                  <div className="min-w-0 flex-1">
                    {(() => {
                      const rMeta = RESTRICTION_META[room?.settings?.restriction as keyof typeof RESTRICTION_META]
                      const gMeta = GAMEMODE_META[room?.settings?.gamemode as keyof typeof GAMEMODE_META]
                      const tpr = room?.settings?.timePerRound ?? 60
                      const timeBonus = tpr > 0 && tpr <= 15 ? 50 : tpr > 0 && tpr <= 30 ? 30 : tpr > 0 && tpr <= 45 ? 15 : 0
                      const gemBonus = (rMeta?.gemBonus ?? 0) + ('gemBonus' in (gMeta ?? {}) ? (gMeta as { gemBonus?: number }).gemBonus ?? 0 : 0) + timeBonus
                      return (
                        <p className="m-0 font-ui text-[13px] font-bold text-[var(--gg-ink)]">
                          {players.length} graczy · <span className="text-[var(--gg-pink)]">+{xpBonus}% XP</span>
                          {gemBonus > 0 && <span className="text-[var(--gg-cyan)]"> · +{gemBonus}% 💎</span>}
                        </p>
                      )
                    })()}
                    <span className="gg-meta mt-0.5">Zaproś znajomych — zarabiaj więcej!</span>
                  </div>
                  <img src={ggArt('gem')} alt="" aria-hidden draggable={false} className="w-5 shrink-0" />
                </div>
              )}

              {/* Section header */}
              <div className="flex items-center gap-3">
                <span className="gg-meta">Skład · {players.length}/{maxPlayers}</span>
                {isHost && (
                  <span className={`${TAPE} -rotate-1 bg-[var(--gg-yellow)] text-[#141118]`}>
                    <img src={ggIcon('object', 'hat')} alt="" aria-hidden draggable={false} className="w-3.5" />
                    Ty jesteś hostem
                  </span>
                )}
                <span className="gg-rule flex-1" />
              </div>

              {/* 1v1 layout */}
              {isTwoPlayer && (
                <div className="flex items-stretch gap-3">
                  <div className="flex-1">
                    <PlayerLobbyCard
                      player={players[0] ?? null}
                      playerIsHost={players[0]?.username === room?.hostUsername}
                      isCurrentUser={players[0]?.username === username}
                      isHost={isHost}
                      isAdminOrMod={!!(isAdmin || isModerator)}
                      isMuted={localMutes.has(players[0]?.username ?? '')}
                      showHp={showHp}
                      openMenuFor={openMenuFor}
                      setOpenMenuFor={setOpenMenuFor}
                      index={0}
                      onKick={players[0] && isHost && !players[0].isBot && players[0].username !== username ? () => handleKickPlayer(players[0].username) : undefined}
                      onGlobalMute={players[0] && isHost && !players[0].isBot && players[0].username !== username ? () => handleMutePlayer(players[0].username) : undefined}
                      onLocalMute={players[0] && players[0].username !== username ? () => handleLocalMutePlayer(players[0].username) : undefined}
                      onBan={players[0] && (isAdmin || isModerator) && players[0].username !== username ? () => setBanModalTarget(players[0].username) : undefined}
                      emptyLabel="czekamy na gracza"
                    />
                  </div>
                  <VsDivider />
                  <div className="flex-1">
                    <PlayerLobbyCard
                      player={players[1] ?? null}
                      playerIsHost={players[1]?.username === room?.hostUsername}
                      isCurrentUser={players[1]?.username === username}
                      isHost={isHost}
                      isAdminOrMod={!!(isAdmin || isModerator)}
                      isMuted={localMutes.has(players[1]?.username ?? '')}
                      showHp={showHp}
                      openMenuFor={openMenuFor}
                      setOpenMenuFor={setOpenMenuFor}
                      index={1}
                      onKick={players[1] && isHost && !players[1].isBot && players[1].username !== username ? () => handleKickPlayer(players[1].username) : undefined}
                      onGlobalMute={players[1] && isHost && !players[1].isBot && players[1].username !== username ? () => handleMutePlayer(players[1].username) : undefined}
                      onLocalMute={players[1] && players[1].username !== username ? () => handleLocalMutePlayer(players[1].username) : undefined}
                      onBan={players[1] && (isAdmin || isModerator) && players[1].username !== username ? () => setBanModalTarget(players[1].username) : undefined}
                      emptyLabel="czekamy na rywala"
                    />
                  </div>
                </div>
              )}

              {/* Multi-player grid */}
              {!isTwoPlayer && (
                <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))' }}>
                  {players.map((p, i) => (
                    <PlayerLobbyCard
                      key={p.socketId}
                      player={p}
                      index={i}
                      playerIsHost={p.username === room?.hostUsername}
                      isCurrentUser={p.username === username}
                      isHost={isHost}
                      isAdminOrMod={!!(isAdmin || isModerator)}
                      isMuted={localMutes.has(p.username)}
                      showHp={showHp}
                      openMenuFor={openMenuFor}
                      setOpenMenuFor={setOpenMenuFor}
                      onKick={isHost && !p.isBot && p.username !== username ? () => handleKickPlayer(p.username) : undefined}
                      onGlobalMute={isHost && !p.isBot && p.username !== username ? () => handleMutePlayer(p.username) : undefined}
                      onLocalMute={p.username !== username ? () => handleLocalMutePlayer(p.username) : undefined}
                      onBan={(isAdmin || isModerator) && p.username !== username ? () => setBanModalTarget(p.username) : undefined}
                    />
                  ))}
                  {Array.from({ length: emptySlots }).map((_, i) => (
                    <PlayerLobbyCard
                      key={`empty-${i}`}
                      player={null}
                      index={players.length + i}
                      isCurrentUser={false}
                      isHost={isHost}
                      isAdminOrMod={false}
                      isMuted={false}
                      showHp={false}
                      openMenuFor={null}
                      setOpenMenuFor={() => {}}
                    />
                  ))}
                </div>
              )}

              {players.length < 2 && (
                <div className={`flex items-center gap-2.5 px-4 py-3 ${SKETCH} bg-[var(--gg-card)]`}>
                  <img src={ggIcon('ui', 'bubble-alert')} alt="" aria-hidden draggable={false} className="w-6 shrink-0" />
                  <span className="font-ui text-sm text-[var(--gg-muted)]">Potrzeba min. 2 graczy, żeby zacząć</span>
                </div>
              )}

              {/* ── Room settings panel ── */}
              <div className={`overflow-hidden ${CARD} -rotate-[0.3deg]`}>
                <div className="gg-panel-head">
                  <span className="font-num text-[13px] tracking-[2px] text-white">Ustawienia pokoju</span>
                  <button
                    onClick={() => setShowSettingsModal(true)}
                    className="cursor-pointer border-2 border-[#141118] bg-[var(--gg-yellow)] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[#141118] shadow-[2px_2px_0_rgb(0_0_0_/_0.4)] transition-transform duration-150 hover:-translate-y-0.5"
                  >
                    {isHost ? 'Zmień ustawienia' : 'Zaproponuj'}
                  </button>
                </div>
                <div className="flex flex-wrap gap-2.5 px-4 py-3.5">
                  <span className={`${TAPE} bg-[var(--gg-paper)] text-[var(--gg-ink)]`}>{roundsLabel}</span>
                  <span className={`${TAPE} bg-[var(--gg-paper)] text-[var(--gg-ink)]`}>{timeLabel}</span>
                  <span
                    className={`${TAPE} -rotate-1`}
                    style={{ background: modeMeta.color, color: '#141118' }}
                  >
                    <img src={modeMeta.icon} alt="" aria-hidden draggable={false} className="w-3.5" />
                    Tryb: {modeMeta.label}
                  </span>
                  <span className={`${TAPE} rotate-1`} style={{ background: restrictMeta.color, color: restrictMeta.ink }}>
                    Panorama: {restrictMeta.label}
                  </span>
                  {room?.settings?.guessStress && (
                    <span className={`${TAPE} bg-[var(--gg-purple)] text-white`}>
                      Guess Stress −{room.settings.guessStressPercent ?? 25}%
                    </span>
                  )}
                  {room?.settings?.modifiers?.length ? (
                    room.settings.modifiers.map((m) => (
                      <span key={m} className={`${TAPE} bg-[var(--gg-lime)] text-[#141118]`}>
                        <ModIcon icon={MODIFIERS[m]?.icon} size={13} />
                        {MODIFIERS[m]?.label ?? m}
                      </span>
                    ))
                  ) : (
                    <span className="inline-flex items-center border-2 border-dashed border-[var(--gg-sketch)] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
                      Bez modyfikatorów
                    </span>
                  )}
                </div>
                <p className="m-0 px-4 pb-3.5 font-ui text-xs text-[var(--gg-meta)]">
                  {isHost
                    ? 'Jesteś hostem — zmień ustawienia, zanim wszyscy klikną „Gotowy”.'
                    : 'Nie jesteś hostem? Kliknij „Zaproponuj”, aby zasugerować zmiany.'}
                </p>
              </div>

              {/* ── Ready ── */}
              {!myEntry?.ready ? (
                <button
                  onClick={() => handleReady(true)}
                  disabled={players.length < 2}
                  className="w-full -rotate-[0.4deg] cursor-pointer rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-lime)] py-4 font-display text-xl uppercase tracking-[1.5px] text-[#141118] shadow-[0_0_0_3px_var(--gg-halo),5px_7px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-1 active:translate-x-1 active:translate-y-1 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Gotowy · {readyCount}/{players.length}
                </button>
              ) : (
                <button
                  onClick={() => handleReady(false)}
                  className="w-full rotate-[0.4deg] cursor-pointer rounded-[4px] border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-card)] py-4 font-display text-xl uppercase tracking-[1.5px] text-[var(--gg-lime)] transition-colors duration-150 hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
                >
                  ✓ Gotowy · {readyCount}/{players.length}
                </button>
              )}
              {isHost && players.length >= 2 && (
                <span className="gg-meta text-center">
                  Jako host: zaznacz gotowość, żeby rozpocząć 60-sekundowe odliczanie
                </span>
              )}
            </div>

            {/* ── Chat aside (lg+) ── */}
            {showChat && (
              <aside className={`hidden min-h-[480px] overflow-hidden rotate-[0.4deg] lg:flex lg:flex-col ${CARD}`}>
                <ChatPanel
                  messages={chat.filter((m) => !localMutes.has(m.username))}
                  onSend={sendChat}
                  username={username}
                  canChat={!/#guest$/.test(username)}
                />
              </aside>
            )}
          </div>
        </div>
      </div>

      {/* Mobile/tablet chat overlay */}
      {showChat && (
        <div className="fixed inset-0 z-40 flex flex-col bg-[var(--gg-card)] lg:hidden">
          <ChatPanel messages={chat.filter((m) => !localMutes.has(m.username))} onSend={sendChat} username={username} onClose={() => setShowChat(false)} canChat={!/#guest$/.test(username)} />
        </div>
      )}
    </div>
  )
}
