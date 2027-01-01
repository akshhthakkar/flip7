import { z } from 'zod';

export const AVATAR_IDS = [
  'compass',
  'crown',
  'spade',
  'flame',
  'anchor',
  'diamond',
  'star',
] as const;

export const roomCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-HJ-NP-Z2-9]{6}$/, 'Enter a valid 6-character room code.');

export const displayNameSchema = z
  .string()
  .trim()
  .min(1, 'Please enter your display name.')
  .max(24, 'Name must be 24 characters or fewer.')
  .transform((s) => s.replace(/[\u0000-\u001F\u007F]/g, '').trim());

export const avatarSchema = z.enum(AVATAR_IDS);

export const roomSettingsSchema = z.object({
  maxPlayers: z.number().int().min(2).max(7),
  winningScore: z.union([z.literal(100), z.literal(150), z.literal(200)]),
  turnTimerEnabled: z.boolean(),
  turnTimerSeconds: z.union([
    z.literal(15),
    z.literal(30),
    z.literal(45),
    z.literal(60),
  ]),
});

export const createRoomSchema = z.object({
  displayName: displayNameSchema,
  avatarId: avatarSchema,
  settings: roomSettingsSchema,
});

export const joinRoomSchema = z.object({
  displayName: displayNameSchema,
  avatarId: avatarSchema,
  code: roomCodeSchema,
});

export function sanitizeName(raw: string): string {
  return raw.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 24);
}
