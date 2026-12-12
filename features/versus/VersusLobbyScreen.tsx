'use client'

import { ggArt, ggIcon } from '@/lib/ggAssets'
import { MODIFIERS } from '@/lib/gameSettings'
import { isEliminationMode, type SettingsSuggestion } from '@/lib/versusTypes'
import { COOP_LEVELS, modeRules } from '@/lib/versusModes'
import { ArenaGridBG, VsDivider } from '@/features/versus/VersusDecor'
import { PlayerLobbyCard } from '@/features/versus/PlayerLobbyCard'
import { CreateRoomModal, type RoomFormValues } from '@/features/versus/CreateRoomModal'
import { ReconnectOverlay } from '@/features/versus/ReconnectOverlay'
import { BanModal, LeaveConfirmModal } from '@/features/versus/VersusConfirmModals'
import { ChatPanel } from '@/features/versus/ChatPanel'
import { LobbyCountdown } from '@/features/versus/LobbyCountdown'
import { ModIcon, RESTRICTION_META, gamemodeMeta } from '@/features/versus/versusMeta'
import { LobbyModeHeader, StartBlockerNote, TeamPicker, groupByTeam, roomGemBonus } from '@/features/versus/LobbyModePanel'
import { CARD, SKETCH, TAPE, plural } from '@/features/versus/versusTheme'
import { PowerUpsLobby } from '@/features/versus/PowerUpsLobby'
import { InviteFriendsButton } from '@/components/realtime/InviteFriendsButton'
import type { ChatMsg, Player, RoomState } from '@/features/versus/versusTypes'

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
 * menu. With two or more ready the server starts a 15 s countdown
 * (lobbyCountdownEndsAt); with everyone ready it cuts to a 3.5 s pre-round
 * countdown, so the 3, 2, 1 always plays before round one. Dropping under two
 * players cancels the countdown.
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
  /** `changed` holds only the fields that differ from the room's settings. */
  onSettingsSubmit: (values: RoomFormValues, changed: Partial<RoomFormValues>) => void
  copied: boolean
  copyCode: () => void
  showChat: boolean
  setShowChat: (v: boolean) => void
  chat: ChatMsg[]
  sendChat: (text: string) => void
  socketDisconnected: boolean
  /** Leave for the room list from the reconnect overlay. */
  onGiveUp?: () => void
  showLeaveConfirm: boolean
  setShowLeaveConfirm: (v: boolean) => void
  leaveRoom: () => void
  error: string
  isMutedByHost: boolean
  settingsSuggestion: SettingsSuggestion | null
  setSettingsSuggestion: (v: null) => void
  handleAcceptSuggestion: () => void
  lobbyCountdownEndsAt: number | null
  /** Full length of the running countdown, for the bar. */
  lobbyCountdownMs?: number
  xpBonus: number
  handleReady: (ready: boolean) => void
  showHp: boolean
  /** `class_teams`: play for this class. */
  onSetTeam?: (team: string) => void
}

