import '../design/fonts.css';
import '../design/tokens.css';
import '../design/table.css';
import '../design/card.css';
import './app.css';

import { ensureSprite } from '../design/sprite';
import { App } from './app';
import { detectLocale } from './i18n';

ensureSprite(document);
const root = document.getElementById('app');
if (root) {
  const app = new App(root, detectLocale(navigator.languages));
  // Solo en desarrollo: acceso desde la consola para depurar. Vite lo elimina del build.
  if (import.meta.env.DEV) Object.assign(window, { __app: app });
}
