'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import { Loader2 } from 'lucide-react';
import { db } from '@/lib/firebase/config';
import { handleFirestoreError, OperationType } from '@/lib/firebase/errors';
import {
  advanceNextRound,
  leaveRoom,
  performBank,
  performDraw,
  performSelectTarget,
  removeLobbyPlayer,
  resolveTurnTimeout,
  startMatch,
  toggleReady,
  updateHeartbeat,
  updateRoomSettings,
} from '@/lib/firebase/rooms';
import { playSound } from '@/lib/game/sound';
import { LobbyView } from '@/components/lobby/LobbyView';
import { GameTable } from '@/components/game/GameTable';
import { useFirebaseAuth } from '@/components/providers/FirebaseProvider';
import { useUiStore } from '@/lib/stores/uiStore';
import type {
  GameEventDoc,
  PlayerDoc,
  PublicGameStateDoc,
  RoomDoc,
  RoomSettings,
} from '@/lib/game/types';

export default function RoomPage() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const roomCode = (params?.code ?? '').toUpperCase();

  const { user, authReady, ensureSignedIn } = useFirebaseAuth();
  const muted = useUiStore((s) => s.muted);
  const pushToast = useUiStore((s) => s.pushToast);

  const [room, setRoom] = useState<RoomDoc | null>(null);
  const [players, setPlayers] = useState<Record<string, PlayerDoc>>({});
  const [gameState, setGameState] = useState<PublicGameStateDoc | null>(null);
  const [events, setEvents] = useState<GameEventDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const lastEventIdRef = useRef<string | null>(null);
  const uid = user?.uid ?? null;

  // Attempt seamless reconnection if already anonymous or signed in
  useEffect(() => {
    if (!authReady || uid) return;
    void ensureSignedIn().catch(() => {
      setError('Please sign in from the Join Room page to access this table.');
      setLoading(false);
    });
  }, [authReady, uid, ensureSignedIn]);

  // Live Firestore subscriptions
  useEffect(() => {
    if (!authReady || !uid || !roomCode || roomCode.length !== 6) return;

    const roomPath = `rooms/${roomCode}`;
    const unsubRoom = onSnapshot(
      doc(db, 'rooms', roomCode),
      (snap) => {
        if (!snap.exists()) {
          setRoom(null);
          setError(`Room ${roomCode} does not exist or has closed.`);
          setLoading(false);
          return;
        }
        setRoom(snap.data() as RoomDoc);
        setLoading(false);
      },
      (err) => {
        setError('Unable to load room. Check that you have joined this table.');
        setLoading(false);
        handleFirestoreError(err, OperationType.GET, roomPath);
      }
    );

    return unsubRoom;
  }, [authReady, uid, roomCode]);

  const isMember = Boolean(room && uid && room.playerOrder.includes(uid));

  useEffect(() => {
    if (!authReady || !uid || !isMember || !roomCode) return;

    const unsubPlayers = onSnapshot(
      collection(db, 'rooms', roomCode, 'players'),
      (snap) => {
        const next: Record<string, PlayerDoc> = {};
        snap.docs.forEach((d) => {
          next[d.id] = d.data() as PlayerDoc;
        });
        setPlayers(next);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `rooms/${roomCode}/players`)
    );

    const unsubState = onSnapshot(
      doc(db, 'rooms', roomCode, 'state', 'public'),
      (snap) => {
        if (snap.exists()) {
          setGameState(snap.data() as PublicGameStateDoc);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `rooms/${roomCode}/state/public`)
    );

    const eventsQ = query(
      collection(db, 'rooms', roomCode, 'events'),
      orderBy('createdAt', 'desc'),
      limit(12)
    );
    const unsubEvents = onSnapshot(
      eventsQ,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<GameEventDoc, 'id'>),
        }));
        setEvents(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `rooms/${roomCode}/events`)
    );

    return () => {
      unsubPlayers();
      unsubState();
      unsubEvents();
    };
  }, [authReady, uid, isMember, roomCode]);

  // Play sound feedback on fresh real-time events
  useEffect(() => {
    const newest = events[0];
    if (!newest?.id) return;
    if (lastEventIdRef.current === null) {
      lastEventIdRef.current = newest.id;
      return;
    }
    if (newest.id === lastEventIdRef.current) return;
    lastEventIdRef.current = newest.id;

    switch (newest.type) {
      case 'DRAW_NUMBER':
      case 'DRAW_MODIFIER':
        playSound('flip', muted);
        break;
      case 'DRAW_POWER':
      case 'POWER_RESOLVED':
        playSound('power', muted);
        break;
      case 'SHIELD_SAVED':
        playSound('shield', muted);
        break;
      case 'BUSTED':
        playSound('bust', muted);
        break;
      case 'BANKED':
      case 'TIMEOUT_BANKED':
        playSound('bank', muted);
        break;
      case 'ROUND_ENDED':
      case 'GOLDEN_COLLECTION':
        playSound('roundEnd', muted);
        break;
      case 'GAME_ENDED':
        playSound('win', muted);
        break;
      default:
        break;
    }
  }, [events, muted]);

  // Lightweight presence heartbeat every 25s
  useEffect(() => {
    if (!uid || !isMember || !roomCode) return;
    void updateHeartbeat(roomCode, uid, true);
    const id = window.setInterval(() => {
      void updateHeartbeat(roomCode, uid, true);
    }, 25000);
    return () => window.clearInterval(id);
  }, [uid, isMember, roomCode]);

  // Race-safe turn timer resolution (version-guarded inside Firestore transaction)
  const roomTimerEnabled = room?.turnTimerEnabled ?? false;
  const roomHostId = room?.hostId ?? '';
  const statePhase = gameState?.phase ?? 'LOBBY';
  const stateVersion = gameState?.version ?? 0;
  const turnDeadlineMs = gameState?.turnDeadlineMs ?? 0;
  const roundEndAtMs = gameState?.roundEndAtMs ?? 0;

  useEffect(() => {
    if (!uid || !isMember || !roomTimerEnabled || !turnDeadlineMs) return;
    if (
      statePhase !== 'PLAYER_TURN' &&
      statePhase !== 'SELECTING_TARGET' &&
      statePhase !== 'FORCED_DRAW'
    ) {
      return;
    }
    const isHostOrActive = uid === roomHostId || uid === gameState?.currentPlayerId;
    if (!isHostOrActive) return;

    const delay = Math.max(200, turnDeadlineMs - Date.now() + 900);
    const timer = window.setTimeout(() => {
      void resolveTurnTimeout(roomCode, uid, stateVersion);
    }, delay);

    return () => window.clearTimeout(timer);
  }, [
    uid,
    isMember,
    roomCode,
    roomTimerEnabled,
    roomHostId,
    statePhase,
    stateVersion,
    turnDeadlineMs,
    gameState?.currentPlayerId,
  ]);

  // Auto-advance from Round Summary countdown (version-guarded)
  useEffect(() => {
    if (!uid || !isMember || statePhase !== 'ROUND_END' || !roundEndAtMs) return;
    if (uid !== roomHostId) return;

    const delay = Math.max(400, roundEndAtMs - Date.now() + 200);
    const timer = window.setTimeout(() => {
      void advanceNextRound(roomCode, uid, stateVersion);
    }, delay);

    return () => window.clearTimeout(timer);
  }, [uid, isMember, roomCode, roomHostId, statePhase, stateVersion, roundEndAtMs]);

  async function handleLeave() {
    if (uid && room) {
      await leaveRoom(roomCode, uid, players[uid]?.displayName ?? 'Player');
    }
    router.push('/');
  }

  async function handleDraw() {
    if (!uid || !gameState) return;
    playSound('draw', muted);
    try {
      await performDraw(roomCode, uid, gameState.version);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to draw.', 'danger');
    }
  }

  async function handleBank() {
    if (!uid || !gameState) return;
    try {
      await performBank(roomCode, uid, gameState.version);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to bank.', 'danger');
    }
  }

  async function handleSelectTarget(targetUid: string) {
    if (!uid || !gameState) return;
    try {
      await performSelectTarget(roomCode, uid, targetUid, gameState.version);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Invalid target.', 'danger');
    }
  }

  async function handleNextRound() {
    if (!uid || !gameState) return;
    try {
      await advanceNextRound(roomCode, uid, gameState.version);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to start next round.', 'danger');
    }
  }

  async function handleUpdateSettings(settings: RoomSettings) {
    try {
      await updateRoomSettings(roomCode, settings);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Could not update settings.', 'danger');
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 text-[#8CA39B]">
        <Loader2 className="w-7 h-7 animate-spin text-[#DFB464]" />
        <p className="text-sm">Connecting to table {roomCode}…</p>
      </div>
    );
  }

  if (error || !room) {
    return (
      <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-6 text-center gap-4">
        <h1 className="font-display text-3xl font-bold text-[#F4EBDA]">
          ROOM UNAVAILABLE
        </h1>
        <p className="text-sm text-[#8CA39B]">
          {error ?? 'This room could not be loaded.'}
        </p>
        <div className="flex gap-3">
          <Link
            href={`/join?code=${roomCode}`}
            className="rounded-xl bg-[#DFB464] px-5 py-2.5 text-sm font-bold text-[#0B1F1B]"
          >
            Join Room
          </Link>
          <Link
            href="/"
            className="rounded-xl border border-[#F4EBDA]/20 px-5 py-2.5 text-sm font-semibold text-[#F4EBDA]"
          >
            Home
          </Link>
        </div>
      </div>
    );
  }

  if (!isMember && uid) {
    return (
      <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-6 text-center gap-4">
        <h1 className="font-display text-3xl font-bold text-[#F4EBDA]">
          JOIN ROOM {room.code}
        </h1>
        <p className="text-sm text-[#8CA39B]">
          You are not seated at this table yet. Enter your name and pick an avatar to join.
        </p>
        <Link
          href={`/join?code=${room.code}`}
          className="rounded-xl bg-[#DFB464] px-6 py-3 text-sm font-bold text-[#0B1F1B] hover:bg-[#EAC67E] transition-colors"
        >
          Go to Join Screen
        </Link>
      </div>
    );
  }

  if (room.status === 'LOBBY' || !gameState || gameState.phase === 'LOBBY') {
    return (
      <LobbyView
        room={room}
        players={players}
        localUid={uid ?? ''}
        onToggleReady={(next) => toggleReady(roomCode, uid!, next)}
        onUpdateSettings={handleUpdateSettings}
        onKick={(targetUid) => removeLobbyPlayer(roomCode, targetUid)}
        onStart={() => startMatch(roomCode, uid!, false)}
        onLeave={handleLeave}
      />
    );
  }

  return (
    <GameTable
      room={room}
      players={players}
      state={gameState}
      events={events}
      localUid={uid ?? ''}
      onDraw={handleDraw}
      onBank={handleBank}
      onSelectTarget={handleSelectTarget}
      onNextRound={handleNextRound}
      onRematch={() => startMatch(roomCode, uid!, true)}
      onLeave={handleLeave}
    />
  );
}
