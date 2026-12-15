/**
 * Sonidos sintetizados con Web Audio (sin archivos): un toque breve al apoyar cartas y un arpegio
 * al ganar. Apagados por defecto. El contexto de audio se crea recién con el primer sonido, que
 * siempre ocurre en respuesta a un gesto del jugador (requisito de iOS).
 *
 * Volumen: cada nota va a un control de volumen general (la barra de Opciones) y de ahí a un
 * compresor, que deja subir mucho el nivel sin que suene saturado en el parlante del iPhone.
 */
export interface Sounds {
  setEnabled(enabled: boolean): void;
  /** Volumen general, de 0 a 1. */
  setVolume(volume: number): void;
  place(): void;
  win(): void;
  /** Salida compartida (volumen + compresor) para otros sonidos, como el ambiente. */
  output(): { readonly context: AudioContext; readonly node: AudioNode } | null;
}

/** Pentatónica en La: notas que suenan bien en cualquier orden. */
const PLACE_NOTES = [440, 494, 554, 659, 740];
const WIN_NOTES = [440, 554, 659, 880, 1109];

/**
 * iOS silencia el audio web con el interruptor de silencio salvo que la página pida la sesión
 * "playback" (Safari 16.4+). Solo se pide si el jugador activó algún sonido.
 */
export function preferPlaybackSession(): void {
  // `audioSession` todavía no está en los tipos del DOM de TypeScript: se lee como opcional.
  const nav = navigator as Navigator & { audioSession?: { type: string } };
  if (nav.audioSession) nav.audioSession.type = 'playback';
}

export function createSounds(): Sounds {
  let enabled = false;
  let volume = 0.8;
  let context: AudioContext | null = null;
  let master: GainNode | null = null;
  let turn = 0;

  function ensureContext(): { context: AudioContext; master: GainNode } | null {
    if (!context || !master) {
      try {
        context = new AudioContext();
      } catch {
        return null; // sin Web Audio: silencio
      }
      const compressor = context.createDynamicsCompressor();
      compressor.threshold.value = -18;
      compressor.knee.value = 12;
      compressor.ratio.value = 6;
      compressor.attack.value = 0.003;
      compressor.release.value = 0.2;
      master = context.createGain();
      master.gain.value = volume;
      master.connect(compressor).connect(context.destination);
    }
    if (context.state === 'suspended') void context.resume();
    return { context, master };
  }

  /** Nota de campanita: fundamental más una octava suave, ataque corto y caída exponencial. */
  function tone(frequency: number, delay: number, length: number, gain: number): void {
    const audio = enabled ? ensureContext() : null;
    if (!audio) return;
    const { context: ctx, master: out } = audio;
    const start = ctx.currentTime + delay;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.exponentialRampToValueAtTime(gain, start + 0.008);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + length);
    amp.connect(out);
    for (const [type, mult, level] of [
      ['sine', 1, 1],
      ['triangle', 2, 0.35],
    ] as const) {
      const osc = ctx.createOscillator();
      const partial = ctx.createGain();
      osc.type = type;
      osc.frequency.value = frequency * mult;
      partial.gain.value = level;
      osc.connect(partial).connect(amp);
      osc.start(start);
      osc.stop(start + length + 0.02);
    }
  }

  return {
    setEnabled(value) {
      enabled = value;
      if (value) preferPlaybackSession();
    },
    setVolume(value) {
      volume = Math.min(1, Math.max(0, value));
      if (master && context) master.gain.setTargetAtTime(volume, context.currentTime, 0.02);
    },
    place() {
      const note = PLACE_NOTES[turn++ % PLACE_NOTES.length] ?? 440;
      tone(note, 0, 0.18, 0.55);
    },
    win() {
      WIN_NOTES.forEach((note, i) => {
        tone(note, i * 0.12, 0.8, 0.45);
      });
    },
    output() {
      const audio = ensureContext();
      return audio ? { context: audio.context, node: audio.master } : null;
    },
  };
}