export function VersusLobbyScreen({
  room, roomCode, username, isHost, isAdmin, isModerator, localMutes,
  openMenuFor, setOpenMenuFor, handleKickPlayer, handleMutePlayer, handleLocalMutePlayer,
  banModalTarget, setBanModalTarget, handleBanPlayer,
  showSettingsModal, setShowSettingsModal, onSettingsSubmit,
  copied, copyCode, showChat, setShowChat, chat, sendChat,
  socketDisconnected, onGiveUp, showLeaveConfirm, setShowLeaveConfirm, leaveRoom,
  error, isMutedByHost, settingsSuggestion, setSettingsSuggestion, handleAcceptSuggestion,
  lobbyCountdownEndsAt, lobbyCountdownMs, xpBonus, handleReady, showHp, onSetTeam,
}: VersusLobbyScreenProps) {
  const players = room?.players ?? []
  const maxPlayers = room?.settings?.maxPlayers ?? 8
  const isTwoPlayer = maxPlayers === 2
  const readyCount = players.filter((p) => p.ready).length
  const everyoneReady = players.length >= 2 && readyCount === players.length
  const roomGamemode = room?.settings?.gamemode ?? 'standard'
  const roomKind = room?.kind ?? 'custom'
  const modeMeta = gamemodeMeta(roomGamemode)
  const rules = modeRules(roomGamemode)
  // Węglarz's seat in `coop` is on top of `maxPlayers`: count people only.
  const humans = rules.coop ? players.filter((p) => !p.isBot) : players
  const coopBot = rules.coop ? players.find((p) => p.isBot) : undefined
  const restrictionKey = (room?.settings?.restriction ?? 'none') as keyof typeof RESTRICTION_META
  const restrictMeta = RESTRICTION_META[restrictionKey] ?? RESTRICTION_META.none
  const emptySlots = Math.max(0, maxPlayers - humans.length)
  const roundsSetting = room?.settings?.rounds ?? 5
  const roundsLabel = isEliminationMode(roomGamemode)
    ? (roundsSetting > 0 ? `limit ${roundsSetting} ${plural(roundsSetting, 'runda', 'rundy', 'rund')}` : 'bez limitu rund')
    : `${roundsSetting} ${plural(roundsSetting, 'runda', 'rundy', 'rund')}`
  const timeLabel = rules.fixedTime
    ? `${rules.fixedTime} s / runda, stałe`
    : room?.settings?.timePerRound
      ? (room.settings.timePerRound >= 60 ? `${room.settings.timePerRound / 60} min / runda` : `${room.settings.timePerRound} s / runda`)
      : 'bez limitu czasu'
  const startBlocker = room?.startBlocker ?? null
  const myEntry = room?.players.find((p) => p.username === username)
  const readyHint = players.length < 2
    ? null
    : startBlocker && readyCount >= 2
      ? 'Gra ruszy dopiero, gdy zniknie ostrzeżenie wyżej.'
      : everyoneReady
      ? 'Wszyscy gotowi, startujemy.'
      : readyCount >= 2
        ? 'Gra ruszy po odliczaniu albo od razu, gdy wszyscy będą gotowi.'
        : 'Gdy 2 osoby są gotowe, rusza 15-sekundowe odliczanie. Gdy gotowi są wszyscy, gra startuje od razu.'

  /** One seat's card in the grid, with the menu actions this viewer may use. */
  function renderSeat(p: Player, i: number) {
    const other = p.username !== username
    return (
      <PlayerLobbyCard
        key={p.socketId}
        player={p}
        index={i}
        playerIsHost={p.username === room?.hostUsername}
        isCurrentUser={!other}
        isHost={isHost}
        isAdminOrMod={!!(isAdmin || isModerator)}
        isMuted={localMutes.has(p.username)}
        showHp={showHp}
        showTeam={rules.teams}
        hpMax={room?.settings?.startHp}
        openMenuFor={openMenuFor}
        setOpenMenuFor={setOpenMenuFor}
        onKick={isHost && !p.isBot && other ? () => handleKickPlayer(p.username) : undefined}
        onGlobalMute={isHost && !p.isBot && other ? () => handleMutePlayer(p.username) : undefined}
        onLocalMute={other && !p.isBot ? () => handleLocalMutePlayer(p.username) : undefined}
        onBan={(isAdmin || isModerator) && other && !p.isBot ? () => setBanModalTarget(p.username) : undefined}
      />
    )
  }

  return (
    <div className="gg-swap-in relative flex flex-col bg-[var(--gg-paper)]" style={{ height: 'var(--gg-stage-h)' }}>
      <ArenaGridBG />
      {socketDisconnected && <ReconnectOverlay onGiveUp={onGiveUp} />}
      {showLeaveConfirm && (
        <LeaveConfirmModal onLeave={leaveRoom} onStay={() => setShowLeaveConfirm(false)} />
      )}
      {banModalTarget && (
        <BanModal targetUsername={banModalTarget} onConfirm={handleBanPlayer} onCancel={() => setBanModalTarget(null)} />
      )}
      {showSettingsModal && roomKind !== 'quick' && (
        <CreateRoomModal
          onClose={() => setShowSettingsModal(false)}
          title={isHost ? 'Ustawienia pokoju' : 'Zaproponuj ustawienia'}
          submitLabel={isHost ? 'Zapisz' : 'Zaproponuj hostowi'}
          variant="edit"
          initial={room?.settings}
          lockMode={roomKind === 'bot'}
          onSubmit={(values, changed) => {
            onSettingsSubmit(values, changed)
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
            {roomKind === 'quick' ? (
              <span className="inline-flex items-center gap-1.5 border-2 border-dashed border-[var(--gg-sketch)] px-2.5 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)]">
                Szybki mecz
              </span>
            ) : roomKind === 'bot' ? (
              <span className="inline-flex items-center gap-1.5 border-2 border-dashed border-[var(--gg-sketch)] px-2.5 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)]">
                Mecz z botem
              </span>
            ) : room?.isPrivate ? (
              <span className="inline-flex items-center gap-1.5 border-2 border-dashed border-[var(--gg-sketch)] px-2.5 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)]">
                <img src={ggIcon('object', 'lock')} alt="" aria-hidden draggable={false} className="w-3.5" />
                Pokój prywatny
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 border-2 border-dashed border-[var(--gg-sketch)] px-2.5 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)]">
                Pokój publiczny
              </span>
            )}
            <span className="flex-1" />
            <span className="inline-flex items-center gap-1.5 font-num text-[15px] text-[var(--gg-ink)]">
              <img src={ggIcon('emoji', 'smiley')} alt="" aria-hidden draggable={false} className="w-[18px]" />
              {humans.length}/{maxPlayers}
              {coopBot && <span className="font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)]">+ {coopBot.displayName}</span>}
            </span>
            <span className="font-num text-[15px] text-[var(--gg-ink)]">{readyCount}/{players.length} gotowych</span>
            {/* Online friends and recent rivals, invited by name (components/realtime).
                A full room has no seat to offer (an accepted duel is 2/2). */}
            {roomKind === 'custom' && emptySlots > 0 && <InviteFriendsButton roomCode={roomCode} />}
            <button
              onClick={copyCode}
              className="cursor-pointer border-[3px] border-[var(--gg-edge)] bg-[var(--gg-lime)] px-3.5 py-2 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#141118] shadow-[3px_4px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-0.5 active:translate-y-0.5"
            >
              {copied ? 'Skopiowano!' : roomKind === 'custom' ? 'Kopiuj link' : 'Zaproś'}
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
              {room?.settings && <LobbyModeHeader settings={room.settings} />}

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
                        Tryb: {gamemodeMeta(settingsSuggestion.settings.gamemode).label}
                      </span>
                    )}
                    {settingsSuggestion.settings.coopLevel && (
                      <span className={`${TAPE} bg-[var(--gg-paper)] text-[var(--gg-ink)]`}>
                        Węglarz: {COOP_LEVELS[settingsSuggestion.settings.coopLevel]?.label ?? settingsSuggestion.settings.coopLevel}
                      </span>
                    )}
                    {settingsSuggestion.settings.rounds !== undefined && (
                      <span className={`${TAPE} bg-[var(--gg-paper)] text-[var(--gg-ink)]`}>
                        Rundy: {settingsSuggestion.settings.rounds > 0 ? settingsSuggestion.settings.rounds : 'bez limitu'}
                      </span>
                    )}
                    {settingsSuggestion.settings.timePerRound !== undefined && (
                      <span className={`${TAPE} bg-[var(--gg-paper)] text-[var(--gg-ink)]`}>
                        Czas: {settingsSuggestion.settings.timePerRound > 0 ? `${settingsSuggestion.settings.timePerRound}s` : 'bez limitu'}
                      </span>
                    )}
                    {settingsSuggestion.settings.startHp !== undefined && (
                      <span className={`${TAPE} bg-[var(--gg-paper)] text-[var(--gg-ink)]`}>
                        Start HP: {settingsSuggestion.settings.startHp}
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
                      className="cursor-pointer border-[3px] border-[var(--gg-edge)] bg-[var(--gg-lime)] px-3.5 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#141118] shadow-[2px_3px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-y-0.5"
                    >
                      Zastosuj
                    </button>
                    <button
                      onClick={() => setSettingsSuggestion(null)}
                      className="cursor-pointer border-0 border-b-[3px] border-dashed border-[var(--gg-rule)] bg-transparent px-1 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)] hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
                    >
                      Odrzuć
                    </button>
                  </div>
                </div>
              )}

              {lobbyCountdownEndsAt && <LobbyCountdown endsAt={lobbyCountdownEndsAt} durationMs={lobbyCountdownMs} />}

              {players.length >= 2 && (
                <div className={`flex items-center gap-3 px-4 py-3 ${CARD} rotate-[0.3deg]`}>
                  <img src={ggIcon('fun', 'gift')} alt="" aria-hidden draggable={false} className="w-7 shrink-0" />
                  <div className="min-w-0 flex-1">
                    {(() => {
                      // The same functions the server pays with (lib/gems.ts).
                      const gems = room?.settings ? roomGemBonus(room.settings) : { total: 0, modeShare: 0, winnersOnly: false }
                      return (
                        <p className="m-0 font-ui text-[13px] font-bold text-[var(--gg-ink)]">
                          {humans.length} graczy · <span className="text-[var(--gg-pink)]">+{xpBonus}% XP</span>
                          {gems.total > 0 && <span className="text-[var(--gg-cyan)]"> · +{gems.total}% 💎</span>}
                          {gems.winnersOnly && gems.modeShare > 0 && <span className="text-[var(--gg-cyan)]"> · +{gems.modeShare}% 💎 dla zwycięzców</span>}
                        </p>
                      )
                    })()}
                    {/* Its own line, balanced, so a phone breaks it in the middle
                        instead of leaving "WIĘCEJ!" alone; 11 px, not gg-meta's 9. */}
                    <span className="mt-0.5 block text-balance font-mono text-[11px] font-bold uppercase leading-[1.25] tracking-[1px] text-[var(--gg-muted)]">
                      Zaproś znajomych i zarabiaj więcej!
                    </span>
                  </div>
                  <img src={ggArt('gem')} alt="" aria-hidden draggable={false} className="w-5 shrink-0" />
                </div>
              )}

              {/* Section header */}
              <div className="flex items-center gap-3">
                <span className="gg-meta">{rules.coop ? 'Drużyna' : 'Skład'} · {humans.length}/{maxPlayers}</span>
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
                      showTeam={rules.teams}
                      hpMax={room?.settings?.startHp}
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
                      showTeam={rules.teams}
                      hpMax={room?.settings?.startHp}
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

              {/* `class_teams`: which class you play for */}
              {rules.teams && onSetTeam && (
                <TeamPicker me={myEntry} players={players} onSetTeam={onSetTeam} />
              )}

              {/* Multi-player grid. In `class_teams` one block per class, so
                  the sides are visible before the start; in `coop` the team,
                  then Węglarz on his own. */}
              {!isTwoPlayer && rules.teams && groupByTeam(players).map((group, gi) => (
                <div key={group.team ?? '-'} className="flex flex-col gap-2.5">
                  <div className="flex items-center gap-2.5">
                    <span className={`${TAPE} ${gi % 2 === 0 ? '-rotate-1' : 'rotate-1'} ${group.team ? 'bg-[#B18FE0] text-[#141118]' : 'bg-[var(--gg-paper)] text-[var(--gg-muted)]'}`}>
                      {group.team ? `Klasa ${group.team}` : 'Bez klasy'}
                    </span>
                    <span className="gg-meta">{group.players.length} {plural(group.players.length, 'osoba', 'osoby', 'osób')}</span>
                    <span className="gg-rule flex-1" />
                  </div>
                  <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))' }}>
                    {group.players.map((p, i) => renderSeat(p, i))}
                  </div>
                </div>
              ))}
              {!isTwoPlayer && (
                <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))' }}>
                  {!rules.teams && humans.map((p, i) => renderSeat(p, i))}
                  {Array.from({ length: emptySlots }).map((_, i) => (
                    <PlayerLobbyCard
                      key={`empty-${i}`}
                      player={null}
                      index={humans.length + i}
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
              {coopBot && (
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-center gap-3">
                    <span className="gg-meta">Przeciwnik drużyny</span>
                    <span className="gg-rule flex-1" />
                  </div>
                  <div className="max-w-[260px]">{renderSeat(coopBot, 0)}</div>
                </div>
              )}

              {startBlocker && players.length >= 2 && <StartBlockerNote text={startBlocker} />}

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
                  {/* Quick-match settings come from the queue and the server
                      refuses changes there (lobbySettingsHandlers.ts). */}
                  {roomKind === 'quick' ? (
                    <span className="font-mono text-[11px] font-bold uppercase tracking-[1px] text-white/80">Szybki mecz</span>
                  ) : (
                    <button
                      onClick={() => setShowSettingsModal(true)}
                      className="inline-flex min-h-11 cursor-pointer items-center border-2 border-[#141118] bg-[var(--gg-yellow)] px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#141118] shadow-[2px_2px_0_rgb(0_0_0_/_0.4)] transition-transform duration-150 hover:-translate-y-0.5"
                    >
                      {isHost ? 'Zmień ustawienia' : 'Zaproponuj'}
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-2.5 px-4 py-3.5">
                  <span className={`${TAPE} bg-[var(--gg-paper)] text-[var(--gg-ink)]`}>{roundsLabel}</span>
                  <span className={`${TAPE} bg-[var(--gg-paper)] text-[var(--gg-ink)]`}>{timeLabel}</span>
                  {rules.hp && (
                    <span className={`${TAPE} bg-[var(--gg-paper)] text-[var(--gg-ink)]`}>Start {room?.settings?.startHp ?? 1000} HP</span>
                  )}
                  {rules.coop && (
                    <span className={`${TAPE} bg-[var(--gg-paper)] text-[var(--gg-ink)]`}>
                      Węglarz: {COOP_LEVELS[room?.settings?.coopLevel ?? 'normal'].label}
                    </span>
                  )}
                  <span
                    className={`${TAPE} -rotate-1`}
                    style={{ background: modeMeta.color, color: modeMeta.ink }}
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
                    <span className="inline-flex items-center border-2 border-dashed border-[var(--gg-sketch)] px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
                      Bez modyfikatorów
                    </span>
                  )}
                </div>
                <p className="m-0 px-4 pb-3.5 font-ui text-xs text-[var(--gg-meta)]">
                  {roomKind === 'quick'
                    ? 'Szybki mecz ma stałe ustawienia kolejki, bez power-upów.'
                    : isHost
                      ? 'Jesteś hostem: zmień ustawienia, zanim wszyscy klikną „Gotowy”.'
                      : 'Nie jesteś hostem? Kliknij „Zaproponuj”, aby zasugerować zmiany.'}
                </p>
                {room?.settings && (
                  <PowerUpsLobby
                    settings={room.settings}
                    kind={roomKind}
                    isHost={isHost}
                    // Quick-match settings are fixed (the server refuses changes).
                    onToggle={roomKind === 'quick' ? undefined : (next) => onSettingsSubmit(
                      { ...room.settings, name: '', isPrivate: room.isPrivate ?? false, powerUps: next },
                      { powerUps: next },
                    )}
                  />
                )}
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
              {readyHint && (
                <span className="gg-meta text-center">{readyHint}</span>
              )}
            </div>

            {/* ── Chat aside (lg+) ──
                The aside only has a min height, so the panel's own h-full
                resolves to auto there and its message log (absolutely
                positioned in a flex-1 box) collapsed to 0 px: the panel has
                to grow as a flex item instead. */}
            {showChat && (
              <aside className={`hidden min-h-[480px] overflow-hidden rotate-[0.4deg] lg:flex lg:flex-col [&>*]:min-h-0 [&>*]:flex-1 ${CARD}`}>
                <ChatPanel
                  messages={chat.filter((m) => !localMutes.has(m.username))}
                  hiddenUsers={localMutes}
                  onSend={sendChat}
                  username={username}
                  canChat={!/#guest$/.test(username)}
                />
              </aside>
            )}
          </div>
        </div>
      </div>

      {/* Mobile/tablet chat overlay. It starts under the HUD (sticky, z-50):
          from inset-0 the HUD hid the panel head and its close button. */}
      {showChat && (
        <div className="fixed inset-x-0 bottom-[var(--gg-dock-h)] top-[var(--gg-hud-h)] z-40 flex flex-col bg-[var(--gg-card)] lg:hidden">
          <ChatPanel messages={chat.filter((m) => !localMutes.has(m.username))} hiddenUsers={localMutes} onSend={sendChat} username={username} onClose={() => setShowChat(false)} canChat={!/#guest$/.test(username)} />
        </div>
      )}
    </div>
  )
}
