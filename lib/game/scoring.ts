import { GOLDEN_COLLECTION_BONUS, GOLDEN_COLLECTION_TARGET } from './deck';
import type { ModifierCard, NumberCard, ScoreBreakdown } from './types';

/**
 * Exact scoring order:
 * 1. Sum unique number cards
 * 2. Apply Double (x2) multiplier ONLY to number card sum
 * 3. Add additive modifiers (+3, +5, +8, +12) and extra Shield (+2) points
 * 4. Add Golden Collection bonus (+20) if 6 unique numbers collected
 */
export function calculateScore(
  numberCards: NumberCard[],
  modifierCards: ModifierCard[],
  extraShieldBonus: number,
  isBusted = false
): ScoreBreakdown {
  const uniqueValues = new Set(numberCards.map((c) => c.value));
  const uniqueCount = uniqueValues.size;
  const isGolden = uniqueCount >= GOLDEN_COLLECTION_TARGET && !isBusted;

  if (isBusted) {
    return {
      numberSum: 0,
      hasDouble: false,
      multipliedNumbers: 0,
      additiveModifiers: 0,
      extraShieldBonus: 0,
      goldenBonus: 0,
      uniqueCount,
      isGolden: false,
      total: 0,
    };
  }

  const numberSum = numberCards.reduce((sum, c) => sum + c.value, 0);
  const hasDouble = modifierCards.some((m) => m.kind === 'DOUBLE');
  const multipliedNumbers = hasDouble ? numberSum * 2 : numberSum;
  const additiveModifiers = modifierCards
    .filter((m) => m.kind === 'ADD')
    .reduce((sum, m) => sum + m.value, 0);
  const goldenBonus = isGolden ? GOLDEN_COLLECTION_BONUS : 0;

  return {
    numberSum,
    hasDouble,
    multipliedNumbers,
    additiveModifiers,
    extraShieldBonus,
    goldenBonus,
    uniqueCount,
    isGolden,
    total: multipliedNumbers + additiveModifiers + extraShieldBonus + goldenBonus,
  };
}
