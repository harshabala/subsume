import { useEffect, useState } from 'preact/hooks';
import { sendMessage } from '@/shared/messages';
import { WEEKLY_SELECTION_LABEL } from '@/shared/productCopy';
import { MessageType, type FreeDataSourceId, type FreeDataSourceStatus } from '@/shared/types';
import { formatUserError } from '../../utils/formatUserError';
import { useNotice } from '../NoticeProvider';
import { Group, Toggle, type SectionProps } from './fields';

export function DiscoverySection({ prefs, set }: SectionProps) {
  const { showNotice } = useNotice();
  const [generating, setGenerating] = useState(false);

  const generate = async () => {
    setGenerating(true);
    try {
      await sendMessage(MessageType.REGENERATE_WEEKLY_DIGEST, {});
      showNotice('The weekly selection is ready on Discovery.', 'success');
    } catch (err) {
      showNotice(`The weekly selection could not be made: ${formatUserError(err)}`, 'error');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <>
      <Group
        title={WEEKLY_SELECTION_LABEL}
        lead="A few films, series, and books chosen from your archive. Its notifications never include your notes."
      >
        <Toggle
          checked={Boolean(prefs.dispatchEnabled)}
          onChange={(on) => set('dispatchEnabled', on)}
          hint="Arrives on Thursdays at 7 in the evening."
        >
          Make me a weekly selection
        </Toggle>
        <Toggle
          checked={Boolean(prefs.webGroundedDispatchEnabled)}
          onChange={(on) => set('webGroundedDispatchEnabled', on)}
          hint="Works only with an AI provider that can search the web. It sends short search phrases drawn from your archive, never your full notes, and your provider may charge for each search."
        >
          Let it search the web
        </Toggle>
        <button
          type="button"
          className="btn"
          disabled={generating}
          onClick={() => void generate()}
        >
          {generating ? 'Choosing…' : 'Make one now'}
        </button>
      </Group>
      <Sources />
    </>
  );
}

const FREE_SOURCES: { id?: FreeDataSourceId; name: string; gives: string }[] = [
  { name: 'Open Library', gives: 'Book search, editions, and covers' },
  { id: 'tvmaze', name: 'TVmaze', gives: 'Series, casts, and schedules' },
  { id: 'trakt', name: 'Trakt', gives: 'Film and series search, ratings, and trends' },
  { id: 'wikidata', name: 'Wikidata and Wikipedia', gives: 'Plot summaries and biographies' },
];

/** Where titles come from without a key, and whether each one answers right now. */
function Sources() {
  const [statuses, setStatuses] = useState<FreeDataSourceStatus[] | null>(null);

  useEffect(() => {
    sendMessage<Record<string, never>, FreeDataSourceStatus[]>(
      MessageType.GET_FREE_DATA_SOURCE_STATUS,
      {},
    )
      .then((res) => setStatuses(res.data ?? []))
      .catch(() => setStatuses([]));
  }, []);

  const statusText = (id: FreeDataSourceId) => {
    if (!statuses) return 'Checking…';
    const status = statuses.find((s) => s.id === id);
    if (status && !status.configured) return 'Not set up';
    return status?.working ? 'Working' : 'Not answering';
  };

  return (
    <Group
      title="Free sources"
      lead="These need no key. TMDb, OMDb, and Google Books add more once you give them one, under API keys."
    >
      <ul className="rows">
        {FREE_SOURCES.map(({ id, name, gives }) => (
          <li key={name} className="row">
            <div>
              <h3 className="row-title">{name}</h3>
              <p className="row-text">{gives}</p>
            </div>
            {id && <span className="facts">{statusText(id)}</span>}
          </li>
        ))}
      </ul>
    </Group>
  );
}
