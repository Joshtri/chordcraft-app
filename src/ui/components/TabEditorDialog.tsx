import { Dialog } from '@base-ui/react/dialog';
import { Eraser, Play, Plus, Square, Undo2 } from 'lucide-react';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from 'react';
import { createPortal } from 'react-dom';
import { STANDARD_TUNING } from '../../core/shapes/pitches';
import {
  emptyGrid,
  gridIsEmpty,
  gridToLines,
  hasTechniqueMarks,
  linesToGrid,
  MAX_FRET,
  moveNote,
  parseTab,
  TAB_BAR,
  TAB_STRINGS,
  type TabGrid,
  type TabSpot,
  withFret,
} from '../../core/tab';
import { audioNow, playNotes, stopChord } from '../audio/guitar';
import { shortcutLabel } from '../shortcuts';
import { Button } from './ui/Button';
import {
  backdropClass,
  buttonClass,
  cn,
  dialogActionsClass,
  dialogClass,
  dialogTextClass,
  dialogTitleClass,
  fieldLabelClass,
} from './ui/recipes';

export type TabEditorTarget = { mode: 'new' } | { mode: 'edit'; lines: string[] };

interface Props {
  /** What to edit; null closes the dialog. */
  target: TabEditorTarget | null;
  onClose: () => void;
  onSave: (lines: string[]) => void;
  tempo: number;
  capo: number;
}

