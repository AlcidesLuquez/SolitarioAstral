/** Registra el service worker (solo en el build: en desarrollo interferiría con la recarga). */
export function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    // Si falla (p. ej. file:// o navegador sin soporte) la app sigue funcionando online.
    navigator.serviceWorker.register('./sw.js').catch(() => undefined);
  });
}
