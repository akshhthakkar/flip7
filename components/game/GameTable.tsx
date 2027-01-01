'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookOpen,
  Layers,
  LogOut,
  Shield,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CardBack, PlayingCard } from '@/components/cards/PlayingCard';
import { AvatarBadge } from '@/components/game/AvatarBadge';
import { PowerTargetModal } from '@/components/game/PowerTargetModal';
import { RoundSummaryModal } from '@/components/game/RoundSummaryModal';
import { WinnerScreen } from '@/components/game/WinnerScreen';
import { GOLDEN_COLLECTION_TARGET } from '@/lib/game/deck';
import { calculateScore } from '@/lib/game/scoring';
import { useUiStore } from '@/lib/stores/uiStore';
import type {
  GameEventDoc,
  PlayerDoc,
  PublicGameStateDoc,
  RoomDoc,
} from '@/lib/game/types';

function findDuplicateValues(cards: { value: number }[]): Set<number> {
  const seen = new Set<number>();
  const dups = new Set<number>();
  for (const c of cards) {
    if (seen.has(c.value)) dups.add(c.value);
    seen.add(c.value);
  }
  return dups;
}

export function GameTable({
  room,
  players,
  state,
  events,
  localUid,
  onDraw,
  onBank,
  onSelectTarget,
  onNextRound,
  onRematch,
  onLeave,
}: {
  room: RoomDoc;
  players: Record<string, PlayerDoc>;
  state: PublicGameStateDoc;
  events: GameEventDoc[];
  localUid: string;
  onDraw: () => Promise<void>;
  onBank: () => Promise<void>;
  onSelectTarget: (targetUid: string) => Promise<void>;
  onNextRound: () => Promise<void>;
  onRematch: () => Promise<void>;
  onLeave: () => Promise<void>;
}) {
  const [busyAction, setBusyAction] = useState<'draw' | 'bank' | null>(null);
  const [msLeft, setMsLeft] = useState(0);

  const muted = useUiStore((s) => s.muted);
  const toggleMute = useUiStore((s) => s.toggleMute);
  const setRulesOpen = useUiStore((s) => s.setRulesOpen);

  useEffect(() => {
    if (!room.turnTimerEnabled || !state.turnDeadlineMs) return;
    const tick = () => {
      setMsLeft(Math.max(0, state.turnDeadlineMs - Date.now()));
    };
    const initTimer = window.setTimeout(tick, 0);
    const id = window.setInterval(tick, 120);
    return () => {
      window.clearTimeout(initTimer);
      window.clearInterval(id);
    };
  }, [room.turnTimerEnabled, state.turnDeadlineMs]);

  const activeMsLeft = room.turnTimerEnabled && state.turnDeadlineMs ? msLeft : 0;
  const activeSecondsLeft = Math.ceil(activeMsLeft / 1000);
  const timerRatio =
    room.turnTimerEnabled && room.turnTimerSeconds > 0
      ? Math.min(1, Math.max(0, activeMsLeft / (room.turnTimerSeconds * 1000)))
      : 0;
  const timerUrgent = room.turnTimerEnabled && activeSecondsLeft > 0 && activeSecondsLeft <= 7;

  const localPlayer = players[localUid];
  const isHost = room.hostId === localUid;
  const isForcedForMe =
    state.phase === 'FORCED_DRAW' && state.forcedDraw?.targetId === localUid;
  const isMyRegularTurn =
    state.phase === 'PLAYER_TURN' && state.currentPlayerId === localUid;
  const canDraw =
    (isMyRegularTurn || isForcedForMe) &&
    localPlayer?.status === 'ACTIVE' &&
    !busyAction;
  const canBank =
    isMyRegularTurn && localPlayer?.status === 'ACTIVE' && !busyAction;

  const opponents = useMemo(
    () =>
      room.playerOrder
        .filter((id) => id !== localUid)
        .map((id) => players[id])
        .filter((p): p is PlayerDoc => Boolean(p)),
    [room.playerOrder, localUid, players]
  );

  const activeTurnPlayer = state.currentPlayerId ? players[state.currentPlayerId] : null;
  const latestActor = state.latestActorId ? players[state.latestActorId] : null;
  const latestEvent = events[0] ?? null;

  const localBreakdown = useMemo(() => {
    if (!localPlayer) return null;
    return calculateScore(
      localPlayer.numberCards,
      localPlayer.modifierCards,
      localPlayer.extraShieldBonus,
      localPlayer.status === 'BUSTED'
    );
  }, [localPlayer]);

  const localDups = useMemo(
    () => findDuplicateValues(localPlayer?.numberCards ?? []),
    [localPlayer?.numberCards]
  );

  const handleDraw = useCallback(async () => {
    if (!canDraw) return;
    setBusyAction('draw');
    try {
      await onDraw();
    } finally {
      setBusyAction(null);
    }
  }, [canDraw, onDraw]);

  const handleBank = useCallback(async () => {
    if (!canBank) return;
    setBusyAction('bank');
    try {
      await onBank();
    } finally {
      setBusyAction(null);
    }
  }, [canBank, onBank]);

  // Tactile desktop keyboard shortcuts: D / Space to Draw, B to Bank
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (state.phase === 'SELECTING_TARGET' || state.phase === 'ROUND_END' || state.phase === 'GAME_END') {
        return;
      }
      const key = e.key.toLowerCase();
      if ((key === 'd' || key === ' ') && canDraw) {
        e.preventDefault();
        void handleDraw();
      } else if (key === 'b' && canBank) {
        e.preventDefault();
        void handleBank();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canDraw, canBank, handleDraw, handleBank, state.phase]);

  if (state.phase === 'GAME_END') {
    return (
      <WinnerScreen
        state={state}
        players={players}
        playerOrder={room.playerOrder}
        isHost={isHost}
        onRematch={onRematch}
      />
    );
  }

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-6xl flex-col px-4 sm:px-6 pb-24 md:pb-6">
      {/* Minimal Top Bar */}
      <header className="flex items-center justify-between gap-3 py-3 border-b border-[#F4EBDA]/10">
        <div className="flex items-center gap-3 min-w-0">
          <span className="font-display text-lg sm:text-xl font-bold tracking-[0.06em] text-[#F4EBDA] whitespace-nowrap">
            RISK RELAY
          </span>
          <span className="text-xs font-semibold tracking-wider text-[#DFB464] tabular-nums whitespace-nowrap">
            R{String(state.roundNumber).padStart(2, '0')}
          </span>
          <span className="hidden md:inline text-xs text-[#8CA39B] tabular-nums whitespace-nowrap">
            · {room.code} · First to {room.winningScore}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setRulesOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#CBD8D3] hover:text-[#F4EBDA] hover:bg-[#F4EBDA]/5 transition-colors whitespace-nowrap"
          >
            <BookOpen className="w-4 h-4" />
            <span className="hidden sm:inline">Rules</span>
          </button>
          <button
            type="button"
            onClick={toggleMute}
            className="rounded-lg p-1.5 text-[#CBD8D3] hover:text-[#F4EBDA] hover:bg-[#F4EBDA]/5 transition-colors"
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => void onLeave()}
            className="rounded-lg p-1.5 text-[#E36B6B] hover:bg-[#E36B6B]/10 transition-colors"
            aria-label="Leave match"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Open-table minimal Opponent Seats */}
      <section
        aria-label="Opponents"
        className="mt-4 flex gap-3 overflow-x-auto no-scrollbar pb-2 sm:grid sm:grid-cols-2 lg:grid-cols-3 sm:overflow-visible"
      >
        {opponents.map((opp) => {
          const isTurn =
            state.currentPlayerId === opp.uid &&
            (state.phase === 'PLAYER_TURN' ||
              state.phase === 'FORCED_DRAW' ||
              state.phase === 'SELECTING_TARGET');
          const oppDups = findDuplicateValues(opp.numberCards);
          const oppUnique = new Set(opp.numberCards.map((c) => c.value)).size;

          return (
            <motion.div
              key={opp.uid}
              layout
              className={`min-w-[196px] sm:min-w-0 shrink-0 rounded-xl px-3.5 py-3 transition-colors border ${
                isTurn
                  ? 'border-[#DFB464]/80 bg-[#14332C]'
                  : opp.status === 'BUSTED'
                    ? 'border-[#E36B6B]/25 bg-[#201616]/55 opacity-75'
                    : opp.status === 'BANKED'
                      ? 'border-[#63C996]/25 bg-[#112924]/55'
                      : 'border-[#F4EBDA]/8 bg-[#112924]/40'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <AvatarBadge avatarId={opp.avatarId} size="xs" />
                  <span className="text-sm font-semibold text-[#F4EBDA] truncate">
                    {opp.displayName}
                  </span>
                </div>
                <span className="font-display text-xl font-bold text-[#F4EBDA] tabular-nums leading-none">
                  {opp.cumulativeScore}
                </span>
              </div>

              <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-[#8CA39B] tabular-nums">
                <span
                  className={
                    opp.status === 'BUSTED'
                      ? 'text-[#E36B6B] font-medium'
                      : opp.status === 'BANKED'
                        ? 'text-[#63C996] font-medium'
                        : isTurn
                          ? 'text-[#DFB464] font-medium'
                          : ''
                  }
                >
                  {isTurn
                    ? 'Playing'
                    : opp.status === 'BUSTED'
                      ? 'Busted'
                      : opp.status === 'BANKED'
                        ? 'Banked'
                        : 'Active'}
                  {opp.hasShield ? ' · Shield' : ''}
                  {!opp.connected ? ' · Offline' : ''}
                </span>
                <span>
                  +{opp.roundScore} · {oppUnique}/6
                </span>
              </div>

              <div className="mt-2.5 flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5">
                {opp.numberCards.map((card) => (
                  <PlayingCard
                    key={card.id}
                    card={card}
                    size="xs"
                    duplicate={opp.status === 'BUSTED' && oppDups.has(card.value)}
                  />
                ))}
                {opp.modifierCards.map((mod) => (
                  <PlayingCard key={mod.id} card={mod} size="xs" />
                ))}
              </div>
            </motion.div>
          );
        })}
      </section>

      {/* Center Stage: Live Timer + Deck + Latest Card */}
      <section className="my-auto flex flex-col items-center justify-center py-6 sm:py-8 gap-5">
        <div className="flex flex-col items-center gap-2 w-full max-w-xs">
          <AnimatePresence mode="wait">
            <motion.div
              key={`${state.phase}-${state.currentPlayerId}-${state.forcedDraw?.remaining ?? 0}`}
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 4 }}
              transition={{ duration: 0.16 }}
              className="flex items-center justify-center gap-2 text-center"
            >
              {isForcedForMe ? (
                <span className="inline-flex items-center gap-1.5 text-sm font-bold tracking-wide text-[#F3DC3B]">
                  <Layers className="w-4 h-4" />
                  <span>Draw {state.forcedDraw?.remaining} forced</span>
                </span>
              ) : isMyRegularTurn ? (
                <span className="text-sm font-bold tracking-wider text-[#DFB464]">
                  YOUR TURN
                  {room.turnTimerEnabled && activeSecondsLeft > 0 ? (
                    <span className={`ml-2 tabular-nums ${timerUrgent ? 'text-[#E36B6B]' : 'text-[#F4EBDA]'}`}>
                      {activeSecondsLeft}s
                    </span>
                  ) : null}
                </span>
              ) : (
                <span className="text-sm font-medium text-[#8CA39B] tabular-nums">
                  {activeTurnPlayer
                    ? state.phase === 'FORCED_DRAW'
                      ? `${activeTurnPlayer.displayName} draws (${state.forcedDraw?.remaining} left)`
                      : `${activeTurnPlayer.displayName}’s turn`
                    : 'Scoring round…'}
                  {room.turnTimerEnabled && activeSecondsLeft > 0 ? ` · ${activeSecondsLeft}s` : ''}
                </span>
              )}
            </motion.div>
          </AnimatePresence>

          {/* Smooth brass countdown rail */}
          {room.turnTimerEnabled && state.turnDeadlineMs > 0 && (
            <div className="h-[3px] w-full overflow-hidden rounded-full bg-[#F4EBDA]/10">
              <div
                className={`h-full rounded-full transition-[width,background-color] duration-150 ${
                  timerUrgent ? 'bg-[#E36B6B]' : isMyRegularTurn || isForcedForMe ? 'bg-[#DFB464]' : 'bg-[#63C996]/60'
                }`}
                style={{ width: `${timerRatio * 100}%` }}
              />
            </div>
          )}
        </div>

        {/* Draw Pile + Latest Drawn Card */}
        <div className="flex items-center justify-center gap-7 sm:gap-12">
          <button
            type="button"
            disabled={!canDraw}
            onClick={() => void handleDraw()}
            className={`group flex flex-col items-center gap-2.5 focus:outline-none ${
              canDraw ? 'cursor-pointer' : 'cursor-default opacity-85'
            }`}
            aria-label="Draw next card from deck"
          >
            <div className="relative">
              {/* Staggered 3-card physical deck thickness */}
              <div
                aria-hidden="true"
                className="absolute top-2 left-2 w-[98px] h-[140px] sm:w-[126px] sm:h-[180px] rounded-[11px] sm:rounded-[13px] bg-[#071512] border border-[#F4EBDA]/8"
              />
              <div
                aria-hidden="true"
                className="absolute top-1 left-1 w-[98px] h-[140px] sm:w-[126px] sm:h-[180px] rounded-[11px] sm:rounded-[13px] bg-[#16362E] border border-[#F4EBDA]/12"
              />
              <motion.div
                whileHover={canDraw ? { y: -6, rotate: -1.5, scale: 1.03 } : undefined}
                whileTap={canDraw ? { y: 0, scale: 0.96 } : undefined}
                transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                className="relative"
              >
                <CardBack size="md" className="sm:hidden" count={state.deckCount} />
                <CardBack size="lg" className="hidden sm:block" count={state.deckCount} />
              </motion.div>
            </div>
            <span className="text-xs text-[#8CA39B] tabular-nums">
              {state.deckCount} left
            </span>
          </button>

          <div className="flex flex-col items-center gap-2.5">
            <div className="flex items-center justify-center w-[98px] h-[140px] sm:w-[126px] sm:h-[180px]">
              <AnimatePresence mode="wait">
                {state.latestCard ? (
                  <motion.div
                    key={`${state.version}-${state.latestCard.id}`}
                    initial={{ opacity: 0, rotateY: -78, scale: 0.84, x: -34 }}
                    animate={{ opacity: 1, rotateY: 0, scale: 1, x: 0 }}
                    exit={{ opacity: 0, scale: 0.92 }}
                    transition={{ type: 'spring', stiffness: 320, damping: 26 }}
                  >
                    <PlayingCard
                      card={state.latestCard}
                      size="md"
                      className="sm:hidden"
                      highlighted
                    />
                    <PlayingCard
                      card={state.latestCard}
                      size="lg"
                      className="hidden sm:block"
                      highlighted
                    />
                  </motion.div>
                ) : (
                  <div className="flex h-full w-full items-center justify-center rounded-[12px] border border-dashed border-[#F4EBDA]/15 text-center px-3 text-xs text-[#8CA39B]/60">
                    Last card drawn
                  </div>
                )}
              </AnimatePresence>
            </div>
            <span className="text-xs text-[#CBD8D3] max-w-[140px] truncate text-center">
              {latestActor && state.latestCard ? latestActor.displayName : 'Ready'}
            </span>
          </div>
        </div>

        {/* Clean single-line reactive event caption */}
        <div className="min-h-[20px] flex items-center justify-center">
          <AnimatePresence mode="wait">
            {latestEvent && (
              <motion.p
                key={latestEvent.id ?? latestEvent.message}
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -5 }}
                transition={{ duration: 0.18 }}
                className="text-xs sm:text-sm text-[#8CA39B] text-center max-w-md px-3"
              >
                {latestEvent.message}
              </motion.p>
            )}
          </AnimatePresence>
        </div>
      </section>

      {/* Local Player Hand Area */}
      {localPlayer && localBreakdown && (
        <section
          aria-label="Your Hand"
          className={`rounded-2xl border p-4 sm:p-5 transition-colors duration-200 ${
            localPlayer.status === 'BUSTED'
              ? 'border-[#E36B6B]/45 bg-[#241616]/80 animate-bust-shake'
              : isMyRegularTurn || isForcedForMe
                ? 'border-[#DFB464]/60 bg-[#122E27]/95'
                : 'border-[#F4EBDA]/10 bg-[#112924]/80'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <AvatarBadge avatarId={localPlayer.avatarId} size="md" />
              <div className="min-w-0">
                <p className="text-xs text-[#8CA39B] truncate">
                  {localPlayer.displayName} · Total{' '}
                  <strong className="text-[#F4EBDA] tabular-nums">
                    {localPlayer.cumulativeScore}
                  </strong>
                </p>
                <div className="flex items-baseline gap-2.5 mt-0.5">
                  <motion.span
                    key={localPlayer.roundScore}
                    initial={{ scale: 1.18, color: '#DFB464' }}
                    animate={{ scale: 1, color: '#F4EBDA' }}
                    transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                    className="font-display text-4xl font-bold tabular-nums leading-none"
                  >
                    {localPlayer.roundScore}
                  </motion.span>
                  <span className="text-xs text-[#8CA39B]">
                    {localPlayer.status === 'BUSTED' ? (
                      <span className="text-[#E36B6B] font-semibold">Busted</span>
                    ) : localPlayer.status === 'BANKED' ? (
                      <span className="text-[#63C996] font-semibold">Banked</span>
                    ) : (
                      'round pts'
                    )}
                  </span>
                </div>
              </div>
            </div>

            {/* Minimal 6-segment Golden Collection track */}
            <div className="flex flex-col items-start sm:items-end gap-1.5">
              <div className="flex items-center gap-1.5">
                {Array.from({ length: GOLDEN_COLLECTION_TARGET }, (_, i) => {
                  const filled = i < localBreakdown.uniqueCount;
                  return (
                    <motion.span
                      key={i}
                      animate={{
                        scale: filled ? 1 : 0.96,
                        backgroundColor: filled ? '#DFB464' : 'rgba(244, 235, 218, 0.1)',
                      }}
                      transition={{ duration: 0.2 }}
                      className="h-2 w-6 sm:w-7 rounded-full"
                      aria-hidden="true"
                    />
                  );
                })}
              </div>
              <span className="text-xs text-[#8CA39B] tabular-nums">
                {localBreakdown.uniqueCount}/{GOLDEN_COLLECTION_TARGET} unique for +20 bonus
              </span>
            </div>
          </div>

          {/* Interactive cards row */}
          <div className="mt-4 flex items-center gap-2 sm:gap-3 overflow-x-auto no-scrollbar pt-2 pb-1">
            {localPlayer.numberCards.map((card) => (
              <motion.div
                key={card.id}
                initial={{ opacity: 0, y: 16, scale: 0.92 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                whileHover={{ y: -8 }}
                transition={{ type: 'spring', stiffness: 320, damping: 24 }}
                className="shrink-0"
              >
                <PlayingCard
                  card={card}
                  size="sm"
                  className="sm:hidden"
                  duplicate={localPlayer.status === 'BUSTED' && localDups.has(card.value)}
                />
                <PlayingCard
                  card={card}
                  size="md"
                  className="hidden sm:block"
                  duplicate={localPlayer.status === 'BUSTED' && localDups.has(card.value)}
                />
              </motion.div>
            ))}

            {localPlayer.modifierCards.map((mod) => (
              <motion.div
                key={mod.id}
                initial={{ opacity: 0, y: 16, scale: 0.92 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                whileHover={{ y: -8 }}
                transition={{ type: 'spring', stiffness: 320, damping: 24 }}
                className="shrink-0"
              >
                <PlayingCard card={mod} size="sm" className="sm:hidden" />
                <PlayingCard card={mod} size="md" className="hidden sm:block" />
              </motion.div>
            ))}

            {localPlayer.hasShield && (
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                whileHover={{ y: -8 }}
                transition={{ type: 'spring', stiffness: 320, damping: 24 }}
                className="shrink-0"
              >
                <PlayingCard
                  card={{ id: 'held-shield', category: 'power', power: 'SHIELD', label: 'Shield' }}
                  size="sm"
                  className="sm:hidden"
                  highlighted
                />
                <PlayingCard
                  card={{ id: 'held-shield', category: 'power', power: 'SHIELD', label: 'Shield' }}
                  size="md"
                  className="hidden sm:block"
                  highlighted
                />
              </motion.div>
            )}

            {localPlayer.extraShieldBonus > 0 && (
              <div className="shrink-0 flex flex-col items-center justify-center rounded-xl border border-[#DFB464]/35 bg-[#DFB464]/10 px-3 py-2 text-xs font-semibold text-[#F4EBDA] tabular-nums">
                <Shield className="w-4 h-4 mb-0.5 text-[#DFB464]" />
                <span>+{localPlayer.extraShieldBonus}</span>
              </div>
            )}
          </div>

          {/* Desktop Action Row */}
          <div className="mt-4 hidden md:flex items-center justify-between gap-3 border-t border-[#F4EBDA]/10 pt-4">
            <span className="text-[11px] text-[#8CA39B]/75">
              Shortcuts: <kbd className="font-mono text-[#F4EBDA]/80">D</kbd> draw ·{' '}
              <kbd className="font-mono text-[#F4EBDA]/80">B</kbd> bank
            </span>
            <div className="flex items-center gap-2.5">
              <motion.button
                type="button"
                disabled={!canBank}
                whileTap={canBank ? { scale: 0.97 } : undefined}
                onClick={() => void handleBank()}
                className="rounded-xl border border-[#63C996]/55 bg-[#63C996]/12 px-6 py-3 text-sm font-bold tracking-wide text-[#63C996] hover:bg-[#63C996] hover:text-[#0A2518] disabled:opacity-30 disabled:cursor-not-allowed transition-colors tabular-nums"
              >
                {busyAction === 'bank' ? 'Banking…' : `Bank ${localPlayer.roundScore}`}
              </motion.button>
              <motion.button
                type="button"
                disabled={!canDraw}
                whileTap={canDraw ? { scale: 0.97 } : undefined}
                onClick={() => void handleDraw()}
                className="rounded-xl bg-[#DFB464] px-8 py-3 text-sm font-bold tracking-wide text-[#0B1F1B] hover:bg-[#EAC67E] disabled:opacity-30 disabled:cursor-not-allowed transition-colors shadow-lg"
              >
                {busyAction === 'draw' ? 'Drawing…' : 'Draw Card'}
              </motion.button>
            </div>
          </div>
        </section>
      )}

      {/* Mobile Fixed Thumb Bar (compact, calm) */}
      {localPlayer && (
        <div className="fixed inset-x-0 bottom-0 z-30 flex md:hidden items-center gap-2.5 border-t border-[#F4EBDA]/12 bg-[#091A16]/95 px-3.5 py-3 backdrop-blur-sm">
          <motion.button
            type="button"
            disabled={!canDraw}
            whileTap={canDraw ? { scale: 0.97 } : undefined}
            onClick={() => void handleDraw()}
            className="flex-1 rounded-xl bg-[#DFB464] py-3.5 text-sm font-bold tracking-wide text-[#0B1F1B] disabled:opacity-30 disabled:cursor-not-allowed transition-opacity"
          >
            {busyAction === 'draw' ? 'Drawing…' : 'Draw Card'}
          </motion.button>
          <motion.button
            type="button"
            disabled={!canBank}
            whileTap={canBank ? { scale: 0.97 } : undefined}
            onClick={() => void handleBank()}
            className="flex-1 rounded-xl bg-[#63C996] py-3.5 text-sm font-bold tracking-wide text-[#0A2518] disabled:opacity-30 disabled:cursor-not-allowed transition-opacity tabular-nums"
          >
            {busyAction === 'bank' ? 'Banking…' : `Bank ${localPlayer.roundScore}`}
          </motion.button>
        </div>
      )}

      {state.phase === 'SELECTING_TARGET' && state.pendingAction && (
        <PowerTargetModal
          pendingAction={state.pendingAction}
          players={players}
          playerOrder={room.playerOrder}
          localUid={localUid}
          onSelect={onSelectTarget}
        />
      )}

      {state.phase === 'ROUND_END' && (
        <RoundSummaryModal
          state={state}
          isHost={isHost}
          onContinue={onNextRound}
        />
      )}
    </div>
  );
}
