import { Field } from '@base-ui/react/field';
import { Input } from '@base-ui/react/input';
import { Minus, Plus } from 'lucide-react';
import { KEYS } from '../../core/notes';
import type { Song } from '../../core/song';
import type { SaveStatus } from '../hooks/useSongDraft';
import { Button as BaseButton } from '@base-ui/react/button';
import { Tip } from './ui/Tip';
import { cn, inputClass, segmentedClass, segmentedItemClass } from './ui/recipes';
import { Select } from './ui/Select';

interface Props {
  song: Song;
  status: SaveStatus;
  onChange: (patch: Partial<Song>) => void;
  onTranspose: (semitones: number) => void;
}

const STATUS_TEXT: Record<SaveStatus, string> = {
  saved: 'Saved',
  saving: 'Saving…',
  error: 'Not saved. Back up your songs from the File menu.',
};

const STATUS_DOT: Record<SaveStatus, string> = {
  saved: 'bg-section',
  saving: 'bg-accent',
  error: 'bg-danger',
};

const KEY_ITEMS = KEYS.map((k) => ({ value: k, label: k }));
const CAPO_ITEMS = Array.from({ length: 12 }, (_, n) => ({ value: n, label: n === 0 ? 'None' : `Fret ${n}` }));

export function SongHeader({ song, status, onChange, onTranspose }: Props) {
  return (
    <header className="flex flex-col gap-3 px-4 pt-4 pb-3 md:px-6 md:pt-5 md:pb-4">
      <div className="flex items-center gap-4">
        <Field.Root className="min-w-0 flex-1">
          <Field.Label className="sr-only">Title</Field.Label>
          <Input
            id="song-title"
            value={song.title}
            placeholder="Untitled song"
            autoComplete="off"
            onValueChange={(title) => onChange({ title })}
            onBlur={(e) => !e.currentTarget.value.trim() && onChange({ title: 'Untitled song' })}
            className={cn(
              '-ms-[9px] w-full truncate rounded-md border border-transparent bg-transparent px-2 py-0.5',
              'text-xl font-bold tracking-[-0.02em] placeholder:text-fg-subtle md:text-title',
              'transition-[background-color,border-color,box-shadow] duration-100 ease-out hover:bg-sunken',
              'outline-none focus:border-focus focus:bg-surface focus:ring-3 focus:ring-focus/28 pointer-coarse:text-base',
            )}
          />
        </Field.Root>
        <span
          role="status"
          className={cn(
            'inline-flex max-w-1/2 shrink-0 items-center gap-1.5 text-xs text-fg-muted sm:max-w-2/5',
            status === 'error' && 'font-semibold text-danger',
          )}
        >
          <span className={cn('size-[7px] shrink-0 rounded-full', STATUS_DOT[status])} aria-hidden />
          {STATUS_TEXT[status]}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <Field.Root className="flex flex-[1_1_100%] items-center gap-2 sm:max-w-90 sm:flex-[1_1_220px]">
          <Field.Label className="text-sm whitespace-nowrap text-fg-muted">Artist</Field.Label>
          <Input
            id="song-artist"
            value={song.artist}
            placeholder="e.g. Adele"
            autoComplete="off"
            onValueChange={(artist) => onChange({ artist })}
            className={inputClass()}
          />
        </Field.Root>
        <Select label="Key" value={song.key} items={KEY_ITEMS} onValueChange={(key) => onChange({ key })} />
        <Select label="Capo" value={song.capo} items={CAPO_ITEMS} onValueChange={(capo) => onChange({ capo })} />
        <div className="flex items-center gap-2">
          <span className="text-sm whitespace-nowrap text-fg-muted" id="transpose-label">
            Transpose
          </span>
          <div className={segmentedClass} role="group" aria-labelledby="transpose-label">
            <Tip label="Down a semitone">
              <BaseButton aria-label="Transpose down a semitone" className={segmentedItemClass} onClick={() => onTranspose(-1)}>
                <Minus size={15} aria-hidden />
              </BaseButton>
            </Tip>
            <Tip label="Up a semitone">
              <BaseButton aria-label="Transpose up a semitone" className={segmentedItemClass} onClick={() => onTranspose(1)}>
                <Plus size={15} aria-hidden />
              </BaseButton>
            </Tip>
          </div>
        </div>
      </div>
    </header>
  );
}
