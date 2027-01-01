'use client';

import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Award, ArrowRight } from 'lucide-react';
import { AvatarBadge } from '@/components/game/AvatarBadge';
import type { PublicGameStateDoc } from '@/lib/game/types';

export function RoundSummaryModal({
  state,
  isHost,
  onContinue,
}: {
  state: PublicGameStateDoc;
  isHost: boolean;
  onContinue: () => Promise<void>;
}) {
  const [secondsLeft, setSecondsLeft] = useState(8);
  const [advancing, setAdvancing] = useState(false);

  useEffect(() => {
    const tick = () => {
      const rem = Math.max(0, Math.ceil((state.roundEndAtMs - Date.now()) / 1000));
      setSecondsLeft(rem);
    };
    const initTimer = window.setTimeout(tick, 0);
    const id = window.setInterval(tick, 400);
    return () => {
      window.clearTimeout(initTimer);
      window.clearInterval(id);
    };
  }, [state.roundEndAtMs]);

  async function handleNext() {
    if (advancing) return;
    setAdvancing(true);
    try {
      await onContinue();
    } finally {
      setAdvancing(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#06120F]/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`Round ${state.roundNumber} Summary`}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 360, damping: 28 }}
        className="w-full max-w-lg rounded-2xl border border-[#DFB464]/35 bg-[#112924] p-6 sm:p-7 text-[#F4EBDA] shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#F4EBDA]/10 pb-4">
          <div>
            <p className="text-[11px] font-medium tracking-[0.14em] text-[#DFB464]">
              {state.isTiebreaker ? 'Tiebreaker Next' : `Target ${state.winningScore} pts`}
            </p>
            <h2 className="font-display text-3xl font-bold text-[#F4EBDA] mt-0.5">
              ROUND {String(state.roundNumber).padStart(2, '0')} COMPLETE
            </h2>
          </div>
          <div className="text-right tabular-nums">
            <p className="text-[11px] text-[#8CA39B]">Next in</p>
            <p className="font-display text-2xl font-bold text-[#DFB464] leading-tight">
              {secondsLeft}s
            </p>
          </div>
        </div>

        {state.goldenWinnerId && (
          <div className="mt-4 flex items-center gap-2.5 border-b border-[#DFB464]/25 pb-3 text-sm font-medium text-[#DFB464]">
            <Award className="w-4 h-4 shrink-0" />
            <span>
              {state.roundSummary.find((e) => e.uid === state.goldenWinnerId)?.displayName ??
                'A player'}{' '}
              hit a Golden Collection (+20 bonus)
            </span>
          </div>
        )}

        <div className="mt-2 divide-y divide-[#F4EBDA]/8">
          {state.roundSummary.map((entry, idx) => (
            <motion.div
              key={entry.uid}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: idx * 0.045, duration: 0.2 }}
              className="flex items-center justify-between gap-3 py-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-5 text-xs font-semibold text-[#8CA39B] tabular-nums">
                  {idx + 1}
                </span>
                <AvatarBadge avatarId={entry.avatarId} size="sm" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#F4EBDA] truncate">
                    {entry.displayName}
                  </p>
                  <p className="text-xs text-[#8CA39B] tabular-nums">
                    {entry.status === 'BUSTED' ? (
                      <span className="text-[#E36B6B]">Busted</span>
                    ) : entry.goldenBonus ? (
                      <span className="text-[#DFB464]">Golden 6</span>
                    ) : (
                      <span>{entry.numberCount} unique</span>
                    )}{' '}
                    · Was {entry.previousTotal}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-4 shrink-0 tabular-nums">
                <span
                  className={`text-sm font-semibold ${
                    entry.earned > 0 ? 'text-[#63C996]' : 'text-[#E36B6B]'
                  }`}
                >
                  +{entry.earned}
                </span>
                <span className="font-display text-2xl font-bold text-[#F4EBDA] w-11 text-right">
                  {entry.newTotal}
                </span>
              </div>
            </motion.div>
          ))}
        </div>

        <div className="mt-5 flex items-center justify-between gap-3 border-t border-[#F4EBDA]/10 pt-4">
          <p className="text-xs text-[#8CA39B]">
            {isHost ? 'Advance now or wait.' : 'Starting shortly…'}
          </p>
          <motion.button
            type="button"
            disabled={advancing}
            whileTap={{ scale: 0.97 }}
            onClick={() => void handleNext()}
            className="inline-flex items-center gap-2 rounded-xl bg-[#DFB464] px-5 py-2.5 text-sm font-bold text-[#0B1F1B] hover:bg-[#EAC67E] disabled:opacity-55 transition-colors whitespace-nowrap"
          >
            <span>Next Round</span>
            <ArrowRight className="w-4 h-4" />
          </motion.button>
        </div>
      </motion.div>
    </div>
  );
}
