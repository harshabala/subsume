import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { sendMessage } from '@/shared/messages';
import {
  FILMS_TAB_LABEL,
  SERIES_TAB_LABEL,
  STATS_BOOK_ABANDONED_LABEL,
  STATS_BOOK_FINISHED_LABEL,
  STATS_BOOK_PAGES_LABEL,
  STATS_BOOK_READING_LABEL,
  STATS_BOOK_SECTION_TITLE,
} from '@/shared/productCopy';
import { MessageType } from '@/shared/types';
import { EmotionalWeatherChart } from '../components/EmotionalWeatherChart';
import { EmptyState } from '../components/EmptyState';
import { Loading, PageHeader } from '../components/Page';
import type { JoinedItem } from '../components/archive/types';
import { computeLibraryStats } from '../lib/libraryStats';
import '../styles/stats.css';

const titles = (n: number) => `${n} ${n === 1 ? 'title' : 'titles'}`;
const unknown = (n: number) => (n > 0 ? ` (unknown for ${titles(n)})` : '');

interface StatsProps {
  onNavigate?: (page: 'search') => void;
}

export function Stats({ onNavigate }: StatsProps) {
  /** null until the archive has been read. */
  const [items, setItems] = useState<JoinedItem[] | null>(null);
  const stats = useMemo(() => items && computeLibraryStats(items), [items]);

  useEffect(() => {
    sendMessage<unknown, JoinedItem[]>(MessageType.GET_LIBRARY, {})
      .then((res) => setItems(res.data ?? []))
      .catch((err) => {
        console.error('[Subsume] Failed to load library stats', err);
        setItems([]);
      });
  }, []);

  return (
    <div className="page-container">
      <PageHeader title="Stats">What you have finished, and how it left you.</PageHeader>

      {!stats && <Loading>Counting…</Loading>}

      {stats && stats.finished === 0 && !stats.reading && (
        <EmptyState
          title="Nothing to count yet"
          actions={
            onNavigate && [
              { label: 'Search titles', onClick: () => onNavigate('search'), primary: true },
            ]
          }
        >
          <p>Mark a title as watched or read and it will be counted here.</p>
        </EmptyState>
      )}

      {stats && (stats.finished > 0 || stats.reading) && (
        <div className="stats">
          {stats.finished > 0 && (
            <dl className="figures">
              <Figure value={stats.finished}>finished</Figure>
              <Figure value={stats.screenHours}>
                hrs on screen{unknown(stats.unknownRuntimes)}
              </Figure>
              <Figure value={stats.averageRating?.toFixed(1)}>average rating</Figure>
            </dl>
          )}

          {items && stats.finished > 0 && (
            <section>
              <h2 className="section-title">How it felt</h2>
              <EmotionalWeatherChart items={items.map((item) => item.library)} />
            </section>
          )}

          {stats.finished > 0 && (
            <section>
              <h2 className="section-title">Films, series, and books</h2>
              <Bars
                rows={[
                  { name: FILMS_TAB_LABEL, count: stats.mix.movie },
                  { name: SERIES_TAB_LABEL, count: stats.mix.tv },
                  { name: 'Books', count: stats.mix.book },
                ]}
              />
            </section>
          )}

          {stats.genres.length > 0 && (
            <section>
              <h2 className="section-title">Top genres</h2>
              <Bars rows={stats.genres} />
            </section>
          )}

          {stats.reading && (
            <section>
              <h2 className="section-title">{STATS_BOOK_SECTION_TITLE}</h2>
              <dl className="figures">
                <Figure value={stats.reading.finished}>{STATS_BOOK_FINISHED_LABEL}</Figure>
                <Figure value={stats.reading.currentlyReading}>{STATS_BOOK_READING_LABEL}</Figure>
                <Figure value={stats.reading.abandoned}>{STATS_BOOK_ABANDONED_LABEL}</Figure>
                <Figure value={stats.reading.totalPages || null}>
                  {STATS_BOOK_PAGES_LABEL}
                  {unknown(stats.reading.unknownPages)}
                </Figure>
              </dl>
            </section>
          )}
        </div>
      )}
    </div>
  );
}

interface FigureProps {
  /** Nothing known is a dash, never a zero. */
  value: number | string | null | undefined;
  children: ComponentChildren;
}

function Figure({ value, children }: FigureProps) {
  return (
    <div className="figure">
      <dt>{children}</dt>
      <dd>{typeof value === 'number' ? value.toLocaleString() : (value ?? '—')}</dd>
    </div>
  );
}

function Bars({ rows }: { rows: { name: string; count: number }[] }) {
  const most = Math.max(...rows.map((row) => row.count), 1);
  return (
    <ul className="bars">
      {rows.map(({ name, count }) => (
        <li key={name} className="bar">
          <span>{name}</span>
          <span className="bar-track" aria-hidden="true">
            <span style={{ width: `${(count / most) * 100}%` }} />
          </span>
          <span className="bar-count">{titles(count)}</span>
        </li>
      ))}
    </ul>
  );
}
