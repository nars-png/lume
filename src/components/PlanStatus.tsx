import { useMemo, useState } from 'react'
import { useData, useScope } from '../hooks'
import { useStore, live } from '../store'
import { useUI } from '../uiStore'
import { Modal } from './ui'
import { Icon } from './Icon'
import { addDays, fmtDate, today, weekday } from '../lib/date'
import { isPending } from '../lib/goals'
import { holdLabel, holdOf, resumeLabel, resumePreview } from '../lib/hold'
import type { Plan } from '../types'
import { DateField } from './DateField'

type Tab = 'pausar' | 'parar' | 'continuar' | 'recomecar' | 'encerrar' | 'apagar'
const LABEL: Record<Tab, string> = { pausar: 'Pausar', parar: 'Parar', continuar: 'Continuar', recomecar: 'Recomeçar', encerrar: 'Encerrar', apagar: 'Apagar' }
const HELP: Record<Tab, string> = {
  pausar: 'As metas pendentes saem dos seus dias e dos atrasos. Na volta, o cronograma e a volta do ciclo continuam de onde pararam.',
  parar: 'As metas pendentes saem dos seus dias e dos atrasos. Na volta, o ciclo começa uma volta nova.',
  continuar: 'O cronograma e a volta do ciclo continuam de onde pararam, a partir do dia escolhido.',
  recomecar: 'O ciclo começa uma volta nova no dia escolhido. O que você já cumpriu continua marcado, a menos que você escolha recomeçar do zero.',
  encerrar: 'O plano vai para “Encerrados” e as metas pendentes somem do calendário. Nada é apagado e dá para reabrir quando quiser.',
  apagar: 'Os estudos registrados, as questões, as revisões e os tópicos concluídos continuam salvos.',
}
const metas = (n: number) => `${n} ${n === 1 ? 'meta' : 'metas'}`

