import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { soundingPitches, STANDARD_TUNING } from '../../core/shapes/pitches';
import { playItems, type PlayItem } from '../../core/sheet';
import { strokeAt, strumPattern } from '../../core/strum';
import { audioNow, playChord, playNotes, stopChord } from '../audio/guitar';
import { useChordDb } from './useChordDb';

interface Options {
  songId: string | undefined;
  source: string;
  capo: number;
  tempo: number;
  beatsPerChord: number;
  /** Id from STRUM_PATTERNS. */
  strum: string;
}

/** A value that changes too often for React state (every note); read it with useSyncExternalStore. */
function createStore<T>(initial: T) {
  let value = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set(next: T) {
      if (next === value) return;
      value = next;
      listeners.forEach((l) => l());
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}

export type Store<T> = ReturnType<typeof createStore<T>>;
export type SlotStore = Store<number>;
/** Where the tab marker sits: a character column and how many characters it covers. */
export type TabCursor = { column: number; width: number } | null;

export interface SongPlayer {
  playing: boolean;
  /** Position in chordSequence(source) of the chord being played. */
  chord: number | null;
  /** Which tab block is being played, counting from the top. */
  tab: number | null;
  /** Chords and tabs in playing order; play() takes an index into it. */
  items: PlayItem[];
  /** False until chord shapes have loaded, or when there is nothing to play. */
  canPlay: boolean;
  /** Plays from item `from`; `count` limits how many items (1 = just that tab). */
  play: (from?: number, count?: number) => void;
  stop: () => void;
  /** Eighth-note position inside the current chord, -1 otherwise. */
  slot: SlotStore;
  /** Note being played in the current tab. */
  tabCursor: Store<TabCursor>;
}

/** Schedule this far ahead on the audio clock, so a busy main thread can't make the beat stumble. */
const LOOKAHEAD = 0.2;
const TICK_MS = 25;
/** Longest pause between tab notes, in sixteenths, so wide spacing doesn't stall the riff. */
const TAB_MAX_GAP = 8;
/** Time left after a tab's last note before the song moves on, in sixteenths. */
const TAB_TAIL = 4;

const IDLE = { playing: false, chord: null, tab: null };

/**
 * Plays the song from top to bottom: chords are strummed in the chosen
 * pattern, tabs are picked note by note. Tempo, capo and edits apply from the
 * next note, so they can change while it plays.
 */
export function useSongPlayer({ songId, source, capo, tempo, beatsPerChord, strum }: Options): SongPlayer {
  const { db } = useChordDb();
  const items = useMemo(() => playItems(source), [source]);
  const [state, setState] = useState<{ playing: boolean; chord: number | null; tab: number | null }>(IDLE);
  const [slot] = useState(() => createStore(-1));
  const [tabCursor] = useState(() => createStore<TabCursor>(null));

  const live = useRef({ db, items, capo, tempo, beatsPerChord, strum });
  useEffect(() => {
    live.current = { db, items, capo, tempo, beatsPerChord, strum };
  });

  const interval = useRef<number | undefined>(undefined);
  const timeouts = useRef<number[]>([]);

  const halt = useCallback(() => {
    window.clearInterval(interval.current);
    interval.current = undefined;
    timeouts.current.forEach(window.clearTimeout);
    timeouts.current = [];
  }, []);

  /** Runs `fn` when the audio clock reaches `when`. */
  const at = useCallback((when: number, fn: () => void) => {
    const id = window.setTimeout(() => {
      timeouts.current = timeouts.current.filter((t) => t !== id);
      fn();
    }, Math.max(0, (when - audioNow()) * 1000));
    timeouts.current.push(id);
  }, []);

  const reset = useCallback(() => {
    slot.set(-1);
    tabCursor.set(null);
    setState(IDLE);
  }, [slot, tabCursor]);

  const stop = useCallback(() => {
    halt();
    stopChord();
    reset();
  }, [halt, reset]);

  const play = useCallback(
    (from = 0, count = Infinity) => {
      halt();
      const end = from + count;
      const pitchCache = new Map<string, number[]>();
      let index = from;
      let step = 0; // eighth notes into a chord, or notes into a tab
      let next = audioNow() + 0.1;
      setState({ ...IDLE, playing: true });

      const tick = () => {
        const { db, items, capo, tempo, beatsPerChord, strum } = live.current;
        if (!db) return;
        const sixteenth = 15 / tempo;

        while (next < audioNow() + LOOKAHEAD) {
          const item = index < end ? items[index] : undefined;
          if (!item) {
            // let the last notes ring; leave playing mode when they're done
            window.clearInterval(interval.current);
            interval.current = undefined;
            at(next, reset);
            return;
          }

          if (item.kind === 'tab') {
            const { events, playable } = item.tab;
            if (!playable || events.length === 0) {
              index++;
              step = 0;
              continue;
            }
            const event = events[step];
            if (step === 0) {
              const tab = item.ordinal;
              at(next, () => {
                slot.set(-1);
                setState({ playing: true, chord: null, tab });
              });
            }
            playNotes(
              event.notes.map((n) => ({ string: n.string, midi: STANDARD_TUNING[n.string] + n.fret + capo })),
              { when: next },
            );
            const cursor = { column: event.column, width: event.width };
            at(next, () => tabCursor.set(cursor));
            const following = events[step + 1];
            const gap = following ? Math.min(TAB_MAX_GAP, Math.max(1, following.time - event.time)) : TAB_TAIL;
            next += gap * sixteenth;
            if (++step >= events.length) {
              index++;
              step = 0;
            }
            continue;
          }

          const name = item.chord.name;
          const key = `${name}|${capo}`;
          let pitches = pitchCache.get(key);
          if (!pitches) {
            pitches = soundingPitches(db, name, capo);
            pitchCache.set(key, pitches);
          }
          const stroke = strokeAt(strumPattern(strum), step);
          if (stroke !== '-') {
            // accent the first strum of each chord; on-beat downs over off-beat ups
            const level = step === 0 ? 1 : stroke === 'D' ? 0.72 : 0.5;
            playChord(pitches, { when: next, style: stroke === 'U' ? 'up' : 'strum', level });
          }
          const chord = item.ordinal;
          const shownStep = step;
          at(next, () => {
            slot.set(shownStep);
            if (shownStep === 0) {
              tabCursor.set(null);
              setState({ playing: true, chord, tab: null });
            }
          });
          next += 2 * sixteenth;
          if (++step >= beatsPerChord * 2) {
            step = 0;
            index++;
          }
        }
      };

      tick();
      interval.current = window.setInterval(tick, TICK_MS);
    },
    [halt, at, reset, slot, tabCursor],
  );

  // a different song, or leaving the page, ends playback
  useEffect(() => stop, [songId, stop]);

  return { ...state, items, canPlay: !!db && items.length > 0, play, stop, slot, tabCursor };
}
