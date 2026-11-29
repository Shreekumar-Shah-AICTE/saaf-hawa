/**
 * Sample households so anyone can try the app in one tap. The first is the SME's own example;
 * the first two share a city to show that the same air gives different plans.
 */
import type { Profile } from '../../shared/schemas/profile.js';

export interface Preset {
  readonly id: string;
  readonly label: string;
  readonly profile: Profile;
}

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

export const PRESETS: readonly Preset[] = [
  {
    id: 'delhi-parent',
    label: 'Delhi parent, child plays outside in the evening',
    profile: {
      ...BASE,
      members: ['child'],
      commuteKm: 12,
      outdoor: 'evening',
      busyRoad: true,
      incense: true,
      note: 'I live in Delhi, I have a child who usually plays outdoors in the evening. What precautions should I take today?',
    },
  },
  {
    id: 'delhi-elders',
    label: 'Delhi grandparents, asthma and a morning walk',
    profile: {
      ...BASE,
      members: ['senior', 'breathing'],
      commute: 'home',
      commuteKm: 0,
      officeDays: 0,
      outdoor: 'morning',
      purifier: true,
      fuel: 'png',
      note: 'My father has asthma and likes his 6 am walk. Is it safe today?',
    },
  },
  {
    id: 'mumbai-rider',
    label: 'Mumbai professional on a two-wheeler',
    profile: {
      ...BASE,
      place: 'Mumbai',
      commute: 'two-wheeler',
      commuteKm: 18,
      outdoor: 'morning',
      busyRoad: true,
      note: 'I ride 18 km to office and jog in the morning. How do I cut my exposure?',
    },
  },
  {
    id: 'lucknow-student',
    label: 'Lucknow student, evening cricket',
    profile: {
      ...BASE,
      place: 'Lucknow',
      commute: 'bus',
      commuteKm: 8,
      officeDays: 6,
      outdoor: 'evening',
      language: 'hi',
      note: 'Can I play cricket after college today?',
    },
  },
];
