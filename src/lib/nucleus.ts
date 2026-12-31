// Núcleo: um plano que concilia dois ou mais planos já analisados (com relevância). Arquivo puro.
//
// O conteúdo é calculado a partir dos planos de origem e continua acompanhando: quando a relevância ou o edital
// de um deles muda, `syncNucleus` refaz o núcleo. O que ela mudar à mão no núcleo (tirar, incluir ou editar) fica.
import type { Data, ID, Nucleus, NucleusScope, Plan, PlanSubject, RouteConfig } from '../types'
import { addDays } from './date'
import { AGU_UNIFICADO } from './editaisData'
import { PAUSA_NUCLEO } from './fixes'
import { hasRelevance, paretoTiers } from './relevance'
import { defaultRoute } from './route'

export const SCOPES: { v: NucleusScope; l: string; help: string }[] = [
  { v: 'cobrados', l: 'Enxuto', help: 'Só o que mais cai em cada prova. O resto fica no plano de cada cargo.' },
  { v: 'equilibrado', l: 'Equilibrado', help: 'O que mais cai em cada prova e mais tudo o que é comum a todas.' },
  { v: 'tudo', l: 'Completo', help: 'Todos os tópicos de todos os editais escolhidos.' },
]

/** Planos que podem entrar num núcleo. Ficam de fora os outros núcleos e as médias antigas, que contariam a mesma prova duas vezes. */
export function eligible(data: Data): Plan[] {
  return Object.values(data.plans)
    .filter((p) => !p.deleted && !p.nucleus && p.id !== PAUSA_NUCLEO.planId && p.id !== AGU_UNIFICADO && hasRelevance(p) && p.subjects.some((s) => s.topicIds.length))
    .sort((a, b) => Number(!!a.archived) - Number(!!b.archived) || (a.examDate ?? '9').localeCompare(b.examDate ?? '9') || a.name.localeCompare(b.name))
}

