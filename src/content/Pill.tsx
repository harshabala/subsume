import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { sendMessage } from '@/shared/messages';
import { MessageType, type PageEntry, type SpottedTitle } from '@/shared/types';
import { Icon } from '@/ui/components/icons';
import { Check, DotsThree, Plus, X, type Phosphor } from '@/ui/components/phosphor';
import { Swap } from '@/ui/motion/Swap';
import { isTrustedGesture } from './closedShadow';

interface PillProps {
  title: SpottedTitle;
  onBusy: (isBusy: boolean) => void;
}

type State =
  | { name: 'offer' | 'looking' | 'unknown' | 'failed' }
  | { name: 'kept' | 'known'; entry: PageEntry };

const textFor = ({ title, status, rating }: PageEntry): string =>
  rating ? `You gave it ${rating}` : status === 'watched' ? `You have seen ${title}` : 'On your shelf';

/** One small button. Nothing about the title leaves this device until it is pressed. */
export function Pill({ title, onBusy }: PillProps): JSX.Element {
  const [state, setState] = useState<State>({ name: 'offer' });

  useEffect(() => {
    let here = true;
    sendMessage(MessageType.CHECK_TITLE, title).then(
      ({ data }) => here && data && setState((now) => (now.name === 'offer' ? { name: 'known', entry: data } : now)),
      () => {},
    );
    return () => {
      here = false;
    };
  }, [title]);

  const press = async (event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    if (!isTrustedGesture(event) || state.name === 'looking') return;
    if (state.name === 'known' || state.name === 'kept') {
      void sendMessage(MessageType.OPEN_TITLE, { mediaId: state.entry.mediaId });
      return;
    }
    setState({ name: 'looking' });
    onBusy(true);
    try {
      const { data } = await sendMessage(MessageType.KEEP_FROM_PAGE, title, 30_000);
      setState(data ? { name: data.isNew ? 'kept' : 'known', entry: data } : { name: 'unknown' });
    } catch {
      setState({ name: 'failed' });
    } finally {
      onBusy(false);
    }
  };
  const undo = async (event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    if (!isTrustedGesture(event) || state.name !== 'kept') return;
    await sendMessage(MessageType.UNDO_KEEP, { mediaId: state.entry.mediaId });
    setState({ name: 'offer' });
  };

  const words = {
    offer: 'Subsume',
    looking: 'Looking',
    unknown: 'Could not find it',
    failed: 'Try again',
  } as const;
  const icons: Record<State['name'], Phosphor> = {
    offer: Plus,
    looking: DotsThree,
    kept: Check,
    known: Check,
    unknown: X,
    failed: Plus,
  };
  const said = 'entry' in state ? textFor(state.entry) : words[state.name];

  return (
    <div className="pill" data-state={state.name}>
      <button
        type="button"
        className="pill-main"
        aria-label={state.name === 'offer' ? `Add ${title.title} to Subsume` : `${title.title}: ${said}`}
        onClick={(event) => void press(event)}
      >
        <span className="pill-icon">
          <Icon of={icons[state.name]} size={16} />
        </span>
        <Swap on={said}>{said}</Swap>
      </button>
      {state.name === 'kept' && (
        <button type="button" className="pill-undo" onClick={(event) => void undo(event)}>
          Undo
        </button>
      )}
    </div>
  );
}
