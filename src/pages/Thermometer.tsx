import { useMemo, useState } from 'react'
import { useData } from '../hooks'
import { live, useStore } from '../store'
import { useUI } from '../uiStore'
import { Icon } from '../components/Icon'
import { Empty, Modal, PctTag } from '../components/ui'
import { MockForm } from '../components/MockForm'
import { Picker } from '../components/Picker'
import { addDays, diffDays, fmtDate, today } from '../lib/date'
import { EXAM_KINDS, hasOfficialRule } from '../lib/exams'
import { holdOf } from '../lib/hold'
import { ENOUGH, WINDOW, atRisk, mockRecipe, mockSizes, readThermometer, type AreaReading, type GroupReading, type Reading } from '../lib/thermometer'
import type { ExamKind, ID, Plan } from '../types'

const dec = (n: number) => n.toFixed(1).replace('.', ',').replace(/,0$/, '')
const list = (a: string[]) => (a.length > 1 ? `${a.slice(0, -1).join(', ')} e ${a.at(-1)}` : a[0])
const hours = (min: number) => `${Math.floor(min / 60)}h${min % 60 ? String(min % 60).padStart(2, '0') : ''}`

const bandText = (r: Reading) => (r.rule.unit === 'percent' ? <>{r.low}% a {r.high}% <small>de acerto</small></> : <>de {r.low} a {r.high} <small>{r.rule.unit} de {r.max}</small></>)

function headline(r: Reading): string {
  const { pass, unit } = r.rule
  if (r.status === 'cedo') return `Faixa provisória: suas questões medem ${Math.round(100 * r.coverage)}% da prova. Um simulado é o jeito mais rápido de estreitar.`
  if (r.status === 'medio') return 'Acerto médio esperado, pelo peso de cada matéria no plano.'
  if (r.status === 'acima') return pass != null ? `Você passaria dos ${pass}${r.groups.some((g) => g.min != null) ? ' e do mínimo de cada grupo' : ''} até na ponta de baixo da faixa. Mantenha as revisões.` : 'Você passaria do mínimo de cada prova até na ponta de baixo da faixa.'
  const risk = r.groups.filter(atRisk).map((g) => g.name)
  const groups = risk.length ? ` ${risk.length > 1 ? 'Podem' : 'Pode'} ficar abaixo do mínimo: ${list(risk)}.` : ''
  if (pass == null) return groups.trim()
  if (r.high < pass) return `Hoje a faixa inteira fica abaixo dos ${pass}. Veja onde dá para ganhar mais ${unit}.${groups}`
  if (r.low >= pass) return `O total passa dos ${pass}.${groups}`
  return (r.mid >= pass ? `O centro da faixa (${r.mid}) passa dos ${pass}, mas ainda sem folga para um dia ruim.` : `Dá para chegar aos ${pass}, mas o centro da faixa (${r.mid}) ainda fica abaixo.`) + groups
}

/** faixa numa escala de 0 ao total; a marca é o mínimo para passar */
function Tube({ low, high, max, mark, status, slim }: { low: number; high: number; max: number; mark?: number; status: string; slim?: boolean }) {
  const at = (n: number) => `${Math.max(0, Math.min(100, (100 * n) / max))}%`
  return (
    <div className={'tube' + (slim ? ' slim' : '')}>
      {status !== 'vazio' && <i className={status} style={{ left: at(low), width: `calc(${at(high)} - ${at(low)})` }} />}
      {mark != null && <u style={{ left: at(mark) }} />}
    </div>
  )
}

const groupStatus = (r: Reading, g: GroupReading) => (r.status === 'vazio' || r.status === 'cedo' ? r.status : g.min == null ? 'medio' : !atRisk(g) ? 'acima' : g.high < g.min ? 'abaixo' : 'linha')

