/** The household form: place, who lives here, travel, home setup and an optional question. */
import type { Profile } from '../../shared/schemas/profile.js';
import { HomeFields, QuestionFields, type SectionProps } from './HomeFields.js';
import { PLACES } from './places.js';
import { MemberFields, TravelFields } from './TravelFields.js';
import { HERE } from './useHere.js';

interface Locator {
  readonly locating: boolean;
  readonly error: string | null;
  readonly onLocate: () => void;
}

interface Props {
  readonly profile: Profile;
  readonly busy: boolean;
  readonly locator: Locator;
  readonly onChange: (profile: Profile) => void;
  readonly onSubmit: () => void;
}

function PlaceFields({ profile, set, locator }: SectionProps & { readonly locator: Locator }) {
  return (
    <fieldset>
      <legend>Where you are</legend>
      <div className="field">
        <label htmlFor="place">City</label>
        <select
          id="place"
          value={profile.place}
          onChange={(event) => {
            set('place', event.target.value);
          }}
        >
          {profile.place === HERE ? <option value={HERE}>{HERE}</option> : null}
          {PLACES.map((place) => (
            <option key={place.name} value={place.name}>
              {place.name}, {place.state}
            </option>
          ))}
        </select>
      </div>
      <button
        type="button"
        className="secondary"
        onClick={locator.onLocate}
        disabled={locator.locating}
      >
        {locator.locating ? 'Finding you…' : 'Use my location'}
      </button>
      {locator.error === null ? null : (
        <p className="problem" role="alert">
          {locator.error}
        </p>
      )}
    </fieldset>
  );
}

export function ProfileForm({ profile, busy, locator, onChange, onSubmit }: Props) {
  const set = <K extends keyof Profile>(key: K, value: Profile[K]): void => {
    onChange({ ...profile, [key]: value });
  };
  return (
    <form
      className="profile"
      aria-labelledby="profile-title"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <h2 id="profile-title">Your household</h2>
      <PlaceFields profile={profile} set={set} locator={locator} />
      <MemberFields profile={profile} set={set} />
      <TravelFields profile={profile} set={set} />
      <HomeFields profile={profile} set={set} />
      <QuestionFields profile={profile} set={set} />
      <button type="submit" className="submit" disabled={busy}>
        {busy ? 'Checking the air…' : 'Make today’s plan'}
      </button>
    </form>
  );
}
