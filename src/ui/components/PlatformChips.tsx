import { formatPlatformName } from '@/shared/platforms';
import type { StreamingInfo } from '@/shared/types';
import '../styles/media-card.css';

interface PlatformChipsProps {
  availability?: StreamingInfo[];
  max?: number;
}

export function PlatformChips({ availability = [], max }: PlatformChipsProps) {
  const names = [...new Set(availability.map((info) => formatPlatformName(info.platform)))];
  if (names.length === 0) return null;
  return (
    <ul className="platforms">
      {names.slice(0, max).map((name) => (
        <li key={name}>{name}</li>
      ))}
    </ul>
  );
}
