import { ENGINE_API_VERSION } from '../engine';

const root = document.querySelector<HTMLElement>('#app');
if (root) {
  root.dataset['engineApi'] = String(ENGINE_API_VERSION);
}