/** "AU — Advogado da União" → "AU"; "ENAM 2027" → "ENAM" */
export const shortName = (p: Plan) => p.name.split(/\s+[—–-]\s+|\s*\(/)[0].replace(/\s+\d{4}$/, '').trim() || p.name

export const listNames = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}`)

export const nucleusName = (sources: Plan[], end: string) => `Núcleo Jurídico ${listNames(sources.map(shortName))} ${end.slice(0, 4)}`.replace(/\s+/g, ' ').trim()

/** os planos de origem, na ordem escolhida; null se algum foi apagado ou ainda não chegou a este aparelho */
export function sourcesOf(data: Data, from: ID[]): Plan[] | null {
  const list = from.map((id) => data.plans[id])
  return list.length > 1 && list.every((p) => p && !p.deleted) ? list : null
}

interface Content {
  subjects: PlanSubject[]
  relevance: Record<ID, number>
}

/** O conteúdo do núcleo: tópicos do alcance escolhido, com a média da relevância. Cada prova vale o mesmo. */
export function nucleusContent(data: Data, sources: Plan[], scope: NucleusScope): Content {
  const alive = (id: ID) => !!data.topics[id] && !data.topics[id].deleted
  const parents = (id: ID) => {
    const out: ID[] = []
    for (let p = data.topics[id].parentId; p && data.topics[p] && !out.includes(p); p = data.topics[p].parentId) out.push(p)
    return out
  }
  const sets = sources.map((p) => new Set(p.subjects.flatMap((s) => s.topicIds).filter(alive)))
  const all = new Set(sets.flatMap((s) => [...s]))
  const chosen = new Set<ID>()
  if (scope === 'tudo') all.forEach((id) => chosen.add(id))
  else {
    sources.forEach((p) => paretoTiers(data, p).forEach((t, id) => t != null && t >= 2 && chosen.add(id)))
    // quem estuda o tópico-pai estuda o subtópico, então ele também é comum
    if (scope === 'equilibrado') for (const id of all) if (sets.every((s) => s.has(id) || parents(id).some((p) => s.has(p)))) chosen.add(id)
    // o subtópico entra junto com o tópico-pai que estiver em algum dos editais
    for (const id of [...chosen]) parents(id).forEach((p) => all.has(p) && chosen.add(p))
  }

  // as provas somam totais um pouco diferentes; todas passam a valer 100
  const totals = sources.map((p, i) => [...sets[i]].reduce((a, id) => a + (p.relevance?.[id] ?? 0), 0))
  const relevance: Record<ID, number> = {}
  for (const id of chosen) {
    const sum = sources.reduce((a, p, i) => a + (sets[i].has(id) && totals[i] ? (100 * (p.relevance?.[id] ?? 0)) / totals[i] : 0), 0)
    relevance[id] = Math.round((1000 * sum) / sources.length) / 1000
  }

  const subjects = new Map<ID, PlanSubject>()
  for (const p of sources) {
    for (const ps of p.subjects) {
      const ids = ps.topicIds.filter((id) => chosen.has(id))
      if (!ids.length) continue
      const cur = subjects.get(ps.subjectId)
      subjects.set(ps.subjectId, cur ? { ...cur, topicIds: [...new Set([...cur.topicIds, ...ids])], weight: Math.max(cur.weight, ps.weight) } : { ...ps, topicIds: ids })
    }
  }
  const weightOf = (s: PlanSubject) => s.topicIds.reduce((a, id) => a + relevance[id], 0)
  return { subjects: [...subjects.values()].sort((a, b) => weightOf(b) - weightOf(a)), relevance }
}

/**
 * Leva o conteúdo novo para o plano sem perder o que ela mudou. `nucleus.auto` guarda o que foi gerado da última
 * vez: o que está lá e não está no plano ela tirou; o que está no plano e não está lá ela incluiu; número diferente ela editou.
 */
export function mergeNucleus(plan: Pick<Plan, 'subjects' | 'relevance'>, auto: Record<ID, number>, next: Content): Content {
  const mine = new Set(plan.subjects.flatMap((s) => s.topicIds))
  const removed = (id: ID) => id in auto && !mine.has(id)
  const subjects: PlanSubject[] = plan.subjects.map((ps) => {
    const gen = next.subjects.find((s) => s.subjectId === ps.subjectId)?.topicIds ?? []
    const keep = ps.topicIds.filter((id) => !(id in auto) || id in next.relevance)
    return { ...ps, topicIds: [...new Set([...keep, ...gen.filter((id) => !removed(id))])] }
  })
  for (const s of next.subjects) {
    if (subjects.some((x) => x.subjectId === s.subjectId)) continue
    const topicIds = s.topicIds.filter((id) => !removed(id))
    if (topicIds.length) subjects.push({ ...s, topicIds })
  }
  const inPlan = new Set(subjects.flatMap((s) => s.topicIds))
  const relevance: Record<ID, number> = {}
  for (const id of inPlan) {
    const v = plan.relevance?.[id]
    const edited = v != null && v !== auto[id]
    const value = edited ? v : next.relevance[id]
    if (value != null) relevance[id] = value
  }
  // disciplina que esvaziou porque saiu dos editais sai junto; a que ela criou vazia fica
  return { subjects: subjects.filter((s) => s.topicIds.length || !plan.subjects.find((x) => x.subjectId === s.subjectId)?.topicIds.length), relevance }
}

export type NucleusConfig = Pick<Nucleus, 'from' | 'scope' | 'start' | 'end'>

/** Os campos do plano para esta configuração: um núcleo novo ou o `current` refeito. null = falta plano de origem. */
export function buildNucleus(data: Data, cfg: NucleusConfig, current?: Plan): Pick<Plan, 'subjects' | 'relevance' | 'relevanceSource' | 'nucleus'> | null {
  const sources = sourcesOf(data, cfg.from)
  if (!sources) return null
  const next = nucleusContent(data, sources, cfg.scope)
  const old = current?.nucleus
  const changed = !old || old.start !== cfg.start || old.end !== cfg.end || !sameValues(old.auto, next.relevance)
  const content = current ? mergeNucleus(current, current.nucleus?.auto ?? {}, next) : next
  return {
    ...content,
    relevanceSource: `Média de ${listNames(sources.map(shortName))}, com o mesmo peso para cada prova`,
    nucleus: { from: cfg.from, scope: cfg.scope, start: cfg.start, end: cfg.end, auto: next.relevance, ...(current?.route && (changed || old?.stale) ? { stale: true } : {}) },
  }
}

const sameValues = (a: Record<ID, number>, b: Record<ID, number>) => {
  const k = Object.keys(a)
  return k.length === Object.keys(b).length && k.every((id) => a[id] === b[id])
}

/** O núcleo atualizado, ou null se nada mudou nos planos de origem (ou se ele foi encerrado). */
export function syncNucleus(data: Data, plan: Plan): Plan | null {
  const n = plan.nucleus
  if (!n || plan.deleted || plan.archived) return null
  const built = buildNucleus(data, n, plan)
  if (!built || sameValues(built.nucleus!.auto, n.auto)) return null
  return { ...plan, ...built }
}

/** a última semana fica para revisões, quando couber */
const REVIEW_DAYS = 7

/** Rota inicial do núcleo: mais cobrados primeiro, dentro do período dele. null = o período já acabou. */
export function nucleusRoute(data: Data, plan: Plan, t: string): { cfg: RouteConfig; start: string } | null {
  const n = plan.nucleus
  if (!n || n.end <= t) return null
  const start = n.start > t ? n.start : t
  const last = addDays(n.end, -REVIEW_DAYS)
  return { start, cfg: { ...defaultRoute(data, plan, 'expressa'), until: last > start ? last : n.end } }
}
