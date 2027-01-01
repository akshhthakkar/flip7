'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import { Crown, RotateCcw, Home } from 'lucide-react';
import { AvatarBadge } from '@/components/game/AvatarBadge';
import type { PlayerDoc, PublicGameStateDoc } from '@/lib/game/types';

export function WinnerScreen({
  state,
  players,
  playerOrder,
  isHost,
  onRematch,
}: {
  state: PublicGameStateDoc;
  players: Record<string, PlayerDoc>;
  playerOrder: string[];
  isHost: boolean;
  onRematch: () => Promise<void>;
}) {
  const [starting, setStarting] = useState(false);

  const ranked = playerOrder
    .map((id) => players[id])
    .filter((p): p is PlayerDoc => Boolean(p))
    .sort((a, b) => b.cumulativeScore - a.cumulativeScore);

  const winner = players[state.winnerId] ?? ranked[0];

  async function handleRematch() {
    if (starting) return;
    setStarting(true);
    try {
      await onRematch();
    } finally {
      setStarting(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-xl flex-col items-center justify-center px-5 py-10">
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 320, damping: 26 }}
        className="w-full rounded-2xl border border-[#DFB464]/45 bg-[#112924] p-7 sm:p-9 text-center shadow-2xl"
      >
        <motion.div
          initial={{ rotate: -14, scale: 0.7 }}
          animate={{ rotate: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 260, damping: 16 }}
          className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#DFB464]/15 text-[#DFB464] border border-[#DFB464]/50"
        >
          <Crown className="w-6 h-6" />
        </motion.div>

        <p className="text-xs font-medium tracking-[0.14em] text-[#DFB464]">
          Final Standings · {state.roundNumber} Rounds
        </p>

        {winner && (
          <div className="mt-5 flex flex-col items-center gap-2">
            <AvatarBadge avatarId={winner.avatarId} size="lg" />
            <h1 className="font-display text-4xl sm:text-5xl font-bold text-[#F4EBDA] tracking-wide mt-1">
              {winner.displayName} WINS
            </h1>
            <p className="text-base font-semibold text-[#63C996] tabular-nums">
              {winner.cumulativeScore} points
            </p>
          </div>
        )}

        <div className="mt-8 text-left divide-y divide-[#F4EBDA]/10 border-t border-b border-[#F4EBDA]/10">
          {ranked.map((p, idx) => (
            <motion.div
              key={p.uid}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.05 }}
              className="flex items-center justify-between gap-4 py-3.5"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`w-6 font-display text-lg font-bold tabular-nums ${
                    idx === 0 ? 'text-[#DFB464]' : 'text-[#8CA39B]'
                  }`}
                >
                  #{idx + 1}
                </span>
                <AvatarBadge avatarId={p.avatarId} size="sm" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#F4EBDA] truncate">
                    {p.displayName}
                  </p>
                  <p className="text-xs text-[#8CA39B] tabular-nums">
                    {p.goldenCollections} golden · {p.bustCount} busts · {p.shieldsUsed} shields
                  </p>
                </div>
              </div>
              <span className="font-display text-2xl font-bold text-[#F4EBDA] tabular-nums shrink-0">
                {p.cumulativeScore}
              </span>
            </motion.div>
          ))}
        </div>

        <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
          {isHost ? (
            <motion.button
              type="button"
              disabled={starting}
              whileTap={{ scale: 0.97 }}
              onClick={() => void handleRematch()}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#DFB464] px-6 py-3 text-sm font-bold text-[#0B1F1B] hover:bg-[#EAC67E] disabled:opacity-55 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{starting ? 'Starting…' : 'Play Rematch'}</span>
            </motion.button>
          ) : (
            <p className="text-sm text-[#8CA39B]">Waiting for host to start a rematch…</p>
          )}
          <Link
            href="/"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-[#F4EBDA]/20 bg-[#0B1F1B]/60 px-6 py-3 text-sm font-semibold text-[#F4EBDA] hover:bg-[#17362F] transition-colors whitespace-nowrap"
          >
            <Home className="w-4 h-4" />
            <span>Home</span>
          </Link>
        </div>
      </motion.div>
    </div>
  );
}
