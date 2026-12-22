import { h } from 'preact';
import type { EmotionalSpectrum } from '@/shared/emotions';

export interface AuraVisualizerProps {
  values: EmotionalSpectrum;
  label?: string;
  className?: string;
  /** One-shot settle ceremony class (e.g. after notes save). */
  ceremony?: boolean;
}

export function AuraVisualizer({
  values,
  label = 'How it felt',
  className = '',
  ceremony = false,
}: AuraVisualizerProps) {
  // CSS custom properties enable @property-based interpolation of gradient stops.
  const auraVars = {
    '--aura-awe': `${values.awe}%`,
    '--aura-melancholy': `${values.melancholy}%`,
    '--aura-tension': `${values.tension}%`,
    '--aura-warmth': `${values.warmth}%`,
  } as h.JSX.CSSProperties;

  const classes = ['aura', ceremony ? 'save-ceremony' : '', className].filter(Boolean).join(' ');

  return (
    <div className={classes} data-testid="aura-visualizer">
      <div className="aura-glow" style={auraVars} />
      <span className="aura-label">{label}</span>
    </div>
  );
}
