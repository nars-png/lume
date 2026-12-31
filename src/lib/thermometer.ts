// Termômetro do ENAP: quantos dos 48 acertos ela faria hoje, em faixa. Arquivo puro.
//
// O edital de 29/12/2026 lista 8 matérias e 80 questões, mas não diz quantas são de cada matéria. Por isso o peso
// é a média entre a estimativa do plano (Plan.relevance) e a divisão igual, e a faixa cobre os dois extremos.
import type { Data, ID, Plan, StudyLog, Topic } from '../types'
import { ENAP } from './editaisData'
import { addDays } from './date'
import { planSubjectOf, scopedLogs, scopeOf } from './stats'

export const ENAP_ID = ENAP.id
export const EXAM_Q = 80
export const PASS = 48
/** só conta o desempenho recente: o termômetro é de hoje */
export const WINDOW = 90
/** com estes pontos a matéria tem dados suficientes: 20 questões do dia a dia ou 10 de simulado */
export const ENOUGH = 20
/** cada questão de simulado vale por duas: prova inteira, sem consulta e com matérias misturadas */
const MOCK_WEIGHT = 2
/** sem dados, a conta vai do chute (1 em 5) a 80% de acerto */
const GUESS = 0.2
const BLIND_HIGH = 0.8
/** acerto que serve de alvo ao calcular onde dá para ganhar pontos */
export const TARGET = 0.8
/** 80% central da curva normal */
const Z = 1.28

export type AreaKey = 'const' | 'adm' | 'dh' | 'pc' | 'civil' | 'digital' | 'pp' | 'tgd'

const S = {
  const: '259427ba-5d71-522c-a9e9-5ed837892ed5',
  adm: '424fb91b-b22d-5ca5-abb2-f1f6ad38bb74',
  dh: '3daeb550-4770-592d-b147-6fbc208623da',
  pc: 'ffadab26-80d9-5625-9cde-560577fa0911',
  trib: '058e759e-5bfc-5d93-b4b1-2dafaf3a9920',
  civil: '289345d6-a7a2-5b8f-bf54-256e9fc1cd60',
  cons: '0a1c24b5-f9bc-5784-ba4c-af4446680e88',
  digital: '797073d7-056a-5e88-b019-079449d5b257',
  pp: '9f4b1a29-b490-5b4e-852d-47695323791d',
  tgd: '6ca33754-780a-5c2a-8236-2f1bac0edecb',
  agu: '20a61739-b0a3-5d32-8d39-176d7f5d7d48',
}

/** as 8 matérias, na ordem do edital; `subjectId` é a disciplina do Lume em que o simulado é lançado */
export const AREAS: { key: AreaKey; name: string; subjectId: ID }[] = [
  { key: 'const', name: 'Direito Constitucional', subjectId: S.const },
  { key: 'adm', name: 'Direito Administrativo', subjectId: S.adm },
  { key: 'dh', name: 'Direitos Humanos', subjectId: S.dh },
  { key: 'pc', name: 'Direito Processual Civil', subjectId: S.pc },
  { key: 'civil', name: 'Direito Civil', subjectId: S.civil },
  { key: 'digital', name: 'Direito Digital', subjectId: S.digital },
  { key: 'pp', name: 'Políticas Públicas', subjectId: S.pp },
  { key: 'tgd', name: 'Teoria Geral do Direito e Humanística', subjectId: S.tgd },
]

/** disciplinas do Lume que o edital cobra dentro de outra matéria */
const BY_SUBJECT: Record<ID, AreaKey> = {
  ...Object.fromEntries(AREAS.map((a) => [a.subjectId, a.key])),
  [S.trib]: 'pc', // execução fiscal: Processual Civil, eixo 8
  [S.cons]: 'civil', // consumidor: Civil, eixo 11
  [S.agu]: 'const', // AGU, representação e consultoria: Constitucional, eixo 8
}
const BY_TOPIC: Record<ID, AreaKey> = {
  '2a24649d-05a6-55e9-aa94-41d83fef5b9c': 'pc', // autocomposição: Processual Civil, eixo 12
  '53db5ea0-5231-59e2-a490-534f915721d0': 'pc', // arbitragem: idem
  '0c2f072d-f65d-50c5-8927-786afb16c62e': 'tgd', // deveres e prerrogativas dos membros: Humanística, eixo 14
  'd14b61ff-8769-5f55-8f8a-c799e8e28a1e': 'tgd', // ética na Advocacia Pública: idem
}

