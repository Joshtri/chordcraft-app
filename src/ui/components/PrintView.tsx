import type { Song } from '../../core/song';
import { SongChords } from './SongChords';
import { SongSheet } from './SongSheet';

/** Hidden on screen; the only thing shown when printing or saving as PDF. */
export function PrintView({ song, showDiagrams, leftHanded }: { song: Song; showDiagrams: boolean; leftHanded: boolean }) {
  const meta = [song.artist, `Key ${song.key}`, song.capo ? `Capo ${song.capo}` : ''].filter(Boolean).join(' · ');
  return (
    <article className="hidden print:block" aria-hidden>
      <h1 className="text-[20pt] font-bold">{song.title}</h1>
      <p className="mt-[2pt] mb-[12pt] text-fg-muted">{meta}</p>
      {showDiagrams && <SongChords source={song.source} leftHanded={leftHanded} forPrint />}
      <SongSheet source={song.source} fontSize={13} interactive={false} />
    </article>
  );
}
