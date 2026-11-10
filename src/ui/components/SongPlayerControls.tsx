import { NumberField } from '@base-ui/react/number-field';
import { Popover } from '@base-ui/react/popover';
import { Radio } from '@base-ui/react/radio';
import { RadioGroup } from '@base-ui/react/radio-group';
import { Minus, Play, Plus, Square } from 'lucide-react';
import { STRUM_PATTERNS, strumPattern } from '../../core/strum';
import { updateSettings } from '../../storage/settings';
import type { SongPlayer } from '../hooks/useSongPlayer';
import { Button } from './ui/Button';
import { buttonClass, cn, fieldLabelClass, iconButtonClass, inputClass, popupClass, positionerClass } from './ui/recipes';
import { LiveStrum, StrumArrows } from './StrumPatternView';
import { Segmented } from './ui/Segmented';
import { Tip } from './ui/Tip';

export const TEMPO_MIN = 40;
export const TEMPO_MAX = 220;

const BEAT_ITEMS = [
  { value: '2', label: '2' },
  { value: '4', label: '4' },
  { value: '8', label: '8' },
];

interface Props {
  player: SongPlayer;
  tempo: number;
  beatsPerChord: number;
  /** Strum pattern id. */
  strum: string;
}

/** Play the whole song, and set how fast it goes. */
export function SongPlayerControls({ player, tempo, beatsPerChord, strum }: Props) {
  const { playing, canPlay, play, stop } = player;
  const pattern = strumPattern(strum);
  return (
    <div className="flex shrink-0 items-center gap-0.5">
      {playing ? (
        <>
          <Button variant="ghost" icon="start" onClick={stop}>
            <Square size={13} aria-hidden className="fill-current" /> Stop
          </Button>
          {player.chord !== null && <LiveStrum pattern={pattern} slot={player.slot} />}
        </>
      ) : (
        <Button variant="ghost" icon="start" disabled={!canPlay} onClick={() => play(0)}>
          <Play size={14} aria-hidden className="fill-current" /> Play song
        </Button>
      )}

      <Popover.Root>
        <Tip label="Speed and strumming">
          <Popover.Trigger className={cn(buttonClass({ variant: 'ghost' }), 'px-2 font-normal text-fg-muted tabular-nums')}>
            {tempo} BPM
          </Popover.Trigger>
        </Tip>
        <Popover.Portal>
          <Popover.Positioner className={positionerClass} sideOffset={6} collisionPadding={12}>
            <Popover.Popup className={cn(popupClass, 'flex max-h-(--available-height) w-72 flex-col gap-4 overflow-y-auto p-4')}>
              <Popover.Title className="sr-only">Speed and strumming</Popover.Title>
              <NumberField.Root
                value={tempo}
                min={TEMPO_MIN}
                max={TEMPO_MAX}
                step={5}
                onValueChange={(n) => n !== null && void updateSettings({ playTempo: n })}
                className="flex flex-col gap-1.5"
              >
                <span className={fieldLabelClass} id="tempo-label">
                  Speed (beats per minute)
                </span>
                <NumberField.Group className="flex items-center gap-1">
                  <NumberField.Decrement aria-label="Slower" className={iconButtonClass()}>
                    <Minus size={15} aria-hidden />
                  </NumberField.Decrement>
                  <NumberField.Input
                    aria-labelledby="tempo-label"
                    className={cn(inputClass(), 'min-w-0 flex-1 text-center tabular-nums')}
                  />
                  <NumberField.Increment aria-label="Faster" className={iconButtonClass()}>
                    <Plus size={15} aria-hidden />
                  </NumberField.Increment>
                </NumberField.Group>
              </NumberField.Root>

              <div className="flex flex-col gap-1">
                <span className={fieldLabelClass} id="strum-label">
                  Strumming
                </span>
                <RadioGroup
                  aria-labelledby="strum-label"
                  value={pattern.id}
                  onValueChange={(v) => void updateSettings({ strumPattern: v as string })}
                  className="flex flex-col"
                >
                  {STRUM_PATTERNS.map((p) => (
                    <label
                      key={p.id}
                      className="-mx-1.5 flex min-h-8 cursor-default items-center gap-2.5 rounded-sm px-1.5 text-sm hover:bg-hover"
                    >
                      <Radio.Root
                        value={p.id}
                        className={cn(
                          'grid size-4 shrink-0 place-items-center rounded-full border border-line-strong bg-surface',
                          'transition-colors duration-100 ease-out data-checked:border-accent-fg data-checked:bg-accent-fg',
                        )}
                      >
                        <Radio.Indicator className="size-1.5 rounded-full bg-surface" />
                      </Radio.Root>
                      <span className="flex-1">{p.name}</span>
                      <StrumArrows pattern={p} />
                    </label>
                  ))}
                </RadioGroup>
                <p className="text-xs text-pretty text-fg-muted">
                  Each arrow is half a beat: count “1 & 2 & 3 & 4 &”. A dot means let it ring.
                </p>
              </div>

              <div className="flex flex-col gap-1.5">
                <span className={fieldLabelClass}>Beats per chord</span>
                <Segmented
                  label="Beats per chord"
                  value={String(beatsPerChord)}
                  items={BEAT_ITEMS}
                  onValueChange={(v) => void updateSettings({ beatsPerChord: Number(v) })}
                  className="self-start"
                />
                <p className="text-xs text-pretty text-fg-muted">
                  Chord sheets don’t store timing, so every chord gets the same length. 4 beats is one bar.
                </p>
              </div>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}
