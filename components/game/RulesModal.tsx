'use client';

import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { useUiStore } from '@/lib/stores/uiStore';
import { PlayingCard } from '@/components/cards/PlayingCard';

export function RulesModal() {
  const open = useUiStore((s) => s.rulesOpen);
  const setOpen = useUiStore((s) => s.setRulesOpen);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#06120F]/80 p-4 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={() => setOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="How to Play Risk Relay"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="w-full max-w-3xl max-h-[86vh] overflow-y-auto rounded-2xl border border-[#DFB464]/30 bg-[#112924] p-6 sm:p-8 text-[#F4EBDA] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#F4EBDA]/10 pb-4">
              <div>
                <p className="text-[11px] font-medium tracking-[0.14em] text-[#DFB464]">
                  84-Card Deck · Quick Guide
                </p>
                <h2 className="font-display text-3xl font-bold tracking-wide text-[#F4EBDA] mt-0.5">
                  HOW TO PLAY
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-2 text-[#8CA39B] hover:bg-[#F4EBDA]/5 hover:text-[#F4EBDA] transition-colors"
                aria-label="Close rules"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-6 space-y-7 text-sm leading-relaxed text-[#CBD8D3]">
              <section>
                <h3 className="font-display text-xl font-semibold text-[#F4EBDA] mb-1.5">
                  01. Draw or Bank
                </h3>
                <p>
                  Each round starts with one number card. On your turn,{' '}
                  <strong className="text-[#DFB464]">Draw</strong> to push your total higher or{' '}
                  <strong className="text-[#63C996]">Bank</strong> to lock in your round score.
                  Drawing a <strong className="text-[#E36B6B]">duplicate number</strong> without a
                  Shield busts you for that round only—earlier rounds stay safe.
                </p>
              </section>

              <section>
                <h3 className="font-display text-xl font-semibold text-[#F4EBDA] mb-3">
                  02. Number Cards (64)
                </h3>
                <div className="flex flex-wrap items-center gap-3 mb-2.5">
                  <PlayingCard card={{ id: 'r-0', category: 'number', value: 0 }} size="sm" />
                  <PlayingCard card={{ id: 'r-4', category: 'number', value: 4 }} size="sm" />
                  <PlayingCard card={{ id: 'r-7', category: 'number', value: 7 }} size="sm" />
                  <PlayingCard card={{ id: 'r-10', category: 'number', value: 10 }} size="sm" />
                </div>
                <p className="text-xs text-[#8CA39B]">
                  One 0, two 1s, up to nine 9s and ten 10s. Zero adds 0 points but counts as a
                  unique number.
                </p>
              </section>

              <section>
                <h3 className="font-display text-xl font-semibold text-[#F4EBDA] mb-3">
                  03. Modifier Cards (8)
                </h3>
                <div className="flex flex-wrap items-center gap-3 mb-2.5">
                  <PlayingCard
                    card={{ id: 'rm-3', category: 'modifier', kind: 'ADD', value: 3, label: '+3' }}
                    size="sm"
                  />
                  <PlayingCard
                    card={{ id: 'rm-8', category: 'modifier', kind: 'ADD', value: 8, label: '+8' }}
                    size="sm"
                  />
                  <PlayingCard
                    card={{ id: 'rm-12', category: 'modifier', kind: 'ADD', value: 12, label: '+12' }}
                    size="sm"
                  />
                  <PlayingCard
                    card={{ id: 'rm-x2', category: 'modifier', kind: 'DOUBLE', value: 2, label: '×2' }}
                    size="sm"
                  />
                </div>
                <p className="text-xs text-[#8CA39B] tabular-nums">
                  Order: (Sum of numbers × Double) + Additive modifiers + Extra Shield (+2) +
                  Golden Bonus (+20).
                </p>
              </section>

              <section>
                <h3 className="font-display text-xl font-semibold text-[#F4EBDA] mb-3">
                  04. Power Cards (12)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {[
                    {
                      card: { id: 'rp-s', category: 'power' as const, power: 'SHIELD' as const, label: 'Shield' },
                      name: 'Shield',
                      desc: 'Blocks one duplicate number. Extra Shields discard for +2 points.',
                    },
                    {
                      card: { id: 'rp-p', category: 'power' as const, power: 'PRESSURE' as const, label: 'Pressure' },
                      name: 'Pressure',
                      desc: 'Target active opponent draws 2 cards consecutively.',
                    },
                    {
                      card: { id: 'rp-l', category: 'power' as const, power: 'LOCK' as const, label: 'Lock' },
                      name: 'Lock',
                      desc: 'Immediately bank any active player, including yourself.',
                    },
                    {
                      card: { id: 'rp-r', category: 'power' as const, power: 'REDIRECT' as const, label: 'Redirect' },
                      name: 'Redirect',
                      desc: 'Pass 1 mandatory draw to another active opponent.',
                    },
                  ].map((item) => (
                    <div key={item.name} className="flex items-start gap-3">
                      <PlayingCard card={item.card} size="sm" />
                      <div>
                        <p className="font-semibold text-[#F4EBDA]">{item.name}</p>
                        <p className="text-xs text-[#8CA39B] mt-0.5 leading-relaxed">{item.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section className="border-t border-[#F4EBDA]/10 pt-5">
                <h3 className="font-display text-xl font-semibold text-[#DFB464] mb-1">
                  05. Golden Collection (+20 Bonus)
                </h3>
                <p className="text-xs text-[#CBD8D3]">
                  Collect 6 unique numbers in one round to score +20 bonus points, auto-bank, and
                  end the round immediately.
                </p>
              </section>
            </div>

            <div className="mt-6 flex justify-end border-t border-[#F4EBDA]/10 pt-4">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-xl bg-[#DFB464] px-6 py-2.5 text-sm font-bold text-[#0B1F1B] hover:bg-[#EAC67E] transition-colors whitespace-nowrap"
              >
                Close
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
