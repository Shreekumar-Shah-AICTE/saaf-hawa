/** Who lives here, and how the household travels and spends time outdoors. */
import { COMMUTES, MEMBERS, OUTDOOR_TIMES } from '../../shared/schemas/profile.js';
import { LIMITS } from '../../shared/schemas/limits.js';
import { COMMUTE_LABELS, MEMBER_LABELS, OUTDOOR_LABELS } from './copy.js';
import { Check, Choice, NumberField } from './fields.js';
import type { SectionProps } from './HomeFields.js';

/** Add or remove one value from a list. O(n). */
export const toggle = <T,>(list: readonly T[], value: T): T[] =>
  list.includes(value) ? list.filter((item) => item !== value) : [...list, value];

export function MemberFields({ profile, set }: SectionProps) {
  return (
    <fieldset>
      <legend>Who lives with you</legend>
      {MEMBERS.map((member) => (
        <Check
          key={member}
          label={MEMBER_LABELS[member]}
          checked={profile.members.includes(member)}
          onToggle={() => {
            set('members', toggle(profile.members, member));
          }}
        />
      ))}
    </fieldset>
  );
}

export function TravelFields({ profile, set }: SectionProps) {
  return (
    <fieldset>
      <legend>Daily travel and outdoor time</legend>
      <Choice
        id="commute"
        label="Usual commute"
        options={COMMUTES}
        labels={COMMUTE_LABELS}
        value={profile.commute}
        onPick={(mode) => {
          set('commute', mode);
        }}
      />
      {profile.commute === 'home' ? null : (
        <div className="pair">
          <NumberField
            id="km"
            label="One way, km"
            max={LIMITS.maxCommuteKm}
            value={profile.commuteKm}
            onValue={(km) => {
              set('commuteKm', km);
            }}
          />
          <NumberField
            id="days"
            label="Days a week"
            max={LIMITS.daysPerWeek}
            whole
            value={profile.officeDays}
            onValue={(days) => {
              set('officeDays', days);
            }}
          />
        </div>
      )}
      <Choice
        id="outdoor"
        label="Regular outdoor exercise or play"
        options={OUTDOOR_TIMES}
        labels={OUTDOOR_LABELS}
        value={profile.outdoor}
        onPick={(time) => {
          set('outdoor', time);
        }}
      />
    </fieldset>
  );
}
