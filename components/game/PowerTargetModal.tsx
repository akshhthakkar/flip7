'use client';

import React, { useState } from 'react';
import { motion } from 'motion/react';
import { PlayingCard } from '@/components/cards/PlayingCard';
import { AvatarBadge } from '@/components/game/AvatarBadge';
import type { PendingAction, PlayerDoc } from '@/lib/game/types';

const POWER_COPY: Record<
  PendingAction['power'],
  { title: string; subtitle: string }
> = {
  PRESSURE: {
    title: 'Choose a Target for Pressure',
    subtitle: 'They draw 2 cards consecutively (stopping on bust or 6 unique).',
  },
  LOCK: {
    title: 'Choose a Target to Lock',
    subtitle: 'They immediately bank their current round score and step out.',
  },
  REDIRECT: {
    title: 'Choose a Target to Redirect',
    subtitle: 'Pass 1 mandatory draw to another active player.',
  },
};

export function PowerTargetModal({
  pendingAction,
  players,
  playerOrder,
  localUid,
  onSelect,
}: {
  pendingAction: PendingAction;
  players: Record<string, PlayerDoc>;
  playerOrder: string[];
  localUid: string;
  onSelect: (targetUid: string) => Promise<void>;
}) {
  const [submitting, setSubmitting] = useState(false);
  const copy = POWER_COPY[pendingAction.power];
  const isActor = pendingAction.actorId === localUid;
  const actor = players[pendingAction.actorId];

  const orderedPlayers = playerOrder
    .map((id) => players[id])
    .filter((p): p is PlayerDoc => Boolean(p));

  const otherActiveCount = orderedPlayers.filter(
    (p) => p.status === 'ACTIVE' && p.uid !== pendingAction.actorId
  ).length;

  function isEligible(p: PlayerDoc): boolean {
    if (p.status !== 'ACTIVE') return false;
    if (pendingAction.power === 'REDIRECT') return p.uid !== pendingAction.actorId;
    if (pendingAction.power === 'PRESSURE' && otherActiveCount > 0) {
      return p.uid !== pendingAction.actorId;
    }
    return true;
  }

  async function handlePick(uid: string) {
    if (submitting || !isActor) return;
    setSubmitting(true);
    try {
      await onSelect(uid);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#06120F]/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={copy.title}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 360, damping: 28 }}
        className="w-full max-w-lg rounded-2xl border border-[#DFB464]/35 bg-[#112924] p-6 text-[#F4EBDA] shadow-2xl"
      >
        <div className="flex items-center gap-4 border-b border-[#F4EBDA]/10 pb-4">
          <PlayingCard card={pendingAction.card} size="sm" highlighted />
          <div>
            <p className="text-[11px] font-medium tracking-[0.14em] text-[#DFB464]">
              {isActor ? 'Action Required' : 'Waiting for Target'}
            </p>
            <h2 className="font-display text-2xl font-bold text-[#F4EBDA] mt-0.5">
              {isActor
                ? copy.title
                : `${actor?.displayName ?? 'Player'} drew ${pendingAction.card.label}`}
            </h2>
            <p className="text-xs text-[#8CA39B] mt-1 leading-relaxed">
              {isActor
                ? copy.subtitle
                : `Waiting for ${actor?.displayName ?? 'player'} to select a player.`}
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {orderedPlayers.map((p) => {
            const eligible = isEligible(p);
            const isSelf = p.uid === localUid;
            return (
              <motion.button
                key={p.uid}
                type="button"
                disabled={!isActor || !eligible || submitting}
                whileHover={isActor && eligible ? { y: -1 } : undefined}
                whileTap={isActor && eligible ? { scale: 0.97 } : undefined}
                onClick={() => void handlePick(p.uid)}
                className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors ${
                  isActor && eligible
                    ? 'border-[#DFB464]/45 bg-[#0B1F1B] hover:bg-[#17362F] hover:border-[#DFB464] cursor-pointer'
                    : 'border-[#F4EBDA]/8 bg-[#0B1F1B]/45 opacity-40 cursor-not-allowed'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <AvatarBadge avatarId={p.avatarId} size="sm" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#F4EBDA] truncate">
                      {p.displayName} {isSelf ? '(you)' : ''}
                    </p>
                    <p className="text-xs text-[#8CA39B] tabular-nums">
                      {p.status === 'ACTIVE' ? `Round ${p.roundScore}` : p.status}
                    </p>
                  </div>
                </div>
                {p.hasShield && (
                  <span className="text-[11px] font-semibold text-[#E36B6B] shrink-0">
                    Shield
                  </span>
                )}
              </motion.button>
            );
          })}
        </div>
      </motion.div>
    </div>
  );
}
