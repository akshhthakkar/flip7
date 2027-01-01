'use client';

import React from 'react';
import {
  Anchor,
  Compass,
  Crown,
  Diamond,
  Flame,
  Spade,
  Star,
} from 'lucide-react';
import type { AvatarId } from '@/lib/game/types';
import { cn } from '@/lib/utils';

export const AVATAR_CONFIG: Record<
  AvatarId,
  {
    label: string;
    bg: string;
    fg: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  compass: { label: 'Compass', bg: '#32A8B0', fg: '#0B2123', Icon: Compass },
  crown: { label: 'Crown', bg: '#DFB464', fg: '#261C07', Icon: Crown },
  spade: { label: 'Spade', bg: '#F4EBDA', fg: '#112924', Icon: Spade },
  flame: { label: 'Flame', bg: '#E36B59', fg: '#FFF6F4', Icon: Flame },
  anchor: { label: 'Anchor', bg: '#69BBE3', fg: '#0C2432', Icon: Anchor },
  diamond: { label: 'Diamond', bg: '#977CE0', fg: '#F8F5FF', Icon: Diamond },
  star: { label: 'Star', bg: '#63C996', fg: '#0A2518', Icon: Star },
};

export function AvatarBadge({
  avatarId,
  size = 'md',
  className,
}: {
  avatarId: AvatarId;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const cfg = AVATAR_CONFIG[avatarId] ?? AVATAR_CONFIG.compass;
  const Icon = cfg.Icon;
  const dims =
    size === 'xs'
      ? 'w-6 h-6'
      : size === 'sm'
        ? 'w-8 h-8'
        : size === 'lg'
          ? 'w-12 h-12'
          : 'w-10 h-10';
  const iconDims =
    size === 'xs'
      ? 'w-3.5 h-3.5'
      : size === 'sm'
        ? 'w-4 h-4'
        : size === 'lg'
          ? 'w-6 h-6'
          : 'w-5 h-5';

  return (
    <span
      className={cn(
        'inline-flex items-center justify-center rounded-full shrink-0 shadow-sm ring-1 ring-black/20',
        dims,
        className
      )}
      style={{ backgroundColor: cfg.bg, color: cfg.fg }}
      aria-label={cfg.label}
    >
      <Icon className={iconDims} />
    </span>
  );
}
