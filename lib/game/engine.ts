import {
  buildDeck,
  EXTRA_SHIELD_BONUS_POINTS,
  getCardDisplayLabel,
  GOLDEN_COLLECTION_TARGET,
  shuffleDeck,
} from './deck';
import { calculateScore } from './scoring';
import type {
  DeckShoeDoc,
  GameCard,
  GameEventDoc,
  NumberCard,
  PlayerDoc,
  PublicGameStateDoc,
  QueuedPowerAction,
  RoomDoc,
  RoundSummaryEntry,
} from './types';

export interface EngineMutationResult {
  roomStatus?: RoomDoc['status'];
  players: Record<string, PlayerDoc>;
  state: PublicGameStateDoc;
  shoe: DeckShoeDoc;
  events: Omit<GameEventDoc, 'createdAt'>[];
}

function clonePlayers(players: Record<string, PlayerDoc>): Record<string, PlayerDoc> {
  const out: Record<string, PlayerDoc> = {};
  for (const [uid, p] of Object.entries(players)) {
    out[uid] = {
      ...p,
      numberCards: [...p.numberCards],
      modifierCards: [...p.modifierCards],
    };
  }
  return out;
}

function cloneShoe(shoe: DeckShoeDoc): DeckShoeDoc {
  return {
    drawPile: [...shoe.drawPile],
    discardPile: [...shoe.discardPile],
    version: shoe.version,
  };
}

function getDeadlineMs(room: RoomDoc, nowMs: number): number {
  return room.turnTimerEnabled ? nowMs + room.turnTimerSeconds * 1000 : 0;
}

function getActivePlayers(playerOrder: string[], players: Record<string, PlayerDoc>): PlayerDoc[] {
  return playerOrder
    .map((id) => players[id])
    .filter((p): p is PlayerDoc => Boolean(p && p.status === 'ACTIVE'));
}

function findNextActivePlayerId(
  playerOrder: string[],
  players: Record<string, PlayerDoc>,
  fromPlayerId: string
): string | null {
  const len = playerOrder.length;
  if (len === 0) return null;
  const startIdx = Math.max(0, playerOrder.indexOf(fromPlayerId));
  for (let offset = 1; offset <= len; offset++) {
    const candidateId = playerOrder[(startIdx + offset) % len];
    const candidate = players[candidateId];
    if (candidate && candidate.status === 'ACTIVE') {
      return candidateId;
    }
  }
  return null;
}

function drawNextCard(
  shoe: DeckShoeDoc,
  roundNumber: number,
  stateVersion: number,
  actor: PlayerDoc,
  events: Omit<GameEventDoc, 'createdAt'>[]
): GameCard | null {
  if (shoe.drawPile.length === 0) {
    if (shoe.discardPile.length === 0) {
      return null;
    }
    shoe.drawPile = shuffleDeck(shoe.discardPile);
    shoe.discardPile = [];
    events.push({
      type: 'DECK_RESHUFFLED',
      actorId: actor.uid,
      actorName: actor.displayName,
      message: `Discard pile shuffled into a fresh ${shoe.drawPile.length}-card deck.`,
      roundNumber,
      stateVersion,
    });
  }
  return shoe.drawPile.pop() ?? null;
}

function dealStartingNumberCard(
  shoe: DeckShoeDoc,
  roundNumber: number,
  stateVersion: number,
  actor: PlayerDoc,
  events: Omit<GameEventDoc, 'createdAt'>[]
): NumberCard | null {
  const skipped: GameCard[] = [];
  let chosen: NumberCard | null = null;
  let safety = 0;

  while (safety < 100) {
    safety++;
    const card = drawNextCard(shoe, roundNumber, stateVersion, actor, events);
    if (!card) break;
    if (card.category === 'number') {
      chosen = card;
      break;
    }
    skipped.push(card);
  }

  // Return skipped non-number cards safely to bottom of draw pile (or shuffle back into draw pile)
  if (skipped.length > 0) {
    shoe.drawPile = [...skipped, ...shoe.drawPile];
  }
  return chosen;
}

