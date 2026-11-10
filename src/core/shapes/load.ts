import guitarJsonUrl from '@tombatossals/chords-db/lib/guitar.json?url';
import type { ChordDb } from './types';

let pending: Promise<ChordDb> | null = null;

/**
 * Loads the chord shape dataset (~900 KB) on first use, so it is not part of
 * the app's startup bundle.
 */
export function loadChordDb(): Promise<ChordDb> {
  pending ??= fetch(guitarJsonUrl)
    .then((r) => {
      if (!r.ok) throw new Error(`Could not load chord shapes (${r.status})`);
      return r.json() as Promise<ChordDb>;
    })
    .catch((err) => {
      pending = null; // allow a retry
      throw err;
    });
  return pending;
}
