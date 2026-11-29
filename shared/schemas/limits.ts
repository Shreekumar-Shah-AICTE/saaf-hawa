/**
 * Input limits shared by the browser and the API. They bound memory, prompt size and cost;
 * none of them is a product promise.
 */
export const LIMITS = {
  maxPlaceLength: 60,
  maxNoteLength: 300,
  maxWhyLength: 240,
  maxHeadlineLength: 200,
  maxAnswerLength: 600,
  maxIdLength: 40,
  /** The model picks between these many actions from the code-built shortlist. */
  minPicks: 3,
  maxPicks: 7,
  maxCandidates: 16,
  /** Hourly readings kept for the day plan: the next 24 hours. */
  maxHours: 24,
  /** Hourly entries accepted from the upstream source (10 days). */
  maxUpstreamHours: 240,
  /** Upper bound for any concentration, µg/m³; real readings sit far below. */
  maxConcentration: 50_000,
  /** Top of India's National AQI scale. */
  maxAqi: 500,
  daysPerWeek: 7,
  maxCommuteKm: 80,
  maxModelName: 80,
  maxErrorLength: 200,
} as const;
