import type { ComponentChildren } from 'preact';
import '../styles/page.css';

/** The one heading each page opens with. */
export function PageHeader({ title, children }: { title: string; children?: ComponentChildren }) {
  return (
    <header className="page-header">
      <h1 className="page-title">{title}</h1>
      {children && <p className="page-lead">{children}</p>}
    </header>
  );
}

/** Something went wrong with what the person just did. */
export function ErrorNote({ children }: { children?: ComponentChildren }) {
  if (!children) return null;
  return (
    <p className="error-note" role="alert">
      {children}
    </p>
  );
}

export function Loading({ children }: { children: ComponentChildren }) {
  return (
    <div className="loading" role="status">
      <div className="subsume-spinner" />
      <p>{children}</p>
    </div>
  );
}
