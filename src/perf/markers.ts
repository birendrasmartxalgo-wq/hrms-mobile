/**
 * Thin wrapper around react-native-performance for app-wide perf markers.
 * Pair `mark(name)` calls with `measure(label, from, to)` calls or use
 * `since(from)` for one-shot millisecond reads.
 *
 * Markers are no-op in release builds via the `__DEV__` guard so we don't
 * keep timing infrastructure shipped to end users. Flip the guard if you
 * want production traces.
 */
import performance from 'react-native-performance';

const ENABLED = __DEV__;

export function mark(name: string): void {
  if (!ENABLED) return;
  try {
    performance.mark(name);
  } catch {
    // ignored — duplicate marks are fine
  }
}

export function since(name: string): number | null {
  if (!ENABLED) return null;
  const entries = performance.getEntriesByName(name);
  const start = entries[entries.length - 1]?.startTime;
  if (typeof start !== 'number') return null;
  return Math.round(performance.now() - start);
}

export function measure(label: string, from: string, to?: string): number | null {
  if (!ENABLED) return null;
  try {
    if (to) {
      performance.measure(label, from, to);
    } else {
      performance.measure(label, from);
    }
    const entries = performance.getEntriesByName(label, 'measure');
    const last = entries[entries.length - 1];
    return last ? Math.round(last.duration) : null;
  } catch {
    return null;
  }
}

// Mark module load — the earliest point the JS bundle is parsed.
mark('app:bundle');