export function finishRound(
  room: RoomDoc,
  players: Record<string, PlayerDoc>,
  state: PublicGameStateDoc,
  shoe: DeckShoeDoc,
  nowMs: number,
  goldenWinnerId: string,
  events: Omit<GameEventDoc, 'createdAt'>[]
): EngineMutationResult {
  // Idempotent guard so a round can never be scored twice
  if (state.lastScoredRoundId === state.roundId) {
    return { players, state, shoe, events };
  }

  const summary: RoundSummaryEntry[] = [];

  for (const uid of room.playerOrder) {
    const p = players[uid];
    if (!p) continue;
    const prevTotal = p.cumulativeScore;
    let earned = 0;
    let goldenBonus = false;

    if (p.status !== 'BUSTED') {
      const breakdown = calculateScore(p.numberCards, p.modifierCards, p.extraShieldBonus, false);
      earned = breakdown.total;
      goldenBonus = breakdown.isGolden;
      p.roundScore = earned;
      p.status = 'BANKED';
      if (goldenBonus) {
        p.goldenCollections += 1;
      }
    } else {
      p.roundScore = 0;
    }

    p.lastRoundEarned = earned;
    p.cumulativeScore = prevTotal + earned;

    summary.push({
      uid: p.uid,
      displayName: p.displayName,
      avatarId: p.avatarId,
      status: p.status,
      previousTotal: prevTotal,
      earned,
      newTotal: p.cumulativeScore,
      goldenBonus,
      numberCount: new Set(p.numberCards.map((c) => c.value)).size,
    });
  }

  summary.sort((a, b) => b.newTotal - a.newTotal);

  const highestScore = summary[0]?.newTotal ?? 0;
  const leaders = summary.filter((s) => s.newTotal === highestScore);
  const reachedTarget = highestScore >= room.winningScore;
  const isTie = reachedTarget && leaders.length > 1;
  const hasWinner = reachedTarget && leaders.length === 1;

  state.lastScoredRoundId = state.roundId;
  state.goldenWinnerId = goldenWinnerId;
  state.roundSummary = summary;
  state.pendingAction = null;
  state.forcedDraw = null;
  state.actionQueue = [];
  state.turnDeadlineMs = 0;
  state.deckCount = shoe.drawPile.length;
  state.discardCount = shoe.discardPile.length;
  state.isTiebreaker = isTie;

  if (hasWinner) {
    const winner = leaders[0];
    state.phase = 'GAME_END';
    state.winnerId = winner.uid;
    state.currentPlayerId = '';
    state.roundEndAtMs = 0;

    events.push({
      type: 'GAME_ENDED',
      actorId: winner.uid,
      actorName: winner.displayName,
      message: `${winner.displayName} wins Risk Relay with ${winner.newTotal} points!`,
      roundNumber: state.roundNumber,
      stateVersion: state.version,
    });

    return {
      roomStatus: 'FINISHED',
      players,
      state,
      shoe,
      events,
    };
  }

  state.phase = 'ROUND_END';
  state.winnerId = '';
  state.currentPlayerId = '';
  state.roundEndAtMs = nowMs + 9000;

  events.push({
    type: 'ROUND_ENDED',
    actorId: summary[0]?.uid ?? room.hostId,
    actorName: summary[0]?.displayName ?? 'Table',
    message: isTie
      ? `Round ${state.roundNumber} ended in a tie at ${highestScore}. Sudden-death round next!`
      : `Round ${state.roundNumber} complete. Scores secured.`,
    roundNumber: state.roundNumber,
    stateVersion: state.version,
  });

  return {
    players,
    state,
    shoe,
    events,
  };
}

