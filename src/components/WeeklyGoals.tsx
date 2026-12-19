import { useState } from 'react'
import { useStore } from '../store'
import { Modal } from './ui'
import { Icon } from './Icon'
import { fmtMin } from '../lib/date'
import type { WeeklyTargets } from '../lib/weekly'
import { QPH_WINDOW_DAYS } from '../lib/weekly'
import type { Settings } from '../types'

/** Escolha entre meta semanal automática (segue as metas do calendário) e manual. */
export function WeeklyGoalsModal({ settings, auto, onClose }: { settings: Settings; auto: WeeklyTargets; onClose: () => void }) {
  const update = useStore((s) => s.updateSettings)
  const [mode, setMode] = useState<'auto' | 'manual'>(settings.weeklyGoalMode ?? 'auto')
  const [h, setH] = useState(settings.weeklyGoalMin ? String(+(settings.weeklyGoalMin / 60).toFixed(2)).replace('.', ',') : '')
  const [q, setQ] = useState(String(settings.weeklyQuestionsGoal || ''))

  function save() {
    update({
      weeklyGoalMode: mode,
      weeklyGoalMin: Math.round((parseFloat(h.replace(',', '.')) || 0) * 60),
      weeklyQuestionsGoal: parseInt(q) || 0,
    })
    onClose()
  }

  return (
    <Modal
      title="Metas da semana"
      onClose={onClose}
      footer={
        <>
          <button className="btn ghost" onClick={onClose}>Cancelar</button>
          <button className="btn primary" onClick={save}><Icon name="check" /> Salvar</button>
        </>
      }
    >
      <div className="small muted">Escolha como acompanhar seu progresso semanal. Dá para mudar quando quiser.</div>

      <label className={'mode-card' + (mode === 'auto' ? ' on' : '')}>
        <input type="radio" name="wmode" checked={mode === 'auto'} onChange={() => setMode('auto')} />
        <div className="grow">
          <div className="row" style={{ gap: 8 }}><b>Automática</b><span className="tag ok">recomendada</span></div>
          <div className="small muted">Acompanha o seu planejamento: as horas são a soma das metas do calendário da semana, e as questões vêm do seu ritmo real (questões por hora).</div>
          {auto.hasPlan ? (
            <div className="mode-calc">
              <div>Esta semana: <b>{fmtMin(auto.minutes)}</b> de metas no calendário</div>
              <div>
                Questões: {fmtMin(auto.questionMin)} {auto.questionFromGoals ? 'de metas de questões' : '(metade do tempo planejado)'} × <b>{auto.qph} q/h</b> ≈ <b>{Math.round((auto.questionMin / 60) * auto.qph / 5) * 5} questões</b>
              </div>
              <div className="xs muted">
                {auto.qphFromHistory ? `Ritmo calculado com os seus registros de questões dos últimos ${QPH_WINDOW_DAYS} dias.` : `Estimativa de ${auto.qph} q/h até você registrar questões suficientes (20 ou mais).`}
              </div>
            </div>
          ) : (
            <div className="mode-calc">
              <b>Sem metas nesta semana</b>
              <div className="xs muted">Crie metas no calendário para a meta automática ter de onde partir. Até lá, valem os números do modo manual.</div>
            </div>
          )}
        </div>
      </label>

      <label className={'mode-card' + (mode === 'manual' ? ' on' : '')}>
        <input type="radio" name="wmode" checked={mode === 'manual'} onChange={() => setMode('manual')} />
        <div className="grow">
          <b>Manual</b>
          <div className="small muted">Você define os números. Valem para as próximas semanas até você mudar.</div>
          <div className="grid g2 mt">
            <label className="field"><span>Horas por semana</span><input className="in" inputMode="decimal" value={h} placeholder="Ex.: 28" onChange={(e) => setH(e.target.value)} /></label>
            <label className="field"><span>Questões por semana</span><input className="in" inputMode="numeric" value={q} placeholder="Ex.: 300" onChange={(e) => setQ(e.target.value.replace(/\D/g, ''))} /></label>
          </div>
        </div>
      </label>
    </Modal>
  )
}
