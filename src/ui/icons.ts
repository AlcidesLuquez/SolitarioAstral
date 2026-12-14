/** Íconos propios de la barra de controles (trazos simples, color del texto). */
const PATHS = {
  newGame:
    'M12 2.5 L13.8 9.2 L20.5 11 L13.8 12.8 L12 19.5 L10.2 12.8 L3.5 11 L10.2 9.2 Z M19 17.5 L19.7 19.3 L21.5 20 L19.7 20.7 L19 22.5 L18.3 20.7 L16.5 20 L18.3 19.3 Z',
  undo: 'M9 7 L4.5 11.5 L9 16 M4.5 11.5 H14.5 A5 5 0 0 1 14.5 21.5 H11',
  redo: 'M15 7 L19.5 11.5 L15 16 M19.5 11.5 H9.5 A5 5 0 0 0 9.5 21.5 H13',
  menu: 'M4 7 H20 M4 12 H20 M4 17 H20',
  hint: 'M9.5 18 H14.5 M10.5 21 H13.5 M12 3 A6 6 0 0 1 15.5 13.8 C14.8 14.6 14.5 15.3 14.5 16 H9.5 C9.5 15.3 9.2 14.6 8.5 13.8 A6 6 0 0 1 12 3 Z',
  close: 'M6 6 L18 18 M18 6 L6 18',
} as const;

export type IconName = keyof typeof PATHS;

const FILLED: ReadonlySet<IconName> = new Set(['newGame']);

export function icon(name: IconName): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', `icon icon--${name}`);
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', PATHS[name]);
  if (FILLED.has(name)) path.setAttribute('class', 'icon__fill');
  svg.appendChild(path);
  return svg;
}
