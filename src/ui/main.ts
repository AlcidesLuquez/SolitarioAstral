// La UI jugable llega en la Fase 4. Por ahora solo se verifica que el motor se importa en el
// bundle del navegador.
import { formatSeed } from '../engine';

const root = document.querySelector<HTMLElement>('#app');
if (root) {
  root.dataset['engine'] = formatSeed('0000000000');
}