/** matéria do edital de um tópico; o subtópico segue o tópico-pai */
function areaOf(data: Data, subjectId: ID, topicId: ID | null): AreaKey | null {
  let cur = topicId
  for (let i = 0; cur && i < 20; i++) {
    if (BY_TOPIC[cur]) return BY_TOPIC[cur]
    cur = data.topics[cur]?.parentId ?? null
  }
  // sem tópico, uma questão de Tributário ou Consumidor pode ser de assunto que o ENAP não cobra
  if (!topicId) return AREAS.find((a) => a.subjectId === subjectId)?.key ?? null
  return BY_SUBJECT[subjectId] ?? null
}

const aliveTopics = (data: Data, ids: ID[]) => ids.map((id) => data.topics[id]).filter((t): t is Topic => !!t && !t.deleted)

/** peso de cada matéria segundo a relevância do plano (soma 1); null = plano sem relevância */
function planShares(data: Data, plan: Plan): Record<AreaKey, number> | null {
  const out = Object.fromEntries(AREAS.map((a) => [a.key, 0])) as Record<AreaKey, number>
  let total = 0
  for (const ps of plan.subjects)
    for (const t of aliveTopics(data, ps.topicIds)) {
      const a = areaOf(data, ps.subjectId, t.id)
      const v = plan.relevance?.[t.id] ?? 0
      if (!a) continue
      out[a] += v
      total += v
    }
  if (!total) return null
  for (const a of AREAS) out[a.key] /= total
  return out
}

/** reparte `n` questões inteiras pelos pesos, com a soma exata (maiores restos) */
export function split(n: number, shares: number[]): number[] {
  const raw = shares.map((s) => s * n)
  const out = raw.map(Math.floor)
  const rest = n - out.reduce((a, b) => a + b, 0)
  raw.map((v, i) => ({ i, r: v - Math.floor(v) })).sort((a, b) => b.r - a.r || a.i - b.i).slice(0, rest).forEach(({ i }) => out[i]++)
  return out
}

export interface AreaReading {
  key: AreaKey
  name: string
  subjectId: ID
  /** questões esperadas na prova */
  questions: number
  daily: { right: number; total: number }
  mock: { right: number; total: number }
  /** 0 a ENOUGH */
  points: number
  /** acerto ponderado; null = dados insuficientes para mostrar */
  score: number | null
  /** acerto usado na conta, completado com 50% enquanto faltam dados */
  used: number
  /** acertos a mais na prova se chegar a 80%; null = sem dados suficientes */
  gain: number | null
  /** por onde começar: os mais cobrados ainda não concluídos */
  next: Topic[]
}

export interface Reading {
  low: number
  high: number
  mid: number
  areas: AreaReading[]
  /** quanto da prova já está medido, 0 a 1 */
  coverage: number
  /** questões que entraram na conta */
  answered: number
  /** vazio = nenhuma questão; cedo = menos da metade da prova medida */
  status: 'vazio' | 'cedo' | 'acima' | 'linha' | 'abaixo'
}

/** acertos só das questões novas: refazer um erro não mede o que ela faria numa prova */
function fresh(l: StudyLog) {
  const total = Math.max(0, l.qTotal - (l.redo?.total ?? 0))
  return { total, right: Math.min(total, Math.max(0, l.qRight - (l.redo?.right ?? 0))) }
}

