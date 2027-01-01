'use client';

import {
  collection,
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { db } from './config';
import { handleFirestoreError, OperationType } from './errors';
import {
  applyBank,
  applyDraw,
  applySelectTarget,
  initializeMatch,
  startNextRound,
  type EngineMutationResult,
} from '@/lib/game/engine';
import { generateRoomCode } from '@/lib/game/deck';
import type {
  AvatarId,
  DeckShoeDoc,
  GameEventDoc,
  PlayerDoc,
  PublicGameStateDoc,
  RoomDoc,
  RoomSettings,
} from '@/lib/game/types';
import { sanitizeName } from '@/lib/validators';

function makeEventId(): string {
  const ts = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 8);
  return `evt-${ts}-${rand}`;
}

function stripUndefinedEvent(
  evt: Omit<GameEventDoc, 'createdAt'>,
  callerUid: string,
  callerName: string
) {
  const clean: Record<string, unknown> = {
    type: evt.type,
    actorId: callerUid,
    actorName: sanitizeName(evt.actorName || callerName) || 'Player',
    message: evt.message.slice(0, 160),
    roundNumber: evt.roundNumber,
    stateVersion: evt.stateVersion,
    createdAt: serverTimestamp(),
  };
  if (evt.targetId) clean.targetId = evt.targetId.slice(0, 128);
  if (evt.targetName) clean.targetName = sanitizeName(evt.targetName);
  if (evt.cardLabel) clean.cardLabel = evt.cardLabel.slice(0, 32);
  return clean;
}

function serializePlayerForWrite(p: PlayerDoc) {
  return {
    uid: p.uid,
    displayName: sanitizeName(p.displayName) || 'Player',
    avatarId: p.avatarId,
    ready: Boolean(p.ready),
    connected: Boolean(p.connected),
    cumulativeScore: p.cumulativeScore,
    roundScore: p.roundScore,
    lastRoundEarned: p.lastRoundEarned,
    extraShieldBonus: p.extraShieldBonus,
    hasShield: Boolean(p.hasShield),
    status: p.status,
    numberCards: p.numberCards,
    modifierCards: p.modifierCards,
    goldenCollections: p.goldenCollections,
    bustCount: p.bustCount,
    shieldsUsed: p.shieldsUsed,
    lastSeenMs: p.lastSeenMs,
    updatedAt: serverTimestamp(),
  };
}

function serializeStateForWrite(s: PublicGameStateDoc) {
  return {
    roundNumber: s.roundNumber,
    roundId: s.roundId,
    startingPlayerIndex: s.startingPlayerIndex,
    currentPlayerId: s.currentPlayerId,
    phase: s.phase,
    turnDeadlineMs: s.turnDeadlineMs,
    roundEndAtMs: s.roundEndAtMs,
    deckCount: s.deckCount,
    discardCount: s.discardCount,
    version: s.version,
    winningScore: s.winningScore,
    winnerId: s.winnerId,
    goldenWinnerId: s.goldenWinnerId,
    lastScoredRoundId: s.lastScoredRoundId,
    isTiebreaker: Boolean(s.isTiebreaker),
    latestCard: s.latestCard ?? null,
    latestActorId: s.latestActorId ?? null,
    pendingAction: s.pendingAction ?? null,
    forcedDraw: s.forcedDraw ?? null,
    actionQueue: s.actionQueue ?? [],
    roundSummary: s.roundSummary ?? [],
    updatedAt: serverTimestamp(),
  };
}

function serializeShoeForWrite(shoe: DeckShoeDoc) {
  return {
    drawPile: shoe.drawPile,
    discardPile: shoe.discardPile,
    version: shoe.version,
    updatedAt: serverTimestamp(),
  };
}

