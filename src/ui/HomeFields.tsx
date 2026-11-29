/** The home-setup and question parts of the household form. */
import { FUELS, LANGUAGES, type Profile } from '../../shared/schemas/profile.js';
import { LIMITS } from '../../shared/schemas/limits.js';
import { FUEL_LABELS, LANGUAGE_LABELS } from './copy.js';
import { Check, Choice } from './fields.js';

export interface SectionProps {
  readonly profile: Profile;
  readonly set: <K extends keyof Profile>(key: K, value: Profile[K]) => void;
}

type Flag = 'purifier' | 'busyRoad' | 'incense';

const FLAGS: readonly { readonly key: Flag; readonly label: string }[] = [
  { key: 'purifier', label: 'We have an air purifier' },
  { key: 'busyRoad', label: 'Windows face a busy road' },
  { key: 'incense', label: 'We burn mosquito coils or incense' },
];

export function HomeFields({ profile, set }: SectionProps) {
  return (
    <fieldset>
      <legend>Your home</legend>
      {FLAGS.map(({ key, label }) => (
        <Check
          key={key}
          label={label}
          checked={profile[key]}
          onToggle={() => {
            set(key, !profile[key]);
          }}
        />
      ))}
      <Choice
        id="fuel"
        label="Cooking fuel"
        options={FUELS}
        labels={FUEL_LABELS}
        value={profile.fuel}
        onPick={(fuel) => {
          set('fuel', fuel);
        }}
      />
    </fieldset>
  );
}

export function QuestionFields({ profile, set }: SectionProps) {
  return (
    <fieldset>
      <legend>Anything to ask?</legend>
      <div className="field">
        <label htmlFor="note">Your question (optional)</label>
        <textarea
          id="note"
          rows={3}
          maxLength={LIMITS.maxNoteLength}
          aria-describedby="note-help"
          value={profile.note}
          onChange={(event) => {
            set('note', event.target.value);
          }}
        />
        <p id="note-help" className="hint">
          For example: “Can my son play football after school?” Up to {LIMITS.maxNoteLength}{' '}
          characters.
        </p>
      </div>
      <Choice
        id="language"
        label="Language for advice"
        options={LANGUAGES}
        labels={LANGUAGE_LABELS}
        value={profile.language}
        onPick={(language) => {
          set('language', language);
        }}
      />
    </fieldset>
  );
}
