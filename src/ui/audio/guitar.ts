/**
 * A small plucked-string synth (Karplus–Strong) for hearing chord shapes.
 * Each note is rendered once into a buffer and reused, so playback is cheap
 * and needs no sound files.
 */

/** strum = down-strum (low to high), up = up-strum (high to low), arpeggio = one note at a time. */
export type PlayStyle = 'strum' | 'up' | 'arpeggio';

/** How long a note rings before it is cut, in seconds. */
const SUSTAIN = 3.2;
const FADE = 0.3;
/** Time between strings. Up-strums are lighter and quicker. */
const GAP: Record<PlayStyle, number> = { strum: 0.032, up: 0.022, arpeggio: 0.42 };
/** Strings an up-strum catches: the hand brushes mostly the high ones. */
const UP_STRINGS = 4;
/** Energy kept each time the wave travels the string; lower dies faster. */
const DAMPING = 0.996;

interface Voice {
  source: AudioBufferSourceNode;
  gain: GainNode;
  level: number;
  /** String position counted from the highest string played (0 = top). */
  fromTop: number;
  /** Guitar string (0 = low E) for notes picked from a tab. */
  string?: number;
}

let ctx: AudioContext | null = null;
let output: GainNode | null = null;
const notes = new Map<number, { buffer: AudioBuffer; rate: number }>();
/** Voices a new note may damp: the latest on each string. */
let voices: Voice[] = [];
/** Every voice not yet finished, including ones already told to stop later. */
const sounding = new Set<Voice>();

function audio() {
  if (!ctx || !output) {
    ctx = new AudioContext();
    output = ctx.createGain();
    output.gain.value = 0.8;
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 5200;
    // keeps six strings at once from clipping
    const limiter = ctx.createDynamicsCompressor();
    output.connect(tone).connect(limiter).connect(ctx.destination);
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return { ctx, output };
}

/** The audio clock, in seconds. Strums are scheduled against it. */
export function audioNow(): number {
  return audio().ctx.currentTime;
}

function pluck(context: AudioContext, midi: number) {
  const cached = notes.get(midi);
  if (cached) return cached;

  const sr = context.sampleRate;
  const freq = 440 * 2 ** ((midi - 69) / 12);
  const period = Math.max(2, Math.floor(sr / freq - 0.5));
  // The averaging step adds half a sample of delay; playbackRate fixes the
  // rest so the note is in tune, not just rounded to a whole sample.
  const rate = freq / (sr / (period + 0.5));

  const length = Math.floor(sr * SUSTAIN);
  const buffer = context.createBuffer(1, length, sr);
  const y = buffer.getChannelData(0);

  // excitation: one period of softened noise, with no DC offset
  let smooth = 0;
  let sum = 0;
  for (let i = 0; i < period; i++) {
    smooth += 0.55 * (Math.random() * 2 - 1 - smooth);
    y[i] = smooth;
    sum += smooth;
  }
  const mean = sum / period;
  for (let i = 0; i < period; i++) y[i] -= mean;

  // the string: a delay line with a two-point average, losing a bit each pass
  for (let i = period; i < length; i++) {
    y[i] = DAMPING * 0.5 * (y[i - period] + (y[i - period - 1] ?? 0));
  }

  let peak = 0;
  for (let i = 0; i < length; i++) peak = Math.max(peak, Math.abs(y[i]));
  const fadeStart = length - Math.floor(sr * FADE);
  for (let i = 0; i < length; i++) {
    const fade = i < fadeStart ? 1 : (length - i) / (length - fadeStart);
    y[i] = (y[i] / (peak || 1)) * fade;
  }

  const note = { buffer, rate };
  notes.set(midi, note);
  return note;
}

/** Damps the voices `hit` picks out at `when`, like a hand on the strings. */
function damp(when: number, hit: (v: Voice) => boolean = () => true) {
  voices = voices.filter((v) => {
    if (!hit(v)) return true;
    const { source, gain, level } = v;
    gain.gain.setValueAtTime(level, when);
    gain.gain.linearRampToValueAtTime(0, when + 0.04);
    source.stop(when + 0.05);
    return false;
  });
}

/** Silences whatever is playing or scheduled, right now. */
export function stopChord() {
  if (!ctx) return;
  const t = ctx.currentTime;
  for (const { source, gain } of sounding) {
    gain.gain.cancelScheduledValues(t);
    gain.gain.setValueAtTime(gain.gain.value, t);
    gain.gain.linearRampToValueAtTime(0, t + 0.04);
    try {
      source.stop(t + 0.05);
    } catch {
      // already stopped
    }
  }
  sounding.clear();
  voices = [];
}

export interface StrumOptions {
  style?: PlayStyle;
  /** Audio-clock time to start at (see audioNow). Defaults to right away. */
  when?: number;
  /** 0–1, for accenting some beats over others. */
  level?: number;
}

/**
 * Plays MIDI notes (given low string first). A down-strum or arpeggio damps
 * the previous chord; an up-strum only re-strikes the strings it hits, so the
 * bass keeps ringing.
 */
export function playChord(chord: number[], { style = 'strum', when, level = 1 }: StrumOptions = {}) {
  if (chord.length === 0) return;
  const pitches = style === 'up' ? chord.slice(-UP_STRINGS).reverse() : chord;
  const { ctx: context, output: out } = audio();
  const start = Math.max(when ?? 0, context.currentTime + 0.02);
  damp(start, style === 'up' ? (v) => v.fromTop < UP_STRINGS : undefined);

  const noteLevel = level * (style === 'arpeggio' ? 0.55 : 0.9 / Math.sqrt(pitches.length));
  pitches.forEach((midi, i) => {
    const fromTop = style === 'up' ? i : pitches.length - 1 - i;
    sound(context, out, midi, start + i * GAP[style], { level: noteLevel, fromTop });
  });
}

function sound(context: AudioContext, out: AudioNode, midi: number, at: number, voice: Pick<Voice, 'level' | 'fromTop' | 'string'>) {
  const { buffer, rate } = pluck(context, midi);
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.playbackRate.value = rate;
  const gain = context.createGain();
  gain.gain.value = voice.level;
  source.connect(gain).connect(out);
  const v: Voice = { source, gain, ...voice };
  source.onended = () => {
    gain.disconnect();
    sounding.delete(v);
    voices = voices.filter((x) => x !== v);
  };
  source.start(at);
  voices.push(v);
  sounding.add(v);
}

export interface PickedNote {
  /** 0 = low E … 5 = high e */
  string: number;
  midi: number;
}

/**
 * Picks single notes, as written in a tab. Only the strings being picked are
 * damped; the others keep ringing, as they would on a guitar. A strummed
 * chord still ringing is stopped by the first picked note.
 */
export function playNotes(notes: PickedNote[], { when, level = 1 }: Omit<StrumOptions, 'style'> = {}) {
  if (notes.length === 0) return;
  const { ctx: context, output: out } = audio();
  const start = Math.max(when ?? 0, context.currentTime + 0.02);
  const strings = new Set(notes.map((n) => n.string));
  damp(start, (v) => v.string === undefined || strings.has(v.string));

  const noteLevel = (level * 0.62) / Math.sqrt(notes.length);
  [...notes]
    .sort((a, b) => a.string - b.string)
    .forEach((n, i) => {
      // notes struck together get a tiny spread, like a pick crossing strings
      sound(context, out, n.midi, start + i * 0.012, { level: noteLevel, fromTop: Infinity, string: n.string });
    });
}
