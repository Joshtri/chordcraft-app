import { useCallback, useEffect, useRef, useState } from 'react';
import type { Song } from '../../core/song';
import { getSong, saveSong } from '../../storage/songs';

export type SaveStatus = 'saved' | 'saving' | 'error';

const SAVE_DELAY_MS = 400;

/**
 * Holds the song being edited. Edits show instantly and are written to the
 * database shortly after typing stops, and right away when switching songs.
 */
export function useSongDraft(songId: string | null) {
  const [draft, setDraft] = useState<Song | null>(null);
  const [status, setStatus] = useState<SaveStatus>('saved');
  const pending = useRef<Song | null>(null);
  const timer = useRef<number | undefined>(undefined);

  const flush = useCallback(async () => {
    window.clearTimeout(timer.current);
    const song = pending.current;
    if (!song) return;
    pending.current = null;
    try {
      await saveSong(song);
      setStatus((s) => (pending.current ? s : 'saved'));
    } catch {
      setStatus('error');
    }
  }, []);

  // load the selected song; save any pending edits of the previous one first
  useEffect(() => {
    let cancelled = false;
    if (!songId) {
      setDraft(null);
      return;
    }
    getSong(songId).then((song) => {
      if (!cancelled) setDraft(song ?? null);
    });
    return () => {
      cancelled = true;
      void flush();
    };
  }, [songId, flush]);

  // save when the window is hidden or closed
  useEffect(() => {
    const onHide = () => void flush();
    const onVisibility = () => document.visibilityState === 'hidden' && onHide();
    window.addEventListener('beforeunload', onHide);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('beforeunload', onHide);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [flush]);

  const update = useCallback(
    (patch: Partial<Omit<Song, 'id' | 'createdAt'>>) => {
      setDraft((prev) => {
        if (!prev) return prev;
        const next = { ...prev, ...patch, updatedAt: Date.now() };
        pending.current = next;
        return next;
      });
      setStatus('saving');
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => void flush(), SAVE_DELAY_MS);
    },
    [flush],
  );

  /** Drops unsaved edits, e.g. right before deleting the song. */
  const discard = useCallback(() => {
    window.clearTimeout(timer.current);
    pending.current = null;
    setStatus('saved');
  }, []);

  const current = draft && draft.id === songId ? draft : null;
  return { song: current, update, status, flush, discard };
}
