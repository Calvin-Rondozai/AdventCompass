import type { SQLiteDatabase } from 'expo-sqlite';
import { getHeadlessDb } from '@/database/headlessDb';

// The widget task handler runs as a headless JS task, outside the app's own React tree
// and its <SQLiteProvider> — it can't reach useSQLiteContext(), so it uses the shared
// headless connection instead. (Opening a second handle for the same database path in
// the same runtime shares one native binding and can kill it when either wrapper is GC'd;
// see database/headlessDb.ts.)
//
// The app's own migrateDbIfNeeded runs on every normal launch, so by the time a widget
// exists to click on, the schema this needs (the `habits` table) is already guaranteed to
// be there; this deliberately does NOT run migrations itself; a widget update racing the
// app's own migration is not something a bare open should try to referee.
export function getWidgetDb(): SQLiteDatabase {
  return getHeadlessDb();
}
