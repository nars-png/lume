// Lembrete do backup. A data do último fica em settings.lastBackup e vai para a nuvem:
// salvar no computador também tira o aviso do celular.
import type { Data } from '../types'
import { diffDays } from './date'

/** dias sem backup até o aviso aparecer no Início */
export const BACKUP_DAYS = 7

/** dias desde o último backup; null = nunca salvou */
export const daysSinceBackup = (data: Data, t: string): number | null => (data.settings.lastBackup ? diffDays(t, data.settings.lastBackup) : null)

export function backupDue(data: Data, t: string): boolean {
  const n = daysSinceBackup(data, t)
  if (n != null) return n >= BACKUP_DAYS
  // quem começou agora ainda não tem o que perder
  return Object.values(data.logs).some((l) => !l.deleted && diffDays(t, l.date) >= BACKUP_DAYS)
}
