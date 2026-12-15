/** Archivo de copia: compartir (iPhone) o descargar (compu), y leer el que elige el jugador. */
import { MAX_BACKUP_BYTES, parseBackupText, type Backup } from './backup';
import { localDay } from './progress';

/**
 * Ofrece el archivo. En pantallas táctiles abre la hoja de compartir (Archivos, iCloud, mensajes);
 * si no se puede, lo descarga. Hay que llamarla directo desde un toque: iOS lo exige.
 */
export async function offerBackupFile(
  backup: Backup,
): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const name = `cartas-con-diana-${localDay(new Date(backup.createdAt))}.json`;
  const file = new File([JSON.stringify(backup)], name, { type: 'application/json' });
  const nav: Partial<Pick<Navigator, 'share' | 'canShare'>> = navigator;
  if (matchMedia('(pointer: coarse)').matches && nav.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file] });
      return 'shared';
    } catch (error) {
      // Cerró la hoja sin elegir: no se guardó nada. Otro error: se intenta descargar.
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
    }
  }
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 60_000);
  return 'downloaded';
}

export async function readBackupFile(file: File): Promise<Backup | 'invalid' | 'newer'> {
  if (file.size > MAX_BACKUP_BYTES) return 'invalid';
  try {
    return parseBackupText(await file.text());
  } catch {
    return 'invalid';
  }
}
