/**
 * Sonido ambiente opcional (v2): bosque de noche sintetizado con Web Audio, sin archivos.
 * - Viento: ruido filtrado (pasabanda grave) con un volumen que sube y baja muy lento.
 * - Grillos: un tono agudo en ráfagas cortas, de a ratos.
 * - De vez en cuando, una nota suelta y lejana de la pentatónica (como una campanita en el aire).
 * Volumen muy bajo. Se arranca solo con un gesto del jugador (requisito de iOS) y se pausa con
 * la app en segundo plano.
 */
export interface Ambient {
  setEnabled(enabled: boolean): void;
  /** Pausar o reanudar (app en segundo plano). */
  setPaused(paused: boolean): void;
}

/** Nivel del ambiente antes del volumen general (que viene de los sonidos). */
const MASTER_GAIN = 0.35;
const CHIME_NOTES = [440, 494, 554, 659, 740, 880];

/** Azar para el ambiente (no es del juego: no necesita semilla). */
function chance(): number {
  return Math.random();
}

import { preferPlaybackSession } from './sound';

/** Salida compartida con los demás sonidos: el mismo volumen y compresor. */
type Output = () => { readonly context: AudioContext; readonly node: AudioNode } | null;

export function createAmbient(output: Output): Ambient {
  let enabled = false;
  let paused = false;
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let timer: number | undefined;

  function noiseBuffer(context: AudioContext): AudioBuffer {
    const seconds = 4;
    const buffer = context.createBuffer(1, context.sampleRate * seconds, context.sampleRate);
    const data = buffer.getChannelData(0);
    // Ruido "rosado" aproximado: ruido blanco suavizado.
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      last = 0.97 * last + 0.03 * (chance() * 2 - 1);
      data[i] = last * 6;
    }
    return buffer;
  }

  function start(): void {
    if (ctx && master) {
      void ctx.resume();
      master.gain.setTargetAtTime(MASTER_GAIN, ctx.currentTime, 0.3);
      schedule();
      return;
    }
    const out = output();
    if (!out) {
      enabled = false; // sin Web Audio: silencio
      return;
    }
    ctx = out.context;
    master = ctx.createGain();
    master.gain.value = MASTER_GAIN;
    master.connect(out.node);

    // Viento.
    const wind = ctx.createBufferSource();
    wind.buffer = noiseBuffer(ctx);
    wind.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 400;
    band.Q.value = 0.7;
    const windGain = ctx.createGain();
    windGain.gain.value = 0.5;
    // Ráfagas: un oscilador muy lento mueve el volumen.
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.3;
    lfo.connect(lfoGain).connect(windGain.gain);
    wind.connect(band).connect(windGain).connect(master);
    wind.start();
    lfo.start();

    schedule();
  }

  /** Grillos y campanitas, a intervalos irregulares. */
  function schedule(): void {
    window.clearTimeout(timer);
    timer = window.setTimeout(
      () => {
        if (ctx && master && enabled && !paused) {
          if (chance() < 0.75) cricket(ctx, master);
          else chime(ctx, master);
        }
        if (enabled) schedule();
      },
      1500 + chance() * 3500,
    );
  }

  function cricket(context: AudioContext, out: AudioNode): void {
    const t = context.currentTime;
    const freq = 4200 + chance() * 600;
    const chirps = 3 + Math.floor(chance() * 4);
    for (let i = 0; i < chirps; i++) {
      const osc = context.createOscillator();
      const amp = context.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const at = t + i * 0.09;
      amp.gain.setValueAtTime(0.0001, at);
      amp.gain.exponentialRampToValueAtTime(0.12, at + 0.01);
      amp.gain.exponentialRampToValueAtTime(0.0001, at + 0.05);
      osc.connect(amp).connect(out);
      osc.start(at);
      osc.stop(at + 0.07);
    }
  }

  function chime(context: AudioContext, out: AudioNode): void {
    const t = context.currentTime;
    const note = CHIME_NOTES[Math.floor(chance() * CHIME_NOTES.length)] ?? 660;
    const osc = context.createOscillator();
    const amp = context.createGain();
    osc.type = 'sine';
    osc.frequency.value = note;
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.exponentialRampToValueAtTime(0.25, t + 0.05);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + 3);
    osc.connect(amp).connect(out);
    osc.start(t);
    osc.stop(t + 3.1);
  }

  function stop(): void {
    window.clearTimeout(timer);
    // El contexto es compartido con los efectos: se baja solo el ambiente, sin suspenderlo.
    if (ctx && master) master.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
  }

  return {
    setEnabled(value) {
      enabled = value;
      if (enabled) preferPlaybackSession();
      if (enabled && !paused) start();
      else stop();
    },
    setPaused(value) {
      paused = value;
      if (!enabled) return;
      if (paused) stop();
      else start();
    },
  };
}