/** Write a tab by clicking spots on six strings and typing fret numbers. */
export function TabEditorDialog({ target, onClose, onSave, tempo, capo }: Props) {
  // keep showing the last target while the dialog animates closed
  const [shown, setShown] = useState(target);
  const [opened, setOpened] = useState(0);
  if (target && target !== shown) {
    setShown(target);
    setOpened((n) => n + 1);
  }
  const gridRef = useRef<HTMLDivElement>(null);

  return (
    <Dialog.Root open={target !== null} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Backdrop className={backdropClass} />
        <Dialog.Popup initialFocus={gridRef} className={cn(dialogClass, 'w-[min(calc(100%-32px),860px)]')}>
          {shown && (
            <Editor
              key={opened}
              target={shown}
              gridRef={gridRef}
              tempo={tempo}
              capo={capo}
              onSave={(lines) => {
                onSave(lines);
                onClose();
              }}
            />
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Fret buttons for mouse users; the keyboard can type any fret up to 24. */
const FRET_BUTTONS = Array.from({ length: 13 }, (_, i) => i);

/** "1 & 2 & 3 & 4 &" over each bar, so the rhythm is easy to place. */
const beatLabel = (c: number) => (c % 2 === 0 ? String(((c % TAB_BAR) >> 1) + 1) : '&');

const stringIndex = (row: number) => TAB_STRINGS.length - 1 - row; // row 0 = high e = string 5

function Editor({
  target,
  gridRef,
  tempo,
  capo,
  onSave,
}: {
  target: TabEditorTarget;
  gridRef: RefObject<HTMLDivElement | null>;
  tempo: number;
  capo: number;
  onSave: (lines: string[]) => void;
}) {
  const initial = useMemo(
    () => (target.mode === 'edit' ? (linesToGrid(target.lines) ?? emptyGrid()) : emptyGrid()),
    [target],
  );
  const [grid, setGrid] = useState<TabGrid>(initial);
  const [history, setHistory] = useState<TabGrid[]>([]);
  /** A note being dragged: where it came from, the spot under the pointer, and the pointer itself. */
  const [drag, setDrag] = useState<{ from: TabSpot; to: TabSpot | null; fret: number; x: number; y: number } | null>(null);
  const press = useRef<{ spot: TabSpot; x: number; y: number; pointer: number } | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const [sel, setSel] = useState({ row: 0, col: 0 });
  const [playingCol, setPlayingCol] = useState<number | null>(null);
  const typed = useRef<{ row: number; col: number; at: number } | null>(null);
  const timers = useRef<number[]>([]);
  const columns = grid[0].length;
  const loses = target.mode === 'edit' && hasTechniqueMarks(target.lines);

  const midi = (row: number, fret: number) => STANDARD_TUNING[stringIndex(row)] + fret + capo;
  const pluck = (row: number, fret: number) => playNotes([{ string: stringIndex(row), midi: midi(row, fret) }]);

  /** Every edit goes through here, so it can be undone. */
  const change = (next: TabGrid) => {
    if (next === grid) return;
    setHistory((h) => [...h.slice(-99), grid]);
    setGrid(next);
  };

  const undo = () => {
    const prev = history[history.length - 1];
    if (!prev) return;
    setHistory((h) => h.slice(0, -1));
    setGrid(prev);
    typed.current = null;
  };

  const setFret = (row: number, col: number, fret: number | null) => change(withFret(grid, row, col, fret));

  const addBar = () => change(grid.map((r) => [...r, ...Array<number | null>(TAB_BAR).fill(null)]));

  /** Moves (or copies) a note and selects where it landed. */
  const relocate = (from: TabSpot, to: TabSpot, copy = false) => {
    const fret = grid[from.row][from.col];
    const next = moveNote(grid, from, to, copy);
    if (next === grid || fret === null) return;
    change(next);
    setSel(to);
    typed.current = null;
    pluck(to.row, fret);
  };

  const enterFret = (digit: number) => {
    const { row, col } = sel;
    const current = grid[row][col];
    const last = typed.current;
    const now = Date.now();
    // a second digit typed quickly on the same spot makes 10–24
    const joined = current !== null && current < 10 ? current * 10 + digit : null;
    const fret =
      last && last.row === row && last.col === col && now - last.at < 900 && joined !== null && joined <= MAX_FRET
        ? joined
        : digit;
    typed.current = { row, col, at: now };
    setFret(row, col, fret);
    pluck(row, fret);
  };

  const moveTo = (row: number, col: number) => {
    const r = Math.min(TAB_STRINGS.length - 1, Math.max(0, row));
    const c = Math.max(0, col);
    if (c >= columns) addBar(); // walking off the end adds a bar
    setSel({ row: r, col: c });
    typed.current = null;
  };

  const playColumn = (col: number) => {
    const notes = grid.flatMap((r, row) => (r[col] === null ? [] : [{ string: stringIndex(row), midi: midi(row, r[col]!) }]));
    playNotes(notes);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') {
      undo();
      e.preventDefault();
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const { row, col } = sel;
    const step = ({ ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] } as Record<string, number[]>)[
      e.key
    ];
    if (e.shiftKey && step) {
      // Shift+arrow carries the selected note along
      const to = {
        row: Math.min(TAB_STRINGS.length - 1, Math.max(0, row + step[0])),
        col: Math.min(columns - 1, Math.max(0, col + step[1])),
      };
      if (grid[row][col] !== null) relocate(sel, to);
      else moveTo(to.row, to.col);
      e.preventDefault();
      return;
    }
    if (/^\d$/.test(e.key)) enterFret(Number(e.key));
    else if (e.key === 'ArrowLeft') moveTo(row, col - 1);
    else if (e.key === 'ArrowRight') moveTo(row, col + 1);
    else if (e.key === 'ArrowUp') moveTo(row - 1, col);
    else if (e.key === 'ArrowDown') moveTo(row + 1, col);
    else if (e.key === 'Home') moveTo(row, 0);
    else if (e.key === 'End') moveTo(row, columns - 1);
    else if (e.key === 'Backspace' || e.key === 'Delete') setFret(row, col, null);
    else if (e.key === ' ') playColumn(col);
    else return;
    e.preventDefault();
  };

  // keep the selected spot in view as it moves
  useEffect(() => {
    gridRef.current
      ?.querySelector<HTMLElement>(`[data-cell="${sel.row}-${sel.col}"]`)
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [sel, gridRef]);

  /** The grid spot under a screen point, if any. */
  const spotAt = (x: number, y: number): TabSpot | null => {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-cell]');
    if (!el || !gridRef.current?.contains(el)) return null;
    const [row, col] = el.dataset.cell!.split('-').map(Number);
    return { row, col };
  };

  const onCellPointerDown = (e: ReactPointerEvent, row: number, col: number) => {
    if (e.button !== 0) return;
    e.preventDefault(); // keep focus on the grid
    gridRef.current?.focus();
    moveTo(row, col);
    const fret = grid[row][col];
    if (fret === null) return;
    pluck(row, fret);
    press.current = { spot: { row, col }, x: e.clientX, y: e.clientY, pointer: e.pointerId };
    gridRef.current?.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: ReactPointerEvent) => {
    const p = press.current;
    if (!p || p.pointer !== e.pointerId) return;
    // a small wobble is still a click
    if (!drag && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 5) return;
    const box = scroller.current?.getBoundingClientRect();
    if (box && scroller.current) {
      if (e.clientX < box.left + 32) scroller.current.scrollLeft -= 14;
      else if (e.clientX > box.right - 32) scroller.current.scrollLeft += 14;
    }
    const fret = grid[p.spot.row][p.spot.col];
    if (fret === null) return;
    setDrag({ from: p.spot, to: spotAt(e.clientX, e.clientY), fret, x: e.clientX, y: e.clientY });
  };

  const onPointerUp = (e: ReactPointerEvent) => {
    const wasPressed = press.current;
    press.current = null;
    if (wasPressed && drag?.to) relocate(drag.from, drag.to, e.altKey || e.ctrlKey || e.metaKey);
    setDrag(null);
  };

  const cancelDrag = () => {
    press.current = null;
    setDrag(null);
  };

  const stopPreview = () => {
    timers.current.forEach(window.clearTimeout);
    timers.current = [];
    stopChord();
    setPlayingCol(null);
  };
  useEffect(() => () => stopPreview(), []); // eslint-disable-line react-hooks/exhaustive-deps -- stop sound on close

  const preview = () => {
    if (playingCol !== null) return stopPreview();
    const { events } = parseTab(gridToLines(grid));
    if (events.length === 0) return;
    // grid columns with notes, in order: each one is one event
    const cols = Array.from({ length: columns }, (_, c) => c).filter((c) => grid.some((r) => r[c] !== null));
    const sixteenth = 15 / tempo;
    const first = events[0].time;
    const start = audioNow() + 0.08;
    events.forEach((ev, i) => {
      const offset = (ev.time - first) * sixteenth;
      playNotes(
        ev.notes.map((n) => ({ string: n.string, midi: STANDARD_TUNING[n.string] + n.fret + capo })),
        { when: start + offset },
      );
      timers.current.push(window.setTimeout(() => setPlayingCol(cols[i]), (offset + 0.08) * 1000));
    });
    const end = (events[events.length - 1].time - first + 4) * sixteenth;
    timers.current.push(window.setTimeout(() => setPlayingCol(null), (end + 0.08) * 1000));
    setPlayingCol(cols[0]);
  };

  const empty = gridIsEmpty(grid);
  const selectedFret = grid[sel.row][sel.col];

  return (
    <>
      <Dialog.Title className={dialogTitleClass}>{target.mode === 'new' ? 'New tab' : 'Edit tab'}</Dialog.Title>
      <Dialog.Description className={dialogTextClass}>
        Click a spot on a string, then type the fret number. 0 is the open string. Each column is half a beat. Drag
        a number to move it.
      </Dialog.Description>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className={fieldLabelClass} id="fret-label">
          Fret
        </span>
        <div role="group" aria-labelledby="fret-label" className="flex flex-wrap gap-1">
          {FRET_BUTTONS.map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={selectedFret === n}
              onClick={() => {
                setFret(sel.row, sel.col, n);
                pluck(sel.row, n);
                gridRef.current?.focus();
              }}
              className={cn(
                'min-h-7 min-w-7 rounded-sm border px-1 font-mono text-sm transition-colors duration-100 ease-out',
                selectedFret === n
                  ? 'border-accent-fg bg-accent-soft font-semibold'
                  : 'border-line bg-surface hover:border-line-strong hover:bg-hover',
              )}
            >
              {n}
            </button>
          ))}
          <Button
            size="sm"
            variant="ghost"
            icon="start"
            onClick={() => {
              setFret(sel.row, sel.col, null);
              gridRef.current?.focus();
            }}
          >
            <Eraser size={14} aria-hidden /> Clear spot
          </Button>
        </div>
      </div>

      <div ref={scroller} className="overflow-x-auto overscroll-x-contain rounded-md border border-line bg-sunken py-2">
        <div
          ref={gridRef}
          role="grid"
          aria-label="Tab: arrow keys move, numbers set the fret, Shift with arrows moves the note, Backspace clears, Space plays the column"
          aria-activedescendant={`tab-cell-${sel.row}-${sel.col}`}
          tabIndex={0}
          onKeyDown={onKeyDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={cancelDrag}
          onLostPointerCapture={cancelDrag}
          className="group w-max px-3 font-mono outline-none select-none"
        >
          <div role="row" className="flex" aria-hidden>
            <span className="w-6 shrink-0" />
            {grid[0].map((_, c) => (
              <span
                key={c}
                className={cn(
                  'grid h-5 w-7 place-items-center text-xs',
                  c % TAB_BAR === 0 && 'border-s border-transparent',
                  c === playingCol ? 'rounded-xs bg-accent text-on-accent' : c % 2 === 0 ? 'text-fg-muted' : 'text-fg-subtle',
                )}
              >
                {beatLabel(c)}
              </span>
            ))}
          </div>
          {grid.map((row, r) => (
            <div role="row" key={r} className="flex">
              <span role="rowheader" className="grid h-8 w-6 shrink-0 place-items-center text-sm font-semibold text-fg-muted">
                {TAB_STRINGS[r]}
              </span>
              {row.map((fret, c) => {
                const selected = sel.row === r && sel.col === c;
                const isTarget = drag?.to?.row === r && drag.to.col === c;
                const isSource = drag !== null && drag.from.row === r && drag.from.col === c;
                const shown = isTarget ? drag.fret : fret;
                return (
                  <div
                    key={c}
                    id={`tab-cell-${r}-${c}`}
                    data-cell={`${r}-${c}`}
                    role="gridcell"
                    aria-selected={selected}
                    aria-label={`${TAB_STRINGS[r]} string, ${beatLabel(c)} of bar ${Math.floor(c / TAB_BAR) + 1}, ${fret === null ? 'empty' : `fret ${fret}`}`}
                    onPointerDown={(e) => onCellPointerDown(e, r, c)}
                    className={cn(
                      'relative grid h-8 w-7 place-items-center text-sm',
                      drag ? 'cursor-grabbing' : fret !== null ? 'cursor-grab touch-none' : 'cursor-pointer',
                      // the string runs through every spot
                      "before:absolute before:inset-x-0 before:top-1/2 before:h-px before:bg-line-strong before:content-['']",
                      c % TAB_BAR === 0 && 'border-s border-line-strong',
                      c === columns - 1 && 'border-e border-line-strong',
                      c === playingCol && 'bg-accent-soft',
                      isTarget
                        ? 'rounded-xs bg-accent-soft outline-2 -outline-offset-2 outline-dashed outline-accent-fg'
                        : selected && !drag
                          ? 'rounded-xs bg-accent-soft outline-2 -outline-offset-2 outline-accent-fg/50 group-focus-visible:outline-accent-fg'
                          : !drag && 'hover:bg-hover',
                    )}
                  >
                    {shown !== null && (
                      <span
                        className={cn(
                          'relative min-w-[1.5em] rounded-xs text-center leading-tight font-semibold',
                          isTarget || (selected && !drag) || c === playingCol ? 'bg-accent-soft' : 'bg-sunken',
                          isSource && !isTarget && 'opacity-35',
                        )}
                      >
                        {shown}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" icon="start" disabled={empty} onClick={preview}>
          {playingCol !== null ? (
            <>
              <Square size={12} aria-hidden className="fill-current" /> Stop
            </>
          ) : (
            <>
              <Play size={13} aria-hidden className="fill-current" /> Play
            </>
          )}
        </Button>
        <Button size="sm" variant="ghost" icon="start" disabled={history.length === 0} onClick={undo}>
          <Undo2 size={14} aria-hidden /> Undo
        </Button>
        <Button size="sm" variant="ghost" icon="start" onClick={addBar}>
          <Plus size={14} aria-hidden /> Add a bar
        </Button>
        <Button size="sm" variant="ghost" icon="start" disabled={empty} onClick={() => setGrid(emptyGrid(columns))}>
          <Eraser size={14} aria-hidden /> Clear all
        </Button>
        <span className="ms-auto text-xs text-fg-muted max-sm:hidden">
          Drag to move · hold Ctrl to copy · {shortcutLabel({ key: 'z' })} undoes
        </span>
      </div>

      {drag &&
        createPortal(
          // follows the pointer; outside the dialog so its transform doesn't offset it
          <span
            aria-hidden
            className="pointer-events-none fixed z-[100] -translate-1/2 rounded-sm bg-accent px-1.5 py-0.5 font-mono text-sm font-semibold text-on-accent shadow-popup"
            style={{ left: drag.x, top: drag.y }}
          >
            {drag.fret}
          </span>,
          document.body,
        )}

      {loses && (
        <p className="text-xs text-pretty text-fg-muted">
          Marks like hammer-ons (h), pull-offs (p) and slides (/) can’t be edited here and are left out when you save.
        </p>
      )}

      <div className={dialogActionsClass}>
        <Dialog.Close className={buttonClass({ variant: 'ghost' })}>Cancel</Dialog.Close>
        <Button variant="primary" disabled={empty} onClick={() => onSave(gridToLines(grid))}>
          {target.mode === 'new' ? 'Add to song' : 'Save tab'}
        </Button>
      </div>
    </>
  );
}
