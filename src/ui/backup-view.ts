/** Sección "Copia de seguridad" de Opciones: guardar, restaurar y copias automáticas. */
import { readBackupFile } from '../pwa/backup-file';
import { PRE_RESTORE, summarize, type Backup, type Snapshot } from '../pwa/backup';
import type { Translator } from './i18n';

export interface BackupViewModel {
  readonly tr: Translator;
  /** "Última copia: hace 3 días", calculado en el momento. */
  readonly lastSaved: () => string;
  readonly formatDate: (iso: string) => string;
  /** El progreso actual, para comparar antes de reemplazarlo. */
  readonly current: () => Backup;
  readonly save: () => Promise<boolean>;
  readonly snapshots: () => Promise<readonly Snapshot[]>;
  readonly isPersistent: () => Promise<boolean>;
  /** Reemplaza el progreso y recarga; false si no se pudo (y nada cambió). */
  readonly restore: (backup: Backup, fromFile: boolean) => Promise<boolean>;
}

function text(tag: 'p' | 'div' | 'span', className: string, content = ''): HTMLElement {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = content;
  return node;
}

function button(className: string, label: string, onClick: () => void): HTMLButtonElement {
  const node = document.createElement('button');
  node.type = 'button';
  node.className = className;
  node.textContent = label;
  node.addEventListener('click', onClick);
  return node;
}

export function backupField(model: BackupViewModel): HTMLElement {
  const { tr } = model;
  const root = text('div', 'field backup');
  const last = text('p', 'backup__line', model.lastSaved());
  const status = text('p', 'field__hint field__hint--error');
  status.setAttribute('role', 'status');
  /** Confirmación o lista de copias, debajo de los botones. */
  const panel = text('div', 'backup__panel');

  const describe = (backup: Backup): string => {
    const s = summarize(backup);
    return tr.t('backupSummary', {
      games: tr.plural('games', s.played),
      won: String(s.won),
      achievements: String(s.achievements),
    });
  };

  const confirm = (backup: Backup, fromFile: boolean): void => {
    status.textContent = '';
    const date = model.formatDate(backup.createdAt);
    const actions = text('div', 'backup__actions');
    const accept = button('button button--primary', tr.t('backupReplace'), () => {
      accept.disabled = true;
      void model.restore(backup, fromFile).then((ok) => {
        if (ok) return; // la página se recarga
        panel.replaceChildren();
        status.textContent = tr.t('backupRestoreFailed');
      });
    });
    const cancel = button('button', tr.t('backupCancel'), () => {
      panel.replaceChildren();
    });
    actions.append(accept, cancel);
    panel.replaceChildren(
      text('p', 'backup__line', tr.t('backupConfirm', { date })),
      text('p', 'field__hint', tr.t('backupInCopy', { summary: describe(backup) })),
      text('p', 'field__hint', tr.t('backupInDevice', { summary: describe(model.current()) })),
      actions,
    );
    cancel.focus();
    actions.scrollIntoView({ block: 'nearest' });
  };

  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json,application/json';
  input.hidden = true;
  input.addEventListener('change', () => {
    const file = input.files?.[0];
    input.value = ''; // permite volver a elegir el mismo archivo
    if (!file) return;
    void readBackupFile(file).then((backup) => {
      if (typeof backup !== 'string') {
        confirm(backup, true);
        return;
      }
      panel.replaceChildren();
      status.textContent = tr.t(backup === 'newer' ? 'backupNewer' : 'backupInvalid');
    });
  });

  const actions = text('div', 'backup__actions');
  actions.append(
    button('button button--primary', tr.t('backupSave'), () => {
      void model.save().then((saved) => {
        last.textContent = model.lastSaved();
        status.textContent = saved ? tr.t('backupSaved') : '';
      });
    }),
    button('button', tr.t('backupOpen'), () => {
      input.click();
    }),
  );

  const automatic = button('link-button', tr.t('backupAutomatic'), () => {
    status.textContent = '';
    void model.snapshots().then((snapshots) => {
      if (snapshots.length === 0) {
        panel.replaceChildren(text('p', 'field__hint', tr.t('backupAutomaticEmpty')));
        return;
      }
      const list = text('div', 'backup__list');
      for (const { id, backup } of snapshots) {
        const row = button('button backup__copy', '', () => {
          confirm(backup, false);
        });
        const date = model.formatDate(backup.createdAt);
        const title = id === PRE_RESTORE ? `${date} · ${tr.t('backupPreRestore')}` : date;
        row.append(text('span', '', title), text('span', 'field__hint', describe(backup)));
        list.appendChild(row);
      }
      panel.replaceChildren(text('p', 'field__hint', tr.t('backupAutomaticHelp')), list);
    });
  });

  const persistent = text('p', 'field__hint');
  void model.isPersistent().then((yes) => {
    persistent.textContent = tr.t(yes ? 'backupPersistent' : 'backupNotPersistent');
  });

  root.append(
    last,
    text('p', 'field__hint', tr.t('backupHelp')),
    actions,
    input,
    status,
    automatic,
    panel,
    persistent,
  );
  return root;
}
