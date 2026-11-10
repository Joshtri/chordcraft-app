import { useEffect, useState } from 'react';
import { loadChordDb } from '../../core/shapes/load';
import type { ChordDb } from '../../core/shapes/types';

let cached: ChordDb | null = null;

/** The chord shape dataset, or null while it loads (or if it failed). */
export function useChordDb(): { db: ChordDb | null; failed: boolean } {
  const [db, setDb] = useState<ChordDb | null>(cached);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (cached) return;
    let alive = true;
    loadChordDb()
      .then((loaded) => {
        cached = loaded;
        if (alive) setDb(loaded);
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, []);

  return { db, failed };
}
