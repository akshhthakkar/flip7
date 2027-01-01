'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { motion } from 'motion/react';
import { ArrowLeft, LogIn } from 'lucide-react';
import { AvatarBadge, AVATAR_CONFIG } from '@/components/game/AvatarBadge';
import { useFirebaseAuth } from '@/components/providers/FirebaseProvider';
import { joinRoom } from '@/lib/firebase/rooms';
import { useUiStore } from '@/lib/stores/uiStore';
import { AVATAR_IDS, joinRoomSchema } from '@/lib/validators';
import type { AvatarId } from '@/lib/game/types';

function JoinRoomForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { user, ensureSignedIn, signInWithGoogle, anonDisabled, authError } =
    useFirebaseAuth();
  const lastDisplayName = useUiStore((s) => s.lastDisplayName);
  const lastAvatarId = useUiStore((s) => s.lastAvatarId);
  const setProfileDefaults = useUiStore((s) => s.setProfileDefaults);
  const pushToast = useUiStore((s) => s.pushToast);

  const [displayName, setDisplayName] = useState(lastDisplayName);
  const [avatarId, setAvatarId] = useState<AvatarId>(lastAvatarId);
  const [code, setCode] = useState((params.get('code') ?? '').toUpperCase().slice(0, 6));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const effectiveName = displayName || user?.displayName?.slice(0, 24) || '';

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const parsed = joinRoomSchema.safeParse({ displayName: effectiveName, avatarId, code });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please check your room code and name.');
      return;
    }

    setSubmitting(true);
    try {
      const authedUser = await ensureSignedIn();
      setProfileDefaults(parsed.data.displayName, parsed.data.avatarId);
      const joinedCode = await joinRoom(
        authedUser.uid,
        parsed.data.code,
        parsed.data.displayName,
        parsed.data.avatarId
      );
      pushToast(`Joined room ${joinedCode}.`, 'success');
      router.push(`/room/${joinedCode}`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to join room. Please check the code.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogleFallback() {
    setError(null);
    try {
      const authedUser = await signInWithGoogle();
      if (!displayName && authedUser.displayName) {
        setDisplayName(authedUser.displayName.slice(0, 24));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in cancelled.');
    }
  }

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-lg flex-col justify-center px-5 py-10">
      <Link
        href="/"
        className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-[#8CA39B] hover:text-[#F4EBDA] transition-colors w-fit"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back</span>
      </Link>

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
        className="rounded-2xl border border-[#F4EBDA]/12 bg-[#112924]/95 p-6 sm:p-8 shadow-2xl"
      >
        <p className="text-xs font-medium tracking-[0.14em] text-[#DFB464]">
          Join a Table
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-wide text-[#F4EBDA] mt-1">
          ENTER ROOM CODE
        </h1>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-7 space-y-6">
          <div>
            <label htmlFor="join-code" className="block text-xs font-medium text-[#8CA39B] mb-2">
              Room code
            </label>
            <input
              id="join-code"
              type="text"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
              placeholder="K7M2XP"
              className="w-full rounded-xl border border-[#F4EBDA]/12 bg-[#0B1F1B] px-4 py-3.5 text-center font-display text-3xl font-bold tracking-[0.3em] text-[#F4EBDA] placeholder:text-[#8CA39B]/25 focus:border-[#DFB464] focus:outline-none tabular-nums transition-colors"
            />
          </div>

          <div>
            <label htmlFor="join-name" className="block text-xs font-medium text-[#8CA39B] mb-2">
              Display name
            </label>
            <input
              id="join-name"
              type="text"
              maxLength={24}
              value={effectiveName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g. Daksh"
              className="w-full rounded-xl border border-[#F4EBDA]/12 bg-[#0B1F1B] px-4 py-3 text-base text-[#F4EBDA] placeholder:text-[#8CA39B]/40 focus:border-[#DFB464] focus:outline-none transition-colors"
            />
          </div>

          <div>
            <span className="block text-xs font-medium text-[#8CA39B] mb-2.5">
              Avatar
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {AVATAR_IDS.map((id) => {
                const selected = avatarId === id;
                return (
                  <motion.button
                    key={id}
                    type="button"
                    whileTap={{ scale: 0.92 }}
                    onClick={() => setAvatarId(id)}
                    className={`rounded-full p-0.5 transition-all ${
                      selected
                        ? 'ring-2 ring-[#DFB464] ring-offset-2 ring-offset-[#112924] scale-105'
                        : 'opacity-55 hover:opacity-95'
                    }`}
                    aria-label={`Select ${AVATAR_CONFIG[id].label} avatar`}
                  >
                    <AvatarBadge avatarId={id} size="md" />
                  </motion.button>
                );
              })}
            </div>
          </div>

          {(error || authError) && (
            <div className="rounded-xl border border-[#E36B6B]/40 bg-[#2C1616] px-4 py-3 text-sm text-[#FFD9D9]">
              <p>{error || authError}</p>
              {anonDisabled && (
                <button
                  type="button"
                  onClick={() => void handleGoogleFallback()}
                  className="mt-2.5 inline-flex items-center rounded-lg bg-[#F4EBDA] px-4 py-2 text-xs font-bold text-[#0B1F1B] hover:bg-white transition-colors"
                >
                  Continue with Google
                </button>
              )}
            </div>
          )}

          <motion.button
            type="submit"
            disabled={submitting}
            whileTap={{ scale: 0.985 }}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#DFB464] px-6 py-3.5 text-sm font-bold tracking-wide text-[#0B1F1B] hover:bg-[#EAC67E] disabled:opacity-55 transition-colors shadow-lg"
          >
            <LogIn className="w-4 h-4 stroke-[2.5]" />
            <span>{submitting ? 'Joining…' : 'Join Game'}</span>
          </motion.button>
        </form>
      </motion.div>
    </div>
  );
}

export default function JoinRoomPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-[#8CA39B]">
          Loading…
        </div>
      }
    >
      <JoinRoomForm />
    </Suspense>
  );
}