function advanceTurnOrQueue(
  room: RoomDoc,
  players: Record<string, PlayerDoc>,
  state: PublicGameStateDoc,
  shoe: DeckShoeDoc,
  currentPlayerId: string,
  nowMs: number,
  events: Omit<GameEventDoc, 'createdAt'>[]
): EngineMutationResult {
  // Process queued power cards first (from forced draw sequences)
  while (state.actionQueue.length > 0) {
    const nextQueued: QueuedPowerAction = state.actionQueue.shift()!;
    const actor = players[nextQueued.actorId];
    if (!actor) continue;

    if (nextQueued.power === 'REDIRECT') {
      const otherTargets = getActivePlayers(room.playerOrder, players).filter(
        (p) => p.uid !== nextQueued.actorId
      );
      if (otherTargets.length === 0) {
        shoe.discardPile.push(nextQueued.card);
        events.push({
          type: 'POWER_RESOLVED',
          actorId: actor.uid,
          actorName: actor.displayName,
          cardLabel: 'Redirect',
          message: `Redirect discarded — no other active player.`,
          roundNumber: state.roundNumber,
          stateVersion: state.version,
        });
        continue;
      }
      state.phase = 'SELECTING_TARGET';
      state.currentPlayerId = nextQueued.actorId;
      state.pendingAction = {
        power: 'REDIRECT',
        card: nextQueued.card,
        actorId: nextQueued.actorId,
        resumeAfterForced: false,
        resumePlayerId: currentPlayerId,
      };
      state.turnDeadlineMs = getDeadlineMs(room, nowMs);
      state.deckCount = shoe.drawPile.length;
      state.discardCount = shoe.discardPile.length;
      return { players, state, shoe, events };
    }

    if (nextQueued.power === 'PRESSURE') {
      const otherTargets = getActivePlayers(room.playerOrder, players).filter(
        (p) => p.uid !== nextQueued.actorId
      );
      if (otherTargets.length === 0 && actor.status === 'ACTIVE') {
        shoe.discardPile.push(nextQueued.card);
        state.phase = 'FORCED_DRAW';
        state.currentPlayerId = actor.uid;
        state.forcedDraw = {
          targetId: actor.uid,
          remaining: 2,
          originPlayerId: currentPlayerId,
          reason: 'PRESSURE',
        };
        state.turnDeadlineMs = getDeadlineMs(room, nowMs);
        state.deckCount = shoe.drawPile.length;
        state.discardCount = shoe.discardPile.length;
        events.push({
          type: 'POWER_RESOLVED',
          actorId: actor.uid,
          actorName: actor.displayName,
          targetId: actor.uid,
          targetName: actor.displayName,
          cardLabel: 'Pressure',
          message: `${actor.displayName} must draw 2 cards under Pressure.`,
          roundNumber: state.roundNumber,
          stateVersion: state.version,
        });
        return { players, state, shoe, events };
      }
      if (otherTargets.length > 0) {
        state.phase = 'SELECTING_TARGET';
        state.currentPlayerId = nextQueued.actorId;
        state.pendingAction = {
          power: 'PRESSURE',
          card: nextQueued.card,
          actorId: nextQueued.actorId,
          resumeAfterForced: false,
          resumePlayerId: currentPlayerId,
        };
        state.turnDeadlineMs = getDeadlineMs(room, nowMs);
        state.deckCount = shoe.drawPile.length;
        state.discardCount = shoe.discardPile.length;
        return { players, state, shoe, events };
      }
      shoe.discardPile.push(nextQueued.card);
      continue;
    }

    if (nextQueued.power === 'LOCK') {
      const targets = getActivePlayers(room.playerOrder, players);
      if (targets.length === 0) {
        shoe.discardPile.push(nextQueued.card);
        continue;
      }
      state.phase = 'SELECTING_TARGET';
      state.currentPlayerId = nextQueued.actorId;
      state.pendingAction = {
        power: 'LOCK',
        card: nextQueued.card,
        actorId: nextQueued.actorId,
        resumeAfterForced: false,
        resumePlayerId: currentPlayerId,
      };
      state.turnDeadlineMs = getDeadlineMs(room, nowMs);
      state.deckCount = shoe.drawPile.length;
      state.discardCount = shoe.discardPile.length;
      return { players, state, shoe, events };
    }
  }

  // No queued actions — advance clockwise to next active player
  const nextActiveId = findNextActivePlayerId(room.playerOrder, players, currentPlayerId);
  if (!nextActiveId) {
    return finishRound(room, players, state, shoe, nowMs, '', events);
  }

  state.phase = 'PLAYER_TURN';
  state.currentPlayerId = nextActiveId;
  state.pendingAction = null;
  state.forcedDraw = null;
  state.turnDeadlineMs = getDeadlineMs(room, nowMs);
  state.deckCount = shoe.drawPile.length;
  state.discardCount = shoe.discardPile.length;

  return { players, state, shoe, events };
}

