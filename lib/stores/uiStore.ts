'use client';

import { create } from 'zustand';
import type { AvatarId } from '@/lib/game/types';

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'info' | 'success' | 'danger';
}

interface UiState {
  muted: boolean;
  rulesOpen: boolean;
  toasts: ToastMessage[];
  lastDisplayName: string;
  lastAvatarId: AvatarId;
  toggleMute: () => void;
  setRulesOpen: (open: boolean) => void;
  pushToast: (text: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;
  setProfileDefaults: (name: string, avatarId: AvatarId) => void;
}

const STORAGE_KEY_MUTED = 'risk_relay_muted';
const STORAGE_KEY_NAME = 'risk_relay_name';
const STORAGE_KEY_AVATAR = 'risk_relay_avatar';

function readStoredString(key: string, fallback: string): string {
  if (typeof window === 'undefined') return fallback;
  try {
    return window.localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}

export const useUiStore = create<UiState>((set) => ({
  muted: readStoredString(STORAGE_KEY_MUTED, '0') === '1',
  rulesOpen: false,
  toasts: [],
  lastDisplayName: readStoredString(STORAGE_KEY_NAME, ''),
  lastAvatarId: (readStoredString(STORAGE_KEY_AVATAR, 'compass') as AvatarId) || 'compass',

  toggleMute: () =>
    set((s) => {
      const next = !s.muted;
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(STORAGE_KEY_MUTED, next ? '1' : '0');
        } catch {
          // ignore
        }
      }
      return { muted: next };
    }),

  setRulesOpen: (open) => set({ rulesOpen: open }),

  pushToast: (text, tone = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    set((s) => ({ toasts: [...s.toasts.slice(-2), { id, text, tone }] }));
    if (typeof window !== 'undefined') {
      window.setTimeout(() => {
        set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
      }, 3600);
    }
  },

  dismissToast: (id) =>
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  setProfileDefaults: (name, avatarId) => {
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(STORAGE_KEY_NAME, name);
        window.localStorage.setItem(STORAGE_KEY_AVATAR, avatarId);
      } catch {
        // ignore
      }
    }
    set({ lastDisplayName: name, lastAvatarId: avatarId });
  },
}));