function writeEngineResult(
  tx: Parameters<Parameters<typeof runTransaction>[1]>[0],
  roomCode: string,
  callerUid: string,
  callerName: string,
  result: EngineMutationResult,
  prevPlayers: Record<string, PlayerDoc>,
  writeShoe: boolean
) {
  const roomRef = doc(db, 'rooms', roomCode);
  const stateRef = doc(db, 'rooms', roomCode, 'state', 'public');
  const shoeRef = doc(db, 'rooms', roomCode, 'deck', 'shoe');

  if (result.roomStatus) {
    tx.update(roomRef, {
      status: result.roomStatus,
      updatedAt: serverTimestamp(),
    });
  }

  for (const [uid, nextPlayer] of Object.entries(result.players)) {
    const prev = prevPlayers[uid];
    if (
      !prev ||
      JSON.stringify({ ...prev, updatedAt: null }) !==
        JSON.stringify({ ...nextPlayer, updatedAt: null })
    ) {
      tx.set(doc(db, 'rooms', roomCode, 'players', uid), serializePlayerForWrite(nextPlayer));
    }
  }

  tx.set(stateRef, serializeStateForWrite(result.state));

  if (writeShoe) {
    tx.set(shoeRef, serializeShoeForWrite(result.shoe));
  }

  for (const evt of result.events) {
    const evtRef = doc(collection(db, 'rooms', roomCode, 'events'), makeEventId());
    tx.set(evtRef, stripUndefinedEvent(evt, callerUid, callerName));
  }
}

