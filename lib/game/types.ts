export type CardCategory = 'number' | 'modifier' | 'power';

export type PowerType = 'SHIELD' | 'PRESSURE' | 'LOCK' | 'REDIRECT';

export type ModifierKind = 'ADD' | 'DOUBLE';

export interface NumberCard {
  id: string;
  category: 'number';
  value: number; // 0..10
}

export interface ModifierCard {
  id: string;
  category: 'modifier';
  kind: ModifierKind;
  value: number; // 3, 5, 8, 12 for ADD; 2 for DOUBLE
  label: string; // '+3', '+5', '+8', '+12', '×2'
}

export interface PowerCard {
  id: string;
  category: 'power';
  power: PowerType;
  label: string; // 'Shield', 'Pressure', 'Lock', 'Redirect'
}

export type GameCard = NumberCard | ModifierCard | PowerCard;

export type AvatarId =
  | 'compass'
  | 'crown'
  | 'spade'
  | 'flame'
  | 'anchor'
  | 'diamond'
  | 'star';

export type RoomStatus = 'LOBBY' | 'PLAYING' | 'FINISHED';

export type GamePhase =
  | 'LOBBY'
  | 'INITIALIZING'
  | 'PLAYER_TURN'
  | 'RESOLVING_CARD'
  | 'SELECTING_TARGET'
  | 'FORCED_DRAW'
  | 'ROUND_END'
  | 'GAME_END';

export type PlayerStatus = 'ACTIVE' | 'BANKED' | 'BUSTED';

export interface RoomSettings {
  maxPlayers: number; // 2..7
  winningScore: 100 | 150 | 200;
  turnTimerEnabled: boolean;
  turnTimerSeconds: 15 | 30 | 45 | 60;
}

export interface RoomDoc {
  code: string;
  hostId: string;
  status: RoomStatus;
  maxPlayers: number;
  winningScore: 100 | 150 | 200;
  turnTimerEnabled: boolean;
  turnTimerSeconds: 15 | 30 | 45 | 60;
  playerCount: number;
  playerOrder: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PlayerDoc {
  uid: string;
  displayName: string;
  avatarId: AvatarId;
  ready: boolean;
  connected: boolean;
  cumulativeScore: number;
  roundScore: number;
  lastRoundEarned: number;
  extraShieldBonus: number;
  hasShield: boolean;
  status: PlayerStatus;
  numberCards: NumberCard[];
  modifierCards: ModifierCard[];
  goldenCollections: number;
  bustCount: number;
  shieldsUsed: number;
  lastSeenMs: number;
  updatedAt?: unknown;
}

export interface PendingAction {
  power: Exclude<PowerType, 'SHIELD'>;
  card: PowerCard;
  actorId: string;
  resumeAfterForced: boolean;
  resumePlayerId: string;
}

export interface ForcedDrawState {
  targetId: string;
  remaining: number;
  originPlayerId: string;
  reason: 'PRESSURE' | 'REDIRECT';
}

export interface QueuedPowerAction {
  power: Exclude<PowerType, 'SHIELD'>;
  card: PowerCard;
  actorId: string;
}

export interface RoundSummaryEntry {
  uid: string;
  displayName: string;
  avatarId: AvatarId;
  status: PlayerStatus;
  previousTotal: number;
  earned: number;
  newTotal: number;
  goldenBonus: boolean;
  numberCount: number;
}

export interface PublicGameStateDoc {
  roundNumber: number;
  roundId: string;
  startingPlayerIndex: number;
  currentPlayerId: string;
  phase: GamePhase;
  turnDeadlineMs: number;
  roundEndAtMs: number;
  deckCount: number;
  discardCount: number;
  version: number;
  winningScore: 100 | 150 | 200;
  winnerId: string;
  goldenWinnerId: string;
  lastScoredRoundId: string;
  isTiebreaker: boolean;
  latestCard?: GameCard | null;
  latestActorId?: string | null;
  pendingAction?: PendingAction | null;
  forcedDraw?: ForcedDrawState | null;
  actionQueue: QueuedPowerAction[];
  roundSummary: RoundSummaryEntry[];
  updatedAt?: unknown;
}

export interface DeckShoeDoc {
  drawPile: GameCard[];
  discardPile: GameCard[];
  version: number;
  updatedAt?: unknown;
}

export type GameEventType =
  | 'PLAYER_JOINED'
  | 'PLAYER_LEFT'
  | 'GAME_STARTED'
  | 'ROUND_STARTED'
  | 'DRAW_NUMBER'
  | 'DRAW_MODIFIER'
  | 'DRAW_POWER'
  | 'SHIELD_SAVED'
  | 'EXTRA_SHIELD_BONUS'
  | 'BUSTED'
  | 'BANKED'
  | 'POWER_RESOLVED'
  | 'GOLDEN_COLLECTION'
  | 'ROUND_ENDED'
  | 'DECK_RESHUFFLED'
  | 'TIMEOUT_BANKED'
  | 'GAME_ENDED'
  | 'REMATCH_STARTED';

export interface GameEventDoc {
  id?: string;
  type: GameEventType;
  actorId: string;
  actorName: string;
  targetId?: string;
  targetName?: string;
  message: string;
  cardLabel?: string;
  roundNumber: number;
  stateVersion: number;
  createdAt?: unknown;
}

export interface ScoreBreakdown {
  numberSum: number;
  hasDouble: boolean;
  multipliedNumbers: number;
  additiveModifiers: number;
  extraShieldBonus: number;
  goldenBonus: number;
  uniqueCount: number;
  isGolden: boolean;
  total: number;
}
