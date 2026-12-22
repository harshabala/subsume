import { useEffect, useRef, useState } from 'preact/hooks';
import { cleanParts, partLabel, partsFor, type Part } from '@/shared/journal';
import type { EntryChange, LibraryItem, MediaItem } from '@/shared/types';
import type { Spring } from '../motion/spring';
import { Swap } from '../motion/Swap';
import { scoreText, verbs, wordFor, wordsOf } from '../lib/voice';
import { Ruler } from './Ruler';

interface EntryProps {
  media: MediaItem;
  entry?: LibraryItem;
  score: number | null;
  /** The score's place on the ruler, in ticks. */
  tick: Spring;
  onScore: (score: number, isFinal: boolean) => void;
  onSave: (change: EntryChange) => Promise<boolean>;
}

const HALVES = 19; // 1 to 10, by halves.
const isWhole = (tick: number) => tick % 2 === 0;
const TYPING_PAUSE = 700;
export const tickOf = (score: number) => (score - 1) * 2;
const scoreOf = (tick: number) => 1 + Math.round(tick) / 2;

/** The back of the poster: what they thought, written down. */
export function Entry({ media, entry, score, tick, onScore, onSave }: EntryProps) {
  const [loved, setLoved] = useState<Part[]>(cleanParts(entry?.loved));
  const [missed, setMissed] = useState<Part[]>(cleanParts(entry?.missed));
  const [text, setText] = useState(wordsOf(entry));
  const [saved, setSaved] = useState<'idle' | 'typing' | 'saved'>('idle');
  const latest = useRef(onSave);
  latest.current = onSave;
  const unsaved = useRef<string | null>(null);
  const timer = useRef<number>();
  const verb = verbs(media.type);

  const flush = () => {
    window.clearTimeout(timer.current);
    if (unsaved.current === null) return;
    const notes = unsaved.current;
    unsaved.current = null;
    void latest.current({ notes }).then((ok) => setSaved(ok ? 'saved' : 'typing'));
  };
  useEffect(() => {
    window.addEventListener('pagehide', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, []);

  /** One tap: it worked. Two: it did not. Three: no opinion. */
  const turn = (part: Part) => {
    const isLoved = loved.includes(part);
    const isMissed = missed.includes(part);
    const without = (parts: Part[]) => parts.filter((p) => p !== part);
    const next = {
      loved: !isLoved && !isMissed ? [...loved, part] : without(loved),
      missed: isLoved ? [...missed, part] : without(missed),
    };
    setLoved(next.loved);
    setMissed(next.missed);
    void onSave(next);
  };

  const ending: { label: string; on: boolean; change: EntryChange }[] = [
    { label: 'Yes', on: entry?.again === true, change: { again: true, status: 'watched' } },
    { label: 'Once was enough', on: entry?.again === false && entry.status !== 'abandoned', change: { again: false, status: 'watched' } },
    { label: verb.dropped, on: entry?.status === 'abandoned', change: { again: null, status: 'abandoned' } },
  ];

  return (
    <div className="entry">
      <header className="entry-head">
        <p className="entry-score" aria-hidden="true">
          <span className="entry-number">{score === null ? '–' : scoreText(score)}</span>
          <Swap on={score === null ? 'none' : wordFor(score)}>
            {score === null ? 'Slide to score' : wordFor(score)}
          </Swap>
        </p>
      </header>

      <Ruler
        ticks={HALVES}
        isMajor={isWhole}
        at={tick}
        value={score}
        min={1}
        max={10}
        step={0.5}
        label="Your score"
        valueText={score === null ? 'Not scored' : `${scoreText(score)} out of 10, ${wordFor(score)}`}
        onScrub={(position, phase) => onScore(scoreOf(position), phase === 'end')}
        onStep={(value) => onScore(value, true)}
        className="ruler--score"
      />

      <fieldset>
        <legend>Tap what worked. Tap again for what did not.</legend>
        <div className="parts">
          {partsFor(media.type).map((part) => {
            const state = loved.includes(part) ? 'loved' : missed.includes(part) ? 'missed' : 'none';
            return (
              <button
                key={part}
                type="button"
                className="part"
                data-state={state}
                aria-label={`${partLabel(part)}: ${{ loved: 'worked', missed: 'did not work', none: 'no opinion' }[state]}`}
                onClick={() => turn(part)}
              >
                {partLabel(part)}
              </button>
            );
          })}
        </div>
      </fieldset>

      <fieldset>
        <legend>{verb.again}</legend>
        <div className="parts">
          {ending.map(({ label, on, change }) => (
            <button key={label} type="button" className="part" data-state={on ? 'loved' : 'none'} aria-pressed={on} onClick={() => void onSave(change)}>
              {label}
            </button>
          ))}
        </div>
      </fieldset>

      <label className="entry-words">
        <span className="entry-prompt">
          What stayed with you?
          <Swap on={saved}>{{ idle: '', typing: 'Writing', saved: 'Kept' }[saved]}</Swap>
        </span>
        <textarea
          value={text}
          placeholder="A scene, a line, the walk home after."
          onInput={(event) => {
            const { value } = event.currentTarget;
            setText(value);
            setSaved('typing');
            unsaved.current = value;
            window.clearTimeout(timer.current);
            timer.current = window.setTimeout(flush, TYPING_PAUSE);
          }}
          onBlur={flush}
        />
      </label>
    </div>
  );
}
