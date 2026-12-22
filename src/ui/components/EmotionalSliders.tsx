import { useId } from 'preact/hooks';
import type { EmotionalSpectrum } from '@/shared/emotions';
import { EMOTION_KEYS, EMOTION_LABELS } from '@/shared/emotions';

export interface EmotionalSlidersProps {
  values: EmotionalSpectrum;
  onChange: (key: keyof EmotionalSpectrum, value: number) => void;
  idPrefix?: string;
  className?: string;
}

export function EmotionalSliders({
  values,
  onChange,
  idPrefix,
  className = '',
}: EmotionalSlidersProps) {
  const baseId = useId();
  const prefix = idPrefix ?? baseId.replace(/:/g, '');

  return (
    <div className={`emotion-sliders ${className}`.trim()} data-testid="emotional-sliders">
      {EMOTION_KEYS.map((key) => {
        const sliderId = `${prefix}-slider-${key}`;
        const labelId = `${prefix}-label-${key}`;
        const value = values[key];

        return (
          <div
            key={key}
            className="emotion-slider"
            data-emotion={key}
          >
            <div className="emotion-slider-label">
              <span id={labelId}>{EMOTION_LABELS[key]}</span>
              <span className="emotion-slider-value">
                {value}
              </span>
            </div>
              <input
                type="range"
                id={sliderId}
                min={0}
                max={100}
                value={value}
                role="slider"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={value}
                aria-labelledby={labelId}
                onInput={(e) =>
                  onChange(key, parseInt((e.currentTarget as HTMLInputElement).value, 10))
                }
              />
          </div>
        );
      })}
    </div>
  );
}
