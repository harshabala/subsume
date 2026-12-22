import { useMemo } from 'preact/hooks';
import {
  buildWavePath,
  computeEmotionalAverages,
  EMOTION_KEYS,
  EMOTION_LABELS,
  getEmotionalSpectrum,
  getRecentEmotionalLogs,
} from '@/shared/emotions';
import type { LibraryItem } from '@/shared/types';

const MAX_LOGS = 30;
const WIDTH = 400;
const HEIGHT = 120;

/** How recent titles felt, oldest to newest. */
export function EmotionalWeatherChart({ items }: { items: LibraryItem[] }) {
  const logs = useMemo(() => getRecentEmotionalLogs(items, MAX_LOGS), [items]);
  const averages = useMemo(() => computeEmotionalAverages(items), [items]);

  if (!averages || logs.length === 0) {
    return (
      <p className="section-lead" data-testid="emotional-weather-chart">
        Say how a title felt, and its mood shows up here.
      </p>
    );
  }

  return (
    <figure className="weather" data-testid="emotional-weather-chart">
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        preserveAspectRatio="none"
        className="weather-lines"
        aria-hidden="true"
      >
        {[0.25, 0.5, 0.75].map((ratio) => (
          <line key={ratio} x1={0} x2={WIDTH} y1={HEIGHT * ratio} y2={HEIGHT * ratio} />
        ))}
        {EMOTION_KEYS.map((key) => (
          <path
            key={key}
            data-emotion={key}
            d={buildWavePath(
              logs.map((item) => getEmotionalSpectrum(item)[key]),
              WIDTH,
              HEIGHT,
            )}
          />
        ))}
      </svg>
      <ul className="weather-legend">
        {EMOTION_KEYS.map((key) => (
          <li key={key} data-emotion={key}>
            {EMOTION_LABELS[key]}
            <span className="facts">{averages[key]} on average</span>
          </li>
        ))}
      </ul>
      <figcaption className="facts">
        Your last {logs.length} reflection{logs.length === 1 ? '' : 's'}, oldest to newest.
      </figcaption>
    </figure>
  );
}