/** Estimativa da objetiva de cada concurso e a receita do caderno de simulado (contas em src/lib/thermometer.ts) */
export default function Thermometer() {
  const data = useData()
  const active = useStore((s) => s.activePlanId)
  // a escolha feita aqui vale até ela trocar o plano no topo
  const [pick, setPick] = useState<{ under: ID; id: ID } | null>(null)
  const t = today()
  const plans = useMemo(() => live(data.plans).filter((p) => !p.archived), [data.plans])
  const id = active !== 'all' ? active : pick?.under === active ? pick.id : null
  const readings = useMemo(() => plans.map((p) => readThermometer(data, p.id, t)).filter((r): r is Reading => !!r), [data, plans, t])

  if (id) return <PlanThermometer key={id} planId={id} onBack={active === 'all' ? () => setPick(null) : undefined} />
  if (!readings.length) return <div className="card"><Empty title="Nenhum plano com tópicos">Cadastre o edital de um concurso em Planos para ver o termômetro dele.</Empty></div>
  // parados por último; antes, as prioridades dela e o que tem metas perto de hoje, e então a prova mais próxima
  const near = new Set(live(data.goals).filter((g) => Math.abs(diffDays(g.date, t)) <= 14).map((g) => g.planId))
  const top = (r: Reading) => !!r.rule.first || near.has(r.plan.id)
  const sorted = [...readings].sort((a, b) => Number(!!holdOf(a.plan, t)) - Number(!!holdOf(b.plan, t)) || Number(top(b)) - Number(top(a)) || (a.plan.examDate ?? '9999').localeCompare(b.plan.examDate ?? '9999') || a.plan.name.localeCompare(b.plan.name))
  return (
    <div className="card">
      <span className="label">Se as provas fossem hoje</span>
      <div className="mt">
        {sorted.map((r) => (
          <button key={r.plan.id} className="thermo-row" onClick={() => setPick({ under: active, id: r.plan.id })}>
            <span className="row between wrap" style={{ gap: 4 }}>
              <span><b>{r.plan.name}</b>{holdOf(r.plan, t) && <span className="tag" style={{ marginLeft: 8 }}>pausado</span>}</span>
              <span className="small">{r.status === 'vazio' ? <span className="muted">sem questões ainda</span> : <b className="thermo-s">{bandText(r)}</b>}</span>
            </span>
            <Tube slim low={r.low} high={r.high} max={r.max} mark={r.rule.pass} status={r.status} />
            <span className="xs muted">
              {[
                r.plan.examDate && r.plan.examDate >= t ? `prova em ${fmtDate(r.plan.examDate, true)}` : 'prova sem data',
                r.rule.pass != null ? `mínimo ${r.rule.pass}` : r.groups.some((g) => g.min != null) ? 'mínimo por prova' : 'sem linha de corte',
                r.status !== 'vazio' && `${Math.round(100 * r.coverage)}% da prova medida`,
              ].filter(Boolean).join(' · ')}
            </span>
          </button>
        ))}
      </div>
      <div className="xs muted mt">Toque num concurso para ver as matérias e montar o simulado dele. Faixa clara quer dizer que ainda faltam questões para confiar no número.</div>
    </div>
  )
}

