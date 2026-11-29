/** Small labelled controls shared by the household form; each keeps a 44px target and a real label. */
interface CheckProps {
  readonly label: string;
  readonly checked: boolean;
  readonly onToggle: () => void;
}

export function Check({ label, checked, onToggle }: CheckProps) {
  return (
    <label className="check">
      <input type="checkbox" checked={checked} onChange={onToggle} />
      {label}
    </label>
  );
}

interface ChoiceProps<T extends string> {
  readonly id: string;
  readonly label: string;
  readonly options: readonly T[];
  readonly labels: Readonly<Record<T, string>>;
  readonly value: T;
  readonly onPick: (value: T) => void;
}

/** A select limited to a fixed list; an unknown value from the DOM is ignored. O(n). */
export function Choice<T extends string>({
  id,
  label,
  options,
  labels,
  value,
  onPick,
}: ChoiceProps<T>) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select
        id={id}
        value={value}
        onChange={(event) => {
          const picked = options.find((option) => option === event.target.value);
          if (picked !== undefined) onPick(picked);
        }}
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {labels[option]}
          </option>
        ))}
      </select>
    </div>
  );
}

interface NumberProps {
  readonly id: string;
  readonly label: string;
  readonly max: number;
  readonly value: number;
  readonly whole?: boolean;
  readonly onValue: (value: number) => void;
}

/** Clamp typed input into [0, max]; blank or junk becomes 0. O(1). */
export const clampInput = (raw: string, max: number, whole: boolean): number => {
  const parsed = Number(raw);
  const value = Number.isFinite(parsed) ? parsed : 0;
  const clamped = Math.min(max, Math.max(0, value));
  return whole ? Math.round(clamped) : clamped;
};

export function NumberField({ id, label, max, value, whole = false, onValue }: NumberProps) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="number"
        inputMode={whole ? 'numeric' : 'decimal'}
        min={0}
        max={max}
        value={value}
        onChange={(event) => {
          onValue(clampInput(event.target.value, max, whole));
        }}
      />
    </div>
  );
}
