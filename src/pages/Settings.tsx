import { useState } from 'react'
import { useData } from '../hooks'
import { useStore, getData, mergeData, emptyData, DEFAULT_INTERVALS, live } from '../store'
import { useUI } from '../uiStore'
import { Icon } from '../components/Icon'
import { getConfig, setConfig, signIn, signUp, signOut, syncNow, useSync, SETUP_SQL } from '../lib/sync'
import { today } from '../lib/date'
import type { Data } from '../types'
import { PALETTES, type PaletteId } from '../themes'
import { pushSupported, permission, thisDevice, deviceId, enablePush, disablePush, updateHours, showNow, VAPID_PUBLIC_KEY } from '../lib/push'
import { morningMessage, eveningMessage } from '../lib/notify'
import { Picker } from '../components/Picker'

const MORNING_HOURS = [5, 6, 7, 8, 9, 10, 11, 12, 13, 14]
const EVENING_HOURS = [15, 16, 17, 18, 19, 20, 21, 22, 23]

function HourSelect({ value, hours, onChange }: { value: number | null; hours: number[]; onChange: (h: number | null) => void }) {
  return (
    <Picker value={value == null ? null : String(value)} options={hours.map((h) => ({ value: String(h), label: `${h}h` }))} onChange={(v) => onChange(v == null ? null : parseInt(v))} placeholder="Desligado" emptyLabel="Desligado" search={false} />
  )
}

function Notifications() {
  const data = useData()
  const notify = useUI((s) => s.notify)
  const sync = useSync()
  const mine = thisDevice(data.devices)
  const [morning, setMorning] = useState<number | null>(mine ? mine.morningHour : 6)
  const [evening, setEvening] = useState<number | null>(mine ? mine.eveningHour : 19)
  const [busy, setBusy] = useState(false)
  const others = live(data.devices).filter((d) => d.id !== deviceId())
  const supported = pushSupported() && !!VAPID_PUBLIC_KEY
  const blocked = permission() === 'denied'

  const act = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true)
    try {
      await fn()
      notify(ok)
    } catch (e) {
      alert((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  const change = (m: number | null, e: number | null) => {
    setMorning(m)
    setEvening(e)
    if (mine) updateHours(m, e)
  }
  const test = () =>
    act(async () => {
      const t = today()
      const msg = morningMessage(getData(), t) ?? eveningMessage(getData(), t) ?? { title: 'Lume', body: 'Tudo em dia: nenhuma meta ou revisão pendente para hoje.' }
      if (!(await showNow(msg))) throw new Error('Não consegui mostrar a notificação. Confira se o navegador e o celular permitem notificações do Lume.')
    }, 'Notificação de teste enviada.')

  return (
    <div className="card">
      <div className="card-h">
        <h2><Icon name="bell" /> Notificações</h2>
        {mine && <span className="small" style={{ color: 'var(--ok)' }}>Ativas neste aparelho</span>}
      </div>
      <div className="small muted mb">
        Um resumo do dia com as metas e revisões de hoje e, à noite, um lembrete só se ainda faltar alguma coisa. Chegam mesmo com o Lume fechado, desde que o navegador esteja instalado/aberto em segundo plano. Cada aparelho tem seus horários.
      </div>
      {!supported ? (
        <div className="small">Este navegador não aceita notificações de sites. No celular, use o Firefox ou o Chrome; no iPhone, adicione o Lume à tela de início antes.</div>
      ) : (
        <div className="stack" style={{ gap: 10 }}>
          <div className="grid g2">
            <label className="field"><span>Resumo do dia</span><HourSelect value={morning} hours={MORNING_HOURS} onChange={(h) => change(h, evening)} /></label>
            <label className="field"><span>Lembrete do que falta</span><HourSelect value={evening} hours={EVENING_HOURS} onChange={(h) => change(morning, h)} /></label>
          </div>
          <div className="row wrap">
            {mine ? (
              <button className="btn" disabled={busy} onClick={() => act(() => disablePush(), 'Notificações desligadas neste aparelho.')}>Desligar neste aparelho</button>
            ) : (
              <button className="btn primary" disabled={busy || (morning === null && evening === null)} onClick={() => act(() => enablePush(morning, evening), 'Notificações ativadas neste aparelho.')}><Icon name="bell" size={15} /> Ativar neste aparelho</button>
            )}
            <button className="btn ghost" disabled={busy || permission() !== 'granted'} onClick={test}>Testar agora</button>
          </div>
          {blocked && <div className="small" style={{ color: 'var(--bad)' }}>As notificações do Lume estão bloqueadas neste navegador. Toque no cadeado ao lado do endereço do site e libere "Notificações".</div>}
          {mine && !sync.email && <div className="small" style={{ color: 'var(--bad)' }}>Entre na conta (acima) para as notificações funcionarem: o aviso é enviado a partir dos dados salvos na nuvem.</div>}
          {others.length > 0 && (
            <div>
              <div className="label">Outros aparelhos com notificações</div>
              {others.map((d) => (
                <div key={d.id} className="row between small" style={{ padding: '4px 0' }}>
                  <span>{d.label} · {d.morningHour !== null ? `resumo ${d.morningHour}h` : 'sem resumo'}{d.eveningHour !== null ? ` · lembrete ${d.eveningHour}h` : ''}</span>
                  <button className="btn sm ghost" onClick={() => act(() => disablePush(d.id), 'Aparelho removido.')}>Remover</button>
                </div>
              ))}
            </div>
          )}
          <div className="xs muted">Os avisos podem chegar alguns minutos depois da hora escolhida.</div>
        </div>
      )}
    </div>
  )
}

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

  const [failed, setFailed] = useState<string | null>(null)
  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    setBusy(true)
    setFailed(null)
    try {
      const r = await fn()
      if (ok) notify(typeof r === 'string' ? r : ok)
    } catch (e) {
      setFailed((e as Error).message)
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
      <Notifications />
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
            <button className="btn" disabled={busy} onClick={() => run(async () => { await syncNow(); const s = useSync.getState(); if (s.status === 'error') throw new Error(s.error ?? 'Não consegui sincronizar.') }, 'Sincronizado.')}><Icon name="cycle" size={15} /> Sincronizar agora</button>
            <button className="btn ghost" onClick={() => run(signOut)}>Sair</button>
          </div>
        ) : (
          <div className="stack" style={{ gap: 10 }}>
            <div className="grid g2">
              <input className="in" type="email" placeholder="E-mail" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
              <input className="in" type="password" placeholder="Senha" value={pass} onChange={(e) => setPass(e.target.value)} autoComplete="current-password" />
            </div>
            <div className="row wrap">
              <button className="btn primary" disabled={busy || !email || pass.length < 6} onClick={() => run(() => signIn(email, pass), 'Conectada.')}>{busy ? 'Aguarde…' : 'Entrar'}</button>
              <button className="btn" disabled={busy || !email || pass.length < 6} onClick={() => run(async () => ((await signUp(email, pass)) ? 'Conta criada. Confirme pelo link enviado ao e-mail e depois entre.' : 'Conta criada.'), 'ok')}>Criar conta</button>
              <div className="grow" />
              <button className="btn ghost sm" onClick={() => setShowSql(!showSql)}>SQL da tabela</button>
              <button className="btn ghost sm" onClick={() => setConfig(null)}>Trocar projeto</button>
            </div>
            <div className="xs muted">Ao entrar, os dados deste aparelho são mesclados com os da nuvem. Nada é apagado.</div>
          </div>
        )}
        {(failed || sync.error) && <div className="small mt" role="alert" style={{ color: 'var(--bad)' }}>{failed ?? sync.error}</div>}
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
