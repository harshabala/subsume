import { PosterImage } from './PosterImage';

function portraitUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  // Open Library gives a whole address; TMDb gives only the file's name.
  return /^https?:\/\//i.test(path) ? path : `https://image.tmdb.org/t/p/w185${path}`;
}

/** A creator's face, or their initials. */
export function Portrait({ name, path }: { name: string; path: string | null | undefined }) {
  const initials = name
    .split(' ')
    .map((part) => part.charAt(0))
    .slice(0, 2)
    .join('')
    .toUpperCase();
  return (
    <span className="portrait" aria-hidden="true">
      <PosterImage
        src={portraitUrl(path)}
        alt=""
        loading="lazy"
        decoding="async"
        fallback={<span>{initials}</span>}
      />
    </span>
  );
}
