import { useEffect, useMemo, useState } from 'react'
import { useScope } from '../hooks'
import { useStore, live } from '../store'
import { useUI } from '../uiStore'
import { Icon } from './Icon'
import { Modal } from './ui'
import { fmtDate, pad, relDays, toISO, today, weekday } from '../lib/date'
import { dueReminders, reminderMessage, upcomingReminders } from '../lib/reminders'
import { chime } from '../lib/chime'
import { permission, pushSupported, showNow, thisDevice } from '../lib/push'
import type { CalEvent } from '../types'

const nowHM = (d = new Date()) => `${pad(d.getHours())}:${pad(d.getMinutes())}`

/** Criar ou editar um lembrete (ou prova) do calendário. */
export function ReminderForm({ event, draft, date, time: initialTime, onClose }: { event?: CalEvent; /** lembrete novo já preenchido */ draft?: Partial<CalEvent>; date?: string; time?: string; onClose: () => void }) {
  const st = useStore()
  const { data, scope } = useScope()
  const notify = useUI((s) => s.notify)
  const [title, setTitle] = useState(event?.title ?? draft?.title ?? '')
  const [d, setD] = useState(event?.date ?? draft?.date ?? date ?? today())
  const [time, setTime] = useState(event?.time ?? draft?.time ?? initialTime ?? '')
  const [kind, setKind] = useState<CalEvent['kind']>(event?.kind ?? 'lembrete')
  const [note, setNote] = useState(event?.note ?? draft?.note ?? '')
  const [alarm, setAlarm] = useState(event?.notify ?? true)
  const [perm, setPerm] = useState(permission())
  const subscribed = !!thisDevice(data.devices)

  async function save() {
    const changedWhen = event && (event.date !== d || (event.time ?? '') !== time)
    st.saveEvent({
      ...(event ?? (draft?.id ? { id: draft.id } : {})),
      title: title.trim(),
      date: d,
      time: time || undefined,
      kind,
      note: note.trim() || undefined,
      notify: !!time && alarm,
      planId: event ? event.planId : draft ? draft.planId : scope.plan?.id,
      // mudou a data/hora: pode avisar de novo
      notifiedAt: changedWhen ? undefined : event?.notifiedAt,
    })
    if (time && alarm && perm === 'default' && 'Notification' in window) setPerm(await Notification.requestPermission())
    notify(event ? 'Lembrete atualizado.' : `Lembrete criado para ${fmtDate(d)}${time ? ' às ' + time : ''}.`)
    onClose()
  }

  return (
    <Modal
      title={event ? 'Editar lembrete' : 'Novo lembrete'}
      onClose={onClose}
      footer={
        <>
          {event && <button className="btn ghost" style={{ marginRight: 'auto', color: 'var(--bad)' }} onClick={() => { st.remove('events', event.id); onClose() }}><Icon name="trash" size={15} /> Excluir</button>}
          <button className="btn ghost" onClick={onClose}>Cancelar</button>
          <button className="btn primary" disabled={!title.trim() || !d} onClick={save}>Salvar</button>
        </>
      }
    >
      <div className="tabs">
        <button className={kind === 'lembrete' ? 'on' : ''} onClick={() => setKind('lembrete')}>Lembrete</button>
        <button className={kind === 'prova' ? 'on' : ''} onClick={() => setKind('prova')}>Prova</button>
      </div>
      <input className="in" autoFocus placeholder={kind === 'prova' ? 'Ex.: Prova UFC' : 'Ex.: Pagar inscrição, assistir aula ao vivo'} value={title} onChange={(e) => setTitle(e.target.value)} />
      <div className="row">
        <label className="grow"><span className="label">Data</span><input className="in" type="date" value={d} onChange={(e) => setD(e.target.value)} /></label>
        <label className="grow"><span className="label">Hora (opcional)</span><input className="in" type="time" value={time} onChange={(e) => setTime(e.target.value)} /></label>
      </div>
      <textarea className="in" rows={2} placeholder="Observação (opcional)" value={note} onChange={(e) => setNote(e.target.value)} />
      <label className="check">
        <input type="checkbox" checked={!!time && alarm} disabled={!time} onChange={(e) => setAlarm(e.target.checked)} />
        <span><Icon name="bell" size={14} /> Avisar com som e notificação {time ? `às ${time}` : '(escolha uma hora)'}</span>
      </label>
      {time && alarm && (
        <div className="xs muted">
          Com o Lume aberto, toca o som e aparece a notificação na hora certa.
          {' '}
          {subscribed
            ? 'Com o Lume fechado, o aviso chega pelas notificações deste aparelho (pode atrasar alguns minutos).'
            : pushSupported()
              ? <>Para receber também com o Lume fechado, ative as notificações deste aparelho em <a href="#ajustes" onClick={onClose}>Ajustes</a>.</>
              : 'Este navegador não recebe avisos com o Lume fechado.'}
          {perm === 'denied' && <div style={{ color: 'var(--bad)' }}>As notificações deste site estão bloqueadas no navegador; só o som vai tocar.</div>}
        </div>
      )}
    </Modal>
  )
}

