// Rotas de estudo: monta o cronograma de um plano a partir da relevância dos tópicos.
// Arquivo puro (sem React nem store).
//
// Expressa: mais cobrados primeiro, com tratamento completo; os demais no fim, com menos tempo e menos revisões.
// Tradicional: ordem do edital, alternando as disciplinas, com mais tempo e revisões para os mais cobrados.
// Personalizada: parte de uma das duas e muda ordem, corte, tempo, revisões, ciclos e tópicos.
//
// Cada dia recebe conteúdo novo só no tempo que sobra depois das questões e revisões que os tópicos
// já agendados vão gerar, então a data final conta com elas.
import type { Data, Goal, ID, Plan, RouteConfig, RouteKind, StudyLog, TopicTreatment } from '../types'
import { addDays, parseISO } from './date'
import { isPending, isStudyDay, rulesOf } from './goals'
import { goalVisible, holdOf } from './hold'
import { fmtRel, hasRelevance, relUnit } from './relevance'
import { effectiveReviews } from './reviews'
import { isTheory, reviewMinutes, routineOf } from './routine'
import { NEW_TOPICS } from './editaisData'
import { TOPIC_GUIDE } from './topicGuide'

const EDITAL_LEI = new Map(NEW_TOPICS.map((t) => [t.id, t.lei]))

export const ROUTES: { v: RouteKind; l: string; help: string }[] = [
  { v: 'expressa', l: 'Expressa', help: 'Começa pelo que mais cai. O menos cobrado fica para o fim, com menos tempo e menos revisões.' },
  { v: 'tradicional', l: 'Tradicional', help: 'Segue a ordem do edital e cobre tudo, com mais tempo e revisões para o que mais cai.' },
  { v: 'personalizada', l: 'Personalizada', help: 'Você escolhe a ordem, o corte, o tempo, as revisões e o que antecipar.' },
]
export const ROUTE_LABEL = Object.fromEntries(ROUTES.map((r) => [r.v, r.l])) as Record<RouteKind, string>

const without = (list: number[], drop: number[]) => {
  const out = list.filter((d) => !drop.includes(d))
  return out.length ? out : list
}

/** Configuração inicial da rota. O 1º ciclo são as disciplinas do ciclo de estudos do plano, se houver. */
export function defaultRoute(data: Data, plan: Plan, kind: RouteKind): RouteConfig {
  const ivs = data.settings.reviewIntervals
  const cycle = Object.values(data.cycles).find((c) => !c.deleted && c.planId === plan.id)
  const inCycle = new Set(cycle?.items.map((i) => i.subjectId))
  const all = plan.subjects.map((s) => s.subjectId)
  const first = all.filter((id) => inCycle.has(id))
  const express = kind !== 'tradicional' && hasRelevance(plan)
  return {
    kind,
    order: express ? 'relevancia' : 'edital',
    cut: 80,
    topMin: 90,
    lowMin: express ? 45 : 60,
    topIntervals: ivs,
    lowIntervals: without(ivs, express ? [14, 120] : [120]),
    first: first.length ? first : all,
    skip: [],
    pins: {},
  }
}

interface Item {
  id: ID
  subjectId: ID
  rel: number
}

/** Tópicos do plano que viram meta: os sem subtópicos. A relevância do tópico-pai é dividida entre os subtópicos. */
function planItems(data: Data, plan: Plan): Item[] {
  const items = new Map<ID, Item>()
  const alive = (id: ID) => !!data.topics[id] && !data.topics[id].deleted
  const inPlan = new Set(plan.subjects.flatMap((ps) => ps.topicIds).filter(alive))
  const kids = new Map<ID, ID[]>()
  for (const id of inPlan) {
    const p = data.topics[id].parentId
    if (p && inPlan.has(p)) kids.set(p, [...(kids.get(p) ?? []), id])
  }
  const byOrder = (a: ID, b: ID) => data.topics[a].order - data.topics[b].order
  const visit = (id: ID, subjectId: ID, extra: number) => {
    const rel = extra + (plan.relevance?.[id] ?? 0)
    const ks = [...(kids.get(id) ?? [])].sort(byOrder)
    if (ks.length) ks.forEach((k) => visit(k, subjectId, rel / ks.length))
    else if (!items.has(id)) items.set(id, { id, subjectId, rel })
  }
  for (const ps of plan.subjects) {
    const roots = ps.topicIds.filter((id) => inPlan.has(id) && !(data.topics[id].parentId && inPlan.has(data.topics[id].parentId!)))
    roots.sort((a, b) => (data.topics[a].subjectId === data.topics[b].subjectId ? byOrder(a, b) : 0)).forEach((id) => visit(id, ps.subjectId, 0))
  }
  return [...items.values()]
}

