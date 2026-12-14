/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** SHA completo del commit publicado. Lo pone el workflow de deploy; en local no existe. */
  readonly VITE_COMMIT?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