export function readThermometer(data: Data, t: string): Reading | null {
  const plan = data.plans[ENAP_ID]
  if (!plan || plan.deleted) return null
  const scope = scopeOf(data, ENAP_ID)
  const even = 1 / AREAS.length
  const est = planShares(data, plan)
  const tally = Object.fromEntries(AREAS.map((a) => [a.key, { daily: { right: 0, total: 0 }, mock: { right: 0, total: 0 } }])) as Record<AreaKey, Pick<AreaReading, 'daily' | 'mock'>>
  const from = addDays(t, -WINDOW)
  for (const l of scopedLogs(data, scope)) {
    if (l.date <= from || l.date > t || l.bulletinId || !l.qTotal) continue
    const a = areaOf(data, planSubjectOf(data, scope, l), l.topicId)
    if (!a) continue
    // simulado de outro concurso conta como questão comum
    const box = tally[a][l.routine === 'simulado' && l.mockPlan === ENAP_ID ? 'mock' : 'daily']
    const f = fresh(l)
    box.right += f.right
    box.total += f.total
  }

  const rows = AREAS.map((a) => {
    const { daily, mock } = tally[a.key]
    const raw = daily.total + MOCK_WEIGHT * mock.total
    const rate = raw ? (daily.right + MOCK_WEIGHT * mock.right) / raw : 0
    const miss = Math.max(0, 1 - raw / ENOUGH) // parte que ainda falta medir
    const used = (1 - miss) * rate + miss * 0.5
    // o tamanho da amostra é o de questões de verdade; o peso do simulado só muda a média
    const eff = raw ? raw ** 2 / (daily.total + MOCK_WEIGHT ** 2 * mock.total) : 0
    const variance = (used * (1 - used)) / Math.max(eff, ENOUGH / MOCK_WEIGHT)
    const s = est ? est[a.key] : even
    return { a, daily, mock, raw, rate, miss, used, variance, est: s, share: (s + even) / 2 }
  })

  /** centro e margem para uma divisão das questões */
  const guess = (w: (r: (typeof rows)[number]) => number) => {
    let mid = 0, sampling = 0, exam = 0, blind = 0
    for (const r of rows) {
      const q = EXAM_Q * w(r)
      mid += q * r.used
      sampling += q * q * r.variance
      exam += q * r.used * (1 - r.used) // sorte e azar do dia da prova
      blind += (q * r.miss * (BLIND_HIGH - GUESS)) / 2 // o que não foi medido soma direto, sem compensar
    }
    return { mid, half: Z * Math.sqrt(sampling + exam) + blind }
  }
  const all = [guess((r) => r.est), guess(() => even)]
  const mid = guess((r) => r.share).mid
  const low = Math.max(0, Math.round(Math.min(...all.map((g) => g.mid - g.half))))
  const high = Math.min(EXAM_Q, Math.round(Math.max(...all.map((g) => g.mid + g.half))))
  const coverage = rows.reduce((s, r) => s + r.share * (1 - r.miss), 0)
  const answered = rows.reduce((s, r) => s + r.daily.total + r.mock.total, 0)

  const topics = new Map<AreaKey, Topic[]>()
  for (const ps of plan.subjects)
    for (const x of aliveTopics(data, ps.topicIds)) {
      const a = areaOf(data, ps.subjectId, x.id)
      if (a && !x.done && (plan.relevance?.[x.id] ?? 0) > 0) topics.set(a, [...(topics.get(a) ?? []), x])
    }

  return {
    low, high, mid: Math.round(mid), coverage, answered,
    status: !answered ? 'vazio' : coverage < 0.5 ? 'cedo' : low >= PASS ? 'acima' : high < PASS ? 'abaixo' : 'linha',
    areas: rows.map((r) => ({
      key: r.a.key, name: r.a.name, subjectId: r.a.subjectId,
      questions: EXAM_Q * r.share,
      daily: r.daily, mock: r.mock,
      points: Math.min(ENOUGH, r.raw),
      score: r.miss > 0 ? null : r.rate,
      used: r.used,
      gain: r.miss > 0 ? null : EXAM_Q * r.share * Math.max(0, TARGET - r.rate),
      next: (topics.get(r.a.key) ?? []).sort((x, y) => (plan.relevance![y.id] ?? 0) - (plan.relevance![x.id] ?? 0)).slice(0, 2),
    })),
  }
}

/** quantas questões de cada matéria pôr no caderno do TEC */
export function mockRecipe(r: Reading, n: number): { subjectId: ID; name: string; q: number }[] {
  const q = split(n, r.areas.map((a) => a.questions / EXAM_Q))
  return r.areas.map((a, i) => ({ subjectId: a.subjectId, name: a.name, q: q[i] }))
}
