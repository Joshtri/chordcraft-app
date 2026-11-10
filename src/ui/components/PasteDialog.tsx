import { Dialog } from '@base-ui/react/dialog';
import { Fieldset } from '@base-ui/react/fieldset';
import { Radio } from '@base-ui/react/radio';
import { RadioGroup } from '@base-ui/react/radio-group';
import { useMemo, useState } from 'react';
import { collectChords } from '../../core/sheet';
import { hasBracketChords, importChordSheet } from '../../core/ugImport';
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
  inputClass,
} from './ui/recipes';

export type PasteTarget = 'append' | 'replace' | 'new';

/** Open the dialog from anywhere: <Dialog.Trigger handle={pasteDialog}> or pasteDialog.open(null). */
export const pasteDialog = Dialog.createHandle();

interface Props {
  hasSong: boolean;
  onImport: (source: string, target: PasteTarget) => void;
}

const chordWord = new Intl.PluralRules('en');
const differentChords = (n: number) => (chordWord.select(n) === 'one' ? '1 different chord' : `${n} different chords`);

const TARGETS: { value: PasteTarget; label: string }[] = [
  { value: 'append', label: 'Add to the end of this song' },
  { value: 'replace', label: 'Replace this song’s text' },
  { value: 'new', label: 'Make a new song' },
];

const boxHeight = 'h-[180px] md:h-[300px]';

/** Paste "chords above lyrics" text and get it lined up as bracket chords. */
export function PasteDialog({ hasSong, onImport }: Props) {
  const [text, setText] = useState('');
  const [target, setTarget] = useState<PasteTarget>('append');

  const converted = useMemo(() => (hasBracketChords(text) ? text.trim() : importChordSheet(text)), [text]);
  const chordCount = useMemo(() => collectChords(converted).length, [converted]);
  const effectiveTarget = hasSong ? target : 'new';

  return (
    <Dialog.Root handle={pasteDialog} onOpenChange={(open) => !open && setText('')}>
      <Dialog.Portal>
        <Dialog.Backdrop className={backdropClass} />
        <Dialog.Popup className={cn(dialogClass, 'w-[min(calc(100%-32px),900px)]')}>
          <Dialog.Title className={dialogTitleClass}>Paste chords and lyrics</Dialog.Title>
          <Dialog.Description className={dialogTextClass}>
            Copy a song from Ultimate Guitar or any chord site, with each chord line above its lyric line. Each chord
            is placed over the word it sat above.
          </Dialog.Description>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <label className="flex min-w-0 flex-col gap-1.5">
              <span className={fieldLabelClass}>Pasted text</span>
              <textarea
                id="paste-input"
                className={cn(inputClass('sm'), boxHeight, 'resize-y py-2.5 font-mono leading-[1.55]')}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={'[Verse 1]\nG        C\nMorning light'}
                spellCheck={false}
                autoFocus
              />
            </label>
            <div className="flex min-w-0 flex-col gap-1.5">
              <span className={fieldLabelClass}>Result {text.trim() ? `· ${differentChords(chordCount)}` : ''}</span>
              <pre
                className={cn(
                  boxHeight,
                  'overflow-auto overscroll-contain rounded-md border border-dashed border-line-strong bg-sunken p-2.5',
                  'font-mono text-sm leading-[1.55] whitespace-pre text-fg',
                )}
              >
                {text.trim() ? converted : 'The converted song appears here.'}
              </pre>
            </div>
          </div>

          {hasSong && (
            <Fieldset.Root
              render={<RadioGroup value={target} onValueChange={(v) => setTarget(v as PasteTarget)} />}
              className="flex flex-wrap items-center gap-x-5 gap-y-2"
            >
              <Fieldset.Legend className={cn(fieldLabelClass, 'me-1')}>Put it</Fieldset.Legend>
              {TARGETS.map((t) => (
                <label key={t.value} className="inline-flex min-h-7 items-center gap-2">
                  <Radio.Root
                    value={t.value}
                    className={cn(
                      'grid size-4 shrink-0 place-items-center rounded-full border border-line-strong bg-surface',
                      'transition-colors duration-100 ease-out data-checked:border-accent-fg data-checked:bg-accent-fg',
                    )}
                  >
                    <Radio.Indicator className="size-1.5 rounded-full bg-surface" />
                  </Radio.Root>
                  {t.label}
                </label>
              ))}
            </Fieldset.Root>
          )}

          <div className={dialogActionsClass}>
            <Dialog.Close className={buttonClass({ variant: 'ghost' })}>Cancel</Dialog.Close>
            <Button
              variant="primary"
              disabled={!text.trim()}
              onClick={() => {
                onImport(converted, effectiveTarget);
                pasteDialog.close();
              }}
            >
              {effectiveTarget === 'new' ? 'Create song' : effectiveTarget === 'replace' ? 'Replace text' : 'Add to song'}
            </Button>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
