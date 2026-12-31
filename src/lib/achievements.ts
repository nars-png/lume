// Medalhas: tudo sai dos registros, nada fica guardado. Apagar um estudo desfaz a conta, e dois aparelhos sempre concordam.
// Só entra o que aprova: revisar na hora, recuperar erro, fazer simulado, virar matéria fraca, manter a semana.
// De propósito, não há medalha por horas num dia nem por estudar de noite. Arquivo puro (sem React nem store).
import type { Data, StudyLog } from '../types'
import { addDays, diffDays, parseISO, startOfWeek } from './date'
import { completedChallenges } from './challenges'
import { LATE_OK } from './report'

export type FamilyId = 'primeira' | 'recomeco' | 'semanas' | 'sequencia' | 'revisoes' | 'erros' | 'simulados' | 'corte' | 'virada' | 'acertos' | 'dominio' | 'informativos' | 'desafios'

export interface Family {
  id: FamilyId
  name: string
  /** o que conta, em uma frase */
  rule: string
  levels: number[]
  /** unidade do que falta: [singular, plural] */
  unit: [string, string]
  /** valor é uma nota em %, não uma soma */
  percent?: boolean
}

/** faltar um dia de estudo na semana não apaga a semana */
export const WEEK_SLACK = 1
/** simulado menor que isso não vale para a nota de corte */
const MOCK_MIN = 30

export const FAMILIES: Family[] = [
  { id: 'semanas', name: 'Semana acesa', rule: 'Semanas em que você estudou nos seus dias de estudo. Um dia de falta não apaga a semana, e a folga nunca conta como falta.', levels: [1, 4, 8, 12, 26, 52], unit: ['semana', 'semanas'] },
  { id: 'sequencia', name: 'Fogo contínuo', rule: 'Dias de estudo em sequência. A folga da semana não quebra nem soma.', levels: [6, 12, 24, 48, 96], unit: ['dia', 'dias'] },
  { id: 'revisoes', name: 'Lamparina cheia', rule: 'Revisões feitas em dia, com até 2 dias de tolerância.', levels: [5, 25, 75, 150, 300, 600], unit: ['revisão', 'revisões'] },
  { id: 'erros', name: 'Risca o fósforo', rule: 'Questões que você tinha errado e acertou ao refazer na revisão.', levels: [5, 25, 75, 150, 300], unit: ['erro recuperado', 'erros recuperados'] },
  { id: 'virada', name: 'Amanhecer', rule: 'Matérias que estavam abaixo do seu mínimo e subiram pelo menos 10 pontos acima dele. Conta a partir de 20 questões antes e 30 depois.', levels: [1, 2, 4, 7, 10], unit: ['matéria', 'matérias'] },
  { id: 'dominio', name: 'Constelação', rule: 'Assuntos com 80% de acerto ou mais nas últimas 15 questões. Refazer erros antigos não conta.', levels: [3, 10, 25, 50, 100, 150], unit: ['assunto', 'assuntos'] },
  { id: 'acertos', name: 'Vaga-lumes', rule: 'Questões certas. A errada não soma aqui, mas pode virar um fósforo depois.', levels: [100, 500, 1000, 2500, 5000, 10000], unit: ['acerto', 'acertos'] },
  { id: 'simulados', name: 'Farol', rule: 'Simulados feitos, de qualquer concurso.', levels: [1, 4, 8, 16, 30], unit: ['simulado', 'simulados'] },
  { id: 'corte', name: 'Acima da linha', rule: 'Sua melhor nota em um simulado de 30 questões ou mais. O corte do ENAP é 60%.', levels: [60, 70, 80], unit: ['ponto', 'pontos'], percent: true },
  { id: 'informativos', name: 'Luz de leitura', rule: 'Informativos do STF e do STJ lidos.', levels: [1, 5, 15, 30, 60], unit: ['informativo', 'informativos'] },
  { id: 'desafios', name: 'Fogueira', rule: 'Desafios concluídos.', levels: [1, 3, 6, 12, 24], unit: ['desafio', 'desafios'] },
  { id: 'primeira', name: 'Primeira luz', rule: 'O primeiro estudo registrado no Lume.', levels: [1], unit: ['estudo', 'estudos'] },
  { id: 'recomeco', name: 'Luz na janela', rule: 'Voltar depois de 4 dias ou mais sem estudar e fazer 3 dias de estudo em uma semana. Recomeçar também é mérito.', levels: [1], unit: ['recomeço', 'recomeços'] },
]
export const FAMILY = Object.fromEntries(FAMILIES.map((f) => [f.id, f])) as Record<FamilyId, Family>

/** como o valor foi subindo: datas em ordem e valor que nunca desce */
type Track = { date: string; value: number }[]

