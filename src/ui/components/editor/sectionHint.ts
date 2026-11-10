import { completionStatus, startCompletion } from '@codemirror/autocomplete';
import type { EditorState, Extension } from '@codemirror/state';
import { Decoration, type DecorationSet, EditorView, ViewPlugin, type ViewUpdate, WidgetType } from '@codemirror/view';
import { isMac } from '../../shortcuts';

/** CodeMirror's own binding for opening suggestions (Ctrl-Space on every platform). */
export const SECTION_LIST_KEY = isMac ? '⌃Space' : 'Ctrl+Space';

/**
 * Faint text on an empty line, the way Notion hints "Press / for commands":
 * tells people that section names autocomplete and how to open the list.
 */
class SectionHintWidget extends WidgetType {
  eq() {
    return true;
  }

  toDOM(view: EditorView) {
    const hint = document.createElement('span');
    hint.className = 'cm-section-hint';
    hint.setAttribute('aria-hidden', 'true');

    const key = document.createElement('kbd');
    key.className = 'cm-section-hint-key';
    key.textContent = SECTION_LIST_KEY;
    // clicking the key does the same as pressing it
    key.addEventListener('mousedown', (e) => {
      e.preventDefault();
      view.focus();
      startCompletion(view);
    });

    hint.append('Type a section like Chorus, or press ', key, ' for the list');
    return hint;
  }

  ignoreEvent() {
    return true;
  }
}

const hint = Decoration.widget({ widget: new SectionHintWidget(), side: 1 });

/** Only where a section could start: an empty line at the top or after a blank line. */
function hintAt(state: EditorState, focused: boolean): DecorationSet {
  const { main } = state.selection;
  if (!focused || !main.empty || state.doc.length === 0 || completionStatus(state) !== null) return Decoration.none;
  const line = state.doc.lineAt(main.head);
  if (line.text.trim()) return Decoration.none;
  const startsSection = line.number === 1 || !state.doc.line(line.number - 1).text.trim();
  return startsSection ? Decoration.set([hint.range(line.from)]) : Decoration.none;
}

export const sectionHint: Extension = [
  ViewPlugin.fromClass(
    class {
      decorations: DecorationSet;
      constructor(view: EditorView) {
        this.decorations = hintAt(view.state, view.hasFocus);
      }
      update(u: ViewUpdate) {
        this.decorations = hintAt(u.state, u.view.hasFocus);
      }
    },
    { decorations: (v) => v.decorations },
  ),
  // the same tip for screen readers, since the faint text is hidden from them
  EditorView.contentAttributes.of({
    'aria-description': `To add a section such as Chorus, type its name on its own line, or press ${SECTION_LIST_KEY} for the list.`,
  }),
];
