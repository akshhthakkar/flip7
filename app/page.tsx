'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import { BookOpen, Plus, Users, Volume2, VolumeX } from 'lucide-react';
import { CardBack, PlayingCard } from '@/components/cards/PlayingCard';
import { useUiStore } from '@/lib/stores/uiStore';

const SHOWCASE_CARDS = [
  {
    key: 'c-4',
    card: { id: 'h-4', category: 'number' as const, value: 4 },
    restRotate: -16,
    restX: -94,
    restY: 20,
    hoverRotate: -22,
    hoverX: -122,
    hoverY: 10,
    z: 10,
  },
  {
    key: 'c-mod',
    card: { id: 'h-m', category: 'modifier' as const, kind: 'DOUBLE' as const, value: 2, label: '×2' },
    restRotate: -6,
    restX: -32,
    restY: 4,
    hoverRotate: -8,
    hoverX: -42,
    hoverY: -8,
    z: 20,
  },
  {
    key: 'c-10',
    card: { id: 'h-10', category: 'number' as const, value: 10 },
    restRotate: 5,
    restX: 30,
    restY: -4,
    hoverRotate: 4,
    hoverX: 36,
    hoverY: -18,
    z: 30,
  },
  {
    key: 'c-pwr',
    card: { id: 'h-p', category: 'power' as const, power: 'PRESSURE' as const, label: 'Pressure' },
    restRotate: 15,
    restX: 92,
    restY: 18,
    hoverRotate: 22,
    hoverX: 120,
    hoverY: 8,
    z: 25,
  },
];

export default function HomePage() {
  const [fanned, setFanned] = useState(false);
  const muted = useUiStore((s) => s.muted);
  const toggleMute = useUiStore((s) => s.toggleMute);
  const setRulesOpen = useUiStore((s) => s.setRulesOpen);

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-5xl flex-col px-6 py-6">
      {/* Minimal Top Bar */}
      <header className="flex items-center justify-between gap-6">
        <Link
          href="/"
          className="font-display text-2xl font-bold tracking-[0.06em] text-[#F4EBDA] whitespace-nowrap shrink-0"
        >
          RISK RELAY
        </Link>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setRulesOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-[#CBD8D3] hover:text-[#F4EBDA] hover:bg-[#F4EBDA]/5 transition-colors whitespace-nowrap"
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
        </div>
      </header>

      {/* Hero Section */}
      <main className="my-auto grid grid-cols-1 lg:grid-cols-12 items-center gap-12 py-10 sm:py-14">
        <div className="lg:col-span-6 flex flex-col items-start gap-7">
          <div>
            <p className="text-xs font-medium tracking-[0.14em] text-[#DFB464]">
              2–7 Players · Live Multiplayer
            </p>
            <h1 className="font-display text-5xl sm:text-6xl font-bold leading-[1.01] tracking-[0.02em] text-[#F4EBDA] mt-3 text-balance">
              PUSH YOUR LUCK.
              <br />
              BANK BEFORE
              <br />
              YOU BUST.
            </h1>
            <p className="mt-5 text-[15px] text-[#8CA39B] max-w-md leading-relaxed">
              Draw vintage cards toward 150 points. Hit 6 unique numbers for a
              Golden Bonus—or draw a duplicate and lose the round.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row w-full sm:w-auto items-stretch sm:items-center gap-3">
            <motion.div whileHover={{ y: -1 }} whileTap={{ scale: 0.98 }}>
              <Link
                href="/create"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#DFB464] px-7 py-3.5 text-sm font-bold tracking-wide text-[#0B1F1B] hover:bg-[#EAC67E] transition-colors shadow-lg whitespace-nowrap"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>Create Room</span>
              </Link>
            </motion.div>
            <motion.div whileHover={{ y: -1 }} whileTap={{ scale: 0.98 }}>
              <Link
                href="/join"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-[#F4EBDA]/20 bg-[#112924]/70 px-7 py-3.5 text-sm font-semibold tracking-wide text-[#F4EBDA] hover:bg-[#17362F] hover:border-[#F4EBDA]/35 transition-colors whitespace-nowrap"
              >
                <Users className="w-4 h-4" />
                <span>Join Room</span>
              </Link>
            </motion.div>
          </div>

          <p className="text-xs text-[#8CA39B]/90">
            6-character room code · No download · Free to play
          </p>
        </div>

        {/* Interactive Reactive Card Fan */}
        <div
          className="lg:col-span-6 relative flex items-center justify-center h-[265px] sm:h-[325px] select-none cursor-pointer"
          onMouseEnter={() => setFanned(true)}
          onMouseLeave={() => setFanned(false)}
          onClick={() => setFanned((f) => !f)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') setFanned((f) => !f);
          }}
          aria-label="Fan sample Risk Relay cards"
        >
          {SHOWCASE_CARDS.map((item, idx) => (
            <motion.div
              key={item.key}
              initial={{ opacity: 0, y: 28, scale: 0.9, rotate: 0, x: 0 }}
              animate={{
                opacity: 1,
                rotate: fanned ? item.hoverRotate : item.restRotate,
                x: fanned ? item.hoverX : item.restX,
                y: fanned ? item.hoverY : item.restY,
                scale: fanned ? 1.03 : 1,
              }}
              transition={{
                type: 'spring',
                stiffness: 260,
                damping: 22,
                delay: fanned ? 0 : idx * 0.04,
              }}
              style={{ zIndex: item.z }}
              className="absolute"
            >
              <PlayingCard card={item.card} size="lg" className="hidden sm:block" />
              <PlayingCard card={item.card} size="md" className="sm:hidden" />
            </motion.div>
          ))}
        </div>
      </main>

      {/* Quiet minimal rules strip */}
      <footer className="grid grid-cols-1 sm:grid-cols-3 gap-6 border-t border-[#F4EBDA]/10 pt-6 pb-2 text-sm">
        <div>
          <h2 className="font-display text-base font-semibold tracking-wide text-[#F4EBDA]">
            01. Climb the Risk Curve
          </h2>
          <p className="text-[#8CA39B] mt-1 leading-relaxed text-[13px]">
            Numbers run 0–10. Higher values pay more, but appear more often in the 84-card deck.
          </p>
        </div>
        <div>
          <h2 className="font-display text-base font-semibold tracking-wide text-[#F4EBDA]">
            02. Bank or Trigger Powers
          </h2>
          <p className="text-[#8CA39B] mt-1 leading-relaxed text-[13px]">
            Lock in points before a duplicate hits, or sway the table with Shield, Pressure, Lock, and Redirect.
          </p>
        </div>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold tracking-wide text-[#F4EBDA]">
              03. Six Unique Wins Round
            </h2>
            <p className="text-[#8CA39B] mt-1 leading-relaxed text-[13px]">
              Collect 6 distinct numbers for a +20 Golden Bonus and bank everyone immediately.
            </p>
          </div>
          <CardBack size="xs" className="hidden sm:block mt-0.5 opacity-85" />
        </div>
      </footer>
    </div>
  );
}
