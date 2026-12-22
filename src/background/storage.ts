/** Everything Subsume keeps on this device. The one door to IndexedDB; see ./db for the rooms. */
export { getDb, migrateV3ToV4IfNeeded, MIGRATION_V4_COMPLETE_KEY } from './db/connection';
export * from './db/media';
export * from './db/library';
export * from './db/preferences';
export * from './db/catalog';
export * from './db/backup';
export * from './db/samples';
export {
  intentForStatus,
  isValidLibraryItem,
  isValidMediaItem,
  normalizeLibraryItem,
} from './db/validate';
