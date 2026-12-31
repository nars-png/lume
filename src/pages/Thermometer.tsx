import { useMemo, useState } from 'react'
import { useData } from '../hooks'
import { useUI } from '../uiStore'
import { Icon } from '../components/Icon'
import { PctTag } from '../components/ui'
import { MockForm } from '../components/MockForm'
import { addDays, diffDays, today } from '../lib/date'
import { AREAS, ENAP_ID, ENOUGH, EXAM_Q, PASS, WINDOW, mockRecipe, readThermometer, type AreaReading, type Reading } from '../lib/thermometer'

const at = (n: number) => `${(100 * n) / EXAM_Q}%`
const dec = (n: number) => n.toFixed(1).replace('.', ',').replace(/,0$/, '')

function headline(r: Reading): string {
  const known = Math.round(100 * r.coverage)
  if (r.status === 'cedo') return `Faixa provisória: suas questões medem ${known}% da prova. Um simulado de 40 questões é o jeito mais rápido de estreitar.`
  if (r.status === 'acima') return `Você passaria dos ${PASS} até na ponta de baixo da faixa. Mantenha as revisões.`
  if (r.status === 'abaixo') return `Hoje a faixa inteira fica abaixo dos ${PASS}. Veja abaixo onde dá para ganhar mais acertos.`
  return r.mid >= PASS ? `O centro da faixa (${r.mid}) passa dos ${PASS}, mas ainda sem folga: num dia ruim, faltariam acertos.` : `Dá para chegar aos ${PASS}, mas o centro da faixa (${r.mid}) ainda fica abaixo.`
}

