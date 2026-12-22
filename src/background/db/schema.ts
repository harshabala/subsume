import type {
  DBSchema,
  IDBPDatabase,
  IDBPTransaction,
  StoreNames,
  OpenDBCallbacks,
} from 'idb';
import type {
  LibraryItem,
  MediaItem,
  PersonItem,
  Removal,
  UserPreferences,
  WatchAlert,
  WeeklyDigest,
} from '@/shared/types';
import type {
  BookEdition,
  CatalogIdRedirect,
  CatalogWork,
  Creator,
  Experience,
  LibraryRelationship,
  Reflection,
  WorkRelation,
} from '@/shared/catalogTypes';

export const DB_NAME = 'subsume-db';
export const DB_VERSION = 6;

export interface SubsumeDB extends DBSchema {
  media: {
    key: string;
    value: MediaItem;
    // Index to quickly look up if we already have this title/year
    indexes: { 'by-canonical': string };
  };
  library: {
    key: string;  // uses mediaId as key
    value: LibraryItem;
    indexes: {
      'by-status': string;
      'by-added': number;
      'by-updated': number;
    };
  };
  preferences: {
    key: 'user-prefs' | 'digest';
    value: UserPreferences | WeeklyDigest;
  };
  people: {
    key: string;
    value: PersonItem;
    indexes: {
      'by-followed': number;
      'by-name': string;
    };
  };
  alerts: {
    key: string;
    value: WatchAlert;
    indexes: {
      'by-created': number;
    };
  };
  // Multi-medium catalog stores (v4). Legacy media/library/people retained.
  works: {
    key: string;
    value: CatalogWork;
    indexes: {
      'by-medium': string;
      'by-canonical': string;
      'by-year': number;
    };
  };
  book_editions: {
    key: string;
    value: BookEdition;
    indexes: {
      'by-work': string;
      'by-isbn13': string;
    };
  };
  relationships: {
    key: string;
    value: LibraryRelationship;
    indexes: {
      'by-status': string;
      'by-intent': string;
      'by-added': number;
      'by-updated': number;
    };
  };
  experiences: {
    key: string;
    value: Experience;
    indexes: {
      'by-work': string;
    };
  };
  reflections: {
    key: string;
    value: Reflection;
    indexes: {
      'by-work': string;
      'by-created': number;
      'by-kind': string;
    };
  };
  creators: {
    key: string;
    value: Creator;
    indexes: {
      'by-followed': number;
      'by-name': string;
    };
  };
  work_relations: {
    key: string;
    value: WorkRelation;
    indexes: {
      'by-from': string;
      'by-to': string;
    };
  };
  id_redirects: {
    key: string;
    value: CatalogIdRedirect;
  };
  /** Titles taken out, so a sync does not bring them back. */
  removed: {
    key: string;
    value: Removal;
  };
}

export type Database = IDBPDatabase<SubsumeDB>;
export type StoreName = StoreNames<SubsumeDB>;
/** A write in progress. It must cover every store the callee touches. */
export type WriteTx = IDBPTransaction<SubsumeDB, StoreName[], 'readwrite'>;

type Upgrade = NonNullable<OpenDBCallbacks<SubsumeDB>['upgrade']>;

/** Takes a database from any past version to DB_VERSION. Only ever add steps at the end. */
export const upgradeSchema: Upgrade = async (db, oldVersion, _newVersion, transaction) => {
  if (oldVersion < 1) {
    const media = db.createObjectStore('media', { keyPath: 'id' });
    media.createIndex('by-canonical', 'canonicalTitle');

    const library = db.createObjectStore('library', { keyPath: 'mediaId' });
    library.createIndex('by-status', 'status');
    library.createIndex('by-added', 'addedAt');
    library.createIndex('by-updated', 'updatedAt');

    db.createObjectStore('preferences');
  }

  if (oldVersion < 2) {
    const people = db.createObjectStore('people', { keyPath: 'id' });
    people.createIndex('by-followed', 'followedAt');
    people.createIndex('by-name', 'name');
  }

  if (oldVersion < 3) {
    const alerts = db.createObjectStore('alerts', { keyPath: 'id' });
    alerts.createIndex('by-created', 'createdAt');
  }

  if (oldVersion < 4) createV4Stores(db);

  if (oldVersion >= 1 && oldVersion < 5) await clearZeroYears(transaction);

  if (oldVersion < 6) db.createObjectStore('removed', { keyPath: 'mediaId' });
  if (oldVersion >= 1 && oldVersion < 6) await markSamples(transaction);
};

function createV4Stores(db: Database): void {
  const worksStore = db.createObjectStore('works', { keyPath: 'id' });
  worksStore.createIndex('by-medium', 'medium');
  worksStore.createIndex('by-canonical', 'canonicalTitle');
  worksStore.createIndex('by-year', 'firstReleaseYear');

  const editionsStore = db.createObjectStore('book_editions', { keyPath: 'id' });
  editionsStore.createIndex('by-work', 'workId');
  editionsStore.createIndex('by-isbn13', 'isbn13', { multiEntry: true });

  const relStore = db.createObjectStore('relationships', { keyPath: 'workId' });
  relStore.createIndex('by-status', 'status');
  relStore.createIndex('by-intent', 'sanctuaryIntent');
  relStore.createIndex('by-added', 'addedAt');
  relStore.createIndex('by-updated', 'updatedAt');

  const expStore = db.createObjectStore('experiences', { keyPath: 'id' });
  expStore.createIndex('by-work', 'workId');

  const refStore = db.createObjectStore('reflections', { keyPath: 'id' });
  refStore.createIndex('by-work', 'workId');
  refStore.createIndex('by-created', 'createdAt');
  refStore.createIndex('by-kind', 'kind');

  const creatorsStore = db.createObjectStore('creators', { keyPath: 'id' });
  creatorsStore.createIndex('by-followed', 'followedAt');
  creatorsStore.createIndex('by-name', 'name');

  const wrStore = db.createObjectStore('work_relations', { keyPath: 'id' });
  wrStore.createIndex('by-from', 'fromWorkId');
  wrStore.createIndex('by-to', 'toWorkId');

  db.createObjectStore('id_redirects', { keyPath: 'oldId' });
}

/** v5: an unknown year is null in media and absent in works, never 0. */
async function clearZeroYears(
  transaction: IDBPTransaction<SubsumeDB, StoreName[], 'versionchange'>,
): Promise<void> {
  const media = transaction.objectStore('media');
  for (const item of await media.getAll()) {
    if (item.year === 0) await media.put({ ...item, year: null });
  }
  const works = transaction.objectStore('works');
  for (const { firstReleaseYear, ...work } of await works.getAll()) {
    if (firstReleaseYear === 0) await works.put(work);
  }
}

/** Older installs did not say which titles came with the app. One never saved again is still ours. */
async function markSamples(tx: IDBPTransaction<SubsumeDB, StoreName[], 'versionchange'>): Promise<void> {
  const store = tx.objectStore('library');
  for (const item of await store.getAll()) {
    if (item.mediaId.startsWith('seed_') && item.updatedAt === item.addedAt) {
      await store.put({ ...item, sample: true });
    }
  }
}