/** tópicos prioritários: os que somam `cut`% das questões, mais os antecipados. Sem dados de relevância, todos. */
function topOf(items: Item[], plan: Plan, cfg: RouteConfig): Set<ID> {
  if (!hasRelevance(plan)) return new Set(items.filter((x) => cfg.pins[x.id] !== 'low').map((x) => x.id))
  const total = items.reduce((a, x) => a + x.rel, 0)
  const out = new Set<ID>()
  let acc = 0
  for (const x of [...items].sort((a, b) => b.rel - a.rel)) {
    if (x.rel > 0 && acc < (total * cfg.cut) / 100 - 1e-9) out.add(x.id)
    acc += x.rel
  }
  for (const x of items) if (cfg.custom?.[x.id]?.must) out.add(x.id)
  for (const [id, pin] of Object.entries(cfg.pins)) {
    if (pin === 'top') out.add(id)
    else out.delete(id)
  }
  return out
}

/** mais cobrados primeiro, sem repetir a disciplina em seguida enquanto houver outra */
function byRelevance(items: Item[]): Item[] {
  const left = [...items].sort((a, b) => b.rel - a.rel)
  const out: Item[] = []
  while (left.length) {
    const last = out[out.length - 1]?.subjectId
    const i = Math.max(0, left.findIndex((x) => x.subjectId !== last))
    out.push(...left.splice(i, 1))
  }
  return out
}

/** ordem do edital, alternando as disciplinas de modo que todas avancem no mesmo passo */
function byEdital(items: Item[]): Item[] {
  const groups = new Map<ID, Item[]>()
  for (const x of items) groups.set(x.subjectId, [...(groups.get(x.subjectId) ?? []), x])
  return [...groups.values()]
    .flatMap((g, s) => g.map((x, i) => ({ x, at: (i + 0.5) / g.length, s })))
    .sort((a, b) => a.at - b.at || a.s - b.s)
    .map((e) => e.x)
}

export type Level = 'top' | 'low'

/** Tratamento de um tópico: o ajuste dele, depois a regra da disciplina, depois a faixa de cobrança. */
export function treatmentOf(cfg: RouteConfig, topicId: ID, subjectId: ID, level: Level): Required<Omit<TopicTreatment, 'must'>> {
  const c = cfg.custom?.[topicId]
  const mode = c?.mode ?? (cfg.practice?.includes(subjectId) ? 'questoes' : 'teoria')
  const [minutes, intervals] =
    mode === 'questoes' ? [cfg.practiceMin ?? 30, cfg.practiceIntervals ?? cfg.lowIntervals] : level === 'top' ? [cfg.topMin, cfg.topIntervals] : [cfg.lowMin, cfg.lowIntervals]
  return { mode, minutes: c?.minutes || minutes, intervals: c?.intervals ?? intervals }
}

export interface RouteStep {
  topicId: ID
  subjectId: ID
  rel: number
  level: Level
  /** veio antes da hora porque é base deste tópico */
  baseOf?: ID
}

/** Os tópicos do plano na ordem de estudo. Ficam de fora os concluídos e os que já tiveram a meta cumprida. */
export function routeSteps(data: Data, plan: Plan, cfg: RouteConfig): RouteStep[] {
  const all = planItems(data, plan)
  const top = topOf(all, plan, cfg)
  const met = metTopics(data, plan.id)
  const items = all.filter((x) => !cfg.skip.includes(x.subjectId) && cfg.custom?.[x.id]?.mode !== 'fora' && !data.topics[x.id].done && !met.has(x.id))
  const sort = cfg.order === 'relevancia' ? byRelevance : byEdital
  const first = new Set(cfg.first)
  const block = (x: Item) => {
    if (cfg.pins[x.id]) return cfg.pins[x.id] === 'top' ? 0 : 5
    const cycle = first.has(x.subjectId) ? 1 : 2
    return cfg.order === 'relevancia' && !top.has(x.id) ? cycle + 2 : cycle
  }
  const queue = [0, 1, 2, 3, 4, 5].flatMap((b) => sort(items.filter((x) => block(x) === b)))
  const byId = new Map(items.map((x) => [x.id, x]))
  const seen = new Set<ID>()
  const out: RouteStep[] = []
  const add = (x: Item, baseOf?: ID) => {
    if (seen.has(x.id)) return
    seen.add(x.id)
    const base = byId.get(TOPIC_GUIDE[x.id]?.base ?? '')
    if (base && cfg.pins[base.id] !== 'low') add(base, x.id)
    out.push({ topicId: x.id, subjectId: x.subjectId, rel: x.rel, level: top.has(x.id) ? 'top' : 'low', ...(baseOf ? { baseOf } : {}) })
  }
  queue.forEach((x) => add(x))
  return out
}

