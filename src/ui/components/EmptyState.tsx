import type { ComponentChildren } from 'preact';
import '../styles/page.css';

export interface EmptyStateAction {
  label: string;
  onClick: () => void;
  /** The one step to take first. */
  primary?: boolean;
  disabled?: boolean;
}

export interface EmptyStateProps {
  title: string;
  children?: ComponentChildren;
  actions?: EmptyStateAction[];
}

/** Says what is missing, why, and what to do about it. */
export function EmptyState({ title, children, actions = [] }: EmptyStateProps) {
  return (
    <div className="empty-state" data-testid="empty-state">
      <h2 className="empty-state-title">{title}</h2>
      {children && <div className="empty-state-body">{children}</div>}
      {actions.length > 0 && (
        <div className="empty-state-actions">
          {actions.map((action) => (
            <button
              key={action.label}
              type="button"
              className={action.primary ? 'btn btn--primary' : 'btn'}
              disabled={action.disabled}
              onClick={action.onClick}
            >
              {action.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
