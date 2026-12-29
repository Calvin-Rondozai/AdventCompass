import { Platform } from 'react-native';
import type { SQLiteDatabase } from 'expo-sqlite';

// Per-connection settings. Unlike journal_mode (which is stored in the database file),
// busy_timeout and synchronous are connection-local: every connection the app opens —
// the UI provider's, the headless/widget singleton's, and any future one — has to apply
// them itself.
//
// busy_timeout makes lock contention between the UI and headless connections wait
// briefly instead of failing immediately with SQLITE_BUSY (the default timeout is 0).
// synchronous = NORMAL is the standard WAL pairing, avoiding an fsync on every commit.
const CONNECTION_PRAGMAS = 'PRAGMA busy_timeout = 5000; PRAGMA synchronous = NORMAL;';

export async function configureConnection(db: SQLiteDatabase): Promise<void> {
  if (Platform.OS === 'web') return;
  await db.execAsync(CONNECTION_PRAGMAS);
}

export function configureConnectionSync(db: SQLiteDatabase): void {
  if (Platform.OS === 'web') return;
  db.execSync(CONNECTION_PRAGMAS);
}

// WAL mode is persisted in the database file, so enabling it once configures later
// connections too. It also lets the UI and headless connections read/write concurrently
// without blocking each other.
export const ENABLE_WAL_SQL = 'PRAGMA journal_mode = WAL';
