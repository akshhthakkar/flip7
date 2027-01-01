'use client';

import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  BookOpen,
  Check,
  Copy,
  Crown,
  LogOut,
  Play,
  Share2,
  UserMinus,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AvatarBadge } from '@/components/game/AvatarBadge';
import { useUiStore } from '@/lib/stores/uiStore';
import type { PlayerDoc, RoomDoc, RoomSettings } from '@/lib/game/types';

export function LobbyView({
  room,
  players,
  localUid,
  onToggleReady,
  onUpdateSettings,
  onKick,
  onStart,
  onLeave,
}: {
  room: RoomDoc;
  players: Record<string, PlayerDoc>;
  localUid: string;
  onToggleReady: (nextReady: boolean) => Promise<void>;
  onUpdateSettings: (settings: RoomSettings) => Promise<void>;
  onKick: (targetUid: string) => Promise<void>;
  onStart: () => Promise<void>;
  onLeave: () => Promise<void>;
}) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [starting, setStarting] = useState(false);
  const [busyReady, setBusyReady] = useState(false);

  const muted = useUiStore((s) => s.muted);
  const toggleMute = useUiStore((s) => s.toggleMute);
  const setRulesOpen = useUiStore((s) => s.setRulesOpen);
  const pushToast = useUiStore((s) => s.pushToast);

  const isHost = room.hostId === localUid;
  const localPlayer = players[localUid];
  const seated = room.playerOrder
    .map((id) => players[id])
    .filter((p): p is PlayerDoc => Boolean(p));

  const allNonHostReady = seated.every((p) => p.uid === room.hostId || p.ready);
  const canStart = isHost && seated.length >= 2 && allNonHostReady;

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(room.code);
      setCopiedCode(true);
      pushToast(`Code ${room.code} copied.`, 'success');
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      pushToast('Unable to copy code.', 'danger');
    }
  }

  async function copyInvite() {
    const url = `${window.location.origin}/join?code=${room.code}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      pushToast('Invite link copied.', 'success');
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      pushToast('Unable to copy link.', 'danger');
    }
  }

  async function handleStart() {
    if (!canStart || starting) return;
    setStarting(true);
    try {
      await onStart();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to start match.', 'danger');
    } finally {
      setStarting(false);
    }
  }

  async function handleReady() {
    if (!localPlayer || busyReady) return;
    setBusyReady(true);
    try {
      await onToggleReady(!localPlayer.ready);
    } finally {
      setBusyReady(false);
    }
  }

  const slots = Array.from({ length: room.maxPlayers }, (_, i) => seated[i] ?? null);

  return (
    <div className="mx-auto w-full max-w-5xl px-5 sm:px-6 py-6 sm:py-8 flex flex-col gap-7">
      {/* Minimal Header */}
      <header className="flex items-center justify-between gap-4 border-b border-[#F4EBDA]/10 pb-4">
        <div className="flex items-center gap-3 min-w-0">
          <span className="font-display text-2xl font-bold tracking-[0.06em] text-[#F4EBDA] whitespace-nowrap">
            RISK RELAY
          </span>
          <span className="text-xs text-[#8CA39B] whitespace-nowrap hidden sm:inline">
            · Lobby
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setRulesOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-[#CBD8D3] hover:text-[#F4EBDA] hover:bg-[#F4EBDA]/5 transition-colors whitespace-nowrap"
          >
            <BookOpen className="w-4 h-4" />
            <span>Rules</span>
          </button>
          <button
            type="button"
            onClick={toggleMute}
            className="rounded-lg p-2 text-[#CBD8D3] hover:text-[#F4EBDA] hover:bg-[#F4EBDA]/5 transition-colors"
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => void onLeave()}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-[#E36B6B] hover:bg-[#E36B6B]/10 transition-colors whitespace-nowrap"
          >
            <LogOut className="w-4 h-4" />
            <span>Leave</span>
          </button>
        </div>
      </header>

      {/* Open Brass Room Code Strip */}
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-5 pb-6 border-b border-[#F4EBDA]/10">
        <div>
          <p className="text-xs font-medium tracking-[0.14em] text-[#8CA39B]">
            Room Code · Share to Invite
          </p>
          <p className="font-display text-5xl sm:text-6xl font-bold tracking-[0.2em] text-[#F4EBDA] mt-1 tabular-nums leading-none">
            {room.code}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={() => void copyCode()}
            className="inline-flex items-center gap-2 rounded-xl border border-[#F4EBDA]/20 bg-[#112924] px-4 py-2.5 text-sm font-semibold text-[#F4EBDA] hover:bg-[#17362F] transition-colors whitespace-nowrap"
          >
            {copiedCode ? <Check className="w-4 h-4 text-[#63C996]" /> : <Copy className="w-4 h-4" />}
            <span>{copiedCode ? 'Copied' : 'Copy Code'}</span>
          </motion.button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={() => void copyInvite()}
            className="inline-flex items-center gap-2 rounded-xl bg-[#DFB464] px-4 py-2.5 text-sm font-bold text-[#0B1F1B] hover:bg-[#EAC67E] transition-colors whitespace-nowrap"
          >
            {copiedLink ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
            <span>{copiedLink ? 'Link Copied' : 'Share Link'}</span>
          </motion.button>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Clean Open Player List */}
        <section className="lg:col-span-7 flex flex-col gap-3">
          <div className="flex items-center justify-between text-xs text-[#8CA39B]">
            <h2 className="font-display text-xl font-semibold tracking-wide text-[#F4EBDA]">
              Seated Players
            </h2>
            <span className="tabular-nums">
              {seated.length} of {room.maxPlayers}
            </span>
          </div>

          <div className="divide-y divide-[#F4EBDA]/10 border-t border-b border-[#F4EBDA]/10">
            {slots.map((p, i) => {
              if (!p) {
                return (
                  <div
                    key={`empty-${i}`}
                    className="flex items-center gap-3.5 py-3.5 text-sm text-[#8CA39B]/55"
                  >
                    <span className="flex h-9 w-9 items-center justify-center rounded-full border border-dashed border-[#F4EBDA]/15 text-xs tabular-nums">
                      {i + 1}
                    </span>
                    <span>Open seat</span>
                  </div>
                );
              }

              const isSlotHost = p.uid === room.hostId;
              const isMe = p.uid === localUid;
              return (
                <motion.div
                  key={p.uid}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.2 }}
                  className="flex items-center justify-between gap-3 py-3.5"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <AvatarBadge avatarId={p.avatarId} size="md" />
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 text-sm font-semibold text-[#F4EBDA] truncate">
                        <span className="truncate">{p.displayName}</span>
                        {isMe && <span className="text-xs font-normal text-[#8CA39B]">(you)</span>}
                        {isSlotHost && (
                          <Crown className="w-3.5 h-3.5 text-[#DFB464] shrink-0" aria-label="Host" />
                        )}
                      </p>
                      <p className="text-xs text-[#8CA39B]">
                        {isSlotHost ? (
                          'Host'
                        ) : p.ready ? (
                          <span className="text-[#63C996]">Ready</span>
                        ) : (
                          'Waiting to ready up'
                        )}
                      </p>
                    </div>
                  </div>
                  {isHost && !isSlotHost && (
                    <button
                      type="button"
                      onClick={() => void onKick(p.uid)}
                      className="rounded-lg p-2 text-[#8CA39B] hover:text-[#E36B6B] hover:bg-[#E36B6B]/10 transition-colors"
                      aria-label={`Remove ${p.displayName}`}
                    >
                      <UserMinus className="w-4 h-4" />
                    </button>
                  )}
                </motion.div>
              );
            })}
          </div>
        </section>

        {/* Minimal Settings Column */}
        <section className="lg:col-span-5 flex flex-col justify-between gap-6 rounded-2xl border border-[#F4EBDA]/10 bg-[#112924]/90 p-5 sm:p-6 h-fit">
          <div className="space-y-5">
            <h2 className="font-display text-xl font-semibold tracking-wide text-[#F4EBDA]">
              Table Settings
            </h2>

            <div className="flex items-center justify-between gap-4">
              <span className="text-xs font-medium text-[#8CA39B]">Target score</span>
              <div className="flex items-center gap-1 rounded-lg bg-[#0B1F1B] p-1">
                {([100, 150, 200] as const).map((score) => (
                  <button
                    key={score}
                    type="button"
                    disabled={!isHost}
                    onClick={() =>
                      void onUpdateSettings({
                        maxPlayers: room.maxPlayers,
                        winningScore: score,
                        turnTimerEnabled: room.turnTimerEnabled,
                        turnTimerSeconds: room.turnTimerSeconds,
                      })
                    }
                    className={`relative rounded-md px-3 py-1.5 text-xs font-bold tabular-nums transition-colors ${
                      room.winningScore === score
                        ? 'text-[#0B1F1B]'
                        : 'text-[#8CA39B] hover:text-[#F4EBDA]'
                    } disabled:cursor-default`}
                  >
                    {room.winningScore === score && (
                      <motion.span
                        layoutId="lobby-score-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-md bg-[#DFB464]"
                      />
                    )}
                    <span className="relative z-10">{score}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-4">
              <span className="text-xs font-medium text-[#8CA39B]">Max players</span>
              <div className="flex items-center gap-1 rounded-lg bg-[#0B1F1B] p-1">
                {[2, 3, 4, 5, 6, 7].map((n) => (
                  <button
                    key={n}
                    type="button"
                    disabled={!isHost || n < seated.length}
                    onClick={() =>
                      void onUpdateSettings({
                        maxPlayers: n,
                        winningScore: room.winningScore,
                        turnTimerEnabled: room.turnTimerEnabled,
                        turnTimerSeconds: room.turnTimerSeconds,
                      })
                    }
                    className={`relative rounded-md w-7 py-1.5 text-xs font-bold tabular-nums transition-colors ${
                      room.maxPlayers === n
                        ? 'text-[#0B1F1B]'
                        : 'text-[#8CA39B] hover:text-[#F4EBDA]'
                    } disabled:opacity-40 disabled:cursor-default`}
                  >
                    {room.maxPlayers === n && (
                      <motion.span
                        layoutId="lobby-max-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-md bg-[#DFB464]"
                      />
                    )}
                    <span className="relative z-10">{n}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-medium text-[#8CA39B]">Turn timer</span>
              <button
                type="button"
                disabled={!isHost}
                onClick={() =>
                  void onUpdateSettings({
                    maxPlayers: room.maxPlayers,
                    winningScore: room.winningScore,
                    turnTimerEnabled: !room.turnTimerEnabled,
                    turnTimerSeconds: room.turnTimerSeconds,
                  })
                }
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                  room.turnTimerEnabled
                    ? 'bg-[#63C996]/20 text-[#63C996] border border-[#63C996]/40'
                    : 'bg-[#0B1F1B] text-[#8CA39B] border border-[#F4EBDA]/10'
                } disabled:cursor-default`}
              >
                {room.turnTimerEnabled ? 'On' : 'Off'}
              </button>
            </div>

            {room.turnTimerEnabled && (
              <div className="flex items-center justify-end gap-1 rounded-lg bg-[#0B1F1B] p-1 w-fit ml-auto">
                {([15, 30, 45, 60] as const).map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    disabled={!isHost}
                    onClick={() =>
                      void onUpdateSettings({
                        maxPlayers: room.maxPlayers,
                        winningScore: room.winningScore,
                        turnTimerEnabled: room.turnTimerEnabled,
                        turnTimerSeconds: sec,
                      })
                    }
                    className={`relative rounded-md px-2.5 py-1.5 text-xs font-bold tabular-nums transition-colors ${
                      room.turnTimerSeconds === sec
                        ? 'text-[#0B1F1B]'
                        : 'text-[#8CA39B] hover:text-[#F4EBDA]'
                    } disabled:cursor-default`}
                  >
                    {room.turnTimerSeconds === sec && (
                      <motion.span
                        layoutId="lobby-timer-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-md bg-[#DFB464]"
                      />
                    )}
                    <span className="relative z-10">{sec}s</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-[#F4EBDA]/10">
            {isHost ? (
              <>
                <motion.button
                  type="button"
                  disabled={!canStart || starting}
                  whileTap={canStart ? { scale: 0.985 } : undefined}
                  onClick={() => void handleStart()}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#DFB464] px-5 py-3.5 text-sm font-bold tracking-wide text-[#0B1F1B] hover:bg-[#EAC67E] disabled:opacity-40 disabled:cursor-not-allowed transition-colors shadow-lg"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>{starting ? 'Dealing…' : 'Start Match'}</span>
                </motion.button>
                <p className="mt-2.5 text-center text-xs text-[#8CA39B]">
                  {seated.length < 2
                    ? 'Invite at least 1 more player to begin.'
                    : !allNonHostReady
                      ? 'Waiting for players to mark ready.'
                      : 'Everyone is ready.'}
                </p>
              </>
            ) : (
              <motion.button
                type="button"
                disabled={busyReady}
                whileTap={{ scale: 0.985 }}
                onClick={() => void handleReady()}
                className={`w-full rounded-xl px-5 py-3.5 text-sm font-bold tracking-wide transition-colors ${
                  localPlayer?.ready
                    ? 'bg-[#63C996]/15 border border-[#63C996]/60 text-[#63C996]'
                    : 'bg-[#63C996] text-[#0A2518] hover:bg-[#77D4A6]'
                }`}
              >
                {localPlayer?.ready ? 'Ready ✓' : 'Mark Ready'}
              </motion.button>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
