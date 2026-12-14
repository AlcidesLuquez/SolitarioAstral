/** Ícono SVG de la luna en una fase dada (disco oscuro con la parte iluminada encima). */
const SVG_NS = 'http://www.w3.org/2000/svg';
const R = 10;

/**
 * Contorno de la parte iluminada para una fracción del ciclo (0 nueva, 0,5 llena), en un disco
 * de radio 10 centrado en el origen. Creciente: luz a la derecha; menguante: a la izquierda.
 */
export function litPath(fraction: number): string {
  const f = ((fraction % 1) + 1) % 1;
  const k = Math.abs(Math.cos(2 * Math.PI * f)) * R;
  const waxing = f < 0.5;
  const gibbous = f > 0.25 && f < 0.75;
  const outerSweep = waxing ? 1 : 0;
  // El terminador vuelve de abajo hacia arriba: hacia el lado de la luz si es creciente fina,
  // hacia el otro lado si es gibosa.
  const innerSweep = waxing === gibbous ? 1 : 0;
  const n = (v: number): string => v.toFixed(2);
  return `M0 ${n(-R)} A${n(R)} ${n(R)} 0 0 ${String(outerSweep)} 0 ${n(R)} A${n(k)} ${n(R)} 0 0 ${String(innerSweep)} 0 ${n(-R)} Z`;
}

export function moonIcon(fraction: number, className = 'moon-icon'): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', className);
  svg.setAttribute('viewBox', '-11 -11 22 22');
  svg.setAttribute('aria-hidden', 'true');
  const disc = document.createElementNS(SVG_NS, 'circle');
  disc.setAttribute('class', 'moon-icon__dark');
  disc.setAttribute('r', String(R));
  const lit = document.createElementNS(SVG_NS, 'path');
  lit.setAttribute('class', 'moon-icon__lit');
  lit.setAttribute('d', litPath(fraction));
  svg.append(disc, lit);
  return svg;
}