export function initializeMatch(
  room: RoomDoc,
  rawPlayers: Record<string, PlayerDoc>,
  prevVersion: number,
  prevShoeVersion: number,
  nowMs: number,
  isRematch = false
): EngineMutationResult {
  const players = clonePlayers(rawPlayers);
  const events: Omit<GameEventDoc, 'createdAt'>[] = [];
  const nextVersion = prevVersion + 1;

  for (const uid of room.playerOrder) {
    const p = players[uid];
    if (!p) continue;
    p.cumulativeScore = 0;
    p.roundScore = 0;
    p.lastRoundEarned = 0;
    p.extraShieldBonus = 0;
    p.hasShield = false;
    p.status = 'ACTIVE';
    p.numberCards = [];
    p.modifierCards = [];
    p.goldenCollections = 0;
    p.bustCount = 0;
    p.shieldsUsed = 0;
    p.ready = true;
  }

  const shoe: DeckShoeDoc = {
    drawPile: shuffleDeck(buildDeck()),
    discardPile: [],
    version: prevShoeVersion + 1,
  };

  const startingPlayerIndex = Math.floor(Math.random() * room.playerOrder.length);
  const starterId = room.playerOrder[startingPlayerIndex];
  const hostPlayer = players[room.hostId] ?? players[starterId];

  // Deal 1 starting number card to every player
  for (const uid of room.playerOrder) {
    const p = players[uid];
    if (!p) continue;
    const card = dealStartingNumberCard(shoe, 1, nextVersion, p, events);
    if (card) {
      p.numberCards = [card];
      p.roundScore = calculateScore(p.numberCards, [], 0, false).total;
    }
  }

  events.push({
    type: isRematch ? 'REMATCH_STARTED' : 'GAME_STARTED',
    actorId: hostPlayer.uid,
    actorName: hostPlayer.displayName,
    message: isRematch
      ? `Rematch started. Target: ${room.winningScore} points.`
      : `Match started with ${room.playerOrder.length} players. Target: ${room.winningScore} points.`,
    roundNumber: 1,
    stateVersion: nextVersion,
  });

  const state: PublicGameStateDoc = {
    roundNumber: 1,
    roundId: `round-1-v${nextVersion}`,
    startingPlayerIndex,
    currentPlayerId: starterId,
    phase: 'PLAYER_TURN',
    turnDeadlineMs: getDeadlineMs(room, nowMs),
    roundEndAtMs: 0,
    deckCount: shoe.drawPile.length,
    discardCount: shoe.discardPile.length,
    version: nextVersion,
    winningScore: room.winningScore,
    winnerId: '',
    goldenWinnerId: '',
    lastScoredRoundId: '',
    isTiebreaker: false,
    latestCard: null,
    latestActorId: null,
    pendingAction: null,
    forcedDraw: null,
    actionQueue: [],
    roundSummary: [],
  };

  return {
    roomStatus: 'PLAYING',
    players,
    state,
    shoe,
    events,
  };
}

export function startNextRound(
  room: RoomDoc,
  rawPlayers: Record<string, PlayerDoc>,
  rawState: PublicGameStateDoc,
  rawShoe: DeckShoeDoc,
  actorId: string,
  nowMs: number
): EngineMutationResult {
  const players = clonePlayers(rawPlayers);
  const shoe = cloneShoe(rawShoe);
  const events: Omit<GameEventDoc, 'createdAt'>[] = [];
  const nextVersion = rawState.version + 1;
  const nextRoundNumber = rawState.roundNumber + 1;

  shoe.version += 1;

  // Move all previously revealed cards to discard pile (do NOT reshuffle deck automatically)
  for (const uid of room.playerOrder) {
    const p = players[uid];
    if (!p) continue;
    shoe.discardPile.push(...p.numberCards, ...p.modifierCards);
    p.numberCards = [];
    p.modifierCards = [];
    p.hasShield = false;
    p.extraShieldBonus = 0;
    p.roundScore = 0;
    p.status = 'ACTIVE';
  }

  const nextStartIdx = (rawState.startingPlayerIndex + 1) % room.playerOrder.length;
  const starterId = room.playerOrder[nextStartIdx];
  const actor = players[actorId] ?? players[starterId];

  // Deal 1 starting number card to every player
  let exhausted = false;
  for (const uid of room.playerOrder) {
    const p = players[uid];
    if (!p) continue;
    const card = dealStartingNumberCard(shoe, nextRoundNumber, nextVersion, p, events);
    if (card) {
      p.numberCards = [card];
      p.roundScore = calculateScore(p.numberCards, [], 0, false).total;
    } else {
      exhausted = true;
    }
  }

  const state: PublicGameStateDoc = {
    ...rawState,
    roundNumber: nextRoundNumber,
    roundId: `round-${nextRoundNumber}-v${nextVersion}`,
    startingPlayerIndex: nextStartIdx,
    currentPlayerId: starterId,
    phase: 'PLAYER_TURN',
    turnDeadlineMs: getDeadlineMs(room, nowMs),
    roundEndAtMs: 0,
    deckCount: shoe.drawPile.length,
    discardCount: shoe.discardPile.length,
    version: nextVersion,
    goldenWinnerId: '',
    latestCard: null,
    latestActorId: null,
    pendingAction: null,
    forcedDraw: null,
    actionQueue: [],
    roundSummary: [],
  };

  events.push({
    type: 'ROUND_STARTED',
    actorId: actor.uid,
    actorName: actor.displayName,
    message: rawState.isTiebreaker
      ? `Tiebreaker Round ${nextRoundNumber} begins!`
      : `Round ${nextRoundNumber} begins. ${players[starterId]?.displayName ?? 'Player'} starts.`,
    roundNumber: nextRoundNumber,
    stateVersion: nextVersion,
  });

  if (exhausted && shoe.drawPile.length === 0 && shoe.discardPile.length === 0) {
    return finishRound(room, players, state, shoe, nowMs, '', events);
  }

  return { players, state, shoe, events };
}

