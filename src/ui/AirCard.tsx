/** Live air for the chosen place: the AQI, each pollutant, the day ahead, source and time. */
import { POLLUTANTS, type AirReport } from '../../shared/schemas/air.js';
import { clockLabel, isLaterDay, type PartSummary } from '../../shared/domain/day.js';
import type { Hour } from '../../shared/schemas/air.js';
import { BAND_LABELS, POLLUTANT_LABELS, SLOT_LABELS } from './copy.js';

interface Props {
  readonly air: AirReport;
  readonly place: string;
  readonly parts: readonly PartSummary[];
  readonly cleanest: Hour | null;
}

/** "29 Nov, 7:30 pm" in Indian time for an ISO instant. O(1). */
const fetchedLabel = (iso: string): string =>
  new Date(iso).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });

function ReadingsTable({ air }: { readonly air: AirReport }) {
  return (
    <table className="readings">
      <caption>Pollutant readings (µg/m³)</caption>
      <thead>
        <tr>
          {POLLUTANTS.map((pollutant) => (
            <th key={pollutant} scope="col">
              {POLLUTANT_LABELS[pollutant]}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        <tr>
          {POLLUTANTS.map((pollutant) => (
            <td key={pollutant}>{Math.round(air.reading[pollutant])}</td>
          ))}
        </tr>
      </tbody>
    </table>
  );
}

function DayParts({ parts }: { readonly parts: readonly PartSummary[] }) {
  if (parts.length === 0) return null;
  return (
    <ul className="parts" aria-label="Air through the day">
      {parts.map((summary) => (
        <li key={summary.part} className={`part band-${summary.band}`}>
          <span className="part-name">{SLOT_LABELS[summary.part]}</span>
          <span>
            AQI {summary.averageAqi} · {BAND_LABELS[summary.band]}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function AirCard({ air, place, parts, cleanest }: Props) {
  return (
    <section className="air" aria-labelledby="air-title">
      <h2 id="air-title">Air in {place} now</h2>
      <div className="aqi-row">
        <p className={`aqi-badge band-${air.band}`}>
          <span className="aqi-number">{air.aqi}</span>
          <span className="aqi-label">AQI · {BAND_LABELS[air.band]}</span>
        </p>
        <p>
          Main pollutant: <strong>{POLLUTANT_LABELS[air.dominant]}</strong>. India’s National AQI
          (CPCB scale), computed from hourly readings.
        </p>
      </div>
      <ReadingsTable air={air} />
      <DayParts parts={parts} />
      {cleanest === null ? null : (
        <p className="cleanest">
          Cleanest hour ahead:{' '}
          <strong>
            {clockLabel(cleanest.time)}
            {isLaterDay(cleanest.time, air.observedAt) ? ' tomorrow' : ''}
          </strong>{' '}
          (AQI {cleanest.aqi}).
        </p>
      )}
      <p className="source">
        Source: {air.source}. Reading for {clockLabel(air.observedAt)} local time, fetched{' '}
        {fetchedLabel(air.fetchedAt)}. Model-based values; official CPCB station readings may
        differ.
      </p>
    </section>
  );
}