export async function createRoom(
  uid: string,
  displayName: string,
  avatarId: AvatarId,
  settings: RoomSettings
): Promise<string> {
  const cleanName = sanitizeName(displayName) || 'Host';
  let attempts = 0;

  while (attempts < 5) {
    attempts++;
    const code = generateRoomCode();
    const roomRef = doc(db, 'rooms', code);
    try {
      const created = await runTransaction(db, async (tx) => {
        const snap = await tx.get(roomRef);
        if (snap.exists()) return false;

        tx.set(roomRef, {
          code,
          hostId: uid,
          status: 'LOBBY',
          maxPlayers: settings.maxPlayers,
          winningScore: settings.winningScore,
          turnTimerEnabled: settings.turnTimerEnabled,
          turnTimerSeconds: settings.turnTimerSeconds,
          playerCount: 1,
          playerOrder: [uid],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        tx.set(doc(db, 'rooms', code, 'players', uid), {
          uid,
          displayName: cleanName,
          avatarId,
          ready: true,
          connected: true,
          cumulativeScore: 0,
          roundScore: 0,
          lastRoundEarned: 0,
          extraShieldBonus: 0,
          hasShield: false,
          status: 'ACTIVE',
          numberCards: [],
          modifierCards: [],
          goldenCollections: 0,
          bustCount: 0,
          shieldsUsed: 0,
          lastSeenMs: Date.now(),
          updatedAt: serverTimestamp(),
        });

        tx.set(doc(db, 'rooms', code, 'state', 'public'), {
          roundNumber: 0,
          roundId: 'round-0',
          startingPlayerIndex: 0,
          currentPlayerId: '',
          phase: 'LOBBY',
          turnDeadlineMs: 0,
          roundEndAtMs: 0,
          deckCount: 84,
          discardCount: 0,
          version: 1,
          winningScore: settings.winningScore,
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
          updatedAt: serverTimestamp(),
        });

        tx.set(doc(collection(db, 'rooms', code, 'events'), makeEventId()), {
          type: 'PLAYER_JOINED',
          actorId: uid,
          actorName: cleanName,
          message: `${cleanName} created room ${code}.`,
          roundNumber: 0,
          stateVersion: 1,
          createdAt: serverTimestamp(),
        });

        return true;
      });

      if (created) return code;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `rooms/${code}`);
    }
  }

  throw new Error('Could not generate a unique room code. Please try again.');
}

export async function joinRoom(
  uid: string,
  codeInput: string,
  displayName: string,
  avatarId: AvatarId
): Promise<string> {
  const code = codeInput.trim().toUpperCase();
  const cleanName = sanitizeName(displayName) || 'Player';
  const roomRef = doc(db, 'rooms', code);

  try {
    await runTransaction(db, async (tx) => {
      const roomSnap = await tx.get(roomRef);
      if (!roomSnap.exists()) {
        throw new Error(`Room ${code} was not found. Double-check the code.`);
      }
      const room = roomSnap.data() as RoomDoc;
      const alreadySeated = room.playerOrder.includes(uid);

      if (alreadySeated) {
        const playerRef = doc(db, 'rooms', code, 'players', uid);
        tx.update(playerRef, {
          connected: true,
          lastSeenMs: Date.now(),
          updatedAt: serverTimestamp(),
        });
        return;
      }

      if (room.status !== 'LOBBY') {
        throw new Error('This match has already started.');
      }
      if (room.playerOrder.length >= room.maxPlayers) {
        throw new Error(`Room ${code} is full (${room.maxPlayers}/${room.maxPlayers}).`);
      }

      const nextOrder = [...room.playerOrder, uid];
      tx.update(roomRef, {
        playerOrder: nextOrder,
        playerCount: nextOrder.length,
        updatedAt: serverTimestamp(),
      });

      tx.set(doc(db, 'rooms', code, 'players', uid), {
        uid,
        displayName: cleanName,
        avatarId,
        ready: false,
        connected: true,
        cumulativeScore: 0,
        roundScore: 0,
        lastRoundEarned: 0,
        extraShieldBonus: 0,
        hasShield: false,
        status: 'ACTIVE',
        numberCards: [],
        modifierCards: [],
        goldenCollections: 0,
        bustCount: 0,
        shieldsUsed: 0,
        lastSeenMs: Date.now(),
        updatedAt: serverTimestamp(),
      });

      tx.set(doc(collection(db, 'rooms', code, 'events'), makeEventId()), {
        type: 'PLAYER_JOINED',
        actorId: uid,
        actorName: cleanName,
        message: `${cleanName} joined the table.`,
        roundNumber: 0,
        stateVersion: 1,
        createdAt: serverTimestamp(),
      });
    });

    return code;
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('not found') ||
        error.message.includes('already started') ||
        error.message.includes('is full'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `rooms/${code}`);
  }
}

export async function toggleReady(roomCode: string, uid: string, nextReady: boolean) {
  const playerRef = doc(db, 'rooms', roomCode, 'players', uid);
  try {
    await updateDoc(playerRef, {
      ready: nextReady,
      connected: true,
      lastSeenMs: Date.now(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomCode}/players/${uid}`);
  }
}

export async function updateHeartbeat(roomCode: string, uid: string, connected = true) {
  const playerRef = doc(db, 'rooms', roomCode, 'players', uid);
  try {
    await updateDoc(playerRef, {
      connected,
      lastSeenMs: Date.now(),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // non-fatal background heartbeat
  }
}

export async function updateRoomSettings(roomCode: string, settings: RoomSettings) {
  const roomRef = doc(db, 'rooms', roomCode);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return;
      const room = snap.data() as RoomDoc;
      if (settings.maxPlayers < room.playerOrder.length) {
        throw new Error(`Cannot set max players below ${room.playerOrder.length}.`);
      }
      tx.update(roomRef, {
        maxPlayers: settings.maxPlayers,
        winningScore: settings.winningScore,
        turnTimerEnabled: settings.turnTimerEnabled,
        turnTimerSeconds: settings.turnTimerSeconds,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes('Cannot set max')) throw error;
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomCode}`);
  }
}

export async function removeLobbyPlayer(roomCode: string, targetUid: string) {
  const roomRef = doc(db, 'rooms', roomCode);
  try {
    await runTransaction(db, async (tx) => {
      const roomSnap = await tx.get(roomRef);
      if (!roomSnap.exists()) return;
      const room = roomSnap.data() as RoomDoc;
      if (room.status !== 'LOBBY') return;
      const nextOrder = room.playerOrder.filter((id) => id !== targetUid);
      if (nextOrder.length === 0) return;

      tx.update(roomRef, {
        playerOrder: nextOrder,
        playerCount: nextOrder.length,
        updatedAt: serverTimestamp(),
      });
      tx.delete(doc(db, 'rooms', roomCode, 'players', targetUid));
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomCode}`);
  }
}

export async function leaveRoom(roomCode: string, uid: string, displayName: string) {
  const roomRef = doc(db, 'rooms', roomCode);
  try {
    await runTransaction(db, async (tx) => {
      const roomSnap = await tx.get(roomRef);
      if (!roomSnap.exists()) return;
      const room = roomSnap.data() as RoomDoc;
      if (!room.playerOrder.includes(uid)) return;

      if (room.status === 'LOBBY') {
        const remaining = room.playerOrder.filter((id) => id !== uid);
        if (remaining.length === 0) {
          tx.delete(doc(db, 'rooms', roomCode, 'players', uid));
          tx.delete(roomRef);
          return;
        }
        const nextHost = room.hostId === uid ? remaining[0] : room.hostId;
        tx.set(doc(collection(db, 'rooms', roomCode, 'events'), makeEventId()), {
          type: 'PLAYER_LEFT',
          actorId: uid,
          actorName: sanitizeName(displayName) || 'Player',
          message: `${sanitizeName(displayName) || 'Player'} left the lobby.`,
          roundNumber: 0,
          stateVersion: 1,
          createdAt: serverTimestamp(),
        });
        tx.update(roomRef, {
          playerOrder: remaining,
          playerCount: remaining.length,
          hostId: nextHost,
          updatedAt: serverTimestamp(),
        });
        tx.delete(doc(db, 'rooms', roomCode, 'players', uid));
      } else {
        tx.update(doc(db, 'rooms', roomCode, 'players', uid), {
          connected: false,
          lastSeenMs: Date.now(),
          updatedAt: serverTimestamp(),
        });
        if (room.hostId === uid) {
          const fallbackHost = room.playerOrder.find((id) => id !== uid);
          if (fallbackHost) {
            tx.update(roomRef, {
              hostId: fallbackHost,
              updatedAt: serverTimestamp(),
            });
          }
        }
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `rooms/${roomCode}`);
  }
}

export async function startMatch(
  roomCode: string,
  callerUid: string,
  isRematch = false
) {
  const roomRef = doc(db, 'rooms', roomCode);
  const stateRef = doc(db, 'rooms', roomCode, 'state', 'public');
  const shoeRef = doc(db, 'rooms', roomCode, 'deck', 'shoe');

  try {
    await runTransaction(db, async (tx) => {
      const roomSnap = await tx.get(roomRef);
      const stateSnap = await tx.get(stateRef);
      const shoeSnap = await tx.get(shoeRef);

      if (!roomSnap.exists() || !stateSnap.exists()) {
        throw new Error('Room state missing.');
      }

      const room = roomSnap.data() as RoomDoc;
      if (room.hostId !== callerUid) {
        throw new Error('Only the host can start the match.');
      }
      if (room.playerOrder.length < 2) {
        throw new Error('At least 2 players are required to start.');
      }

      const players: Record<string, PlayerDoc> = {};
      for (const pid of room.playerOrder) {
        const pSnap = await tx.get(doc(db, 'rooms', roomCode, 'players', pid));
        if (pSnap.exists()) {
          players[pid] = pSnap.data() as PlayerDoc;
        }
      }

      if (!isRematch) {
        const notReady = room.playerOrder.some(
          (pid) => pid !== room.hostId && !players[pid]?.ready
        );
        if (notReady) {
          throw new Error('All players must be ready before starting.');
        }
      }

      const prevState = stateSnap.data() as PublicGameStateDoc;
      const prevShoeVersion = shoeSnap.exists() ? (shoeSnap.data() as DeckShoeDoc).version : 0;

      const result = initializeMatch(
        room,
        players,
        prevState.version,
        prevShoeVersion,
        Date.now(),
        isRematch
      );

      writeEngineResult(
        tx,
        roomCode,
        callerUid,
        players[callerUid]?.displayName ?? 'Host',
        result,
        players,
        true
      );
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('Only the host') ||
        error.message.includes('At least 2') ||
        error.message.includes('must be ready'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `rooms/${roomCode}`);
  }
}

export async function performDraw(roomCode: string, callerUid: string, expectedVersion: number) {
  const roomRef = doc(db, 'rooms', roomCode);
  const stateRef = doc(db, 'rooms', roomCode, 'state', 'public');
  const shoeRef = doc(db, 'rooms', roomCode, 'deck', 'shoe');

  try {
    await runTransaction(db, async (tx) => {
      const [roomSnap, stateSnap, shoeSnap] = await Promise.all([
        tx.get(roomRef),
        tx.get(stateRef),
        tx.get(shoeRef),
      ]);
      if (!roomSnap.exists() || !stateSnap.exists() || !shoeSnap.exists()) {
        throw new Error('Game state unavailable.');
      }

      const room = roomSnap.data() as RoomDoc;
      const state = stateSnap.data() as PublicGameStateDoc;
      const shoe = shoeSnap.data() as DeckShoeDoc;

      if (state.version !== expectedVersion) {
        return; // stale retry guard
      }

      const players: Record<string, PlayerDoc> = {};
      for (const pid of room.playerOrder) {
        const pSnap = await tx.get(doc(db, 'rooms', roomCode, 'players', pid));
        if (pSnap.exists()) players[pid] = pSnap.data() as PlayerDoc;
      }

      const result = applyDraw(room, players, state, shoe, callerUid, Date.now());
      writeEngineResult(
        tx,
        roomCode,
        callerUid,
        players[callerUid]?.displayName ?? 'Player',
        result,
        players,
        true
      );
    });
  } catch (error) {
    if (error instanceof Error && error.message.length < 80) throw error;
    handleFirestoreError(error, OperationType.WRITE, `rooms/${roomCode}/state/public`);
  }
}

export async function performBank(roomCode: string, callerUid: string, expectedVersion: number) {
  const roomRef = doc(db, 'rooms', roomCode);
  const stateRef = doc(db, 'rooms', roomCode, 'state', 'public');
  const shoeRef = doc(db, 'rooms', roomCode, 'deck', 'shoe');

  try {
    await runTransaction(db, async (tx) => {
      const [roomSnap, stateSnap, shoeSnap] = await Promise.all([
        tx.get(roomRef),
        tx.get(stateRef),
        tx.get(shoeRef),
      ]);
      if (!roomSnap.exists() || !stateSnap.exists() || !shoeSnap.exists()) return;

      const room = roomSnap.data() as RoomDoc;
      const state = stateSnap.data() as PublicGameStateDoc;
      const shoe = shoeSnap.data() as DeckShoeDoc;

      if (state.version !== expectedVersion) return;

      const players: Record<string, PlayerDoc> = {};
      for (const pid of room.playerOrder) {
        const pSnap = await tx.get(doc(db, 'rooms', roomCode, 'players', pid));
        if (pSnap.exists()) players[pid] = pSnap.data() as PlayerDoc;
      }

      const result = applyBank(room, players, state, shoe, callerUid, Date.now(), false);
      writeEngineResult(
        tx,
        roomCode,
        callerUid,
        players[callerUid]?.displayName ?? 'Player',
        result,
        players,
        result.shoe.version !== shoe.version
      );
    });
  } catch (error) {
    if (error instanceof Error && error.message.length < 80) throw error;
    handleFirestoreError(error, OperationType.WRITE, `rooms/${roomCode}/state/public`);
  }
}

export async function performSelectTarget(
  roomCode: string,
  callerUid: string,
  targetUid: string,
  expectedVersion: number
) {
  const roomRef = doc(db, 'rooms', roomCode);
  const stateRef = doc(db, 'rooms', roomCode, 'state', 'public');
  const shoeRef = doc(db, 'rooms', roomCode, 'deck', 'shoe');

  try {
    await runTransaction(db, async (tx) => {
      const [roomSnap, stateSnap, shoeSnap] = await Promise.all([
        tx.get(roomRef),
        tx.get(stateRef),
        tx.get(shoeRef),
      ]);
      if (!roomSnap.exists() || !stateSnap.exists() || !shoeSnap.exists()) return;

      const room = roomSnap.data() as RoomDoc;
      const state = stateSnap.data() as PublicGameStateDoc;
      const shoe = shoeSnap.data() as DeckShoeDoc;

      if (state.version !== expectedVersion) return;

      const players: Record<string, PlayerDoc> = {};
      for (const pid of room.playerOrder) {
        const pSnap = await tx.get(doc(db, 'rooms', roomCode, 'players', pid));
        if (pSnap.exists()) players[pid] = pSnap.data() as PlayerDoc;
      }

      const result = applySelectTarget(room, players, state, shoe, callerUid, targetUid, Date.now());
      writeEngineResult(
        tx,
        roomCode,
        callerUid,
        players[callerUid]?.displayName ?? 'Player',
        result,
        players,
        true
      );
    });
  } catch (error) {
    if (error instanceof Error && error.message.length < 80) throw error;
    handleFirestoreError(error, OperationType.WRITE, `rooms/${roomCode}/state/public`);
  }
}

export async function advanceNextRound(
  roomCode: string,
  callerUid: string,
  expectedVersion: number
) {
  const roomRef = doc(db, 'rooms', roomCode);
  const stateRef = doc(db, 'rooms', roomCode, 'state', 'public');
  const shoeRef = doc(db, 'rooms', roomCode, 'deck', 'shoe');

  try {
    await runTransaction(db, async (tx) => {
      const [roomSnap, stateSnap, shoeSnap] = await Promise.all([
        tx.get(roomRef),
        tx.get(stateRef),
        tx.get(shoeRef),
      ]);
      if (!roomSnap.exists() || !stateSnap.exists() || !shoeSnap.exists()) return;

      const room = roomSnap.data() as RoomDoc;
      const state = stateSnap.data() as PublicGameStateDoc;
      const shoe = shoeSnap.data() as DeckShoeDoc;

      if (state.phase !== 'ROUND_END' || state.version !== expectedVersion) return;

      const players: Record<string, PlayerDoc> = {};
      for (const pid of room.playerOrder) {
        const pSnap = await tx.get(doc(db, 'rooms', roomCode, 'players', pid));
        if (pSnap.exists()) players[pid] = pSnap.data() as PlayerDoc;
      }

      const result = startNextRound(room, players, state, shoe, callerUid, Date.now());
      writeEngineResult(
        tx,
        roomCode,
        callerUid,
        players[callerUid]?.displayName ?? 'Player',
        result,
        players,
        true
      );
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `rooms/${roomCode}/state/public`);
  }
}

export async function resolveTurnTimeout(
  roomCode: string,
  callerUid: string,
  expectedVersion: number
) {
  const roomRef = doc(db, 'rooms', roomCode);
  const stateRef = doc(db, 'rooms', roomCode, 'state', 'public');
  const shoeRef = doc(db, 'rooms', roomCode, 'deck', 'shoe');

  try {
    await runTransaction(db, async (tx) => {
      const [roomSnap, stateSnap, shoeSnap] = await Promise.all([
        tx.get(roomRef),
        tx.get(stateRef),
        tx.get(shoeRef),
      ]);
      if (!roomSnap.exists() || !stateSnap.exists() || !shoeSnap.exists()) return;

      const room = roomSnap.data() as RoomDoc;
      const state = stateSnap.data() as PublicGameStateDoc;
      const shoe = shoeSnap.data() as DeckShoeDoc;

      if (state.version !== expectedVersion) return;
      if (!room.turnTimerEnabled || !state.turnDeadlineMs) return;
      if (Date.now() < state.turnDeadlineMs + 500) return;

      if (
        state.phase !== 'PLAYER_TURN' &&
        state.phase !== 'SELECTING_TARGET' &&
        state.phase !== 'FORCED_DRAW'
      ) {
        return;
      }

      const players: Record<string, PlayerDoc> = {};
      for (const pid of room.playerOrder) {
        const pSnap = await tx.get(doc(db, 'rooms', roomCode, 'players', pid));
        if (pSnap.exists()) players[pid] = pSnap.data() as PlayerDoc;
      }

      const result = applyBank(room, players, state, shoe, callerUid, Date.now(), true);
      writeEngineResult(
        tx,
        roomCode,
        callerUid,
        players[callerUid]?.displayName ?? 'Player',
        result,
        players,
        result.shoe.version !== shoe.version
      );
    });
  } catch {
    // non-fatal race guard
  }
}

export async function checkRoomExists(codeInput: string): Promise<boolean> {
  const code = codeInput.trim().toUpperCase();
  const snap = await getDoc(doc(db, 'rooms', code));
  return snap.exists();
}
