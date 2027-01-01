'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'motion/react';
import { ArrowLeft, Plus } from 'lucide-react';
import { AvatarBadge, AVATAR_CONFIG } from '@/components/game/AvatarBadge';
import { useFirebaseAuth } from '@/components/providers/FirebaseProvider';
import { createRoom } from '@/lib/firebase/rooms';
import { useUiStore } from '@/lib/stores/uiStore';
import { AVATAR_IDS, createRoomSchema } from '@/lib/validators';
import type { AvatarId, RoomSettings } from '@/lib/game/types';

export default function CreateRoomPage() {
  const router = useRouter();
  const { user, ensureSignedIn, signInWithGoogle, anonDisabled, authError } =
    useFirebaseAuth();
  const lastDisplayName = useUiStore((s) => s.lastDisplayName);
  const lastAvatarId = useUiStore((s) => s.lastAvatarId);
  const setProfileDefaults = useUiStore((s) => s.setProfileDefaults);
  const pushToast = useUiStore((s) => s.pushToast);

  const [displayName, setDisplayName] = useState(lastDisplayName);
  const [avatarId, setAvatarId] = useState<AvatarId>(lastAvatarId);
  const [settings, setSettings] = useState<RoomSettings>({
    maxPlayers: 7,
    winningScore: 150,
    turnTimerEnabled: true,
    turnTimerSeconds: 30,
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const effectiveName = displayName || user?.displayName?.slice(0, 24) || '';

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const parsed = createRoomSchema.safeParse({
      displayName: effectiveName,
      avatarId,
      settings,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please check your details.');
      return;
    }

    setSubmitting(true);
    try {
      const authedUser = await ensureSignedIn();
      setProfileDefaults(parsed.data.displayName, parsed.data.avatarId);
      const code = await createRoom(
        authedUser.uid,
        parsed.data.displayName,
        parsed.data.avatarId,
        parsed.data.settings
      );
      pushToast(`Room ${code} created.`, 'success');
      router.push(`/room/${code}`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to create room. Please try again.'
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
          Private Table
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-wide text-[#F4EBDA] mt-1">
          CREATE A ROOM
        </h1>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-7 space-y-6">
          <div>
            <label htmlFor="create-name" className="block text-xs font-medium text-[#8CA39B] mb-2">
              Display name
            </label>
            <input
              id="create-name"
              type="text"
              maxLength={24}
              value={effectiveName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g. Aksh"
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

          <div className="space-y-4 pt-5 border-t border-[#F4EBDA]/10">
            <div className="flex items-center justify-between gap-4">
              <span className="text-xs font-medium text-[#8CA39B]">Target score</span>
              <div className="flex items-center gap-1 rounded-lg bg-[#0B1F1B] p-1">
                {([100, 150, 200] as const).map((score) => (
                  <button
                    key={score}
                    type="button"
                    onClick={() => setSettings((s) => ({ ...s, winningScore: score }))}
                    className={`relative rounded-md px-3.5 py-1.5 text-xs font-bold tabular-nums transition-colors ${
                      settings.winningScore === score
                        ? 'text-[#0B1F1B]'
                        : 'text-[#8CA39B] hover:text-[#F4EBDA]'
                    }`}
                  >
                    {settings.winningScore === score && (
                      <motion.span
                        layoutId="create-score-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-md bg-[#DFB464]"
                      />
                    )}
                    <span className="relative z-10">{score}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-4">
              <span className="text-xs font-medium text-[#8CA39B]">Max players</span>
              <div className="flex items-center gap-1 rounded-lg bg-[#0B1F1B] p-1">
                {[2, 3, 4, 5, 6, 7].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setSettings((s) => ({ ...s, maxPlayers: n }))}
                    className={`relative rounded-md w-7 py-1.5 text-xs font-bold tabular-nums transition-colors ${
                      settings.maxPlayers === n
                        ? 'text-[#0B1F1B]'
                        : 'text-[#8CA39B] hover:text-[#F4EBDA]'
                    }`}
                  >
                    {settings.maxPlayers === n && (
                      <motion.span
                        layoutId="create-max-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-md bg-[#DFB464]"
                      />
                    )}
                    <span className="relative z-10">{n}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-4">
              <label className="flex items-center gap-2 text-xs font-medium text-[#8CA39B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.turnTimerEnabled}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, turnTimerEnabled: e.target.checked }))
                  }
                  className="h-3.5 w-3.5 accent-[#DFB464]"
                />
                <span>Turn timer</span>
              </label>

              {settings.turnTimerEnabled && (
                <div className="flex items-center gap-1 rounded-lg bg-[#0B1F1B] p-1">
                  {([15, 30, 45, 60] as const).map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => setSettings((s) => ({ ...s, turnTimerSeconds: sec }))}
                      className={`relative rounded-md px-2.5 py-1.5 text-xs font-bold tabular-nums transition-colors ${
                        settings.turnTimerSeconds === sec
                          ? 'text-[#0B1F1B]'
                          : 'text-[#8CA39B] hover:text-[#F4EBDA]'
                      }`}
                    >
                      {settings.turnTimerSeconds === sec && (
                        <motion.span
                          layoutId="create-timer-pill"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-md bg-[#DFB464]"
                        />
                      )}
                      <span className="relative z-10">{sec}s</span>
                    </button>
                  ))}
                </div>
              )}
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
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>{submitting ? 'Creating Room…' : 'Create Room'}</span>
          </motion.button>
        </form>
      </motion.div>
    </div>
  );
}
