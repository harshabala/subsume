import { useEffect, useRef } from 'preact/hooks';
import { publicScores } from '@/shared/scores';
import type { MediaItem } from '@/shared/types';
import { clamp, type Spring } from '../motion/spring';

interface WorldProps {
  media: MediaItem;
  /** The owner's score, live while they are choosing it. */
  you: Spring;
  hasScore: boolean;
  /** There is a guess to show before they have scored it. */
  hasGuess: boolean;
}

const LOW = 1;
const HIGH = 10;
const percent = (score: number) => ((clamp(score, LOW, HIGH) - LOW) / (HIGH - LOW)) * 100;

/** Every public score on one scale, with the owner's as the line they are all measured from. */
export function World({ media, you, hasScore, hasGuess }: WorldProps) {
  const box = useRef<HTMLDListElement>(null);
  const scores = publicScores(media);

  useEffect(
    () => you.watch((score) => box.current?.style.setProperty('--you', `${percent(score)}%`)),
    [you],
  );

  if (scores.length === 0) return null;
  return (
    <dl ref={box} className="world" data-line={hasScore ? 'yours' : hasGuess ? 'guess' : 'none'}>
      {scores.map(({ provider, name, score, shown }) => (
        <div key={provider} className="world-row" style={{ '--they': `${percent(score)}%` }}>
          <dt>
            <span data-morph={`name-${provider}`}>{name}</span>
          </dt>
          <dd>
            <span data-morph={`score-${provider}`}>{shown}</span>
          </dd>
          <span className="world-track" aria-hidden="true" />
        </div>
      ))}
    </dl>
  );
}
