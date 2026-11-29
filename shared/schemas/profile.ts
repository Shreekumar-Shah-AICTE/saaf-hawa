/**
 * Contract for the household: who lives there, how they move, how the home is set up. Two
 * households in the same city get different plans because this shape drives every rule.
 */
import { z } from 'zod';
import { LIMITS } from './limits.js';

export const MEMBERS = ['child', 'senior', 'breathing', 'pregnant', 'outdoor-worker'] as const;
export const MemberSchema = z.enum(MEMBERS);
export type Member = z.infer<typeof MemberSchema>;

export const COMMUTES = [
  'car',
  'two-wheeler',
  'auto',
  'bus',
  'metro',
  'walk-cycle',
  'home',
] as const;
export const CommuteSchema = z.enum(COMMUTES);
export type Commute = z.infer<typeof CommuteSchema>;

export const FUELS = ['lpg', 'png', 'induction', 'biomass'] as const;
export const FuelSchema = z.enum(FUELS);
export type Fuel = z.infer<typeof FuelSchema>;

export const OUTDOOR_TIMES = ['morning', 'evening', 'none'] as const;
export const OutdoorTimeSchema = z.enum(OUTDOOR_TIMES);
export type OutdoorTime = z.infer<typeof OutdoorTimeSchema>;

export const LANGUAGES = ['en', 'hi'] as const;
export const LanguageSchema = z.enum(LANGUAGES);
export type Language = z.infer<typeof LanguageSchema>;

export const ProfileSchema = z.strictObject({
  place: z.string().trim().min(1).max(LIMITS.maxPlaceLength),
  members: z
    .array(MemberSchema)
    .max(MEMBERS.length)
    .refine((list) => new Set(list).size === list.length, { error: 'Members must be unique.' }),
  commute: CommuteSchema,
  commuteKm: z.number().min(0).max(LIMITS.maxCommuteKm),
  officeDays: z.int().min(0).max(LIMITS.daysPerWeek),
  outdoor: OutdoorTimeSchema,
  purifier: z.boolean(),
  busyRoad: z.boolean(),
  fuel: FuelSchema,
  incense: z.boolean(),
  note: z.string().trim().max(LIMITS.maxNoteLength),
  language: LanguageSchema,
});
export type Profile = z.infer<typeof ProfileSchema>;
