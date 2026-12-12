import { useState } from 'react'
import { useData } from '../hooks'
import { useStore, getData, mergeData, emptyData, DEFAULT_INTERVALS } from '../store'
import { useUI } from '../uiStore'
import { Icon } from '../components/Icon'
import { getConfig, setConfig, signIn, signUp, signOut, syncNow, useSync, SETUP_SQL } from '../lib/sync'
import { today } from '../lib/date'
import type { Data } from '../types'
import { PALETTES, type PaletteId } from '../themes'

function Appearance() {
  const palette = useStore((s) => s.palette)
  const theme = useStore((s) => s.theme)
  const setUI = useStore((s) => s.setUI)
  return (
    <div className="card">
      <div className="card-h">
        <h2>Aparência</h2>
        <div className="tabs">
          <button className={theme === 'light' ? 'on' : ''} onClick={() => setUI({ theme: 'light' })}><Icon name="sun" size={14} /> Claro</button>
          <button className={theme === 'dark' ? 'on' : ''} onClick={() => setUI({ theme: 'dark' })}><Icon name="moon" size={14} /> Noturno</button>
        </div>
      </div>
      <div className="palettes">
        {(Object.keys(PALETTES) as PaletteId[]).map((id) => {
          const t = PALETTES[id][theme]
          return (
            <button key={id} className={'pal' + (palette === id ? ' on' : '')} onClick={() => setUI({ palette: id })} style={{ background: t.bg, color: t.ink, borderColor: palette === id ? t.primary : t.line }}>
              <span className="pal-prev">
                <span style={{ background: t.side, borderRight: `1px solid ${t.line}` }}>
                  <i style={{ background: t['side-on'] }} />
                  <i style={{ background: t['side-hover'] }} />
                  <i style={{ background: t['side-hover'] }} />
                </span>
                <span style={{ background: t.bg }}>
                  <b style={{ background: t.card, borderColor: t.line }}><i style={{ background: t.primary }} /><i style={{ background: t.c2 }} /><i style={{ background: t.c3 }} /></b>
                </span>
              </span>
              <span className="row between" style={{ width: '100%' }}>
                <span className="bold small">{PALETTES[id].name}</span>
                {palette === id && <Icon name="check" size={16} />}
              </span>
            </button>
          )
        })}
      </div>
      <div className="xs muted mt">A cor e o modo ficam salvos em cada aparelho. O botão de lua no topo alterna claro e noturno.</div>
    </div>
  )
}

