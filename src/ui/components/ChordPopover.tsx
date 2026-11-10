import { Input } from '@base-ui/react/input';
import { Popover } from '@base-ui/react/popover';
import { Toggle } from '@base-ui/react/toggle';
import { ToggleGroup } from '@base-ui/react/toggle-group';
import { ListMusic, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { formatChord, parseChord } from '../../core/chord';
import { isFlatName, noteIndex } from '../../core/notes';
import { rootChoices } from '../../core/shapes/lookup';
import { ChordShapeViewer } from './ChordShapeViewer';
import { Button } from './ui/Button';
import { cn, fieldLabelClass, inputClass, pillClass, popupClass, positionerClass } from './ui/recipes';
import { Select } from './ui/Select';

export interface ChordTarget {
  name: string;
  start: number;
  end: number;
}

/** One popover shared by every chord on the sheet. */
export const chordPopover = Popover.createHandle<ChordTarget>();

/** Chord types. `id` is the toggle's value, since "major" is an empty suffix. */
const QUALITIES: { id: string; value: string; label: string }[] = [
  { id: 'maj', value: '', label: 'maj' },
  { id: 'm', value: 'm', label: 'm' },
  { id: '7', value: '7', label: '7' },
  { id: 'm7', value: 'm7', label: 'm7' },
  { id: 'maj7', value: 'maj7', label: 'maj7' },
  { id: 'sus2', value: 'sus2', label: 'sus2' },
  { id: 'sus4', value: 'sus4', label: 'sus4' },
  { id: 'add9', value: 'add9', label: 'add9' },
  { id: '6', value: '6', label: '6' },
  { id: '9', value: '9', label: '9' },
  { id: 'dim', value: 'dim', label: 'dim' },
  { id: 'aug', value: 'aug', label: 'aug' },
  { id: 'm7b5', value: 'm7b5', label: 'm7b5' },
  { id: '5', value: '5', label: '5' },
];

interface Props {
  leftHanded: boolean;
  capo: number;
  /** Starts song playback at this chord. */
  onPlayFrom: (target: ChordTarget) => void;
  onReplace: (target: ChordTarget, name: string) => void;
  onRemove: (target: ChordTarget) => void;
}

export function ChordPopover({ leftHanded, capo, onPlayFrom, onReplace, onRemove }: Props) {
  const actions = useRef<Popover.Root.Actions>(null);
  const close = () => actions.current?.close();

  return (
    <Popover.Root handle={chordPopover} actionsRef={actions}>
      {({ payload }) => (
        <Popover.Portal>
          <Popover.Positioner className={positionerClass} sideOffset={8} collisionPadding={12}>
            <Popover.Popup className={cn(popupClass, 'max-h-(--available-height) w-[300px] overflow-y-auto p-4')}>
              {payload && (
                <ChordEditor
                  key={`${payload.start}:${payload.name}`}
                  target={payload}
                  leftHanded={leftHanded}
                  capo={capo}
                  onPlayFrom={() => {
                    onPlayFrom(payload);
                    close();
                  }}
                  onCommit={(name) => {
                    if (name !== payload.name) onReplace(payload, name);
                    close();
                  }}
                  onRemove={() => {
                    onRemove(payload);
                    close();
                  }}
                />
              )}
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      )}
    </Popover.Root>
  );
}

function ChordEditor({
  target,
  leftHanded,
  capo,
  onPlayFrom,
  onCommit,
  onRemove,
}: {
  target: ChordTarget;
  leftHanded: boolean;
  capo: number;
  onPlayFrom: () => void;
  onCommit: (name: string) => void;
  onRemove: () => void;
}) {
  const [draft, setDraft] = useState(target.name);
  const parsed = parseChord(draft.trim());
  const original = parseChord(target.name);
  const preferFlats = original ? isFlatName(original.root) : false;
  const roots = rootChoices(preferFlats);
  const changed = draft.trim() !== target.name;
  const shown = parsed ? draft.trim() : target.name;

  const set = (patch: Partial<{ root: string; quality: string; bass: string | null }>) => {
    const base = parsed ?? original ?? { root: 'C', quality: '', bass: null };
    setDraft(formatChord({ ...base, ...patch }));
  };

  const pressedRoot = parsed ? roots.filter((r) => noteIndex(r) === noteIndex(parsed.root)) : [];
  const pressedQuality = QUALITIES.filter((q) => q.value === parsed?.quality).map((q) => q.id);
  const bassItems = [{ value: '', label: 'None' }, ...roots.map((r) => ({ value: r, label: `/${r}` }))];

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-baseline gap-2">
        <Popover.Title className="font-mono text-xl font-bold text-accent-fg">{shown}</Popover.Title>
        {changed && <span className="text-xs text-fg-muted">was {target.name}</span>}
      </div>

      <ChordShapeViewer key={shown} name={shown} leftHanded={leftHanded} capo={capo} />
      {original && (
        <Button variant="ghost" size="sm" icon="start" className="self-center" onClick={onPlayFrom}>
          <ListMusic size={14} aria-hidden /> Play song from here
        </Button>
      )}

      <form
        className="flex flex-col gap-2 border-t border-line pt-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (parsed) onCommit(draft.trim());
        }}
      >
        <div className={fieldLabelClass} id="chord-root-label">
          Root
        </div>
        <ToggleGroup
          aria-labelledby="chord-root-label"
          value={pressedRoot}
          onValueChange={(v) => v[0] && set({ root: v[0] })}
          className="grid grid-cols-6 gap-1"
        >
          {roots.map((r) => (
            <Toggle key={r} value={r} className={pillClass}>
              {r}
            </Toggle>
          ))}
        </ToggleGroup>

        <div className={fieldLabelClass} id="chord-quality-label">
          Type
        </div>
        <ToggleGroup
          aria-labelledby="chord-quality-label"
          value={pressedQuality}
          onValueChange={(v) => {
            const q = QUALITIES.find((x) => x.id === v[0]);
            if (q) set({ quality: q.value });
          }}
          className="grid grid-cols-5 gap-1"
        >
          {QUALITIES.map((q) => (
            <Toggle key={q.id} value={q.id} className={pillClass}>
              {q.label}
            </Toggle>
          ))}
        </ToggleGroup>

        <div className="mt-1 flex items-center gap-2">
          <Select
            label="Bass"
            size="sm"
            value={parsed?.bass ? roots[noteIndex(parsed.bass)] : ''}
            items={bassItems}
            onValueChange={(bass) => set({ bass: bass || null })}
            triggerClassName="w-21"
          />
          <Input
            aria-label="Chord name"
            value={draft}
            onValueChange={setDraft}
            aria-invalid={!parsed}
            spellCheck={false}
            autoComplete="off"
            className={cn(inputClass('sm'), 'min-w-0 flex-1 font-mono')}
          />
        </div>
        {!parsed && <p className="text-xs text-accent-fg">Type a chord like G, Am7 or D/F#.</p>}

        <div className="mt-2 flex justify-between gap-2">
          <Button variant="danger" icon="start" onClick={onRemove}>
            <Trash2 size={15} aria-hidden /> Remove
          </Button>
          <Button type="submit" variant="primary" disabled={!parsed}>
            {changed ? `Change to ${parsed ? draft.trim() : '…'}` : 'Done'}
          </Button>
        </div>
      </form>
    </div>
  );
}
