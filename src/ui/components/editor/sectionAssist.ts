import { autocompletion, type Completion, type CompletionContext, type CompletionResult } from '@codemirror/autocomplete';
import { type Diagnostic, linter } from '@codemirror/lint';
import type { Extension } from '@codemirror/state';
import { SECTION_TYPES, sectionLabelFor, suggestSectionName } from '../../../core/section';

/**
 * Suggests section names (Verse, Chorus, Reff …) while typing at the start of a
 * line, with a short explanation of each, so you don't need to know the terms.
 */
function sectionCompletions(context: CompletionContext): CompletionResult | null {
  const line = context.state.doc.lineAt(context.pos);
  const before = line.text.slice(0, context.pos - line.from);
  const after = line.text.slice(context.pos - line.from);
  const m = /^(\s*[[({]?)([A-Za-z][A-Za-z-]*)?$/.exec(before);
  if (!m) return null;

  const word = m[2] ?? '';
  if (!context.explicit) {
    // only on a line of its own, and only once two letters are typed
    if (after.replace(/^[\])}:]/, '').trim()) return null;
    if (word.length < 2) return null;
  }

  const source = context.state.doc.toString();
  const options: Completion[] = SECTION_TYPES.flatMap((type) => {
    const label = sectionLabelFor(type, source);
    const main: Completion = {
      label: type.name,
      apply: label,
      detail: type.aliases.length ? `also ${type.aliases.slice(0, 2).join(', ')}` : undefined,
      info: type.description,
      type: 'keyword',
    };
    const aliases = type.aliases.map<Completion>((alias) => ({
      label: alias,
      apply: type.numbered ? label.replace(type.name, alias) : alias,
      detail: `= ${type.name}`,
      info: type.description,
      type: 'keyword',
      boost: -1,
    }));
    return [main, ...aliases];
  });

  return { from: line.from + m[1].length, options, validFor: /^[A-Za-z-]*$/ };
}

/** Soft underline on misspelled section names ("Chours") with a one-click fix. */
const sectionSpelling = linter(
  (view) => {
    const out: Diagnostic[] = [];
    const { doc } = view.state;
    for (let n = 1; n <= doc.lines; n++) {
      const line = doc.line(n);
      const s = suggestSectionName(line.text);
      if (!s) continue;
      out.push({
        from: line.from + s.from,
        to: line.from + s.to,
        severity: 'info',
        message: `Did you mean “${s.replacement}”? ${s.type.name} lines show as section labels on the chord sheet.`,
        actions: [
          {
            name: `Change to ${s.replacement}`,
            apply: (v, from, to) => v.dispatch({ changes: { from, to, insert: s.replacement } }),
          },
        ],
      });
    }
    return out;
  },
  { delay: 400 },
);

export const sectionAssist: Extension = [
  autocompletion({ override: [sectionCompletions], icons: false, activateOnTypingDelay: 80 }),
  sectionSpelling,
];
