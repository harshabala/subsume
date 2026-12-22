import { useEffect, useState } from 'preact/hooks';
import { sendMessage } from '@/shared/messages';
import {
  MessageType,
  type MediaItem,
  type PersonalizedRecommendation,
  type RecommendationGroup,
  type WatchProfile,
} from '@/shared/types';
import { EmptyState } from './EmptyState';
import { Loading } from './Page';
import { RecommendationAiCard } from './RecommendationAiCard';

/** Fewer finished titles than this and the model would only be guessing. */
const TITLES_NEEDED = 3;

interface Picks {
  flat: PersonalizedRecommendation[];
  grouped: RecommendationGroup[] | null;
}

type CuratorState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'needs-key' }
  | { status: 'failed' }
  | { status: 'ready'; picks: Picks };

/** Every pick on exactly one shelf; the ones no group claimed go last. */
function toShelves({ flat, grouped }: Picks): RecommendationGroup[] {
  if (!grouped) return [{ seedTitle: '', recommendations: flat }];
  const claimed = new Set(grouped.flatMap((g) => g.recommendations.map((r) => r.tmdbId)));
  const rest = flat.filter((r) => !claimed.has(r.tmdbId));
  return [...grouped, { seedTitle: '', recommendations: rest }].filter(
    (g) => g.recommendations.length > 0,
  );
}

function withoutPick(picks: Picks, workId: string): Picks {
  const keep = (r: PersonalizedRecommendation) => r.tmdbId !== workId;
  return {
    flat: picks.flat.filter(keep),
    grouped:
      picks.grouped?.map((g) => ({ ...g, recommendations: g.recommendations.filter(keep) })) ??
      null,
  };
}

interface CuratorProps {
  addedIds: ReadonlySet<string>;
  onAdd: (media: MediaItem) => void;
  onOpen: (media: MediaItem) => void;
  /** Resolves true once the dismissal is stored. */
  onDismiss: (workId: string) => Promise<boolean>;
  onOpenSettings?: () => void;
}

/** The optional AI curator. Nothing is sent anywhere until the person asks for picks. */
export function Curator({ addedIds, onAdd, onOpen, onDismiss, onOpenSettings }: CuratorProps) {
  const [profile, setProfile] = useState<WatchProfile | null>(null);
  const [state, setState] = useState<CuratorState>({ status: 'idle' });

  useEffect(() => {
    sendMessage<unknown, { profile: WatchProfile }>(MessageType.BUILD_WATCH_PROFILE, {})
      .then((res) => setProfile(res.data?.profile ?? null))
      .catch(() => {});
  }, []);

  const generate = async () => {
    setState({ status: 'loading' });
    try {
      const { data } = await sendMessage<unknown, Picks & { error?: string }>(
        MessageType.GET_PERSONALIZED_RECS,
        {},
      );
      if (data?.error === 'no_llm_key') setState({ status: 'needs-key' });
      else if (!data || data.error) setState({ status: 'failed' });
      else setState({ status: 'ready', picks: data });
    } catch {
      setState({ status: 'failed' });
    }
  };

  const dismiss = async (workId: string) => {
    if (!(await onDismiss(workId))) return;
    setState((prev) =>
      prev.status === 'ready' ? { ...prev, picks: withoutPick(prev.picks, workId) } : prev,
    );
  };

  const hasHistory = (profile?.totalWatched ?? 0) >= TITLES_NEEDED;

  return (
    <details className="curator">
      <summary>AI curator</summary>
      <div className="curator-body">
        <p className="section-lead">
          Sends your ratings, reflections, notes, and wishlist to the AI service you chose, and asks
          it for picks.{' '}
          {onOpenSettings && (
            <button type="button" className="curator-settings" onClick={onOpenSettings}>
              Curator settings
            </button>
          )}
        </p>

        {state.status === 'loading' && <Loading>Asking for picks…</Loading>}

        {state.status === 'idle' && !hasHistory && (
          <p>Finish {TITLES_NEEDED} titles first, so there is something to go on.</p>
        )}

        {((state.status === 'idle' && hasHistory) || state.status === 'ready') && (
          <button type="button" className="btn" onClick={() => void generate()}>
            {state.status === 'ready' ? 'Ask again' : 'Ask for picks'}
          </button>
        )}

        {state.status === 'needs-key' && (
          <EmptyState
            title="The curator needs an API key"
            actions={[
              ...(onOpenSettings
                ? [{ label: 'Open Settings', onClick: onOpenSettings, primary: true }]
                : []),
              { label: 'Try again', onClick: () => void generate() },
            ]}
          >
            <p>Add one for the AI service you want to use.</p>
          </EmptyState>
        )}

        {state.status === 'failed' && (
          <EmptyState
            title="No picks came back"
            actions={[{ label: 'Try again', onClick: () => void generate() }]}
          >
            <p>Check your API key and connection.</p>
          </EmptyState>
        )}

        {state.status === 'ready' &&
          toShelves(state.picks).map((shelf) => (
            <section key={shelf.seedTitle}>
              {state.picks.grouped && (
                <h3 className="section-title shelf-title">
                  {shelf.seedTitle ? (
                    <>
                      Because you kept <cite>{shelf.seedTitle}</cite>
                    </>
                  ) : (
                    'More picks'
                  )}
                </h3>
              )}
              <div className="card-grid">
                {shelf.recommendations.map((rec, index) => (
                  <RecommendationAiCard
                    key={rec.tmdbId || rec.title}
                    rec={rec}
                    index={index}
                    showSeed={!shelf.seedTitle}
                    isAdded={addedIds.has(rec.tmdbId)}
                    onOpen={onOpen}
                    onAdd={onAdd}
                    onDismiss={(id) => void dismiss(id)}
                  />
                ))}
              </div>
            </section>
          ))}
      </div>
    </details>
  );
}
