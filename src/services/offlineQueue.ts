import * as SecureStore from 'expo-secure-store';
import { getDb } from '../db/client';

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://10.0.2.2:6000';

export type PunchAction = {
  kind: 'punch';
  punchType: 'punch-in' | 'punch-out';
  lat: number;
  lng: number;
  accuracy: number;
  selfieUri: string;
};

export type QueuedAction = PunchAction;

interface QueueRow {
  id: string;
  type: string;
  payload: string;
  attempts: number;
  createdAt: string;
}

function newId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function enqueueAction(action: QueuedAction): Promise<string> {
  const db = await getDb();
  const id = newId();
  await db.runAsync(
    'INSERT INTO offline_actions (id, type, payload, attempts, createdAt) VALUES (?, ?, ?, 0, ?)',
    [id, action.kind, JSON.stringify(action), new Date().toISOString()],
  );
  return id;
}

export async function listQueued(): Promise<Array<{ id: string; action: QueuedAction; attempts: number }>> {
  const db = await getDb();
  const rows = await db.getAllAsync<QueueRow>(
    'SELECT id, type, payload, attempts, createdAt FROM offline_actions ORDER BY createdAt ASC',
  );
  return rows.map((r) => ({
    id: r.id,
    attempts: r.attempts,
    action: JSON.parse(r.payload) as QueuedAction,
  }));
}

export async function removeQueued(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM offline_actions WHERE id = ?', [id]);
}

async function bumpAttempts(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('UPDATE offline_actions SET attempts = attempts + 1 WHERE id = ?', [id]);
}

async function postPunch(action: PunchAction): Promise<{ ok: boolean; status: number; body: any }> {
  const token = await SecureStore.getItemAsync('hrms_token');
  const form = new FormData();
  form.append('lat', String(action.lat));
  form.append('lng', String(action.lng));
  form.append('accuracy', String(action.accuracy));
  form.append('source', 'mobile');
  form.append('selfie', {
    uri: action.selfieUri,
    name: 'selfie.jpg',
    type: 'image/jpeg',
  } as any);

  const res = await fetch(`${API_URL}/api/v1/attendance/${action.punchType}`, {
    method: 'POST',
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: form as any,
  });
  const body = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, body };
}

/**
 * Drain queued actions. Returns counts so the caller can decide whether to surface a toast.
 *
 * Drain rules:
 *  - 2xx → remove
 *  - 4xx (business rule rejection: geofence, already-punched, etc.) → remove (the action is dead — re-queueing
 *    would just retry forever; the user already saw an alert at original time)
 *  - 5xx or network throw → keep, bump attempts
 *  - attempts >= 5 → drop (give up)
 */
export async function drainQueue(): Promise<{ replayed: number; failed: number; dropped: number }> {
  const queued = await listQueued();
  let replayed = 0;
  let failed = 0;
  let dropped = 0;

  for (const row of queued) {
    if (row.attempts >= 5) {
      await removeQueued(row.id);
      dropped++;
      continue;
    }
    try {
      const result = await postPunch(row.action);
      if (result.ok || (result.status >= 400 && result.status < 500)) {
        await removeQueued(row.id);
        replayed++;
      } else {
        await bumpAttempts(row.id);
        failed++;
      }
    } catch {
      await bumpAttempts(row.id);
      failed++;
    }
  }

  return { replayed, failed, dropped };
}

export async function queuedCount(): Promise<number> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ n: number }>(
    'SELECT COUNT(*) as n FROM offline_actions',
  );
  return row?.n ?? 0;
}
