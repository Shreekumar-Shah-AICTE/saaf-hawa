/** User-facing words in one place, so the UI reads consistently. */
import type { Band, Pollutant } from '../../shared/schemas/air.js';
import type { Commute, Fuel, Language, Member, OutdoorTime } from '../../shared/schemas/profile.js';
import type { Pillar, Slot } from '../../shared/domain/rule.js';
import type { AiFailure } from '../client/api.js';

export const APP_TITLE = 'Saaf Hawa';
export const APP_TITLE_HI = 'साफ़ हवा';

/** Plain-language note shown when the built-in rules answered instead of the AI. */
export const FALLBACK_NOTES: Readonly<Record<AiFailure, string>> = {
  offline: 'You seem to be offline, so the built-in rules chose your steps.',
  unavailable: 'The AI is not available right now, so the built-in rules chose your steps.',
  limited: 'Too many AI requests for now, so the built-in rules chose your steps.',
  rejected: 'The AI could not take this request, so the built-in rules chose your steps.',
  invalid: "The AI's answer failed our checks, so the built-in rules chose your steps.",
  timeout: 'The AI took too long, so the built-in rules chose your steps.',
  aborted: 'Cancelled.',
};

export const BAND_LABELS: Readonly<Record<Band, string>> = {
  good: 'Good',
  satisfactory: 'Satisfactory',
  moderate: 'Moderate',
  poor: 'Poor',
  'very-poor': 'Very poor',
  severe: 'Severe',
};

export const POLLUTANT_LABELS: Readonly<Record<Pollutant, string>> = {
  pm25: 'PM2.5',
  pm10: 'PM10',
  no2: 'NO₂',
  o3: 'O₃',
  so2: 'SO₂',
  co: 'CO',
};

export const MEMBER_LABELS: Readonly<Record<Member, string>> = {
  child: 'Child under 12',
  senior: 'Someone over 60',
  breathing: 'Asthma, COPD or a heart condition',
  pregnant: 'Pregnant',
  'outdoor-worker': 'Works outdoors',
};

export const COMMUTE_LABELS: Readonly<Record<Commute, string>> = {
  car: 'Car',
  'two-wheeler': 'Two-wheeler',
  auto: 'Auto-rickshaw',
  bus: 'Bus',
  metro: 'Metro',
  'walk-cycle': 'Walk or cycle',
  home: 'Work or study from home',
};

export const FUEL_LABELS: Readonly<Record<Fuel, string>> = {
  lpg: 'LPG cylinder',
  png: 'Piped gas (PNG)',
  induction: 'Induction or electric',
  biomass: 'Wood, coal or dung (chulha)',
};

export const OUTDOOR_LABELS: Readonly<Record<OutdoorTime, string>> = {
  morning: 'Morning',
  evening: 'Evening',
  none: 'No regular outdoor activity',
};

export const SLOT_LABELS: Readonly<Record<Slot, string>> = {
  morning: 'Morning',
  afternoon: 'Afternoon',
  evening: 'Evening',
  'all-day': 'All day',
};

export const PILLAR_LABELS: Readonly<Record<Pillar, string>> = {
  routine: 'Daily routine',
  indoor: 'Indoor air',
  switch: 'Low-emission swap',
};

export const LANGUAGE_LABELS: Readonly<Record<Language, string>> = {
  en: 'English',
  hi: 'हिन्दी (Hindi)',
};