function PlanThermometer({ planId, onBack }: { planId: ID; onBack?: () => void }) {
  const data = useData()
  const go = useUI((s) => s.go)
  const [full, setFull] = useState(false)
  const [mock, setMock] = useState(false)
  const [exam, setExam] = useState(false)
  const t = today()
  const r = useMemo(() => readThermometer(data, planId, t), [data, planId, t])
  const before = useMemo(() => readThermometer(data, planId, addDays(t, -14)), [data, planId, t])
  const back = onBack && <button className="btn sm ghost" style={{ alignSelf: 'flex-start' }} onClick={onBack}><Icon name="left" size={14} /> Todos os concursos</button>
  if (!r) return <div className="stack">{back}<div className="card"><Empty title="Plano sem tópicos">Cadastre o edital deste plano para ver o termômetro.</Empty></div></div>

  const { rule, plan } = r
  const left = plan.examDate ? diffDays(plan.examDate, t) : -1
  const empty = r.status === 'vazio'
  const solid = (x: Reading | null) => !!x && x.status !== 'vazio' && x.status !== 'cedo'
  const delta = before && solid(before) && solid(r) ? r.mid - before.mid : null
  const unit = rule.unit === 'percent' ? 'ponto percentual' : rule.unit === 'pontos' ? 'ponto' : 'questão'
  const units = rule.unit === 'percent' ? 'pontos percentuais' : rule.unit === 'pontos' ? 'pontos' : 'questões'
  const gains = r.areas.filter((a) => a.gain != null && a.gain >= 0.5).sort((a, b) => b.gain! - a.gain!).slice(0, 3)
  const lack = (a: AreaReading) => a.questions * rule.pts[a.group] * (1 - a.points / ENOUGH)
  const blind = r.areas.filter((a) => a.score == null).sort((a, b) => lack(b) - lack(a))
  const sizes = mockSizes(rule)
  const size = full && sizes[1] ? sizes[1] : sizes[0]
  const recipe = mockRecipe(r, size.q)
  const mins = r.groups.filter((g) => g.min != null)
  const minText = (g: GroupReading) => (g.strict ? `acima de ${dec(g.min!)}` : `mínimo ${dec(g.min!)}`)

  const seen = (a: AreaReading) => [a.mock.total && `simulado ${a.mock.right}/${a.mock.total}`, a.daily.total && `dia a dia ${a.daily.right}/${a.daily.total}`].filter(Boolean).join(' · ') || 'nenhuma questão ainda'

  return (
    <div className="stack">
      {back}
      <div className="card">
        <div className="card-h">
          <span className="label">{plan.name}: se a prova fosse hoje</span>
          {left > 0 && <span className="small muted">faltam <b>{left}</b> {left === 1 ? 'dia' : 'dias'}</span>}
        </div>
        {empty ? (
          <>
            <div className="thermo-v">Sem questões ainda</div>
            <div className="small muted">O termômetro começa a marcar quando você registrar questões das matérias deste plano ou o primeiro simulado.</div>
          </>
        ) : (
          <>
            <div className="thermo-v">{bandText(r)}</div>
            <div className="small">{headline(r)}{delta != null && delta !== 0 && <span className="muted"> Em 14 dias, o centro da faixa {delta > 0 ? 'subiu' : 'caiu'} {Math.abs(delta)}.</span>}</div>
          </>
        )}
        <div className={'thermo' + (rule.pass == null ? ' plain' : '')} role="img" aria-label={(empty ? `Escala de 0 a ${r.max}` : `De ${r.low} a ${r.high}, numa escala de 0 a ${r.max}`) + (rule.pass != null ? `, com o mínimo em ${rule.pass}` : '')}>
          {rule.pass != null && <span className="mark" style={{ left: `${(100 * rule.pass) / r.max}%` }}>{rule.pass} para passar</span>}
          <Tube low={r.low} high={r.high} max={r.max} mark={rule.pass} status={r.status} />
          <div className="ends xs muted"><span>0</span><span>{r.max}{rule.unit === 'percent' && '%'}</span></div>
        </div>
        {mins.length > 0 && (
          <div className="thermo-groups">
            {mins.map((g) => (
              <div key={g.name}>
                <div className="row between small"><span>{g.name}</span><span className="muted">{!empty && <><b>{g.low} a {g.high}</b> de {g.max} · </>}{minText(g)}</span></div>
                <Tube slim low={g.low} high={g.high} max={g.max} mark={g.min || undefined} status={groupStatus(r, g)} />
              </div>
            ))}
          </div>
        )}
        <div className="xs muted" style={{ marginTop: 12 }}>
          {rule.old && <b>Regra de edital anterior, pode mudar. </b>}{rule.basis} {rule.note}
          {!hasOfficialRule(plan) && <> <button className="btn sm" style={{ marginLeft: 6 }} onClick={() => setExam(true)}>{plan.exam ? 'Mudar a regra' : 'Informar a regra da prova'}</button></>}
        </div>
      </div>

      <div className="grid g2">
        <div className="card">
          <span className="label">Onde dá para ganhar mais</span>
          {gains.map((a) => (
            <div key={a.key} className="list-item">
              <div className="grow">
                <b>{a.name}</b>
                <div className="small muted">Chegar a 80% de acerto aqui vale cerca de {dec(a.gain!)} {a.gain! < 1.95 ? unit : units} a mais.</div>
                {a.next.length > 0 && <div className="small">Comece por: {a.next.map((x) => x.title).join('; ')}</div>}
              </div>
              <span className="tag ok">+{dec(a.gain!)}</span>
            </div>
          ))}
          {!gains.length && <div className="small muted mt">{r.areas.some((a) => a.score != null) ? 'Nas matérias já medidas você está perto de 80% ou acima.' : 'Aparece quando alguma matéria tiver dados suficientes.'}</div>}
          {blind.length > 0 && (
            <div className="shared-note mt">
              <Icon name="target" size={16} />
              <span>Falta medir {blind.length === r.areas.length ? 'todas as matérias' : <>{blind.length} de {r.areas.length} matérias</>}. A que mais estreitaria a faixa é <b>{blind[0].name}</b>.</span>
            </div>
          )}
        </div>
        <div className="card">
          <div className="card-h">
            <span className="label">Caderno de simulado no TEC</span>
            {sizes.length > 1 && <div className="tabs" style={{ flexWrap: 'nowrap' }}>{sizes.map((x, i) => <button key={x.q} className={size === x ? 'on' : ''} onClick={() => setFull(i === 1)}>{x.q}</button>)}</div>}
          </div>
          <div className="small muted">{size.q} questões em {hours(size.minutes)}{sizes.length > 1 && (full ? ', a prova inteira' : ', meia prova')}. Ponha estas quantidades em “Editar quantidades”:</div>
          <div className="recipe small">
            {recipe.map((x) => <div key={x.subjectId}><span>{x.name}</span><b>{x.q}</b></div>)}
          </div>
          <ul className="small tips">
            <li>{rule.tec} Marque o tipo “Objetivas”, e não “Objetivas inéditas”, que são questões escritas pelo TEC.</li>
            <li>Remova as já resolvidas, as anuladas e as desatualizadas.</li>
            <li>Escolha “Questões aleatórias” e confira o gabarito só no fim.</li>
          </ul>
          <button className="btn primary sm" onClick={() => setMock(true)}><Icon name="plus" size={14} /> Lançar resultado</button>
        </div>
      </div>

      <div className="card flush">
        <div style={{ padding: '16px 20px 8px' }}>
          <span className="label">Matéria por matéria</span>
          <div className="xs muted">Últimos {WINDOW} dias. As questões de cada matéria são uma estimativa, porque {rule.unit === 'percent' ? 'não há prova cadastrada' : 'o edital não detalha todas'}.</div>
        </div>
        <table className="t thermo-t">
          <thead><tr><th>Matéria</th><th className="num"><span className="hide-m">{rule.unit === 'percent' ? 'Peso no ' : 'Questões na '}</span>{rule.unit === 'percent' ? 'plano' : 'prova'}</th><th className="num"><span className="hide-m">Seu </span>acerto</th></tr></thead>
          <tbody>
            {r.areas.map((a) => (
              <tr key={a.key}>
                <td>{a.name}<div className="xs muted">{seen(a)}</div></td>
                <td className="num">{a.questions < 0.5 ? '<1' : `~${Math.round(a.questions)}`}{rule.unit === 'percent' && '%'}</td>
                <td className="num">{a.score != null ? <PctTag pct={Math.round(100 * a.score)} /> : <span className="xs muted">sem dados<br />suficientes</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card">
        <span className="label">Como a conta é feita</span>
        <ul className="small tips">
          <li>O acerto de cada matéria vezes as questões esperadas dela{rule.blend ? '. O edital não divide as questões entre as matérias, então uso a média entre a estimativa do plano e uma divisão igual, e a faixa cobre as duas hipóteses.' : ', pelo peso que ela tem no seu plano.'}</li>
          {rule.kind === 'ce-' && <li>Cada erro desconta um acerto. A conta supõe que você responde a todos os itens.</li>}
          <li>Cada questão de simulado deste concurso vale por duas do dia a dia, porque mede a prova inteira. No dia a dia você treina o que acabou de estudar, e o acerto tende a sair mais alto.</li>
          <li>Questões de outros planos também contam quando o assunto é o mesmo. Se forem mais fáceis que as desta prova, o resultado fica otimista.</li>
          <li>Uma matéria tem dados suficientes com {ENOUGH} questões do dia a dia ou {ENOUGH / 2} de simulado. Antes disso, a faixa fica mais larga.</li>
          <li>Erros refeitos nas revisões não entram, porque você já conhecia a questão.</li>
        </ul>
        <button className="btn sm ghost" onClick={() => go('erros')}>Ver simulados e erros <Icon name="right" size={14} /></button>
      </div>
      {mock && <MockForm onClose={() => setMock(false)} preset={{ planId, label: `${plan.name}, ${size.q} questões`, minutes: size.minutes, rows: recipe }} />}
      {exam && <ExamForm plan={plan} onClose={() => setExam(false)} />}
    </div>
  )
}

/** Regra da prova, para concurso que o Lume ainda não conhece */
function ExamForm({ plan, onClose }: { plan: Plan; onClose: () => void }) {
  const savePlan = useStore((s) => s.savePlan)
  const [q, setQ] = useState(String(plan.exam?.q ?? ''))
  const [pass, setPass] = useState(String(plan.exam?.pass ?? ''))
  const [kind, setKind] = useState<ExamKind>(plan.exam?.kind ?? 'me5')
  const n = parseInt(q) || 0
  const p = parseInt(pass) || 0
  const digits = (v: string) => v.replace(/\D/g, '').slice(0, 3)
  const save = (exam: Plan['exam']) => { savePlan({ ...plan, exam }); onClose() }
  return (
    <Modal title="Regra da prova" onClose={onClose} footer={<>
      {plan.exam && <button className="btn ghost" onClick={() => save(undefined)}>Apagar regra</button>}
      <span className="grow" />
      <button className="btn ghost" onClick={onClose}>Cancelar</button>
      <button className="btn primary" disabled={!n || p > n} onClick={() => save({ q: n, kind, ...(p ? { pass: p } : {}) })}><Icon name="check" /> Salvar</button>
    </>}>
      <div className="grid g2">
        <label className="field"><span>Questões da objetiva</span><input className="in" inputMode="numeric" value={q} onChange={(e) => setQ(digits(e.target.value))} placeholder="Ex.: 80" /></label>
        <label className="field"><span>Mínimo para passar (se houver)</span><input className="in" inputMode="numeric" value={pass} onChange={(e) => setPass(digits(e.target.value))} placeholder="Ex.: 48" /></label>
      </div>
      <div className="field"><span>Tipo de questão</span><Picker value={kind} options={EXAM_KINDS.map((k) => ({ value: k.v, label: k.l }))} onChange={(v) => v && setKind(v as ExamKind)} placeholder="Escolha o tipo" ariaLabel="Tipo de questão" /></div>
      {p > n && n > 0 && <div className="small" style={{ color: 'var(--bad)' }}>O mínimo não pode passar do total de questões.</div>}
      <div className="xs muted">Use o que está no edital. Sem mínimo, o termômetro mostra a faixa sem linha de corte.</div>
    </Modal>
  )
}
