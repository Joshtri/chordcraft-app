import { Dialog } from '@base-ui/react/dialog';
import { Drawer } from '@base-ui/react/drawer';
import { NumberField } from '@base-ui/react/number-field';
import { Toast } from '@base-ui/react/toast';
import { Toolbar } from '@base-ui/react/toolbar';
import { useLiveQuery } from 'dexie-react-hooks';
import { AArrowDown, AArrowUp, ClipboardPaste, FilePlus2, Guitar, PanelLeft } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { AuthGate } from '../auth/AuthGate';
import { VerifyEmailBanner } from '../auth/VerifyEmailBanner';
import { transposeKey } from '../core/notes';
import { sectionLabelFor } from '../core/section';
import { chordSequence, removeChordAt, replaceChordAt, transposeSource } from '../core/sheet';
import type { Song } from '../core/song';
import { db } from '../storage/db';
import { updateSettings } from '../storage/settings';
import { addSongs, deleteSong, ensureFirstRunSong } from '../storage/songs';
import { AddSectionMenu } from './components/AddSectionMenu';
import { ChordPopover, type ChordTarget } from './components/ChordPopover';
import { FileMenu, type FileAction } from './components/FileMenu';
import { PasteDialog, pasteDialog, type PasteTarget } from './components/PasteDialog';
import { PrintView } from './components/PrintView';
import { SettingsMenu } from './components/SettingsMenu';
import { SongChords } from './components/SongChords';
import { SongHeader } from './components/SongHeader';
import { SongLibrary } from './components/SongLibrary';
import { SongPlayerControls } from './components/SongPlayerControls';
import { SongSheet } from './components/SongSheet';
import { SourceEditor, type SourceEditorHandle } from './components/SourceEditor';
import { SplitDivider } from './components/SplitDivider';
import { TabEditorDialog, type TabEditorTarget } from './components/TabEditorDialog';
import { Toaster } from './components/Toaster';
import { Button } from './components/ui/Button';
import { buttonClass, cn, iconButtonClass } from './components/ui/recipes';
import { Scroll } from './components/ui/Scroll';
import { Segmented } from './components/ui/Segmented';
import { Tip, TipProvider } from './components/ui/Tip';
import { useWindowTitle, WindowControls, windowChrome } from './components/WindowControls';
import {
  copyToClipboard,
  openSongFile,
  printSheet,
  saveLibrary,
  saveSongAs,
  toChordPro,
  toPlainText,
} from './fileActions';
import { useHoverPeek } from './hooks/useHoverPeek';
import { useMediaQuery, useSettings, useThemeAttribute } from './hooks/useSettings';
import { useSongDraft } from './hooks/useSongDraft';
import { useSongPlayer } from './hooks/useSongPlayer';
import { ariaShortcut, SHORTCUTS, useShortcuts } from './shortcuts';
import { notify, notifyError, toastManager } from './toast';

type View = 'edit' | 'sheet';

const VIEWS: { value: View; label: string }[] = [
  { value: 'edit', label: 'Song text' },
  { value: 'sheet', label: 'Chord sheet' },
];

const PASTE_TRIGGER_ID = 'paste-trigger';
const FONT_MIN = 12;
const FONT_MAX = 28;

export function App() {
  return (
    <Toast.Provider toastManager={toastManager}>
      <TipProvider>
        <AuthGate>
          <Workspace />
        </AuthGate>
      </TipProvider>
      <Toaster />
    </Toast.Provider>
  );
}

const paneHead = 'flex min-h-11 items-center gap-3 border-b border-line py-1.5 ps-4 pe-2 md:pe-3';
const paneTitle = 'text-sm font-semibold whitespace-nowrap';
const paneHint = 'min-w-0 truncate text-xs text-fg-muted max-md:hidden';

