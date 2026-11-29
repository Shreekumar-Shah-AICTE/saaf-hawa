/** Page layout: skip link, header, sample households, the form, live air and today's plan. */
import { useEffect, useState } from 'react';
import type { AirQuery } from '../../shared/schemas/air.js';
import type { Profile } from '../../shared/schemas/profile.js';
import { Footer, Header, Presets } from './Chrome.js';
import { placeNamed } from './places.js';
import { PRESETS } from './presets.js';
import { ProfileForm } from './ProfileForm.js';
import { Results } from './Results.js';
import { HERE, useHere } from './useHere.js';
import { usePlan } from './usePlan.js';

/** Coordinates for the chosen place: a listed city, or the browser's position. O(n). */
export function queryFor(profile: Profile, here: AirQuery | null): AirQuery | null {
  if (profile.place === HERE) return here;
  const place = placeNamed(profile.place);
  return place === null ? null : { lat: place.lat, lon: place.lon };
}

const START = PRESETS[0]?.profile;

function Planner({ start }: { readonly start: Profile }) {
  const [profile, setProfile] = useState<Profile>(start);
  const here = useHere();
  const { state, run } = usePlan();
  useEffect(() => {
    if (state.status === 'done') document.getElementById('plan-title')?.focus();
  }, [state.status]);
  const submit = (next: Profile): void => {
    const query = queryFor(next, here.query);
    if (query !== null) run(next, query);
  };
  const busy = state.status === 'air' || state.status === 'planning';
  const locator = {
    locating: here.locating,
    error: here.error,
    onLocate: () => {
      here.locate(() => {
        setProfile({ ...profile, place: HERE });
      });
    },
  };
  return (
    <main id="main" tabIndex={-1}>
      <Presets
        busy={busy}
        onPick={(picked) => {
          setProfile(picked);
          submit(picked);
        }}
      />
      <div className="layout">
        <ProfileForm
          profile={profile}
          busy={busy}
          locator={locator}
          onChange={setProfile}
          onSubmit={() => {
            submit(profile);
          }}
        />
        <Results state={state} />
      </div>
    </main>
  );
}

export function App() {
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to the planner
      </a>
      <Header />
      {START === undefined ? null : <Planner start={START} />}
      <Footer />
    </>
  );
}