export function applyDraw(
  room: RoomDoc,
  rawPlayers: Record<string, PlayerDoc>,
  rawState: PublicGameStateDoc,
  rawShoe: DeckShoeDoc,
  actorId: string,
  nowMs: number
): EngineMutationResult {
  const players = clonePlayers(rawPlayers);
  const shoe = cloneShoe(rawShoe);
  const events: Omit<GameEventDoc, 'createdAt'>[] = [];

  const isForced = rawState.phase === 'FORCED_DRAW' && rawState.forcedDraw != null;
  const activePlayerId = isForced ? rawState.forcedDraw!.targetId : rawState.currentPlayerId;

  if (rawState.phase !== 'PLAYER_TURN' && !isForced) {
    throw new Error('Cannot draw right now.');
  }
  if (actorId !== activePlayerId && !isForced) {
    throw new Error('It is not your turn.');
  }

  const player = players[activePlayerId];
  if (!player || player.status !== 'ACTIVE') {
    throw new Error('Player is no longer active.');
  }

  const nextVersion = rawState.version + 1;
  shoe.version += 1;

  const state: PublicGameStateDoc = {
    ...rawState,
    version: nextVersion,
    actionQueue: [...rawState.actionQueue],
    roundSummary: [...rawState.roundSummary],
  };

  const card = drawNextCard(shoe, state.roundNumber, nextVersion, player, events);
  if (!card) {
    // No cards available anywhere — safely end round and bank active players
    return finishRound(room, players, state, shoe, nowMs, '', events);
  }

  state.latestCard = card;
  state.latestActorId = player.uid;
  state.deckCount = shoe.drawPile.length;
  state.discardCount = shoe.discardPile.length;

  const originPlayerId = isForced ? state.forcedDraw!.originPlayerId : player.uid;

  // --- Resolve NUMBER card ---
  if (card.category === 'number') {
    const isDuplicate = player.numberCards.some((c) => c.value === card.value);

    if (isDuplicate) {
      if (player.hasShield) {
        player.hasShield = false;
        player.shieldsUsed += 1;
        shoe.discardPile.push(card);
        events.push({
          type: 'SHIELD_SAVED',
          actorId: player.uid,
          actorName: player.displayName,
          cardLabel: String(card.value),
          message: `${player.displayName} blocked a duplicate ${card.value} with a Shield!`,
          roundNumber: state.roundNumber,
          stateVersion: nextVersion,
        });
      } else {
        player.numberCards.push(card);
        player.status = 'BUSTED';
        player.roundScore = 0;
        player.bustCount += 1;
        events.push({
          type: 'BUSTED',
          actorId: player.uid,
          actorName: player.displayName,
          cardLabel: String(card.value),
          message: `${player.displayName} drew a duplicate ${card.value} and busted!`,
          roundNumber: state.roundNumber,
          stateVersion: nextVersion,
        });

        // Cancel remaining forced draws on bust
        if (isForced) {
          state.forcedDraw = null;
        }
        return advanceTurnOrQueue(room, players, state, shoe, originPlayerId, nowMs, events);
      }
    } else {
      player.numberCards.push(card);
      const breakdown = calculateScore(
        player.numberCards,
        player.modifierCards,
        player.extraShieldBonus,
        false
      );
      player.roundScore = breakdown.total;

      events.push({
        type: 'DRAW_NUMBER',
        actorId: player.uid,
        actorName: player.displayName,
        cardLabel: String(card.value),
        message: `${player.displayName} drew ${card.value} (${breakdown.uniqueCount}/${GOLDEN_COLLECTION_TARGET} unique).`,
        roundNumber: state.roundNumber,
        stateVersion: nextVersion,
      });

      if (breakdown.isGolden) {
        events.push({
          type: 'GOLDEN_COLLECTION',
          actorId: player.uid,
          actorName: player.displayName,
          cardLabel: 'GOLDEN 6',
          message: `${player.displayName} completed a Golden Collection for +20 bonus points!`,
          roundNumber: state.roundNumber,
          stateVersion: nextVersion,
        });
        return finishRound(room, players, state, shoe, nowMs, player.uid, events);
      }
    }
  }

  // --- Resolve MODIFIER card ---
  if (card.category === 'modifier') {
    player.modifierCards.push(card);
    const breakdown = calculateScore(
      player.numberCards,
      player.modifierCards,
      player.extraShieldBonus,
      false
    );
    player.roundScore = breakdown.total;

    events.push({
      type: 'DRAW_MODIFIER',
      actorId: player.uid,
      actorName: player.displayName,
      cardLabel: card.label,
      message: `${player.displayName} drew modifier ${card.label} (round total: ${breakdown.total}).`,
      roundNumber: state.roundNumber,
      stateVersion: nextVersion,
    });
  }

  // --- Resolve POWER card ---
  if (card.category === 'power') {
    if (card.power === 'SHIELD') {
      if (!player.hasShield) {
        player.hasShield = true;
        events.push({
          type: 'DRAW_POWER',
          actorId: player.uid,
          actorName: player.displayName,
          cardLabel: 'Shield',
          message: `${player.displayName} armed a Shield against one duplicate.`,
          roundNumber: state.roundNumber,
          stateVersion: nextVersion,
        });
      } else {
        player.extraShieldBonus += EXTRA_SHIELD_BONUS_POINTS;
        shoe.discardPile.push(card);
        const breakdown = calculateScore(
          player.numberCards,
          player.modifierCards,
          player.extraShieldBonus,
          false
        );
        player.roundScore = breakdown.total;
        events.push({
          type: 'EXTRA_SHIELD_BONUS',
          actorId: player.uid,
          actorName: player.displayName,
          cardLabel: 'Shield +2',
          message: `${player.displayName} already held a Shield and earned +2 points instead.`,
          roundNumber: state.roundNumber,
          stateVersion: nextVersion,
        });
      }
    } else if (isForced) {
      // Queue non-Shield power card until forced draw sequence finishes
      state.actionQueue.push({
        power: card.power,
        card,
        actorId: player.uid,
      });
      events.push({
        type: 'DRAW_POWER',
        actorId: player.uid,
        actorName: player.displayName,
        cardLabel: card.label,
        message: `${player.displayName} drew ${card.label} (queued until forced draw ends).`,
        roundNumber: state.roundNumber,
        stateVersion: nextVersion,
      });
    } else {
      // Normal turn non-Shield power card
      const allActive = getActivePlayers(room.playerOrder, players);
      const otherActive = allActive.filter((p) => p.uid !== player.uid);

      if (card.power === 'REDIRECT' && otherActive.length === 0) {
        shoe.discardPile.push(card);
        events.push({
          type: 'POWER_RESOLVED',
          actorId: player.uid,
          actorName: player.displayName,
          cardLabel: 'Redirect',
          message: `${player.displayName} discarded Redirect (no other active player).`,
          roundNumber: state.roundNumber,
          stateVersion: nextVersion,
        });
      } else if (card.power === 'PRESSURE' && otherActive.length === 0) {
        shoe.discardPile.push(card);
        state.phase = 'FORCED_DRAW';
        state.currentPlayerId = player.uid;
        state.forcedDraw = {
          targetId: player.uid,
          remaining: 2,
          originPlayerId: player.uid,
          reason: 'PRESSURE',
        };
        state.turnDeadlineMs = getDeadlineMs(room, nowMs);
        state.deckCount = shoe.drawPile.length;
        state.discardCount = shoe.discardPile.length;
        events.push({
          type: 'DRAW_POWER',
          actorId: player.uid,
          actorName: player.displayName,
          targetId: player.uid,
          targetName: player.displayName,
          cardLabel: 'Pressure',
          message: `No other active player — ${player.displayName} must draw 2 cards!`,
          roundNumber: state.roundNumber,
          stateVersion: nextVersion,
        });
        return { players, state, shoe, events };
      } else {
        state.phase = 'SELECTING_TARGET';
        state.currentPlayerId = player.uid;
        state.pendingAction = {
          power: card.power,
          card,
          actorId: player.uid,
          resumeAfterForced: false,
          resumePlayerId: player.uid,
        };
        state.turnDeadlineMs = getDeadlineMs(room, nowMs);
        state.deckCount = shoe.drawPile.length;
        state.discardCount = shoe.discardPile.length;
        events.push({
          type: 'DRAW_POWER',
          actorId: player.uid,
          actorName: player.displayName,
          cardLabel: card.label,
          message: `${player.displayName} drew ${card.label} — choosing a target.`,
          roundNumber: state.roundNumber,
          stateVersion: nextVersion,
        });
        return { players, state, shoe, events };
      }
    }
  }

  // If forced draw sequence continues
  if (isForced && state.forcedDraw) {
    const remaining = state.forcedDraw.remaining - 1;
    if (remaining > 0 && player.status === 'ACTIVE') {
      state.forcedDraw = {
        ...state.forcedDraw,
        remaining,
      };
      state.phase = 'FORCED_DRAW';
      state.currentPlayerId = player.uid;
      state.turnDeadlineMs = getDeadlineMs(room, nowMs);
      state.deckCount = shoe.drawPile.length;
      state.discardCount = shoe.discardPile.length;
      return { players, state, shoe, events };
    } else {
      state.forcedDraw = null;
      return advanceTurnOrQueue(room, players, state, shoe, originPlayerId, nowMs, events);
    }
  }

  return advanceTurnOrQueue(room, players, state, shoe, player.uid, nowMs, events);
}

