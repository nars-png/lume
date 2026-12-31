import { useState } from 'react'
import { useSync, lastSyncOk } from '../lib/sync'
import { useUI } from '../uiStore'

/** Aviso no topo quando os registros deste aparelho não estão indo para a nuvem. */
export function SyncWarning() {
  const stopped = useSync((s) => s.stopped)
  const page = useUI((s) => s.page)
  const go = useUI((s) => s.go)
  const [closed, setClosed] = useState(false)
  if (!stopped || closed || page === 'ajustes') return null
  const last = lastSyncOk()
  return (
    <div className="card row wrap mb" role="status" style={{ gap: 10, padding: '12px 16px', borderColor: 'var(--bad)' }}>
      <div className="grow small" style={{ minWidth: 260 }}>
        <b>Sem sincronizar{last ? ` desde ${new Date(last).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}` : ''}.</b> O que você registrar fica só neste aparelho até a conta voltar a conectar.
      </div>
      <button className="btn sm" onClick={() => go('ajustes')}>Ver em Ajustes</button>
      <button className="btn sm ghost" onClick={() => setClosed(true)}>Agora não</button>
    </div>
  )
}
