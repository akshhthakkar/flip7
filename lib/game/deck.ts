import type { GameCard, NumberCard, ModifierCard, PowerCard, PowerType } from './types';

// Exact 64-card number distribution:
// 0:1, 1:2, 2:3, 3:4, 4:5, 5:6, 6:7, 7:8, 8:9, 9:9, 10:10 = 64
export const NUMBER_CARD_COUNTS: Record<number, number> = {
  0: 1,
  1: 2,
  2: 3,
  3: 4,
  4: 5,
  5: 6,
  6: 7,
  7: 8,
  8: 9,
  9: 9,
  10: 10,
};

export const GOLDEN_COLLECTION_TARGET = 6;
export const GOLDEN_COLLECTION_BONUS = 20;
export const EXTRA_SHIELD_BONUS_POINTS = 2;

const POWER_META: { power: PowerType; label: string; count: number }[] = [
  { power: 'SHIELD', label: 'Shield', count: 3 },
  { power: 'PRESSURE', label: 'Pressure', count: 3 },
  { power: 'LOCK', label: 'Lock', count: 3 },
  { power: 'REDIRECT', label: 'Redirect', count: 3 },
];

export function buildDeck(): GameCard[] {
  const deck: GameCard[] = [];

  // 64 Number cards
  for (const [valStr, count] of Object.entries(NUMBER_CARD_COUNTS)) {
    const value = Number(valStr);
    for (let i = 1; i <= count; i++) {
      const card: NumberCard = {
        id: `num-${value}-${i}`,
        category: 'number',
        value,
      };
      deck.push(card);
    }
  }

  // 8 Modifier cards: +3 x2, +5 x2, +8 x2, +12 x1, Double x1
  const addMods: { value: number; count: number }[] = [
    { value: 3, count: 2 },
    { value: 5, count: 2 },
    { value: 8, count: 2 },
    { value: 12, count: 1 },
  ];

  for (const mod of addMods) {
    for (let i = 1; i <= mod.count; i++) {
      const card: ModifierCard = {
        id: `mod-plus${mod.value}-${i}`,
        category: 'modifier',
        kind: 'ADD',
        value: mod.value,
        label: `+${mod.value}`,
      };
      deck.push(card);
    }
  }

  deck.push({
    id: 'mod-double-1',
    category: 'modifier',
    kind: 'DOUBLE',
    value: 2,
    label: '×2',
  });

  // 12 Power cards (3 of each)
  for (const meta of POWER_META) {
    for (let i = 1; i <= meta.count; i++) {
      const card: PowerCard = {
        id: `pwr-${meta.power.toLowerCase()}-${i}`,
        category: 'power',
        power: meta.power,
        label: meta.label,
      };
      deck.push(card);
    }
  }

  return deck;
}

/**
 * Unbiased Fisher-Yates shuffle using crypto.getRandomValues when available.
 */
export function shuffleDeck<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    let randFloat: number;
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      randFloat = buf[0] / (0xffffffff + 1);
    } else {
      randFloat = Math.random();
    }
    const j = Math.floor(randFloat * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function getCardDisplayLabel(card: GameCard): string {
  if (card.category === 'number') return String(card.value);
  return card.label;
}

const NUMBER_WORDS = [
  'ZERO',
  'ONE',
  'TWO',
  'THREE',
  'FOUR',
  'FIVE',
  'SIX',
  'SEVEN',
  'EIGHT',
  'NINE',
  'TEN',
];

export function getNumberWord(value: number): string {
  return NUMBER_WORDS[value] ?? String(value);
}

const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 6; i++) {
    let idx: number;
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      idx = buf[0] % ROOM_ALPHABET.length;
    } else {
      idx = Math.floor(Math.random() * ROOM_ALPHABET.length);
    }
    code += ROOM_ALPHABET[idx];
  }
  return code;
}
