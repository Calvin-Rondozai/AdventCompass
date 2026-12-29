import type { SQLiteDatabase } from 'expo-sqlite';

// expo-sqlite's withTransactionAsync() issues BEGIN/task/COMMIT on the shared connection
// with no mutual exclusion. If two callers overlap (e.g. the search-index rebuild while an
// asset download inserts a Bible/EGW book), the second BEGIN throws "cannot start a
// transaction within a transaction", and its catch block runs ROLLBACK — aborting the
// FIRST caller's transaction too. That is how a long-running rebuild could roll back or
// break unrelated writes.
//
// Every transaction in this app goes through this queue instead, so at most one is ever
// active per JS runtime regardless of which feature started it.
let tail: Promise<void> = Promise.resolve();

export function withSerializedTransaction<T>(
  db: SQLiteDatabase,
  task: () => Promise<T>
): Promise<T> {
  const run = async (): Promise<T> => {
    // Explicit BEGIN IMMEDIATE rather than withTransactionAsync(): it acquires the write
    // lock up front (waiting on busy_timeout if another connection is writing), and a
    // rollback failure can't mask the real error from the task (or throw a second
    // "cannot rollback - no transaction is active" when BEGIN itself failed).
    await db.execAsync('BEGIN IMMEDIATE');
    try {
      const result = await task();
      await db.execAsync('COMMIT');
      return result;
    } catch (error) {
      try {
        await db.execAsync('ROLLBACK');
      } catch {
        // Best-effort; surface the original failure below.
      }
      throw error;
    }
  };
  const next = tail.then(run, run);
  // Keep the queue alive even if this transaction rejects, so later callers still run.
  tail = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}