export function ReminderRow({ e, onEdit, showDate }: { e: CalEvent; onEdit: (e: CalEvent) => void; showDate?: boolean }) {
  const st = useStore()
  const isExam = e.kind === 'prova'
  const fixed = e.id.startsWith('plan-')
  const late = !e.done && !isExam && (e.date < today() || (e.date === today() && !!e.time && e.time < nowHM()))
  return (
    <div className="list-item rem-row">
      {!isExam ? <input type="checkbox" checked={!!e.done} onChange={() => st.saveEvent({ ...e, done: !e.done })} aria-label="Feito" /> : <Icon name="target" size={16} />}
      <div className="grow" style={{ minWidth: 0, cursor: fixed ? undefined : 'pointer' }} onClick={() => !fixed && onEdit(e)}>
        <div className="small" style={{ textDecoration: e.done ? 'line-through' : undefined, color: isExam ? 'var(--bad)' : undefined }}>
          {isExam && 'Prova: '}{e.title}
        </div>
        <div className="xs muted">
          {showDate && <>{weekday(e.date)}, {fmtDate(e.date)} · </>}
          {e.time ? e.time : 'dia inteiro'}
          {showDate && ` · ${relDays(e.date)}`}
          {late && <span style={{ color: 'var(--bad)' }}> · atrasado</span>}
          {e.note && <> · {e.note}</>}
        </div>
      </div>
      {e.notify && e.time && <span title="Com aviso" className="muted"><Icon name="bell" size={14} /></span>}
    </div>
  )
}

/** Cartão de lembretes da página Início. */
export function RemindersCard() {
  const { data, scope } = useScope()
  const go = useUI((s) => s.go)
  const [form, setForm] = useState<{ event?: CalEvent } | null>(null)
  const t = today()
  const list = useMemo(
    () => upcomingReminders(live(data.events).filter((e) => !scope.plan || !e.planId || e.planId === scope.plan.id), t).slice(0, 6),
    [data.events, scope, t]
  )
  return (
    <div className="card">
      <div className="card-h">
        <span className="label">Lembretes</span>
        <div className="row" style={{ gap: 4 }}>
          <button className="btn sm ghost" onClick={() => setForm({})}><Icon name="plus" size={14} /> Lembrete</button>
          <button className="btn sm ghost" onClick={() => go('calendario')}>Agenda <Icon name="right" size={14} /></button>
        </div>
      </div>
      {list.map((e) => <ReminderRow key={e.id} e={e} showDate onEdit={(ev) => setForm({ event: ev })} />)}
      {!list.length && <div className="small muted">Nenhum lembrete nos próximos dias. Crie aqui ou no calendário, com hora e aviso se quiser.</div>}
      {form && <ReminderForm event={form.event} onClose={() => setForm(null)} />}
    </div>
  )
}

const FIRED_KEY = 'lume-lembretes-avisados'
function loadFired(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(FIRED_KEY) ?? '[]') as string[])
  } catch {
    return new Set()
  }
}

/** Fica rodando com o app aberto: na hora do lembrete toca o som, mostra a notificação e um aviso na tela. */
export function ReminderAlarms() {
  const events = useStore((s) => s.events)
  const saveEvent = useStore((s) => s.saveEvent)
  const [ringing, setRinging] = useState<CalEvent[]>([])
  useEffect(() => {
    const check = () => {
      const now = new Date()
      const fired = loadFired()
      const due = dueReminders({ events }, toISO(now), nowHM(now), 30, fired)
      if (!due.length) return
      due.forEach((e) => fired.add(e.id))
      localStorage.setItem(FIRED_KEY, JSON.stringify([...fired].slice(-300)))
      chime()
      due.forEach((e) => void showNow(reminderMessage(e)))
      setRinging((r) => [...r, ...due.filter((e) => !r.some((x) => x.id === e.id))])
    }
    check()
    const id = setInterval(check, 15000)
    return () => clearInterval(id)
  }, [events])
  if (!ringing.length) return null
  const close = () => setRinging([])
  return (
    <Modal title={<><Icon name="bell" /> {ringing.length === 1 ? 'Lembrete' : 'Lembretes'}</>} onClose={close} footer={<button className="btn primary" onClick={close}>OK</button>}>
      {ringing.map((e) => (
        <div key={e.id} className="list-item">
          <div className="grow">
            <b>{e.title}</b>
            <div className="small muted">{e.time} · {fmtDate(e.date)}{e.note ? ` · ${e.note}` : ''}</div>
          </div>
          {e.kind === 'lembrete' && (
            <button className="btn sm" onClick={() => { saveEvent({ ...e, done: true }); setRinging((r) => r.filter((x) => x.id !== e.id)) }}><Icon name="check" size={14} /> Feito</button>
          )}
        </div>
      ))}
    </Modal>
  )
}
