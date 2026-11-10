import { AlertDialog } from '@base-ui/react/alert-dialog';
import { Input } from '@base-ui/react/input';
import { Plus, Search, Trash2, X } from 'lucide-react';
import { useMemo, useState, type Ref } from 'react';
import type { Song } from '../../core/song';
import { ariaShortcut, shortcutLabel, SHORTCUTS } from '../shortcuts';
import { Button, IconButton } from './ui/Button';
import {
  backdropClass,
  buttonClass,
  cn,
  dialogActionsClass,
  dialogClass,
  dialogTextClass,
  dialogTitleClass,
  inputShellClass,
} from './ui/recipes';
import { Scroll } from './ui/Scroll';
import { Kbd, Tip } from './ui/Tip';

interface Props {
  songs: Song[] | undefined;
  currentId: string | null;
  onSelect: (id: string) => void;
  onCreate: () => void;
  onDelete: (song: Song) => void;
  searchRef?: Ref<HTMLInputElement>;
  /** Leaves room for the macOS traffic lights. */
  macInset?: boolean;
  /** The app name row on top. Off in the hover peek, which floats below the title bar. */
  showBrand?: boolean;
}

function songMeta(s: Song) {
  return [s.artist, `Key ${s.key}`, s.capo ? `Capo ${s.capo}` : ''].filter(Boolean).join(' · ');
}

const overline = 'text-xs font-semibold tracking-wider text-fg-muted uppercase';

/** The song list: shown beside the song on wide windows, in a drawer on narrow ones. */
export function SongLibrary({ songs, currentId, onSelect, onCreate, onDelete, searchRef, macInset, showBrand = true }: Props) {
  const [query, setQuery] = useState('');
  const [toDelete, setToDelete] = useState<Song | null>(null);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!songs || !q) return songs ?? [];
    return songs.filter((s) => s.title.toLowerCase().includes(q) || s.artist.toLowerCase().includes(q));
  }, [songs, query]);

  return (
    <nav aria-label="Songs" className="flex h-full min-h-0 flex-col bg-chrome">
      {showBrand && (
        // drag surface for moving the window
        <div
          data-tauri-drag-region
          className={cn('flex h-(--titlebar-h) shrink-0 items-center gap-2 px-4 select-none', macInset && 'ps-20')}
        >
          <img src={`${import.meta.env.BASE_URL}icon.svg`} alt="" width={22} height={22} className="size-[22px]" data-tauri-drag-region />
          <span className="text-md font-bold tracking-[-0.01em]" data-tauri-drag-region>
            ChordCraft
          </span>
        </div>
      )}

      <div className={cn('flex flex-col gap-2 px-3 pb-4', showBrand ? 'pt-1' : 'pt-3')}>
        <Tip label="New song" shortcut={SHORTCUTS.newSong}>
          <Button
            variant="primary"
            icon="start"
            block
            onClick={onCreate}
            aria-keyshortcuts={ariaShortcut(SHORTCUTS.newSong)}
          >
            <Plus size={16} aria-hidden /> New song
          </Button>
        </Tip>
        <div className={cn(inputShellClass, 'ps-2.5 pe-1')}>
          <Search size={15} aria-hidden />
          <Input
            ref={searchRef}
            id="song-search"
            type="search"
            placeholder="Search songs"
            value={query}
            onValueChange={setQuery}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && query) {
                e.preventDefault();
                setQuery('');
              }
            }}
            aria-label="Search songs"
            aria-keyshortcuts={ariaShortcut(SHORTCUTS.search)}
            autoComplete="off"
            className="min-w-0 flex-1 bg-transparent text-md text-fg outline-none placeholder:text-fg-subtle pointer-coarse:text-base [&::-webkit-search-cancel-button]:hidden"
          />
          {query ? (
            <IconButton label="Clear search" size="sm" onClick={() => setQuery('')}>
              <X size={14} aria-hidden />
            </IconButton>
          ) : (
            <Kbd className="me-1" aria-hidden>
              {shortcutLabel(SHORTCUTS.search)}
            </Kbd>
          )}
        </div>
      </div>

      <div className={cn('flex items-center justify-between px-5 pb-1', overline)}>
        <span>Songs</span>
        {songs && songs.length > 0 && <span className="tracking-normal tabular-nums">{songs.length}</span>}
      </div>

      <Scroll className="flex-1">
        <ul className="flex flex-col gap-px px-2 pb-3">
          {shown.map((s) => {
            const active = s.id === currentId;
            return (
              <li
                key={s.id}
                className={cn(
                  'group flex items-center rounded-md transition-colors duration-100 ease-out',
                  active ? 'bg-selected' : 'hover:bg-hover',
                )}
              >
                <button
                  type="button"
                  className="min-w-0 flex-1 rounded-md bg-transparent py-[7px] ps-3 pe-1 text-start"
                  onClick={() => onSelect(s.id)}
                  aria-current={active ? 'true' : undefined}
                >
                  <span className="block truncate text-md leading-[1.35] font-semibold">{s.title}</span>
                  <span className="block truncate text-xs text-fg-muted">{songMeta(s)}</span>
                </button>
                <IconButton
                  label={`Delete ${s.title}`}
                  tooltip="Delete song"
                  size="sm"
                  tone="danger"
                  onClick={() => setToDelete(s)}
                  className={cn(
                    'me-1 group-focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100',
                    active ? 'opacity-100' : 'opacity-0',
                  )}
                >
                  <Trash2 size={15} aria-hidden />
                </IconButton>
              </li>
            );
          })}
        </ul>

        {songs && songs.length > 0 && shown.length === 0 && (
          <div className="flex flex-col items-start gap-2 px-5 pt-1 pb-4 text-sm text-fg-muted">
            <p className="font-semibold wrap-anywhere text-fg">No songs match “{query}”</p>
            <Button size="sm" onClick={() => setQuery('')}>
              Clear search
            </Button>
          </div>
        )}
        {songs && songs.length === 0 && (
          <div className="flex flex-col items-start gap-2 px-5 pt-1 pb-4 text-sm text-pretty text-fg-muted">
            <p className="font-semibold text-fg">No songs yet</p>
            <p>Each song keeps its lyrics, chords, key and capo together.</p>
          </div>
        )}
      </Scroll>

      <AlertDialog.Root open={toDelete !== null} onOpenChange={(open) => !open && setToDelete(null)}>
        <AlertDialog.Portal>
          <AlertDialog.Backdrop className={backdropClass} />
          <AlertDialog.Popup className={dialogClass}>
            <AlertDialog.Title className={dialogTitleClass}>Delete “{toDelete?.title}”?</AlertDialog.Title>
            <AlertDialog.Description className={dialogTextClass}>
              The song is removed from this device and can’t be brought back. Save it as a .chordcraft file first if you
              want a backup.
            </AlertDialog.Description>
            <div className={dialogActionsClass}>
              <AlertDialog.Close className={buttonClass({ variant: 'ghost' })}>Cancel</AlertDialog.Close>
              <Button
                variant="danger-solid"
                onClick={() => {
                  if (toDelete) onDelete(toDelete);
                  setToDelete(null);
                }}
              >
                Delete song
              </Button>
            </div>
          </AlertDialog.Popup>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </nav>
  );
}