export interface FamilyState {
  family: Family
  value: number
  /** níveis já conquistados (0 = nenhum) */
  level: number
  /** dia em que cada nível foi conquistado */
  dates: string[]
  /** alvo do próximo nível; null = coleção completa */
  next: number | null
  /** 0 a 1 até o próximo nível */
  progress: number
}

export const restDaysOf = (data: Data) => (data.settings.restDays?.length ? data.settings.restDays : [0])
/** dias de estudo que fazem a semana valer: todos menos um */
export const weekNeeds = (rest: number[]) => Math.max(1, 7 - new Set(rest).size - WEEK_SLACK)

const counts = (l: StudyLog) => l.minutes > 0 || l.qTotal > 0
const isRest = (d: string, rest: number[]) => rest.includes(parseISO(d).getDay())

/** uma entrada por acontecimento, somando `n` */
function sum(events: { date: string; n: number }[]): Track {
  let value = 0
  return events
    .filter((e) => e.n > 0)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
    .map((e) => ({ date: e.date, value: (value += e.n) }))
}
const each = (dates: string[]) => sum(dates.map((date) => ({ date, n: 1 })))

/** sequência de dias de estudo: pular um dia de folga não quebra, e estudar na folga não soma */
function streakTrack(days: string[], rest: number[]): Track {
  const out: Track = []
  let run = 0
  let best = 0
  let prev = ''
  for (const d of days) {
    let broke = !prev
    if (prev) for (let x = addDays(prev, 1); x < d && !broke; x = addDays(x, 1)) if (!isRest(x, rest)) broke = true
    if (broke) run = 0
    if (!isRest(d, rest)) run++
    prev = d
    if (run > best) out.push({ date: d, value: (best = run) })
  }
  return out
}

/** dias de estudo seguidos até hoje; hoje sem estudo ainda não quebra */
export function currentStreak(data: Data, t: string): number {
  const rest = restDaysOf(data)
  const days = new Set(Object.values(data.logs).filter((l) => !l.deleted && counts(l)).map((l) => l.date))
  let n = 0
  for (let d = days.has(t) ? t : addDays(t, -1); ; d = addDays(d, -1)) {
    if (isRest(d, rest)) {
      if (rest.length >= 7) return n
      continue
    }
    if (!days.has(d)) return n
    n++
  }
}

/** acerto das últimas `min` questões ou mais, a partir do registro `i` e sem passar de `from`; null = ainda são poucas */
function windowPct(logs: { r: number; q: number }[], i: number, min: number, from = 0): number | null {
  let r = 0
  let q = 0
  for (let k = i; k >= from; k--) {
    r += logs[k].r
    q += logs[k].q
    if (q >= min) return (100 * r) / q
  }
  return null
}

/** questões novas de cada estudo (sem os erros refeitos), em ordem, por assunto ou matéria */
function byKey(logs: StudyLog[], key: (l: StudyLog) => string | null) {
  const out = new Map<string, { date: string; r: number; q: number }[]>()
  for (const l of logs) {
    const k = key(l)
    const q = l.qTotal - (l.redo?.total ?? 0)
    if (!k || q <= 0) continue
    const list = out.get(k) ?? []
    list.push({ date: l.date, r: Math.max(0, l.qRight - (l.redo?.right ?? 0)), q })
    out.set(k, list)
  }
  return out
}

