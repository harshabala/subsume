import type { Place } from '@/shared/types';
import { Icon } from './icons';
import { ArrowSquareOut, BookOpen, Books, Headphones, MagnifyingGlass, Play, Storefront, type Phosphor } from './phosphor';

const ICONS: Record<Place['how'], Phosphor> = {
  watch: Play,
  read: BookOpen,
  listen: Headphones,
  borrow: Books,
  buy: Storefront,
  ask: MagnifyingGlass,
};

/** Leaves for the place itself, in a new tab. Nothing is sent before it is pressed. */
export function PlaceLink({ place, children, quiet }: { place: Place; children?: string; quiet?: boolean }) {
  return (
    <a className={quiet ? 'btn btn--quiet place' : 'btn place'} href={place.url} target="_blank" rel="noreferrer">
      <Icon of={ICONS[place.how]} size={18} />
      {children ?? place.name}
      <Icon of={ArrowSquareOut} size={14} />
    </a>
  );
}
