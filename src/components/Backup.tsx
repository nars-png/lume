import { useStore, getData } from '../store'
import { useData } from '../hooks'
import { useUI } from '../uiStore'
import { Icon } from './Icon'
import { fmtDate, today } from '../lib/date'
import { backupDue, daysSinceBackup } from '../lib/backup'

/** baixa o arquivo e guarda a data, sem mexer na versão dos outros ajustes (ver mergeData) */
export function saveBackup() {
  const t = today()
  const name = `lume-backup-${t}.json`
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([JSON.stringify(getData(), null, 1)], { type: 'application/json' }))
  a.download = name
  a.click()
  useStore.setState((s) => ({ settings: { ...s.settings, lastBackup: t } }))
  useUI.getState().notify(`${name} foi para os downloads deste aparelho.`)
}

export function BackupButton({ primary }: { primary?: boolean }) {
  return <button className={'btn sm' + (primary ? ' primary' : '')} onClick={saveBackup}><Icon name="download" size={14} /> Salvar backup</button>
}

export function LastBackup() {
  const last = useStore((s) => s.settings.lastBackup)
  return <>{last ? `Último backup: ${fmtDate(last, true)}.` : 'Nenhum backup salvo ainda.'}</>
}

/** Aviso discreto no Início depois de 7 dias sem backup. Some ao salvar, em qualquer aparelho sincronizado. */
export function BackupNotice() {
  const data = useData()
  const t = today()
  if (!backupDue(data, t)) return null
  const n = daysSinceBackup(data, t)
  return (
    <div className="card row wrap backup-note">
      <Icon name="download" size={18} />
      <div className="grow small">{n == null ? <><b>Você ainda não salvou um backup.</b> É a sua cópia, caso algo aconteça com a nuvem.</> : <><b>Faz {n} dias que você não salva um backup.</b> O último é de {fmtDate(data.settings.lastBackup!, true)}.</>}</div>
      <BackupButton />
    </div>
  )
}
