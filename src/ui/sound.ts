/**
 * Sonidos suaves sintetizados con Web Audio (sin archivos): un toque breve al apoyar cartas y
 * un arpegio al ganar. Apagados por defecto. El contexto de audio se crea recién con el primer
 * sonido, que siempre ocurre en respuesta a un gesto del jugador (requisito de iOS).
 */
export interface Sounds {
  setEnabled(enabled: boolean): void;
  place(): void;
  win(): void;
}

/** Pentatónica en La: notas que suenan bien en cualquier orden. */
const PLACE_NOTES = [440, 494, 554, 659, 740];
const WIN_NOTES = [440, 554, 659, 880, 1109];

export function createSounds(): Sounds {
  let enabled = false;
  let context: AudioContext | null = null;
  let turn = 0;

  function audio(): AudioContext | null {
    if (!enabled) return null;
    if (!context) {
      try {
        context = new AudioContext();
      } catch {
        enabled = false; // sin Web Audio: se queda en silencio
        return null;
      }
    }
    if (context.state === 'suspended') void context.resume();
    return context;
  }

  /** Nota con ataque corto y caída exponencial (parecido a una campanita). */
  function tone(ctx: AudioContext, frequency: number, start: number, length: number, gain: number) {
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = frequency;
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.exponentialRampToValueAtTime(gain, start + 0.01);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + length);
    osc.connect(amp).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + length + 0.02);
  }

  return {
    setEnabled(value) {
      enabled = value;
    },
    place() {
      const ctx = audio();
      if (!ctx) return;
      const note = PLACE_NOTES[turn++ % PLACE_NOTES.length] ?? 440;
      tone(ctx, note, ctx.currentTime, 0.12, 0.05);
    },
    win() {
      const ctx = audio();
      if (!ctx) return;
      WIN_NOTES.forEach((note, i) => {
        tone(ctx, note, ctx.currentTime + i * 0.12, 0.6, 0.06);
      });
    },
  };
}