/** Pausar, parar, continuar, recomeçar, encerrar ou apagar o planejamento de um plano. */
export function PlanStatusModal({ plan, onClose }: { plan: Plan; onClose: () => void }) {
  const data = useData()
  const st = useStore()
  const notify = useUI((s) => s.notify)
  const t = today()
  const hold = holdOf(plan, t)
  const off = !!hold || !!plan.archived
  const tabs: Tab[] = off ? (plan.archived ? ['continuar', 'recomecar', 'apagar'] : ['continuar', 'recomecar', 'encerrar', 'apagar']) : ['pausar', 'parar', 'encerrar', 'apagar']
  const [tab, setTab] = useState<Tab>(!off ? 'pausar' : hold?.kind === 'parada' ? 'recomecar' : 'continuar')
  const stopping = tab === 'pausar' || tab === 'parar'
  const minDate = stopping ? addDays(t, 1) : t
  const [noDate, setNoDate] = useState(false)
  const [picked, setPicked] = useState('')
  const date = picked || (stopping ? '' : hold?.until ?? t)
  const [zero, setZero] = useState(false)
  const [uncheck, setUncheck] = useState(false)
  const [whole, setWhole] = useState(false)

  const dated = stopping || tab === 'continuar' || tab === 'recomecar'
  const restarts = tab === 'parar' || tab === 'recomecar'
  const open = stopping && noDate
  const mode = restarts ? 'recomecar' : 'continuar'
  const isZero = restarts && !open && zero
  const pv = useMemo(() => (dated && !open && date >= minDate ? resumePreview(data, plan.id, { date, mode, zero: isZero }) : null), [data, plan.id, dated, open, date, minDate, mode, isZero])
  const pending = live(data.goals).filter((g) => g.planId === plan.id && isPending(g)).length
  const doneTopics = new Set(plan.subjects.flatMap((s) => s.topicIds).filter((id) => data.topics[id]?.done && !data.topics[id].deleted)).size
  const valid = !dated || open || !!pv

  function apply() {
    if (tab === 'encerrar') {
      st.endPlan(plan.id)
      notify('Plano encerrado. O histórico continua salvo.')
    } else if (tab === 'apagar') {
      st.erasePlan(plan.id, whole)
      notify(whole ? 'Plano apagado. Os estudos continuam salvos.' : 'Metas pendentes e ciclo apagados.')
    } else if (open) {
      st.holdPlan(plan.id, tab === 'parar' ? 'parada' : 'pausa')
      notify(tab === 'parar' ? 'Plano parado.' : 'Plano pausado.')
    } else {
      st.resumePlan(plan.id, { date, mode, zero: isZero, uncheckTopics: isZero && uncheck, kind: restarts ? 'parada' : 'pausa' })
      notify(date > t ? `O plano volta em ${fmtDate(date, true)}.` : 'O plano voltou hoje.')
    }
    onClose()
  }

  return (
    <Modal
      title={plan.name}
      onClose={onClose}
      footer={
        <>
          <div className="grow" />
          <button className="btn ghost" onClick={onClose}>Cancelar</button>
          <button className={'btn ' + (tab === 'apagar' ? 'danger' : 'primary')} disabled={!valid} onClick={apply}>{hold?.until && dated && date > t ? 'Mudar data' : LABEL[tab]}{tab === 'apagar' ? (whole ? ' plano' : ' planejamento') : ''}</button>
        </>
      }
    >
      {hold && <div className="small muted">{holdLabel(hold)}.</div>}
      <div className="tabs">
        {tabs.map((x) => <button key={x} className={tab === x ? 'on' : ''} onClick={() => setTab(x)}>{LABEL[x]}</button>)}
      </div>
      <div className="small">{HELP[tab]}</div>

      {stopping && (
        <div className="stack" style={{ gap: 6 }}>
          <label className="check"><input type="radio" name="volta" checked={!noDate} onChange={() => setNoDate(false)} /> <span className="small">{tab === 'parar' ? 'Recomeçar' : 'Continuar'} em uma data</span></label>
          <label className="check"><input type="radio" name="volta" checked={noDate} onChange={() => setNoDate(true)} /> <span className="small">Sem data: eu decido quando voltar</span></label>
        </div>
      )}
      {dated && !open && (
        <label className="field"><span>{restarts ? 'Recomeçar em' : 'Continuar em'}</span><DateField min={minDate} value={date} onChange={(v) => setPicked(v)} /></label>
      )}
      {dated && !stopping && date !== t && <div><button className="btn sm" onClick={() => setPicked(t)}>Voltar hoje</button></div>}
      {restarts && !open && (
        <div className="stack" style={{ gap: 6 }}>
          <label className="check"><input type="checkbox" checked={zero} onChange={() => setZero(!zero)} /> <span className="small"><b>Quero recomeçar do zero</b>: as metas cumpridas voltam a ficar pendentes e o ciclo volta à volta 1. Os estudos registrados continuam no histórico.</span></label>
          {zero && doneTopics > 0 && (
            <label className="check"><input type="checkbox" checked={uncheck} onChange={() => setUncheck(!uncheck)} /> <span className="small">Desmarcar também {doneTopics === 1 ? 'o tópico concluído' : `os ${doneTopics} tópicos concluídos`} do edital. Vale também para os outros planos em comum.</span></label>
          )}
        </div>
      )}
      {tab === 'apagar' && (
        <div className="stack" style={{ gap: 6 }}>
          <label className="check"><input type="radio" name="apagar" checked={!whole} onChange={() => setWhole(false)} /> <span className="small"><b>Só o planejamento</b>: {metas(pending)} {pending === 1 ? 'pendente' : 'pendentes'} e o ciclo. O edital fica.</span></label>
          <label className="check"><input type="radio" name="apagar" checked={whole} onChange={() => setWhole(true)} /> <span className="small"><b>O plano inteiro</b>: planejamento e edital deste concurso.</span></label>
          <div className="small" style={{ color: 'var(--bad)' }}>Não dá para desfazer. Para guardar tudo, prefira {plan.archived ? 'deixar encerrado' : 'encerrar'}.</div>
        </div>
      )}

      {tab !== 'apagar' && (
        <div className="shared-note">
          <Icon name="calendar" size={16} />
          <span>
            {tab === 'encerrar' || open
              ? pending ? `${metas(pending)} ${pending === 1 ? 'pendente fica guardada' : 'pendentes ficam guardadas'} até você voltar.` : 'Este plano não tem metas pendentes.'
              : !pv ? 'Escolha o dia da volta.'
                : !pv.count ? `O plano volta em ${fmtDate(date, true)}. Não há metas para remarcar.`
                  : `${metas(pv.count)} no cronograma a partir de ${weekday(date)}, ${fmtDate(date, true)}. A última fica em ${fmtDate(pv.last!, true)}.`}
            {pv?.last && plan.examDate && pv.last > plan.examDate && <b> Isso passa da prova ({fmtDate(plan.examDate, true)}).</b>}
            {(stopping || tab === 'encerrar') && ' As revisões dos tópicos já estudados continuam.'}
          </span>
        </div>
      )}
    </Modal>
  )
}

/** Aviso nas telas quando o plano aberto está pausado ou parado. */
export function HoldNotice() {
  const { scope } = useScope()
  const [open, setOpen] = useState(false)
  const hold = holdOf(scope.plan, today())
  if (!scope.plan || !hold) return null
  return (
    <>
      <div className="late-banner hold-banner">
        <Icon name={hold.kind === 'parada' ? 'stop' : 'pause'} size={16} />
        <span className="grow small"><b>{holdLabel(hold)}.</b> {hold.until ? 'As metas voltam nesse dia.' : 'As metas pendentes estão guardadas.'}</span>
        <button className="btn sm primary" onClick={() => setOpen(true)}>{resumeLabel(hold)}</button>
      </div>
      {open && <PlanStatusModal plan={scope.plan} onClose={() => setOpen(false)} />}
    </>
  )
}
