import type { ComponentChildren } from 'preact';
import { useId } from 'preact/hooks';
import type { UserPreferences } from '@/shared/types';
import type { SetPreference } from '../../hooks/usePreferences';

export interface SectionProps {
  prefs: UserPreferences;
  set: SetPreference;
}

interface GroupProps {
  id?: string;
  title: string;
  lead?: ComponentChildren;
  testId?: string;
  children: ComponentChildren;
}

/** One subject within a settings section. */
export function Group({ id, title, lead, testId, children }: GroupProps) {
  return (
    <section id={id} className="settings-group" data-testid={testId}>
      <h2 className="settings-group-title">{title}</h2>
      {lead && <p className="section-lead">{lead}</p>}
      {children}
    </section>
  );
}

interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  hint?: ComponentChildren;
  children: ComponentChildren;
}

export function Toggle({ checked, onChange, hint, children }: ToggleProps) {
  const hintId = useId();
  return (
    <div className="toggle">
      <label className="check">
        <input
          type="checkbox"
          checked={checked}
          aria-describedby={hint ? hintId : undefined}
          onChange={(e) => onChange(e.currentTarget.checked)}
        />
        {children}
      </label>
      {hint && (
        <p id={hintId} className="field-hint">
          {hint}
        </p>
      )}
    </div>
  );
}

interface KeyFieldProps {
  label: string;
  value: string | undefined;
  onChange: (value: string) => void;
  children?: ComponentChildren;
}

/** A secret: hidden on screen, never offered to the browser to remember. */
export function KeyField({ label, value, onChange, children }: KeyFieldProps) {
  return (
    <div className="field">
      <label className="field">
        {label}
        <input
          type="password"
          autoComplete="off"
          value={value ?? ''}
          onInput={(e) => onChange(e.currentTarget.value)}
        />
      </label>
      {children && <p className="field-hint">{children}</p>}
    </div>
  );
}

interface RadioChipsProps<T extends string> {
  legend: string;
  name: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

export function RadioChips<T extends string>({
  legend,
  name,
  options,
  value,
  onChange,
}: RadioChipsProps<T>) {
  return (
    <fieldset className="field">
      <legend>{legend}</legend>
      <div className="chips">
        {options.map((option) => (
          <label key={option.value} className="chip">
            <input
              type="radio"
              className="sr-only"
              name={name}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function ExternalLink({ href, children }: { href: string; children: ComponentChildren }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}
