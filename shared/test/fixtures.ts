/** Shared test data: one day of Delhi winter air as the source sends it, and sample households. */
import { toAirReport } from '../domain/report.js';
import type { AirReport } from '../schemas/air.js';
import type { Profile } from '../schemas/profile.js';
import type { OpenMeteoAir } from '../schemas/upstream.js';

/** PM2.5 for each hour of 29 Nov from midnight: a smoggy morning, a cleaner afternoon, a bad evening. */
const PM25_DAY = [
  210, 220, 230, 240, 235, 228, 220, 205, 190, 170, 150, 120, 95, 80, 72, 70, 85, 140, 190, 230,
  250, 260, 255, 245,
];

const hourStamps = (day: string): string[] =>
  Array.from({ length: 24 }, (_, hour) => `${day}T${String(hour).padStart(2, '0')}:00`);

/** What Open-Meteo returns for central Delhi at 7:15 am, 29 Nov 2026 (two days of hours). */
export const DELHI_UPSTREAM: OpenMeteoAir = {
  latitude: 28.625,
  longitude: 77.25,
  current: {
    time: '2026-11-29T07:15',
    pm2_5: 205,
    pm10: 320,
    nitrogen_dioxide: 85,
    ozone: 20,
    sulphur_dioxide: 12,
    carbon_monoxide: 1800,
  },
  hourly: {
    time: [...hourStamps('2026-11-29'), ...hourStamps('2026-11-30')],
    pm2_5: [...PM25_DAY, ...PM25_DAY],
    pm10: [...PM25_DAY, ...PM25_DAY].map((value) => Math.round(value * 1.5)),
  },
};

export const FETCHED_AT = '2026-11-29T01:50:00.000Z';

export const DELHI_AIR: AirReport = toAirReport(DELHI_UPSTREAM, FETCHED_AT);

/** The same day with clean air everywhere (a monsoon morning). */
export const CLEAN_AIR: AirReport = toAirReport(
  {
    ...DELHI_UPSTREAM,
    current: { ...DELHI_UPSTREAM.current, pm2_5: 12, pm10: 30, nitrogen_dioxide: 15 },
    hourly: {
      ...DELHI_UPSTREAM.hourly,
      pm2_5: DELHI_UPSTREAM.hourly.pm2_5.map(() => 14),
      pm10: DELHI_UPSTREAM.hourly.pm10.map(() => 35),
    },
  },
  FETCHED_AT,
);

const BASE: Profile = {
  place: 'Delhi',
  members: [],
  commute: 'car',
  commuteKm: 10,
  officeDays: 5,
  outdoor: 'none',
  purifier: false,
  busyRoad: false,
  fuel: 'lpg',
  incense: false,
  note: '',
  language: 'en',
};

/** The problem statement's example: a Delhi parent whose child plays outside in the evening. */
export const PARENT: Profile = {
  ...BASE,
  members: ['child'],
  commuteKm: 12,
  outdoor: 'evening',
  busyRoad: true,
  incense: true,
  note: 'My child plays outdoors in the evening. What precautions should I take today?',
};

/** Same city, a different household: asthma, a morning walker, works from home. */
export const ELDERS: Profile = {
  ...BASE,
  members: ['senior', 'breathing'],
  commute: 'home',
  commuteKm: 0,
  officeDays: 0,
  outdoor: 'morning',
  purifier: true,
  fuel: 'png',
};

/** A healthy adult who rides a two-wheeler 18 km each way. */
export const RIDER: Profile = { ...BASE, commute: 'two-wheeler', commuteKm: 18 };
