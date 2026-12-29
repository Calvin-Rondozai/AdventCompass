import { openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';
import { DATABASE_NAME } from './migrate';
import { configureConnectionSync, ENABLE_WAL_SQL } from './connectionConfig';

// Headless JS tasks (background downloads, widget handlers) run outside the app's
// <SQLiteProvider> tree, so they can't use useSQLiteContext(). They must still share ONE
// JS wrapper per runtime — never open a fresh handle per pass.
//
// On Android, expo-sqlite caches one native connection per database path/options, so two
// default openDatabase() calls in the same runtime return wrappers over the SAME native
// binding. expo-modules-core calls sharedObjectDidRelease() when any one of those JS
// wrappers is garbage-collected, and NativeDatabase overrides that to close the native
// binding unconditionally (ignoring the cache's ref-count). That meant a short-lived
// handle opened by a background pass would eventually be GC'd and silently kill the live
// connection the rest of the app was using — every DB read afterwards failed until the
// app was killed.
//
// Keeping this wrapper alive for the lifetime of the runtime prevents that release from
// happening mid-session, and useNewConnection: true bypasses the native cache entirely so
// this connection is never aliased by another wrapper (the UI provider uses the same
// option — see app/_layout.tsx).
let headlessDb: SQLiteDatabase | null = null;

export function getHeadlessDb(): SQLiteDatabase {
  if (!headlessDb) {
    const db = openDatabaseSync(DATABASE_NAME, { useNewConnection: true });
    configureConnectionSync(db);
    try {
      db.execSync(ENABLE_WAL_SQL);
    } catch (error) {
      // WAL is normally already enabled by the app's migration; if changing the journal
      // mode fails transiently (e.g. another connection is busy), the connection is
      // still usable with busy_timeout in place.
      console.warn('Could not enable WAL on headless SQLite connection', error);
    }
    headlessDb = db;
  }
  return headlessDb;
}
