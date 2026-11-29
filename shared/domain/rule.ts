/** The shape of an action rule and the small helpers every rule file shares. */
import type { Band } from '../schemas/air.js';
import { bandRank } from './aqi.js';
import { partSummary, cleanestPart, type PlanContext } from './context.js';
import { clockLabel, isLaterDay, type Part } from './day.js';
import type { Member } from '../schemas/profile.js';

export const PILLARS = ['routine', 'indoor', 'switch'] as const;
export type Pillar = (typeof PILLARS)[number];
export type Slot = Part | 'all-day';

/** One rule of the catalogue. `safety` actions are always shown, whatever the model picks. */
export interface ActionRule {
  readonly id: string;
  readonly pillar: Pillar;
  readonly slot: (context: PlanContext) => Slot;
  readonly title: string;
  /** Higher comes first when the built-in rules choose. */
  readonly weight: number;
  readonly applies: (context: PlanContext) => boolean;
  readonly safety: (context: PlanContext) => boolean;
  /** The measured effect, written by code with live numbers. */
  readonly impact: (context: PlanContext) => string;
  /** A plain reason, used when the model's reason is missing. */
  readonly why: (context: PlanContext) => string;
}

/** A rule applied to one household: what the UI shows. */
export interface Action {
  readonly id: string;
  readonly pillar: Pillar;
  readonly slot: Slot;
  readonly title: string;
  readonly impact: string;
  readonly why: string;
  readonly safety: boolean;
}

/** Whether a band is at least `floor`. O(1). */
export const atLeast = (band: Band, floor: Band): boolean => bandRank(band) >= bandRank(floor);

/** The band in the household's usual outdoor slot (or now, if they have none). O(1). */
export const usualBand = (context: PlanContext): Band =>
  context.profile.outdoor === 'none'
    ? context.air.band
    : partSummary(context, context.profile.outdoor).band;

/** "4 pm (AQI 180)", or "4 pm tomorrow (AQI 180)", for the cleanest waking hour, or a fallback phrase. O(1). */
export const cleanestLabel = (context: PlanContext): string =>
  context.cleanest === null
    ? 'the cleanest hour shown in the forecast'
    : `${clockLabel(context.cleanest.time)}${isLaterDay(context.cleanest.time, context.air.observedAt) ? ' tomorrow' : ''} (AQI ${String(context.cleanest.aqi)})`;

export const cleanestSlot = (context: PlanContext): Slot => cleanestPart(context);

/** Whether the household includes a member of this group. O(m). */
export const hasMember = (context: PlanContext, member: Member): boolean =>
  context.profile.members.includes(member);

/** For rules that are never safety-critical. */
export const never = (): boolean => false;
