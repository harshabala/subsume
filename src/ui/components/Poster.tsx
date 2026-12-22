import { useState } from 'preact/hooks';
import { makerOf } from '@/shared/journal';
import type { MediaItem } from '@/shared/types';

interface PosterProps {
  media: MediaItem;
  /** Fetch it now rather than when it comes near. */
  eager?: boolean;
}

/** Pictures already drawn once. A second copy, such as the one that flies off the shelf, starts with its picture on. */
const drawn = new Set<string>();

/** The poster, or a plain title card when there is none or it will not load. */
export function Poster({ media, eager }: PosterProps) {
  const { posterUrl } = media;
  const [result, setResult] = useState<{ url: string; state: 'shown' | 'failed' } | null>(null);
  const state = result?.url === posterUrl ? result.state : drawn.has(posterUrl) ? 'shown' : 'loading';

  return (
    <span className="poster" data-state={posterUrl ? state : 'failed'}>
      <span className="poster-card" aria-hidden="true">
        <span className="poster-card-title">{media.canonicalTitle}</span>
        <span>{[makerOf(media), media.year].filter(Boolean).join(', ')}</span>
      </span>
      {posterUrl && state !== 'failed' && (
        <img
          src={posterUrl}
          alt=""
          draggable={false}
          loading={eager ? 'eager' : 'lazy'}
          decoding={drawn.has(posterUrl) ? 'sync' : 'async'}
          onLoad={() => {
            drawn.add(posterUrl);
            setResult({ url: posterUrl, state: 'shown' });
          }}
          onError={() => setResult({ url: posterUrl, state: 'failed' })}
        />
      )}
    </span>
  );
}