/** Metas do cronograma automático (de uma rota ou do import, que usa "Volta N" nas orientações e "Revisão da volta N"). As criadas à mão ficam. */
export const isScheduled = (g: Goal) => !!g.route || /^Volta \d+/.test(g.note) || /^Revisão da volta \d+/.test(g.title)

/** tópicos do plano cuja meta do cronograma já foi cumprida */
const metTopics = (data: Data, planId: ID) => new Set(Object.values(data.goals).filter((g) => !g.deleted && g.done && g.planId === planId && isScheduled(g)).map((g) => g.topicId))

export const replaceableGoals = (data: Data, planId: ID) => Object.values(data.goals).filter((g) => g.planId === planId && isPending(g) && isScheduled(g))

export interface RouteDay {
  date: string
  steps: (RouteStep & { minutes: number; mode: 'teoria' | 'questoes'; intervals: number[] })[]
}

export interface RoutePreview {
  days: RouteDay[]
  count: number
  top: number
  /** último dia com conteúdo novo */
  last: string | null
  /** dia em que os prioritários terminam */
  topLast: string | null
  /** % da relevância já vista na metade dos tópicos */
  half: number | null
  /** não coube em cinco anos: o tempo do dia não comporta esta rota */
  tooLong: boolean
  /** com data final: os tópicos que não couberam, na ordem em que entrariam */
  left: RouteStep[]
  /** % da relevância do plano que está no cronograma ou já foi estudada */
  covered: number | null
}

/** novos tópicos por dia, para o dia seguinte não virar só questões */
const MAX_PER_DAY = 3
const MAX_DAYS = 365 * 5
/** com tempo ou data limitados, quantos tópicos à frente procurar um que caiba na sobra do dia */
const LOOKAHEAD = 8
/** parte do tempo do plano que pode ir para conteúdo novo num dia, e o mínimo em minutos */
const NEW_SHARE = 2 / 3
const MIN_NEW = 60