function Workspace() {
  const settings = useSettings();
  useThemeAttribute(settings.theme);

  const songs = useLiveQuery(() => db.songs.orderBy('updatedAt').reverse().toArray(), []);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [view, setView] = useState<View>('sheet');
  const [split, setSplit] = useState(settings.splitRatio);
  const editorRef = useRef<SourceEditorHandle>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const { song, update, status, flush, discard } = useSongDraft(currentId);
  const player = useSongPlayer({
    songId: song?.id,
    source: song?.source ?? '',
    capo: song?.capo ?? 0,
    tempo: settings.playTempo,
    beatsPerChord: settings.beatsPerChord,
    strum: settings.strumPattern,
  });
  const sequence = useMemo(() => chordSequence(song?.source ?? ''), [song?.source]);
  const playingChord = player.chord !== null ? (sequence[player.chord]?.name ?? null) : null;
  const { items: playable, play: playItemsFrom } = player;
  // the tab being written or edited; `start` is where an existing tab sits in the source
  const [tabEditor, setTabEditor] = useState<(TabEditorTarget & { start?: number }) | null>(null);
  const editTab = useCallback(
    (tab: number) => {
      const item = playable.find((it) => it.kind === 'tab' && it.ordinal === tab);
      if (item?.kind === 'tab') setTabEditor({ mode: 'edit', lines: item.tab.lines, start: item.start });
    },
    [playable],
  );
  const saveTab = (lines: string[]) => {
    const text = lines.join('\n');
    if (tabEditor?.mode !== 'edit' || tabEditor.start === undefined) {
      if (view !== 'edit') setView('edit'); // narrow windows: show where it went
      requestAnimationFrame(() => editorRef.current?.insertBlock(text));
      return;
    }
    const old = tabEditor.lines.join('\n');
    const at = tabEditor.start;
    if (song && song.source.slice(at, at + old.length) === old) {
      update({ source: song.source.slice(0, at) + text + song.source.slice(at + old.length) });
    } else {
      notifyError('Unable to save the tab', 'The song changed while you were editing. Open the tab again.');
    }
  };

  const playTab = useCallback(
    (tab: number) => {
      const i = playable.findIndex((it) => it.kind === 'tab' && it.ordinal === tab);
      if (i >= 0) playItemsFrom(i, 1);
    },
    [playable, playItemsFrom],
  );

  // Narrow windows show the song list as a drawer over the page.
  const narrow = useMediaQuery('(width < 820px)');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const sidebarInline = !narrow && !settings.sidebarCollapsed;
  const sidebarVisible = narrow ? drawerOpen : sidebarInline;
  const focusSearchSoon = useRef(false);
  // collapsed on a wide window: hovering the toggle floats the list in; clicking keeps it open
  const peek = useHoverPeek(!narrow && settings.sidebarCollapsed);

  // the inline sidebar mounts in the same commit, so search can take focus here
  useEffect(() => {
    if (sidebarInline && focusSearchSoon.current) {
      focusSearchSoon.current = false;
      searchRef.current?.select();
    }
  }, [sidebarInline]);

  useWindowTitle(song ? `${song.title} – ChordCraft` : 'ChordCraft');

  useEffect(() => {
    void ensureFirstRunSong();
  }, []);

  useEffect(() => setSplit(settings.splitRatio), [settings.splitRatio]);
  useEffect(() => {
    if (!narrow) setDrawerOpen(false);
  }, [narrow]);

  // keep a valid song selected: last opened, else the most recent
  useEffect(() => {
    if (!songs) return;
    if (currentId && songs.some((s) => s.id === currentId)) return;
    const last = settings.lastSongId && songs.find((s) => s.id === settings.lastSongId);
    setCurrentId(last ? last.id : (songs[0]?.id ?? null));
  }, [songs, currentId, settings.lastSongId]);

  const closePeek = peek.close;
  const toggleSidebar = useCallback(() => {
    closePeek();
    if (narrow) setDrawerOpen((o) => !o);
    else void updateSettings({ sidebarCollapsed: !settings.sidebarCollapsed });
  }, [narrow, settings.sidebarCollapsed, closePeek]);

  const selectSong = useCallback((id: string) => {
    setCurrentId(id);
    setDrawerOpen(false);
    void updateSettings({ lastSongId: id });
  }, []);

  const createSongs = useCallback(
    async (data: Parameters<typeof addSongs>[0]) => {
      await flush();
      const created = await addSongs(data);
      if (created[0]) selectSong(created[0].id);
      return created;
    },
    [flush, selectSong],
  );

  const newSong = async () => {
    await createSongs([{}]);
    requestAnimationFrame(() => document.getElementById('song-title')?.focus());
  };

  const removeSong = useCallback(
    async (s: Song) => {
      if (s.id === currentId) discard();
      await deleteSong(s.id);
      notify(`Deleted “${s.title}”`);
    },
    [currentId, discard],
  );

  const setSource = useCallback((source: string) => update({ source }), [update]);

  const transpose = (semis: number) => {
    if (!song) return;
    update({ source: transposeSource(song.source, semis), key: transposeKey(song.key, semis) });
  };

  const replaceChord = (t: ChordTarget, name: string) => {
    if (song && song.source.slice(t.start, t.end) === t.name) update({ source: replaceChordAt(song.source, t, name) });
  };

  const removeChord = (t: ChordTarget) => {
    if (song && song.source.slice(t.start, t.end) === t.name) update({ source: removeChordAt(song.source, t) });
  };

  const playFrom = (t: ChordTarget) => {
    const from = playable.findIndex((it) => it.kind === 'chord' && it.chord.start === t.start);
    if (from >= 0) playItemsFrom(from);
  };

  const importPasted = async (source: string, target: PasteTarget) => {
    if (target === 'new' || !song) {
      await createSongs([{ source }]);
      notify('New song created', 'Give it a title at the top.');
    } else if (target === 'replace') {
      update({ source });
      notify('Song text replaced');
    } else {
      update({ source: song.source.trim() ? `${song.source.trimEnd()}\n\n${source}` : source });
      notify('Added to the end of the song');
    }
    setView('sheet');
  };

  const runFileAction = async (action: FileAction) => {
    try {
      switch (action) {
        case 'open': {
          const opened = await openSongFile();
          if (!opened) return;
          if (opened.songs.length === 0) return notify('No songs in that file', 'Pick a .chordcraft, .cho or .txt file.');
          await createSongs(opened.songs);
          notify(
            opened.songs.length === 1 ? `Opened “${opened.songs[0].title}”` : `Added ${opened.songs.length} songs`,
            `From ${opened.name}`,
          );
          return;
        }
        case 'export-library': {
          await flush();
          const all = await db.songs.orderBy('title').toArray();
          if (await saveLibrary(all)) notify(`Saved ${all.length} songs`);
          return;
        }
        case 'print':
          await flush();
          await printSheet();
          return;
      }
      if (!song) return;
      switch (action) {
        case 'export-project':
          if (await saveSongAs(song, 'project')) notify('Saved as a ChordCraft project');
          return;
        case 'export-chordpro':
          if (await saveSongAs(song, 'chordpro')) notify('Saved as ChordPro');
          return;
        case 'export-text':
          if (await saveSongAs(song, 'text')) notify('Saved as plain text');
          return;
        case 'copy-chordpro':
          return (await copyToClipboard(toChordPro(song)))
            ? notify('ChordPro copied')
            : notifyError('Unable to copy', 'Your system blocked the clipboard. Use File › Save this song as instead.');
        case 'copy-text':
          return (await copyToClipboard(toPlainText(song)))
            ? notify('Chords and lyrics copied')
            : notifyError('Unable to copy', 'Your system blocked the clipboard. Use File › Save this song as instead.');
      }
    } catch (err) {
      notifyError('Unable to finish that', `${err instanceof Error ? err.message : String(err)} Try again.`);
    }
  };

  useShortcuts({
    newSong: () => void newSong(),
    open: () => void runFileAction('open'),
    save: () => void flush().then(() => notify('Saved', 'ChordCraft saves as you type.')),
    saveProject: () => void runFileAction('export-project'),
    print: () => void runFileAction('print'),
    paste: () => pasteDialog.open(PASTE_TRIGGER_ID),
    sidebar: toggleSidebar,
    search: () => {
      if (sidebarVisible) return searchRef.current?.select();
      focusSearchSoon.current = true;
      toggleSidebar();
    },
  });

  const fontSize = settings.fontSize;
  const sidebarLabel = sidebarVisible ? 'Hide song list' : peek.open ? 'Keep song list open' : 'Show song list';

  const library = (showBrand = true) => (
    <SongLibrary
      songs={songs}
      currentId={currentId}
      onSelect={selectSong}
      onCreate={() => void newSong()}
      onDelete={(s) => void removeSong(s)}
      searchRef={searchRef}
      macInset={windowChrome === 'mac'}
      showBrand={showBrand}
    />
  );

  return (
    <>
      <div className="flex h-full bg-chrome has-[[data-dragging]]:cursor-col-resize has-[[data-dragging]]:select-none print:hidden">
        {sidebarInline && <aside className="w-(--sidebar-w) shrink-0">{library()}</aside>}

        {!narrow && settings.sidebarCollapsed && (
          // Hover peek. Stays mounted while collapsed so a delete confirmation
          // opened from it survives the panel closing.
          <div
            {...peek.panelProps}
            data-open={peek.open || undefined}
            inert={!peek.open}
            className={cn(
              'fixed start-2 top-(--titlebar-h) bottom-2 z-30 w-(--sidebar-w) overflow-hidden',
              'rounded-lg border border-transparent bg-chrome shadow-popup',
              'invisible opacity-0 transition-[opacity,visibility,translate] duration-150 ease-out-strong',
              'data-open:visible data-open:opacity-100',
              'motion-safe:-translate-x-2 motion-safe:data-open:translate-x-0',
            )}
          >
            {library(false)}
          </div>
        )}

        {narrow && (
          <Drawer.Root open={drawerOpen} onOpenChange={setDrawerOpen} swipeDirection="left">
            <Drawer.Portal>
              <Drawer.Backdrop
                className={cn(
                  'fixed inset-0 z-40 bg-scrim transition-opacity duration-200 ease-out-strong',
                  'data-starting-style:opacity-0 data-ending-style:opacity-0 data-ending-style:duration-150',
                )}
              />
              <Drawer.Popup
                initialFocus={() => {
                  if (!focusSearchSoon.current) return true;
                  focusSearchSoon.current = false;
                  return searchRef.current;
                }}
                className={cn(
                  'fixed inset-y-0 start-0 z-41 w-[min(300px,86%)] overscroll-contain shadow-popup outline-none',
                  'translate-x-[var(--drawer-swipe-movement-x,0px)] data-swiping:duration-0',
                  'transition-opacity duration-200 ease-out-strong data-ending-style:duration-150',
                  'data-starting-style:opacity-0 data-ending-style:opacity-0',
                  // slide only when motion is allowed; a plain fade otherwise
                  'motion-safe:transition-[opacity,translate] motion-safe:data-starting-style:-translate-x-full motion-safe:data-ending-style:-translate-x-full',
                )}
              >
                <Drawer.Title className="sr-only">Song list</Drawer.Title>
                {library()}
              </Drawer.Popup>
            </Drawer.Portal>
          </Drawer.Root>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          {/* title bar: drag surface for moving the window */}
          <header
            data-tauri-drag-region
            className={cn(
              'flex h-(--titlebar-h) shrink-0 items-center ps-2 select-none',
              windowChrome === 'mac' && !sidebarInline && 'ps-20',
              windowChrome !== 'custom' && 'pe-2',
            )}
          >
            <Toolbar.Root aria-label="Song tools" data-tauri-drag-region className="flex min-w-0 flex-1 items-center gap-1 self-stretch">
              <Tip label={sidebarLabel} shortcut={SHORTCUTS.sidebar} side="right">
                <Toolbar.Button
                  {...peek.triggerProps}
                  aria-label={sidebarLabel}
                  aria-expanded={sidebarVisible}
                  aria-keyshortcuts={ariaShortcut(SHORTCUTS.sidebar)}
                  onClick={toggleSidebar}
                  className={iconButtonClass()}
                >
                  <PanelLeft size={17} aria-hidden />
                </Toolbar.Button>
              </Tip>
              <div className="flex-1 self-stretch" data-tauri-drag-region />
              <Tip label="Paste chords from a chord site" shortcut={SHORTCUTS.paste}>
                <Toolbar.Button
                  id={PASTE_TRIGGER_ID}
                  render={<Dialog.Trigger handle={pasteDialog} />}
                  aria-keyshortcuts={ariaShortcut(SHORTCUTS.paste)}
                  className={buttonClass({ variant: 'ghost', icon: 'start' })}
                >
                  <ClipboardPaste size={16} aria-hidden /> Paste chords
                </Toolbar.Button>
              </Tip>
              <FileMenu hasSong={!!song} onAction={(a) => void runFileAction(a)} />
              <SettingsMenu settings={settings} />
            </Toolbar.Root>
            <WindowControls />
          </header>

          <VerifyEmailBanner className={cn('me-2 mb-2', !sidebarInline && 'ms-2')} />

          <main
            className={cn(
              'me-2 mb-2 flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden',
              'rounded-lg border border-transparent bg-surface shadow-panel',
              !sidebarInline && 'ms-2',
            )}
          >
            {song ? (
              <>
                <SongHeader song={song} status={status} onChange={update} onTranspose={transpose} />

                <Segmented
                  label="Show"
                  value={view}
                  items={VIEWS}
                  onValueChange={setView}
                  className="mx-4 mb-3 self-start md:mx-6 lg:hidden"
                />

                <div
                  className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] border-t border-line lg:grid-cols-(--split-cols)"
                  style={{ '--split-cols': `minmax(0, ${split}fr) auto minmax(0, ${1 - split}fr)` } as CSSProperties}
                >
                  <section
                    aria-labelledby="pane-edit-title"
                    className={cn('group/edit flex min-h-0 min-w-0 flex-col', view !== 'edit' && 'max-lg:hidden')}
                  >
                    {/* the editor has no outline of its own; mark its pane while typing */}
                    <div
                      className={cn(
                        paneHead,
                        'md:ps-6 transition-shadow duration-100 ease-out group-has-[.cm-focused]/edit:shadow-[inset_0_-2px_0_var(--color-focus)]',
                      )}
                    >
                      <h2 className={paneTitle} id="pane-edit-title">
                        Song text
                      </h2>
                      <span className={paneHint}>
                        Chords go in brackets: <code>[Am]</code>
                      </span>
                      <div className="ms-auto flex shrink-0 gap-1.5">
                        <Button size="sm" icon="start" onClick={() => setTabEditor({ mode: 'new' })}>
                          <Guitar size={15} aria-hidden /> Add tab
                        </Button>
                        <AddSectionMenu onPick={(type) => editorRef.current?.insertSection(sectionLabelFor(type, song.source))} />
                      </div>
                    </div>
                    <SourceEditor key={song.id} ref={editorRef} value={song.source} onChange={setSource} />
                  </section>

                  <SplitDivider
                    ratio={split}
                    onChange={setSplit}
                    onCommit={(r) => void updateSettings({ splitRatio: r })}
                    className="max-lg:hidden"
                  />

                  <section
                    aria-labelledby="pane-sheet-title"
                    className={cn('flex min-h-0 min-w-0 flex-col', view !== 'sheet' && 'max-lg:hidden')}
                  >
                    <div className={cn(paneHead, 'md:ps-5')}>
                      <h2 className={paneTitle} id="pane-sheet-title">
                        Chord sheet
                      </h2>
                      <span className={paneHint}>Click a chord to see or fix it</span>
                      <div className="ms-auto">
                        <SongPlayerControls
                          player={player}
                          tempo={settings.playTempo}
                          beatsPerChord={settings.beatsPerChord}
                          strum={settings.strumPattern}
                        />
                      </div>
                      <NumberField.Root
                        value={fontSize}
                        min={FONT_MIN}
                        max={FONT_MAX}
                        onValueChange={(n) => n !== null && void updateSettings({ fontSize: n })}
                        className="shrink-0"
                      >
                        <NumberField.Group className="flex items-center gap-0.5">
                          <Tip label="Smaller text">
                            <NumberField.Decrement aria-label="Smaller text" className={iconButtonClass()}>
                              <AArrowDown size={17} aria-hidden />
                            </NumberField.Decrement>
                          </Tip>
                          <NumberField.Input
                            aria-label="Chord sheet text size"
                            className="w-7 rounded-xs bg-transparent text-center text-xs text-fg-muted tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-focus"
                          />
                          <Tip label="Larger text">
                            <NumberField.Increment aria-label="Larger text" className={iconButtonClass()}>
                              <AArrowUp size={17} aria-hidden />
                            </NumberField.Increment>
                          </Tip>
                        </NumberField.Group>
                      </NumberField.Root>
                    </div>
                    <Scroll axis="both" className="flex-1">
                      {settings.showDiagrams && (
                        <SongChords
                          source={song.source}
                          leftHanded={settings.leftHanded}
                          capo={song.capo}
                          activeName={playingChord}
                        />
                      )}
                      <SongSheet
                        source={song.source}
                        fontSize={fontSize}
                        activeChord={player.chord}
                        activeTab={player.tab}
                        tabCursor={player.tabCursor}
                        onPlayTab={playTab}
                        onEditTab={editTab}
                      />
                    </Scroll>
                  </section>
                </div>

                <ChordPopover
                  leftHanded={settings.leftHanded}
                  capo={song.capo}
                  onPlayFrom={playFrom}
                  onReplace={replaceChord}
                  onRemove={removeChord}
                />
              </>
            ) : (
              <div className="m-auto flex max-w-[40ch] flex-col items-center gap-2 p-6 text-center">
                {songs === undefined ? (
                  <p className="text-fg-muted">Loading songs…</p>
                ) : (
                  <>
                    <FilePlus2 size={28} className="mb-1 text-fg-subtle" aria-hidden />
                    <h1 className="text-lg font-semibold">No song open</h1>
                    <p className="text-balance text-fg-muted">Start a new song, or paste one from a chord site.</p>
                    <div className="mt-3 flex flex-wrap justify-center gap-3">
                      <Button variant="primary" onClick={() => void newSong()}>
                        New song
                      </Button>
                      <Dialog.Trigger handle={pasteDialog} className={buttonClass()}>
                        Paste chords
                      </Dialog.Trigger>
                    </div>
                  </>
                )}
              </div>
            )}
          </main>
        </div>
      </div>

      <TabEditorDialog
        target={tabEditor}
        onClose={() => setTabEditor(null)}
        onSave={saveTab}
        tempo={settings.playTempo}
        capo={song?.capo ?? 0}
      />
      <PasteDialog hasSong={!!song} onImport={(src, t) => void importPasted(src, t)} />
      {song && <PrintView song={song} showDiagrams={settings.showDiagrams} leftHanded={settings.leftHanded} />}
    </>
  );
}