/** Estimativa de acertos no ENAP e a receita do caderno de simulado (contas em src/lib/thermometer.ts) */
export default function Thermometer() {
  const data = useData()
  const go = useUI((s) => s.go)
  const [size, setSize] = useState<40 | 80>(40)
  const [mock, setMock] = useState(false)
  const t = today()
  const r = useMemo(() => readThermometer(data, t), [data, t])
  const before = useMemo(() => readThermometer(data, addDays(t, -14)), [data, t])
  if (!r) return null
  const exam = data.plans[ENAP_ID].examDate
  const left = exam ? diffDays(exam, t) : -1
  const empty = r.status === 'vazio'
  const solid = (x: Reading | null) => !!x && x.status !== 'vazio' && x.status !== 'cedo'
  const delta = before && solid(before) && solid(r) ? r.mid - before.mid : null
  const gains = r.areas.filter((a) => a.gain != null && a.gain >= 0.5).sort((a, b) => b.gain! - a.gain!).slice(0, 3)
  const blind = r.areas.filter((a) => a.score == null).sort((a, b) => b.questions * (1 - b.points / ENOUGH) - a.questions * (1 - a.points / ENOUGH))
  const recipe = mockRecipe(r, size)

  const seen = (a: AreaReading) => [a.mock.total && `simulado ${a.mock.right}/${a.mock.total}`, a.daily.total && `dia a dia ${a.daily.right}/${a.daily.total}`].filter(Boolean).join(' · ') || 'nenhuma questão ainda'

  return (
    <div className="stack">
      <div className="card">
        <div className="card-h">
          <span className="label">Se a prova fosse hoje</span>
          {left > 0 && <span className="small muted">faltam <b>{left}</b> {left === 1 ? 'dia' : 'dias'}</span>}
        </div>
        {empty ? (
          <>
            <div className="thermo-v">Sem questões ainda</div>
            <div className="small muted">O termômetro começa a marcar quando você registrar questões das matérias do ENAP ou o primeiro simulado.</div>
          </>
        ) : (
          <>
            <div className="thermo-v">de {r.low} a {r.high} <small>acertos de {EXAM_Q}</small></div>
            <div className="small">{headline(r)}{delta != null && delta !== 0 && <span className="muted"> Em 14 dias, o centro da faixa {delta > 0 ? 'subiu' : 'caiu'} {Math.abs(delta)}.</span>}</div>
          </>
        )}
        <div className="thermo" role="img" aria-label={empty ? `Escala de 0 a ${EXAM_Q}, com a meta em ${PASS}` : `De ${r.low} a ${r.high} acertos, com a meta em ${PASS}`}>
          <span className="mark" style={{ left: at(PASS) }}>{PASS} para passar</span>
          <div className="tube">
            {!empty && <i className={r.status} style={{ left: at(r.low), width: at(r.high - r.low) }} />}
            <u style={{ left: at(PASS) }} />
          </div>
          <div className="ends xs muted"><span>0</span><span>{EXAM_Q}</span></div>
        </div>
      </div>

      <div className="grid g2">
        <div className="card">
          <span className="label">Onde dá para ganhar mais acertos</span>
          {gains.map((a) => (
            <div key={a.key} className="list-item">
              <div className="grow">
                <b>{a.name}</b>
                <div className="small muted">Chegar a 80% de acerto aqui vale cerca de {dec(a.gain!)} {a.gain! < 1.95 ? 'questão' : 'questões'} a mais.</div>
                {a.next.length > 0 && <div className="small">Comece por: {a.next.map((x) => x.title).join('; ')}</div>}
              </div>
              <span className="tag ok">+{dec(a.gain!)}</span>
            </div>
          ))}
          {!gains.length && <div className="small muted mt">{r.areas.some((a) => a.score != null) ? 'Nas matérias já medidas você está perto de 80% ou acima.' : 'Aparece quando alguma matéria tiver dados suficientes.'}</div>}
          {blind.length > 0 && (
            <div className="shared-note mt">
              <Icon name="target" size={16} />
              <span>Falta medir {blind.length === AREAS.length ? 'todas as matérias' : <>{blind.length} de {AREAS.length} matérias</>}. A que mais estreitaria a faixa é <b>{blind[0].name}</b>.</span>
            </div>
          )}
        </div>
        <div className="card">
          <div className="card-h">
            <span className="label">Caderno de simulado no TEC</span>
            <div className="tabs" style={{ flexWrap: 'nowrap' }}>{([40, 80] as const).map((n) => <button key={n} className={size === n ? 'on' : ''} onClick={() => setSize(n)}>{n}</button>)}</div>
          </div>
          <div className="small muted">{size === 40 ? '40 questões, 2 horas, uma vez por semana.' : '80 questões, 4 horas, uma vez por mês, no lugar do simulado da semana.'} Ponha estas quantidades em “Editar quantidades”:</div>
          <div className="recipe small">
            {recipe.map((x) => <div key={x.subjectId}><span>{x.name}</span><b>{x.q}</b></div>)}
          </div>
          <ul className="small tips">
            <li>Tipo “Objetivas”, múltipla escolha, banca Cebraspe. Não marque “Objetivas inéditas”: são questões escritas pelo TEC.</li>
            <li>Remova as já resolvidas, as anuladas e as desatualizadas.</li>
            <li>Escolha “Questões aleatórias” e confira o gabarito só no fim.</li>
          </ul>
          <button className="btn primary sm" onClick={() => setMock(true)}><Icon name="plus" size={14} /> Lançar resultado</button>
        </div>
      </div>

      <div className="card flush">
        <div style={{ padding: '16px 20px 8px' }}>
          <span className="label">Matéria por matéria</span>
          <div className="xs muted">Últimos {WINDOW} dias. O edital não diz quantas questões cada matéria tem; a coluna é uma estimativa.</div>
        </div>
        <table className="t thermo-t">
          <thead><tr><th>Matéria</th><th className="num"><span className="hide-m">Questões na </span>prova</th><th className="num"><span className="hide-m">Seu </span>acerto</th></tr></thead>
          <tbody>
            {r.areas.map((a) => (
              <tr key={a.key}>
                <td>{a.name}<div className="xs muted">{seen(a)}</div></td>
                <td className="num">~{Math.round(a.questions)}</td>
                <td className="num">{a.score != null ? <PctTag pct={Math.round(100 * a.score)} /> : <span className="xs muted">sem dados<br />suficientes</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card">
        <span className="label">Como a conta é feita</span>
        <ul className="small tips">
          <li>O acerto de cada matéria vezes as questões esperadas dela. As questões esperadas são a média entre a estimativa do seu plano e uma divisão igual entre as 8 matérias, e a faixa cobre as duas hipóteses.</li>
          <li>Cada questão de simulado do ENAP vale por duas do dia a dia, porque mede a prova inteira. No dia a dia você treina o que acabou de estudar, e o acerto tende a sair mais alto.</li>
          <li>Uma matéria tem dados suficientes com {ENOUGH} questões do dia a dia ou {ENOUGH / 2} de simulado. Antes disso, a faixa fica mais larga.</li>
          <li>Erros refeitos nas revisões não entram, porque você já conhecia a questão.</li>
          <li>É uma estimativa, não uma garantia: questões mais fáceis que as da prova deixam o resultado otimista.</li>
        </ul>
        <button className="btn sm ghost" onClick={() => go('erros')}>Ver simulados e erros <Icon name="right" size={14} /></button>
      </div>
      {mock && <MockForm onClose={() => setMock(false)} preset={{ planId: ENAP_ID, label: `ENAP no TEC, ${size} questões`, rows: recipe }} />}
    </div>
  )
}