/** `extra`: minutos a mais por dia, para comparar datas */
export function routePreview(data: Data, plan: Plan, cfg: RouteConfig, start: string, t: string, extra = 0): RoutePreview {
  const steps = routeSteps(data, plan, cfg)
  const rt = routineOf(data.settings)
  const { capacity: limit, restDays } = rulesOf(data.settings)
  const capacity = limit + extra
  const dayMin = cfg.dayMin ? cfg.dayMin + extra : null
  const load = new Map<string, number>()
  const plus = (d: string, m: number) => load.set(d, (load.get(d) ?? 0) + m)
  // com tempo só deste plano, o que é dos outros gasta primeiro o resto do dia
  const others = new Map<string, number>()
  const inPlan = new Set(plan.subjects.flatMap((ps) => ps.topicIds))
  const book = (d: string, m: number, mine: boolean) => (dayMin == null || mine ? plus(d, m) : others.set(d, (others.get(d) ?? 0) + m))
  // o que já está marcado: revisões pendentes e metas que não serão substituídas
  for (const r of effectiveReviews(Object.values(data.reviews).filter((x) => !x.deleted), t)) {
    if (r.status !== 'pendente') continue
    const due = r.dueDate < t ? t : r.dueDate
    if (due >= start) book(due, reviewMinutes(r, rt), inPlan.has(r.topicId))
  }
  const replaced = new Set(replaceableGoals(data, plan.id).map((g) => g.id))
  for (const g of Object.values(data.goals)) if (isPending(g) && !replaced.has(g.id) && g.date >= start && goalVisible(data, g)) book(g.date, g.minutes, g.planId === plan.id)

  const days: RouteDay[] = []
  let backlog = 0
  let othersBacklog = 0
  const queue = [...steps]
  const waiting = new Set(queue.map((s) => s.topicId))
  const looks = dayMin != null || cfg.until ? LOOKAHEAD : 1
  let d = start
  for (let n = 0; queue.length && n < MAX_DAYS && !(cfg.until && d > cfg.until); n++, d = addDays(d, 1)) {
    const dow = parseISO(d).getDay()
    const special = (rt.mockDay === dow ? rt.mockMin : 0) + (rt.errorsDay === dow ? rt.errorsMin : 0)
    const open = isStudyDay(d, restDays) ? Math.max(0, capacity - special) : 0
    const othersNeed = othersBacklog + (others.get(d) ?? 0)
    othersBacklog = Math.max(0, othersNeed - open)
    const time = dayMin == null ? open : Math.min(Math.max(0, open - othersNeed), Math.max(0, dayMin - special))
    const need = backlog + (load.get(d) ?? 0)
    backlog = Math.max(0, need - time)
    let free = Math.max(0, time - need)
    if (rt.mockDay === dow) continue // dia do simulado não recebe conteúdo novo
    const day: RouteDay = { date: d, steps: [] }
    // com tempo limitado, sobra parte do dia para as revisões que virão, em vez de semanas só com elas
    if (dayMin != null) free = Math.min(free, Math.max(MIN_NEW, dayMin * NEW_SHARE))
    while (queue.length && day.steps.length < MAX_PER_DAY) {
      const fits = (s: RouteStep, k: number) => {
        const { minutes } = treatmentOf(cfg, s.topicId, s.subjectId, s.level)
        // tópico maior que um dia inteiro fica sozinho num dia livre
        if (minutes > free && !(minutes > Math.min(capacity, dayMin ?? capacity) && !day.steps.length && time > 0 && need === 0)) return false
        // a base ainda não estudada continua vindo antes
        return k === 0 || !waiting.has(TOPIC_GUIDE[s.topicId]?.base ?? '')
      }
      const at = queue.slice(0, looks).findIndex(fits)
      if (at < 0) break
      const [s] = queue.splice(at, 1)
      waiting.delete(s.topicId)
      const { minutes, intervals: ivs, mode } = treatmentOf(cfg, s.topicId, s.subjectId, s.level)
      day.steps.push({ ...s, minutes, mode: mode === 'questoes' ? 'questoes' : 'teoria', intervals: ivs })
      free = Math.max(0, free - minutes)
      const theory = mode === 'teoria'
      for (const iv of ivs) plus(addDays(d, iv), theory && iv === 1 && rt.nextDayQuestions ? rt.questionsMin : rt.reviewMin)
      if (theory && rt.nextDayQuestions && !ivs.includes(1)) plus(addDays(d, 1), rt.questionsMin)
    }
    if (day.steps.length) days.push(day)
  }
  // só entra na conta o que foi agendado (sem data final, é tudo)
  const placed = days.flatMap((x) => x.steps)
  const total = placed.reduce((a, s) => a + s.rel, 0)
  const all = planItems(data, plan)
  const pending = new Set(steps.map((s) => s.topicId))
  const planned = new Set(placed.map((s) => s.topicId))
  // fora do cronograma: o que não coube e o que ela tirou sem ter estudado
  const met = metTopics(data, plan.id)
  const seen = all.filter((x) => planned.has(x.id) || (!pending.has(x.id) && (data.topics[x.id].done || met.has(x.id))))
  const allRel = all.reduce((a, x) => a + x.rel, 0)
  const half = placed.slice(0, Math.ceil(placed.length / 2)).reduce((a, s) => a + s.rel, 0)
  return {
    days,
    count: placed.length,
    top: placed.filter((s) => s.level === 'top').length,
    last: days[days.length - 1]?.date ?? null,
    topLast: days.filter((x) => x.steps.some((s) => s.level === 'top')).pop()?.date ?? null,
    half: total ? Math.round((100 * half) / total) : null,
    tooLong: !cfg.until && queue.length > 0,
    left: cfg.until ? queue : [],
    covered: allRel ? Math.round((100 * seen.reduce((a, x) => a + x.rel, 0)) / allRel) : null,
  }
}

