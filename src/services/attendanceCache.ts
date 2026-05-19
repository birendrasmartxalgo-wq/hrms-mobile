import { getDb } from '../db/client';

const TODAY_KEY = 'today';

export async function readTodaySnapshot(): Promise<any | null> {
  try {
    const db = await getDb();
    const row = await db.getFirstAsync<{ payload: string }>(
      'SELECT payload FROM attendance_cache WHERE id = ?',
      [TODAY_KEY],
    );
    return row ? JSON.parse(row.payload) : null;
  } catch {
    return null;
  }
}

export async function writeTodaySnapshot(snapshot: any): Promise<void> {
  try {
    const db = await getDb();
    const date = new Date().toISOString().slice(0, 10);
    await db.runAsync(
      'INSERT OR REPLACE INTO attendance_cache (id, date, payload, updatedAt) VALUES (?, ?, ?, ?)',
      [TODAY_KEY, date, JSON.stringify(snapshot), new Date().toISOString()],
    );
  } catch (e) {
    console.warn('writeTodaySnapshot failed', e);
  }
}
