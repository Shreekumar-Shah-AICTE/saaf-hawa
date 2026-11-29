/** The fixed parts of the page: header, sample households and footer. */
import type { Profile } from '../../shared/schemas/profile.js';
import { APP_TITLE, APP_TITLE_HI } from './copy.js';
import { PRESETS } from './presets.js';

export function Header() {
  return (
    <header className="site-header">
      <p className="brand">
        <span lang="hi">{APP_TITLE_HI}</span>
      </p>
      <h1>{APP_TITLE}: cleaner-air days for your family</h1>
      <p className="lede">
        Live air readings for your city, turned into a plan for your household: when to go out, how
        to clean the air at home, and lower-emission swaps, each with what it changes.
      </p>
    </header>
  );
}

interface PresetProps {
  readonly busy: boolean;
  readonly onPick: (profile: Profile) => void;
}

export function Presets({ busy, onPick }: PresetProps) {
  return (
    <section className="presets" aria-labelledby="presets-title">
      <h2 id="presets-title">Try a sample household</h2>
      <ul className="preset-list">
        {PRESETS.map((preset) => (
          <li key={preset.id}>
            <button
              type="button"
              className="secondary preset"
              disabled={busy}
              onClick={() => {
                onPick(preset.profile);
              }}
            >
              {preset.label}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="site-footer">
      <p>
        Readings: Open-Meteo Air Quality API (CAMS). AQI: India’s National Air Quality Index
        breakpoints (CPCB). Advice: Google Gemini, limited to actions our rules have checked; the
        built-in rules answer when the AI is unavailable. General guidance, not medical advice.
      </p>
      <p>Your household details are sent only when you ask for a plan and are not stored.</p>
    </footer>
  );
}
