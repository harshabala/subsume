interface CheckChipsProps {
  legend: string;
  hint?: string;
  options: readonly { id: string; name: string }[];
  chosen: readonly string[] | undefined;
  onToggle: (id: string) => void;
}

/** Any number of choices from a short list. */
export function CheckChips({ legend, hint, options, chosen = [], onToggle }: CheckChipsProps) {
  return (
    <fieldset className="field">
      <legend>{legend}</legend>
      {hint && <p className="field-hint">{hint}</p>}
      <div className="chips">
        {options.map((option) => (
          <label key={option.id} className="chip">
            <input
              type="checkbox"
              className="sr-only"
              checked={chosen.includes(option.id)}
              onChange={() => onToggle(option.id)}
            />
            {option.name}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