function stepNote(data: Data, plan: Plan, cfg: RouteConfig, s: RouteDay['steps'][number]): string {
  const lei = TOPIC_GUIDE[s.topicId]?.lei ?? EDITAL_LEI.get(s.topicId)
  const top = s.level === 'top'
  return [
    `Rota ${ROUTE_LABEL[cfg.kind]} · ${hasRelevance(plan) ? `${top ? 'prioritário' : 'menos cobrado'} (${fmtRel(s.rel)} ${relUnit(plan)})` : plan.name}`,
    ...(s.baseOf ? [`Vem antes porque é base de: ${data.topics[s.baseOf]?.title}.`] : []),
    ...(lei ? [`Lei seca: ${lei}.`] : []),
    s.mode === 'questoes'
      ? 'Direto para as questões: cerca de 15 deste assunto. Abaixo de 70% de acerto, leia o PDF resumido e a lei seca só dos pontos que errou.'
      : top ? 'Teoria no PDF resumido e a lei seca. As questões deste assunto ficam para o dia seguinte.' : 'Leitura rápida: só o PDF resumido e os artigos principais. As questões ficam para o dia seguinte.',
  ].join('\n')
}

/** metas novas da rota, sem id */
export function routeGoals(data: Data, plan: Plan, cfg: RouteConfig, preview: RoutePreview, routeId: ID): Omit<Goal, 'id' | 'updatedAt'>[] {
  // metas criadas à mão no mesmo dia continuam na frente
  const replaced = new Set(replaceableGoals(data, plan.id).map((g) => g.id))
  const kept = new Map<string, number>()
  for (const g of Object.values(data.goals)) if (!g.deleted && !replaced.has(g.id)) kept.set(g.date, Math.max(kept.get(g.date) ?? 0, g.order + 1))
  return preview.days.flatMap((day) =>
    day.steps.map((s, i) => ({ date: day.date, order: (kept.get(day.date) ?? 0) + i, kind: s.mode === 'questoes' ? ('questoes' as const) : ('estudo' as const), title: '', subjectId: s.subjectId, topicId: s.topicId, minutes: s.minutes, note: stepNote(data, plan, cfg, s), planId: plan.id, route: routeId }))
  )
}

/**
 * Revisões de um tópico, em dias. Vale a rota do plano da meta ou do plano aberto; na visão de todos os
 * planos, a rota (de plano em andamento) que pede mais revisões. Sem rota, os intervalos dos Ajustes.
 */
export function intervalsFor(data: Data, topicId: ID | null, planId: ID | null, t: string): number[] {
  const base = data.settings.reviewIntervals
  if (!topicId) return base
  const plans = planId ? [data.plans[planId]] : Object.values(data.plans).filter((p) => !p.archived && !holdOf(p, t))
  let best: number[] | null = null
  for (const p of plans) {
    if (!p?.route || p.deleted) continue
    const items = planItems(data, p)
    if (!items.some((x) => x.id === topicId)) continue
    const item = items.find((x) => x.id === topicId)!
    const ivs = treatmentOf(p.route, topicId, item.subjectId, topOf(items, p, p.route).has(topicId) ? 'top' : 'low').intervals
    if (!best || ivs.length > best.length) best = ivs
  }
  return best ?? base
}

/**
 * Metas de rota que um estudo cumpre sem ter sido aberto por elas: o mesmo assunto, do mesmo jeito (teoria ou
 * questões) e por pelo menos metade do tempo. É assim que o que ela estuda por um plano conta no cronograma do outro.
 */
export function goalsMetBy(data: Data, l: Pick<StudyLog, 'topicId' | 'type' | 'minutes' | 'goalId'>): Goal[] {
  if (!l.topicId || l.goalId) return []
  const kind = isTheory(l.type) ? 'estudo' : l.type === 'questoes' ? 'questoes' : null
  return Object.values(data.goals).filter((g) => !!g.route && isPending(g) && g.topicId === l.topicId && g.kind === kind && l.minutes >= g.minutes / 2 && goalVisible(data, g))
}

/** Dá para desfazer enquanto nenhuma meta da rota foi cumprida. */
export function canUndoRoute(data: Data, plan: Plan): boolean {
  const r = plan.route
  return !!r && (r.replaced.length > 0 || !!r.prev) && !Object.values(data.goals).some((g) => g.route === r.id && !g.deleted && g.done)
}
