/**
 * Versión de la app y commit del que salió el build publicado, para poder decir exactamente
 * qué código está corriendo (en el iPhone, por ejemplo, después de una actualización).
 */
import { version } from '../../package.json';

const REPO_URL = 'https://github.com/AlcidesLuquez/SolitarioAstral';
const SHA = /^[0-9a-f]{40}$/;

export interface BuildInfo {
  /** Versión semántica de package.json. */
  readonly version: string;
  /** SHA completo, o null si el build no viene del deploy (desarrollo local). */
  readonly commit: string | null;
}

/** Valida el SHA antes de usarlo en una URL: solo 40 caracteres hexadecimales. */
export function buildInfo(rawCommit: string | undefined = import.meta.env.VITE_COMMIT): BuildInfo {
  const commit = rawCommit !== undefined && SHA.test(rawCommit) ? rawCommit : null;
  return { version, commit };
}

export function shortCommit(commit: string): string {
  return commit.slice(0, 7);
}

/** Página del commit en GitHub (el código fuente exacto de esta versión). */
export function commitUrl(commit: string): string {
  if (!SHA.test(commit)) throw new Error('SHA de commit inválido');
  return `${REPO_URL}/commit/${commit}`;
}
