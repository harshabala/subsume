import { useCallback, useEffect, useState } from 'preact/hooks';
import { sendMessage } from '@/shared/messages';
import { CREATORS_LABEL } from '@/shared/productCopy';
import { MessageType, type CrewRole, type PersonItem, type UserPreferences } from '@/shared/types';
import { ConfirmButton } from '../components/ConfirmButton';
import { EmptyState } from '../components/EmptyState';
import { FilmographyView } from '../components/FilmographyView';
import { FilterTabs } from '../components/FilterTabs';
import { Loading, PageHeader } from '../components/Page';
import { Portrait } from '../components/Portrait';
import { ROLES, isAuthor, roleFromDepartment, roleLabel } from '../lib/people';
import '../styles/people.css';

type PeopleView = 'following' | 'search';

interface PersonSearchItem {
  id: string;
  name: string;
  knownForDepartment: string;
  profilePath?: string | null;
  knownFor?: Array<{ title?: string; name?: string; mediaType?: string }>;
}

export function People() {
  const [activeView, setActiveView] = useState<PeopleView>('following');
  const [following, setFollowing] = useState<PersonItem[]>([]);
  const [loadingFollowing, setLoadingFollowing] = useState(false);
  const [selectedPerson, setSelectedPerson] = useState<PersonItem | null>(null);

  // Search view states
  const [query, setQuery] = useState('');
  const [searchResults, setSearchResults] = useState<PersonSearchItem[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [hasApiKey, setHasApiKey] = useState(true);
  const [openLibraryEnabled, setOpenLibraryEnabled] = useState(true);
  const [followingMap, setFollowingMap] = useState<Record<string, boolean>>({});
  const [selectedRoles, setSelectedRoles] = useState<Record<string, CrewRole>>({});

  const canSearch = hasApiKey || openLibraryEnabled;

  const loadFollowing = useCallback(async () => {
    setLoadingFollowing(true);
    try {
      const res = await sendMessage<Record<string, unknown>, { people: PersonItem[] }>(MessageType.GET_ALL_PEOPLE, {});
      if (res.success && res.data?.people) {
        setFollowing(res.data.people);
        const map: Record<string, boolean> = {};
        res.data.people.forEach((p) => {
          map[p.id] = true;
        });
        setFollowingMap(map);
      }
    } catch (err) {
      console.error('[Subsume] Failed to load followed people:', err);
    } finally {
      setLoadingFollowing(false);
    }
  }, []);

  useEffect(() => {
    sendMessage<Record<string, unknown>, UserPreferences>(MessageType.GET_PREFERENCES, {}).then((res) => {
      if (res.success && res.data) {
        setHasApiKey(!!res.data.tmdbApiKey);
        setOpenLibraryEnabled(res.data.openLibraryEnabled !== false);
      }
    }).catch(() => {});
    loadFollowing();
  }, [loadFollowing]);

  useEffect(() => {
    const handleMessage = (message: unknown) => {
      if (message && typeof message === 'object' && 'type' in message && (message as Record<string, unknown>).type === 'FILMMAKERS_UPDATED') {
        loadFollowing();
      }
    };
    chrome.runtime.onMessage.addListener(handleMessage);
    return () => chrome.runtime.onMessage.removeListener(handleMessage);
  }, [loadFollowing]);

  useEffect(() => {
    if (activeView === 'following') {
      loadFollowing();
    }
  }, [activeView, loadFollowing]);

  // Debounced search for creators
  useEffect(() => {
    if (!query.trim()) {
      setSearchResults([]);
      return;
    }
    setSearchLoading(true);
    const delayDebounceFn = setTimeout(async () => {
      try {
        const res = await sendMessage<{ query: string }, { results: PersonSearchItem[] }>(MessageType.SEARCH_PERSON, {
          query: query.trim(),
        });
        if (res.success && res.data?.results) {
          setSearchResults(res.data.results);
        } else {
          setSearchResults([]);
        }
      } catch (err) {
        console.error('[Subsume] Person search failed:', err);
      } finally {
        setSearchLoading(false);
      }
    }, 400);

    return () => clearTimeout(delayDebounceFn);
  }, [query]);

  const handleFollow = async (person: PersonSearchItem) => {
    const role = selectedRoles[person.id] || roleFromDepartment(person.knownForDepartment);
    try {
      const res = await sendMessage<Record<string, unknown>, { success: boolean; alreadyFollowing?: boolean }>(
        MessageType.FOLLOW_PERSON,
        {
          personId: person.id,
          name: person.name,
          knownForDepartment: person.knownForDepartment,
          profilePath: person.profilePath || null,
          knownFor: person.knownFor, // Search returns p.knownFor as array of { title, mediaType } objects
          role,
        }
      );
      if (res.success || res.data?.alreadyFollowing) {
        setFollowingMap((prev) => ({ ...prev, [person.id]: true }));
        loadFollowing();
      }
    } catch (err) {
      console.error('[Subsume] Follow failed:', err);
    }
  };

  const handleUnfollow = async (id: string) => {
    try {
      const res = await sendMessage<{ personId: string }, { success: boolean }>(
        MessageType.UNFOLLOW_PERSON,
        { personId: id }
      );
      if (res.success) {
        setFollowing((prev) => prev.filter((p) => p.id !== id));
        setFollowingMap((prev) => {
          const next = { ...prev };
          delete next[id];
          return next;
        });
        if (selectedPerson && selectedPerson.id === id) {
          setSelectedPerson(null);
        }
      }
    } catch (err) {
      console.error('[Subsume] Unfollow failed:', err);
    }
  };

  if (selectedPerson) {
    return (
      <FilmographyView
        person={selectedPerson}
        onBack={() => {
          setSelectedPerson(null);
          loadFollowing();
        }}
        onUnfollow={() => handleUnfollow(selectedPerson.id)}
      />
    );
  }

  return (
    <div className="page-container">
      <PageHeader title={CREATORS_LABEL}>
        Follow the people whose work you go back to, and see all of it in one place.
      </PageHeader>

      <div className="page-filter">
        <FilterTabs
          label="Creators"
          options={[
            { id: 'following', label: `Following (${following.length})` },
            { id: 'search', label: 'Find someone' },
          ]}
          value={activeView}
          onChange={setActiveView}
        />
      </div>

      {activeView === 'following' && loadingFollowing && following.length === 0 && (
        <Loading>Loading creators…</Loading>
      )}

      {activeView === 'following' && !loadingFollowing && following.length === 0 && (
        <EmptyState
          title="No one followed yet"
          actions={[
            { label: 'Find someone', onClick: () => setActiveView('search'), primary: true },
          ]}
        >
          <p>Directors, writers, actors, cinematographers, and authors can all be followed.</p>
        </EmptyState>
      )}

      {activeView === 'following' && following.length > 0 && (
        <ul className="people-list">
          {following.map((person) => (
            <li key={person.id} className="person">
              <button
                type="button"
                className="person-open"
                aria-label={`Open filmography for ${person.name}`}
                onClick={() => setSelectedPerson(person)}
              >
                <Portrait name={person.name} path={person.profileImageUrl} />
                <span className="person-text">
                  <span className="person-name">{person.name}</span>
                  <span className="facts">
                    {roleLabel(person)},{' '}
                    {person.lastSyncedAt === 0
                      ? 'loading titles…'
                      : `${person.filmographyIds.length} ${person.filmographyIds.length === 1 ? 'title' : 'titles'}`}
                  </span>
                </span>
              </button>
              <ConfirmButton
                className="btn btn--text"
                label={`Unfollow ${person.name}`}
                onConfirm={() => void handleUnfollow(person.id)}
              >
                Unfollow
              </ConfirmButton>
            </li>
          ))}
        </ul>
      )}

      {activeView === 'search' && (
        <div className="people-search">
          <input
            type="search"
            aria-label="Search creators and authors"
            placeholder="Director, actor, author, cinematographer"
            value={query}
            onInput={(e) => setQuery(e.currentTarget.value)}
            disabled={!canSearch}
          />
          {!hasApiKey && (
            <p className="section-lead">
              {openLibraryEnabled
                ? 'Searching authors only. Add a TMDb key in Settings to find film and series creators too.'
                : 'Add a TMDb key in Settings to find creators, or turn on Open Library to find authors.'}
            </p>
          )}

          {searchLoading && <Loading>Searching…</Loading>}

          {!searchLoading && query.trim() && searchResults.length === 0 && (
            <EmptyState title="No one found">
              <p>Try another spelling.</p>
            </EmptyState>
          )}

          {!searchLoading && searchResults.length > 0 && (
            <ul className="people-list">
              {searchResults.map((person) => {
                const followed = Boolean(followingMap[person.id]);
                const knownFor = person.knownFor?.map((k) => k.title || k.name).join(', ');
                return (
                  <li key={person.id} className="person">
                    <Portrait name={person.name} path={person.profilePath} />
                    <span className="person-text">
                      <span className="person-name">{person.name}</span>
                      <span className="facts">
                        {isAuthor(person) ? 'Author' : person.knownForDepartment}
                        {knownFor && (
                          <>
                            , known for <cite>{knownFor}</cite>
                          </>
                        )}
                      </span>
                    </span>
                    {!isAuthor(person) && (
                      <select
                        aria-label={`Role for ${person.name}`}
                        disabled={followed}
                        value={
                          selectedRoles[person.id] ?? roleFromDepartment(person.knownForDepartment)
                        }
                        onChange={(e) => {
                          const role = e.currentTarget.value as CrewRole;
                          setSelectedRoles((prev) => ({ ...prev, [person.id]: role }));
                        }}
                      >
                        {ROLES.map((role) => (
                          <option key={role.value} value={role.value}>
                            {role.label}
                          </option>
                        ))}
                      </select>
                    )}
                    <button
                      type="button"
                      className="btn"
                      disabled={followed}
                      onClick={() => void handleFollow(person)}
                    >
                      {followed ? 'Following' : 'Follow'}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