export function applyBank(
  room: RoomDoc,
  rawPlayers: Record<string, PlayerDoc>,
  rawState: PublicGameStateDoc,
  rawShoe: DeckShoeDoc,
  actorId: string,
  nowMs: number,
  isTimeout = false
): EngineMutationResult {
  const players = clonePlayers(rawPlayers);
  const shoe = cloneShoe(rawShoe);
  const events: Omit<GameEventDoc, 'createdAt'>[] = [];

  if (rawState.phase !== 'PLAYER_TURN' && !isTimeout) {
    throw new Error('Cannot bank right now.');
  }
  if (!isTimeout && actorId !== rawState.currentPlayerId) {
    throw new Error('It is not your turn.');
  }

  const targetId = isTimeout
    ? (rawState.phase === 'FORCED_DRAW' && rawState.forcedDraw
        ? rawState.forcedDraw.targetId
        : rawState.currentPlayerId)
    : actorId;

  const player = players[targetId];
  if (!player || player.status !== 'ACTIVE') {
    throw new Error('Player is not active.');
  }

  const nextVersion = rawState.version + 1;
  const breakdown = calculateScore(
    player.numberCards,
    player.modifierCards,
    player.extraShieldBonus,
    false
  );
  player.roundScore = breakdown.total;
  player.status = 'BANKED';

  const state: PublicGameStateDoc = {
    ...rawState,
    version: nextVersion,
    pendingAction: null,
    forcedDraw: null,
    actionQueue: [...rawState.actionQueue],
    roundSummary: [...rawState.roundSummary],
  };

  events.push({
    type: isTimeout ? 'TIMEOUT_BANKED' : 'BANKED',
    actorId: player.uid,
    actorName: player.displayName,
    cardLabel: `${breakdown.total} pts`,
    message: isTimeout
      ? `${player.displayName}'s timer expired — auto-banked ${breakdown.total} pts.`
      : `${player.displayName} banked ${breakdown.total} points safely.`,
    roundNumber: state.roundNumber,
    stateVersion: nextVersion,
  });

  return advanceTurnOrQueue(room, players, state, shoe, player.uid, nowMs, events);
}

