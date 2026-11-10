import { defaultKeymap, history, historyKeymap, indentWithTab, isolateHistory } from '@codemirror/commands';
import { EditorState, RangeSetBuilder } from '@codemirror/state';
import {
  Decoration,
  type DecorationSet,
  EditorView,
  keymap,
  placeholder,
  ViewPlugin,
  type ViewUpdate,
} from '@codemirror/view';
import { type Ref, useEffect, useImperativeHandle, useRef } from 'react';
import { isChord } from '../../core/chord';
import { isSectionLabel } from '../../core/section';
import { importChordSheet, isChordsAboveLyrics } from '../../core/ugImport';
import { shortcutLabel } from '../shortcuts';
import { notify } from '../toast';
import { sectionAssist } from './editor/sectionAssist';
import { sectionHint } from './editor/sectionHint';

export interface SourceEditorHandle {
  /** Puts a section label on its own line at the cursor and focuses the editor. */
  insertSection(label: string): void;
  /** Puts lines (like a tab) on their own, after the cursor's line, with a blank line around them. */
  insertBlock(text: string): void;
}

interface Props {
  value: string;
  onChange: (value: string) => void;
  ariaLabel?: string;
  ref?: Ref<SourceEditorHandle>;
}

const chordMark = Decoration.mark({ class: 'cm-chord' });
const badChordMark = Decoration.mark({ class: 'cm-chord cm-chord-invalid' });
const sectionLine = Decoration.line({ class: 'cm-section' });

function buildDecorations(view: EditorView): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>();
  for (const { from, to } of view.visibleRanges) {
    let pos = from;
    while (pos <= to) {
      const line = view.state.doc.lineAt(pos);
      if (isSectionLabel(line.text)) {
        builder.add(line.from, line.from, sectionLine);
      } else {
        for (const m of line.text.matchAll(/\[([^\]\n]*)\]/g)) {
          const start = line.from + (m.index ?? 0);
          builder.add(start, start + m[0].length, isChord(m[1]) ? chordMark : badChordMark);
        }
      }
      pos = line.to + 1;
    }
  }
  return builder.finish();
}

/** Colours [chords] and section labels as you type. */
const chordHighlighter = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;
    constructor(view: EditorView) {
      this.decorations = buildDecorations(view);
    }
    update(u: ViewUpdate) {
      if (u.docChanged || u.viewportChanged) this.decorations = buildDecorations(u.view);
    }
  },
  { decorations: (v) => v.decorations },
);

/** Typing "[" adds the closing "]" so you can type the chord straight away. */
const autoCloseBracket = EditorView.inputHandler.of((view, from, to, text) => {
  if (text !== '[') return false;
  view.dispatch({
    changes: { from, to, insert: '[]' },
    selection: { anchor: from + 1 },
    userEvent: 'input.type',
  });
  return true;
});

/**
 * Pasting from a chord site (chords on a line above the lyrics) puts the
 * chords into brackets right away. It goes in as two steps, so one Undo
 * brings back the text exactly as it was copied.
 */
const convertPastedChords = EditorView.domEventHandlers({
  paste(event, view) {
    const text = event.clipboardData?.getData('text/plain');
    if (!text || !isChordsAboveLyrics(text)) return false;
    const converted = importChordSheet(text);
    event.preventDefault();
    const { from, to } = view.state.selection.main;
    const raw = view.state.toText(text).toString(); // line endings as the editor stores them
    view.dispatch({
      changes: { from, to, insert: raw },
      userEvent: 'input.paste',
      annotations: isolateHistory.of('full'),
    });
    view.dispatch({
      changes: { from, to: from + raw.length, insert: converted },
      selection: { anchor: from + converted.length },
      userEvent: 'input.paste',
      annotations: isolateHistory.of('full'),
      scrollIntoView: true,
    });
    notify('Chords put in brackets', `Press ${shortcutLabel({ key: 'z' })} to keep the text as you copied it.`);
    return true;
  },
});

/** Smallest single replacement that turns `a` into `b`, so the cursor stays put. */
function diff(a: string, b: string) {
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA--;
    endB--;
  }
  return { from: start, to: endA, insert: b.slice(start, endB) };
}

export function SourceEditor({ value, onChange, ariaLabel = 'Song text with chords', ref }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  // create once; the parent remounts this component per song (key = song id)
  useEffect(() => {
    const v = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: value,
        extensions: [
          history(),
          keymap.of([...defaultKeymap, ...historyKeymap, indentWithTab]),
          EditorView.lineWrapping,
          EditorView.contentAttributes.of({ 'aria-label': ariaLabel, spellcheck: 'false' }),
          placeholder('Verse 1\n[G]Morning [C]light…'),
          chordHighlighter,
          autoCloseBracket,
          convertPastedChords,
          sectionAssist,
          sectionHint,
          EditorView.updateListener.of((u) => {
            if (u.docChanged) onChangeRef.current(u.state.doc.toString());
          }),
        ],
      }),
    });
    view.current = v;
    return () => {
      v.destroy();
      view.current = null;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- `value` only seeds the first document

  // changes from outside the editor (transpose, chord fixes, paste) stay undoable
  useEffect(() => {
    const v = view.current;
    if (!v) return;
    const current = v.state.doc.toString();
    if (current !== value) v.dispatch({ changes: diff(current, value), userEvent: 'external' });
  }, [value]);

  useImperativeHandle(
    ref,
    () => ({
      insertSection(label) {
        const v = view.current;
        if (!v) return;
        const { doc, selection } = v.state;
        const line = doc.lineAt(selection.main.head);
        let changes;
        let insert;
        if (!line.text.trim()) {
          insert = `${label}\n`;
          changes = { from: line.from, to: line.to, insert };
        } else {
          // keep a blank line between this section and the one above
          const prevFilled = line.number > 1 && doc.line(line.number - 1).text.trim() !== '';
          insert = `${prevFilled ? '\n' : ''}${label}\n`;
          changes = { from: line.from, insert };
        }
        v.dispatch({ changes, selection: { anchor: line.from + insert.length }, scrollIntoView: true });
        v.focus();
      },
      insertBlock(text) {
        const v = view.current;
        if (!v) return;
        const { doc, selection } = v.state;
        // never placed the cursor: add to the end rather than the very top
        const head = selection.main.head === 0 && doc.length > 0 ? doc.length : selection.main.head;
        const line = doc.lineAt(head);
        const filled = line.text.trim() !== '';
        const prevFilled = filled || (line.number > 1 && doc.line(line.number - 1).text.trim() !== '');
        const insert = `${filled ? '\n' : ''}${prevFilled ? '\n' : ''}${text}\n`;
        const changes = filled ? { from: line.to, insert } : { from: line.from, to: line.to, insert };
        v.dispatch({ changes, selection: { anchor: changes.from + insert.length - 1 }, scrollIntoView: true });
        v.focus();
      },
    }),
    [],
  );

  return <div className="source-editor flex min-h-0 flex-1" ref={host} />;
}
