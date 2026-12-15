import '../design/fonts.css';
import '../design/tokens.css';
import '../design/table.css';
import '../design/card.css';
import './app.css';

import { ensureSprite } from '../design/sprite';
import { registerServiceWorker } from '../pwa/register';
import { createSnapshotStore, recoverDamaged } from '../pwa/snapshots';
import { browserStorage, createStore } from '../pwa/storage';
import { App } from './app';
import { detectLocale } from './i18n';

ensureSprite(document);
registerServiceWorker();
async function start(root: HTMLElement): Promise<void> {
  const store = createStore(browserStorage());
  const snapshots = createSnapshotStore();
  // Antes de que la app lea (y pueda pisar) lo guardado.
  const recovered = await recoverDamaged(store, snapshots);
  const app = new App(root, store, detectLocale(navigator.languages), snapshots, recovered);
  // Solo en desarrollo: acceso desde la consola para depurar. Vite lo elimina del build.
  if (import.meta.env.DEV) Object.assign(window, { __app: app });
}

const root = document.getElementById('app');
if (root) void start(root);