export function applySelectTarget(
  room: RoomDoc,
  rawPlayers: Record<string, PlayerDoc>,
  rawState: PublicGameStateDoc,
  rawShoe: DeckShoeDoc,
  actorId: string,
  targetId: string,
  nowMs: number
): EngineMutationResult {
  const players = clonePlayers(rawPlayers);
  const shoe = cloneShoe(rawShoe);
  const events: Omit<GameEventDoc, 'createdAt'>[] = [];

  if (rawState.phase !== 'SELECTING_TARGET' || !rawState.pendingAction) {
    throw new Error('No power card target is pending.');
  }
  const pending = rawState.pendingAction;
  if (actorId !== pending.actorId) {
    throw new Error('Only the acting player can choose a target.');
  }

  const actor = players[actorId];
  const target = players[targetId];
  if (!actor || !target || target.status !== 'ACTIVE') {
    throw new Error('Selected target is not active.');
  }
  if (pending.power === 'REDIRECT' && targetId === actorId) {
    throw new Error('Redirect must target another active player.');
  }
  if (pending.power === 'PRESSURE' && targetId === actorId) {
    const others = getActivePlayers(room.playerOrder, players).filter((p) => p.uid !== actorId);
    if (others.length > 0) {
      throw new Error('Pressure must target another active player when available.');
    }
  }

  const nextVersion = rawState.version + 1;
  shoe.version += 1;
  shoe.discardPile.push(pending.card);

  const state: PublicGameStateDoc = {
    ...rawState,
    version: nextVersion,
    pendingAction: null,
    deckCount: shoe.drawPile.length,
    discardCount: shoe.discardPile.length,
    actionQueue: [...rawState.actionQueue],
    roundSummary: [...rawState.roundSummary],
  };

  if (pending.power === 'LOCK') {
    const breakdown = calculateScore(
      target.numberCards,
      target.modifierCards,
      target.extraShieldBonus,
      false
    );
    target.roundScore = breakdown.total;
    target.status = 'BANKED';

    events.push({
      type: 'POWER_RESOLVED',
      actorId: actor.uid,
      actorName: actor.displayName,
      targetId: target.uid,
      targetName: target.displayName,
      cardLabel: 'Lock',
      message: `${actor.displayName} locked ${target.displayName} at ${breakdown.total} points.`,
      roundNumber: state.roundNumber,
      stateVersion: nextVersion,
    });

    return advanceTurnOrQueue(room, players, state, shoe, pending.resumePlayerId, nowMs, events);
  }

  if (pending.power === 'PRESSURE') {
    state.phase = 'FORCED_DRAW';
    state.currentPlayerId = target.uid;
    state.forcedDraw = {
      targetId: target.uid,
      remaining: 2,
      originPlayerId: pending.resumePlayerId,
      reason: 'PRESSURE',
    };
    state.turnDeadlineMs = getDeadlineMs(room, nowMs);

    events.push({
      type: 'POWER_RESOLVED',
      actorId: actor.uid,
      actorName: actor.displayName,
      targetId: target.uid,
      targetName: target.displayName,
      cardLabel: 'Pressure',
      message: `${actor.displayName} put ${target.displayName} under Pressure (2 forced draws)!`,
      roundNumber: state.roundNumber,
      stateVersion: nextVersion,
    });

    return { players, state, shoe, events };
  }

  // REDIRECT
  state.phase = 'FORCED_DRAW';
  state.currentPlayerId = target.uid;
  state.forcedDraw = {
    targetId: target.uid,
    remaining: 1,
    originPlayerId: pending.resumePlayerId,
    reason: 'REDIRECT',
  };
  state.turnDeadlineMs = getDeadlineMs(room, nowMs);

  events.push({
    type: 'POWER_RESOLVED',
    actorId: actor.uid,
    actorName: actor.displayName,
    targetId: target.uid,
    targetName: target.displayName,
    cardLabel: 'Redirect',
    message: `${actor.displayName} redirected a draw to ${target.displayName}!`,
    roundNumber: state.roundNumber,
    stateVersion: nextVersion,
  });

  return { players, state, shoe, events };
}

export function getCardSummaryLabel(card: GameCard | null | undefined): string {
  if (!card) return '';
  return getCardDisplayLabel(card);
}