export default function SettingsPage() {
  const data = useData()
  const st = useStore()
  const notify = useUI((s) => s.notify)
  const sync = useSync()
  const cfg = getConfig()
  const [url, setUrl] = useState(cfg?.url ?? '')
  const [key, setKey] = useState(cfg?.anonKey ?? '')
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [busy, setBusy] = useState(false)
  const [intervals, setIntervals] = useState(data.settings.reviewIntervals.join(', '))
  const [goalH, setGoalH] = useState(String(data.settings.weeklyGoalMin / 60 || ''))
  const [goalQ, setGoalQ] = useState(String(data.settings.weeklyQuestionsGoal || ''))
  const [showSql, setShowSql] = useState(false)

  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    setBusy(true)
    try {
      const r = await fn()
      if (ok) notify(typeof r === 'string' ? r : ok)
    } catch (e) {
      alert((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  function exportJson() {
    const blob = new Blob([JSON.stringify(getData(), null, 1)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `lume-backup-${today()}.json`
    a.click()
  }
  function importJson(f: File) {
    f.text().then((txt) => {
      try {
        const incoming = { ...emptyData(), ...(JSON.parse(txt) as Data) }
        st.replaceData(mergeData(getData(), incoming))
        notify('Backup importado e mesclado com os dados atuais.')
      } catch {
        alert('Arquivo inválido.')
      }
    })
  }
  function saveSettings() {
    const iv = intervals.split(/[,;\s]+/).map((x) => parseInt(x)).filter((x) => x > 0).sort((a, b) => a - b)
    st.replaceData({ ...getData(), settings: { ...data.settings, updatedAt: Date.now(), reviewIntervals: iv.length ? iv : DEFAULT_INTERVALS, weeklyGoalMin: Math.round((parseFloat(goalH.replace(',', '.')) || 0) * 60), weeklyQuestionsGoal: parseInt(goalQ) || 0 } })
    notify('Preferências salvas.')
  }

  return (
    <div className="stack" style={{ maxWidth: 820 }}>
      <Appearance />
      <div className="card">
        <div className="card-h"><h2><Icon name="cloud" /> Conta e sincronização</h2><span className="small muted">{sync.lastSync ? `última: ${new Date(sync.lastSync).toLocaleTimeString('pt-BR')}` : ''}</span></div>
        {!cfg ? (
          <div className="stack" style={{ gap: 10 }}>
            <div className="small muted">
              Hoje seus dados ficam salvos neste navegador. Para usar o mesmo plano no computador e no celular, conecte um projeto gratuito do Supabase (passo a passo no LEIA-ME do projeto).
            </div>
            <label className="field"><span>URL do projeto Supabase</span><input className="in" placeholder="https://xxxx.supabase.co" value={url} onChange={(e) => setUrl(e.target.value.trim())} /></label>
            <label className="field"><span>Chave pública (anon / publishable)</span><input className="in" value={key} onChange={(e) => setKey(e.target.value.trim())} /></label>
            <div className="row">
              <button className="btn primary" disabled={!url.startsWith('https://') || !key} onClick={() => setConfig({ url, anonKey: key })}>Conectar</button>
              <button className="btn ghost" onClick={() => setShowSql(!showSql)}>Ver SQL da tabela</button>
            </div>
          </div>
        ) : sync.email ? (
          <div className="row wrap">
            <div className="grow small">Conectada como <b>{sync.email}</b>. As alterações são enviadas automaticamente.</div>
            <button className="btn" disabled={busy} onClick={() => run(syncNow, 'Sincronizado.')}><Icon name="cycle" size={15} /> Sincronizar agora</button>
            <button className="btn ghost" onClick={() => run(signOut)}>Sair</button>
          </div>
        ) : (
          <div className="stack" style={{ gap: 10 }}>
            <div className="grid g2">
              <input className="in" type="email" placeholder="E-mail" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
              <input className="in" type="password" placeholder="Senha" value={pass} onChange={(e) => setPass(e.target.value)} autoComplete="current-password" />
            </div>
            <div className="row wrap">
              <button className="btn primary" disabled={busy || !email || pass.length < 6} onClick={() => run(() => signIn(email, pass), 'Conectada.')}>Entrar</button>
              <button className="btn" disabled={busy || !email || pass.length < 6} onClick={() => run(async () => ((await signUp(email, pass)) ? 'Conta criada. Confirme pelo link enviado ao e-mail e depois entre.' : 'Conta criada.'), 'ok')}>Criar conta</button>
              <div className="grow" />
              <button className="btn ghost sm" onClick={() => setShowSql(!showSql)}>SQL da tabela</button>
              <button className="btn ghost sm" onClick={() => setConfig(null)}>Trocar projeto</button>
            </div>
            <div className="xs muted">Ao entrar, os dados deste aparelho são mesclados com os da nuvem. Nada é apagado.</div>
          </div>
        )}
        {sync.error && <div className="small mt" style={{ color: 'var(--bad)' }}>Erro: {sync.error}</div>}
        {showSql && <pre style={{ background: 'var(--soft)', padding: 12, borderRadius: 10, fontSize: '0.75rem', overflowX: 'auto', marginTop: 12 }}>{SETUP_SQL}</pre>}
      </div>

      <div className="card">
        <h2 className="mb">Revisões e metas</h2>
        <div className="grid g3">
          <label className="field"><span>Intervalos das revisões (dias)</span><input className="in" value={intervals} onChange={(e) => setIntervals(e.target.value)} /></label>
          <label className="field"><span>Meta semanal de horas</span><input className="in" inputMode="decimal" value={goalH} onChange={(e) => setGoalH(e.target.value)} placeholder="ex.: 20" /></label>
          <label className="field"><span>Meta semanal de questões</span><input className="in" inputMode="numeric" value={goalQ} onChange={(e) => setGoalQ(e.target.value)} placeholder="ex.: 150" /></label>
        </div>
        <div className="row mt"><button className="btn primary" onClick={saveSettings}>Salvar preferências</button><span className="xs muted">Novos intervalos valem para as próximas revisões agendadas.</span></div>
      </div>

      <div className="card">
        <h2 className="mb">Backup</h2>
        <div className="small muted mb">Funciona com ou sem conta. Guarde uma cópia de vez em quando.</div>
        <div className="row wrap">
          <button className="btn" onClick={exportJson}><Icon name="download" size={15} /> Baixar backup (.json)</button>
          <label className="btn"><Icon name="upload" size={15} /> Importar backup<input type="file" accept="application/json" hidden onChange={(e) => e.target.files?.[0] && importJson(e.target.files[0])} /></label>
        </div>
      </div>

      <div className="card">
        <h2 className="mb">Dados</h2>
        <div className="row wrap">
          <button className="btn" onClick={() => st.loadDemo()}>Carregar dados de exemplo</button>
          <button className="btn danger" onClick={() => {
            if (!confirm('Apagar todos os dados deste aparelho? Se estiver conectada, a nuvem mantém uma cópia e ela volta na próxima sincronização.')) return
            st.replaceData(emptyData())
            notify('Dados apagados deste aparelho.')
          }}><Icon name="trash" size={15} /> Apagar dados deste aparelho</button>
        </div>
      </div>
    </div>
  )
}