function tracks(data: Data, t: string): Record<FamilyId, Track> {
  const logs = Object.values(data.logs)
    .filter((l) => !l.deleted && l.date <= t && counts(l))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.createdAt ?? a.updatedAt) - (b.createdAt ?? b.updatedAt)))
  const rest = restDaysOf(data)
  const days = [...new Set(logs.map((l) => l.date))]

  const need = weekNeeds(rest)
  const perWeek = new Map<string, string[]>()
  for (const d of days) perWeek.set(startOfWeek(d), [...(perWeek.get(startOfWeek(d)) ?? []), d])
  const weeks = [...perWeek.values()].filter((w) => w.length >= need).map((w) => w[need - 1])

  // fazer uma revisão dá baixa nas mais antigas do mesmo assunto: conta uma por assunto e dia
  const onTime = new Map<string, string>()
  for (const r of Object.values(data.reviews)) {
    if (r.deleted || r.status !== 'feita' || !r.doneAt || r.doneAt > t || diffDays(r.doneAt, r.dueDate) > LATE_OK) continue
    onTime.set(`${r.topicId} ${r.doneAt}`, r.doneAt)
  }

  // um simulado por dia e concurso: as notas de dois concursos no mesmo dia não se misturam
  const mocks = new Map<string, { date: string; r: number; q: number }>()
  for (const l of logs.filter((x) => x.routine === 'simulado')) {
    const key = `${l.date} ${l.mockPlan ?? ''}`
    const m = mocks.get(key) ?? { r: 0, q: 0 }
    mocks.set(key, { date: l.date, r: m.r + l.qRight, q: m.q + l.qTotal })
  }
  const cut: Track = []
  for (const m of mocks.values()) {
    const pct = m.q >= MOCK_MIN ? Math.floor((100 * m.r) / m.q) : 0
    if (pct > (cut.at(-1)?.value ?? 0)) cut.push({ date: m.date, value: pct })
  }

  const min = data.settings.minScore ?? 70
  const strong = Math.min(95, min + 10)
  const turned: string[] = []
  for (const list of byKey(logs, (l) => l.subjectId).values()) {
    list.some((_, i) => {
      const weak = windowPct(list, i, 20)
      if (weak == null || weak >= min) return false
      // conta uma vez por matéria: a virada é contra o ponto mais baixo, não um vai e vem
      const j = list.findIndex((x, k) => k > i && x && (windowPct(list, k, 30, i + 1) ?? 0) >= strong)
      if (j > 0) turned.push(list[j].date)
      return true
    })
  }
  const mastered: string[] = []
  for (const list of byKey(logs, (l) => l.topicId).values()) {
    const i = list.findIndex((_, k) => (windowPct(list, k, 15) ?? 0) >= 80)
    if (i >= 0) mastered.push(list[i].date)
  }

  let back = ''
  for (let i = 1; i < days.length && !back; i++) {
    if (diffDays(days[i], days[i - 1]) > 4 && days[i + 2] && diffDays(days[i + 2], days[i]) < 7) back = days[i + 2]
  }

  return {
    primeira: each(days.slice(0, 1)),
    recomeco: each(back ? [back] : []),
    semanas: each(weeks),
    sequencia: streakTrack(days, rest),
    revisoes: each([...onTime.values()]),
    erros: sum(logs.map((l) => ({ date: l.date, n: l.redo?.right ?? 0 }))),
    simulados: each([...mocks.values()].map((m) => m.date)),
    corte: cut,
    virada: each(turned),
    acertos: sum(logs.map((l) => ({ date: l.date, n: l.qRight }))),
    dominio: each(mastered),
    informativos: each(Object.values(data.bulletins ?? {}).filter((b) => !b.deleted && b.readAt && b.readAt <= t).map((b) => b.readAt!)),
    desafios: each(completedChallenges(data, t).map((c) => c.doneOn)),
  }
}

export function achievements(data: Data, t: string): FamilyState[] {
  const all = tracks(data, t)
  return FAMILIES.map((family) => {
    const track = all[family.id]
    const value = track.at(-1)?.value ?? 0
    const dates = family.levels.filter((n) => n <= value).map((n) => track.find((x) => x.value >= n)!.date)
    const next = family.levels[dates.length] ?? null
    return { family, value, level: dates.length, dates, next, progress: next ? value / next : 1 }
  })
}

export interface Medal {
  /** ex.: "semanas:4" */
  id: string
  family: Family
  /** 1 = primeiro nível */
  level: number
  target: number
  date: string
}

/** medalhas conquistadas, da mais recente para a mais antiga */
export const earnedMedals = (states: FamilyState[]): Medal[] =>
  states
    .flatMap((s) => s.dates.map((date, i) => ({ id: `${s.family.id}:${s.family.levels[i]}`, family: s.family, level: i + 1, target: s.family.levels[i], date })))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.level - a.level))

export const totalMedals = FAMILIES.reduce((a, f) => a + f.levels.length, 0)

/** as medalhas mais perto de sair, só entre as que já começaram */
export const nearest = (states: FamilyState[], n = 1) => states.filter((s) => s.next && s.value > 0).sort((a, b) => b.progress - a.progress).slice(0, n)

const nf = new Intl.NumberFormat('pt-BR')
export const fmtN = (n: number) => nf.format(n)

/** "faltam 3 revisões" */
export function missingText(s: FamilyState): string {
  if (!s.next) return 'completa'
  const n = s.next - s.value
  if (s.family.percent) return s.value ? `sua melhor nota é ${s.value}%, falta chegar a ${s.next}%` : `falta um simulado com ${s.next}%`
  return `${n === 1 ? 'falta' : 'faltam'} ${fmtN(n)} ${s.family.unit[n === 1 ? 0 : 1]}`
}
/** "4 semanas", "70% no simulado" */
export const targetText = (f: Family, n: number) => (f.percent ? `${n}% em um simulado` : `${fmtN(n)} ${f.unit[n === 1 ? 0 : 1]}`)
