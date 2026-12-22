import type { JSX } from 'preact';

export interface FilterOption<T extends string> {
  id: T;
  label: string;
}

interface FilterTabsProps<T extends string> {
  /** What the tabs filter by, for screen readers. */
  label: string;
  options: readonly FilterOption<T>[];
  value: T;
  onChange: (id: T) => void;
  /** Segments for a short, fixed set. Chips when the set may wrap. */
  look?: 'segmented' | 'chips';
}

/** One stop in the tab order; arrow keys move and choose. */
export function FilterTabs<T extends string>({
  label,
  options,
  value,
  onChange,
  look = 'segmented',
}: FilterTabsProps<T>) {
  const handleKeyDown = (e: JSX.TargetedKeyboardEvent<HTMLElement>) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const at = options.findIndex((option) => option.id === value);
    const next = (at + step + options.length) % options.length;
    onChange(options[next]!.id);
    (e.currentTarget.children[next] as HTMLElement | undefined)?.focus();
  };

  return (
    <div className={look} role="tablist" aria-label={label} onKeyDown={handleKeyDown}>
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          role="tab"
          className={look === 'chips' ? 'chip' : 'segment'}
          aria-selected={option.id === value}
          tabIndex={option.id === value ? 0 : -1}
          data-filter={option.id}
          onClick={() => onChange(option.id)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
