// Desafios: metas curtas que ela aceita (no máximo 3 por vez), sugeridas a partir do plano e do que está mais fraco.
// O progresso sai dos registros; só o desafio aceito fica guardado (coleção `challenges`).
import type { Challenge, ChallengeKind, ChallengeTarget, Data, ID, Plan, StudyLog } from '../types'
import { addDays, diffDays, fmtDate } from './date'
import { ENAP } from './editaisData'
import { ENAP_START } from './enapRoute'
import { effectiveReviews } from './reviews'
import { openErrors } from './routine'
import { logInScope, scopeOf } from './stats'

export const MAX_ACTIVE = 3
/** os dias de estudo pedidos numa semana sempre deixam a folga e mais um dia livres */
const WEEK_DAYS = 5

export interface Suggestion {
  key: string
  kind: ChallengeKind
  title: string
  why: string
  start: string
  end: string
  targets: ChallengeTarget[]
  planId?: ID
  subjectId?: ID
  /** tem data marcada: não dá para escolher quando começa */
  fixed?: boolean
}

export interface TargetState extends ChallengeTarget {
  value: number
  met: boolean
}
export interface ChallengeState {
  challenge: Challenge
  targets: TargetState[]
  /** 0 a 1, média das metas */
  progress: number
  status: 'futuro' | 'ativo' | 'concluido' | 'encerrado'
  /** dia em que cumpriu tudo */
  doneOn: string | null
}

const live = <T extends { deleted?: boolean }>(r: Record<ID, T> | undefined) => Object.values(r ?? {}).filter((x) => !x.deleted)

/** valor de cada meta contando de `start` até `until` */
function measure(data: Data, c: Challenge, logs: StudyLog[], until: string): TargetState[] {
  const ls = logs.filter((l) => l.date <= until)
  const add = (f: (l: StudyLog) => number) => ls.reduce((a, l) => a + f(l), 0)
  // revisões, metas e tópicos seguem o mesmo recorte dos estudos: o plano ou a disciplina do desafio
  const scope = c.planId ? scopeOf(data, c.planId) : null
  const mine = (x: { topicId: ID | null; subjectId: ID | null }) => (!c.subjectId || x.subjectId === c.subjectId) && (!scope?.plan || logInScope(data, scope, x as StudyLog))
  const inside = (d?: string | null) => !!d && d >= c.start && d <= until
  return c.targets.map((g) => {
    let value = 0
    switch (g.metric) {
      case 'dias': value = new Set(ls.filter((l) => l.minutes > 0 || l.qTotal > 0).map((l) => l.date)).size; break
      case 'minutos': value = add((l) => l.minutes); break
      case 'questoes': value = add((l) => l.qTotal); break
      case 'aproveitamento': {
        const q = add((l) => l.qTotal)
        value = q ? Math.floor((100 * add((l) => l.qRight)) / q) : 0
        break
      }
      case 'erros': value = add((l) => l.redo?.right ?? 0); break
      case 'simulados': value = new Set(ls.filter((l) => l.routine === 'simulado' && (!c.planId || !l.mockPlan || l.mockPlan === c.planId)).map((l) => `${l.date} ${l.mockPlan ?? ''}`)).size; break
      case 'revisoes': value = new Set(live(data.reviews).filter((r) => r.status === 'feita' && inside(r.doneAt) && ((!c.planId && !c.subjectId) || (!r.bulletinId && mine(r)))).map((r) => `${r.topicId} ${r.doneAt}`)).size; break
      case 'metas': value = live(data.goals).filter((x) => x.done && (!c.planId || x.planId === c.planId) && (!c.subjectId || x.subjectId === c.subjectId) && inside(x.doneAt)).length; break
      case 'topicos': value = live(data.topics).filter((x) => x.done && inside(x.doneAt?.slice(0, 10)) && mine({ topicId: x.id, subjectId: x.subjectId })).length; break
      case 'paginas': value = add((l) => l.pages); break
      case 'informativos': value = live(data.bulletins).filter((b) => inside(b.readAt)).length; break
      case 'manual': value = new Set((c.marks ?? []).filter(inside)).size; break
    }
    return { ...g, value, met: value >= g.goal }
  })
}

export function challengeState(data: Data, c: Challenge, t: string): ChallengeState {
  const scope = c.planId ? scopeOf(data, c.planId) : null
  const logs = live(data.logs).filter((l) => l.date >= c.start && l.date <= c.end && (!c.subjectId || l.subjectId === c.subjectId) && (!scope?.plan || (!l.bulletinId && logInScope(data, scope, l))))
  const last = t < c.end ? t : c.end
  let doneOn: string | null = null
  if (t >= c.start) {
    // o acerto pode cair depois: vale o primeiro dia em que tudo estava cumprido
    for (let d = c.start; d <= last && !doneOn; d = addDays(d, 1)) if (measure(data, c, logs, d).every((x) => x.met)) doneOn = d
  }
  const targets = measure(data, c, logs, doneOn ?? last)
  const progress = doneOn ? 1 : targets.reduce((a, x) => a + Math.min(1, x.value / Math.max(1, x.goal)), 0) / Math.max(1, targets.length)
  return { challenge: c, targets, progress, doneOn, status: doneOn ? 'concluido' : t < c.start ? 'futuro' : t > c.end ? 'encerrado' : 'ativo' }
}

export function challengeStates(data: Data, t: string): ChallengeState[] {
  return live(data.challenges).map((c) => challengeState(data, c, t)).sort((a, b) => (a.challenge.end < b.challenge.end ? -1 : a.challenge.end > b.challenge.end ? 1 : 0))
}
export const isOpen = (s: ChallengeState) => s.status === 'ativo' || s.status === 'futuro'
export const completedChallenges = (data: Data, t: string) => challengeStates(data, t).filter((s): s is ChallengeState & { doneOn: string } => !!s.doneOn)

/** desafio criado por ela: limite do período e o que impede de salvar */
export const MAX_DAYS = 180

export interface ChallengeDraft {
  title: string
  start: string
  end: string
  targets: ChallengeTarget[]
}
export function draftProblem(d: ChallengeDraft): string | null {
  if (!d.title.trim()) return 'Dê um nome ao desafio.'
  if (!d.start || !d.end) return 'Complete as datas.'
  const days = diffDays(d.end, d.start) + 1
  if (days < 1) return 'O último dia precisa ser depois do primeiro.'
  if (days > MAX_DAYS) return `O período vai até ${MAX_DAYS} dias.`
  if (!d.targets.length) return 'Escolha pelo menos uma meta.'
  for (const x of d.targets) {
    if (!(x.goal > 0)) return 'Preencha o número de cada meta.'
    if (x.metric === 'manual' && !x.label?.trim()) return 'Escreva o que você vai marcar.'
    if ((x.metric === 'dias' || x.metric === 'manual') && x.goal > days) return `O período tem ${days} ${days === 1 ? 'dia' : 'dias'}: a meta não pode pedir mais que isso.`
    if (x.metric === 'aproveitamento' && x.goal > 100) return 'O acerto vai até 100%.'
  }
  // sem um mínimo de questões, uma única questão certa fecharia o desafio
  if (d.targets.some((x) => x.metric === 'aproveitamento') && !d.targets.some((x) => x.metric === 'questoes')) return 'Junto do acerto, escolha quantas questões.'
  return null
}

const usable = (p: Plan | undefined): p is Plan => !!p && !p.deleted && !p.archived && !p.hold

/** Desafios que fazem sentido agora, começando em `start`. Os que ela já aceitou e estão abertos não se repetem. */
export function suggestions(data: Data, start: string, t: string): Suggestion[] {
  const out: Suggestion[] = []
  const end = addDays(start, 6)
  const logs = live(data.logs).filter((l) => l.date <= t)
  const plans = live(data.plans).filter(usable)

  // volta depois de uma pausa: meta pequena, na frente das outras
  const last = logs.reduce((m, l) => (l.date > m ? l.date : m), '')
  if (last && diffDays(t, last) > 4) out.push({ key: 'retomada', kind: 'retomada', title: 'Volta leve', why: `Seu último estudo foi em ${fmtDate(last, true)}. Três dias na semana bastam para reacender.`, start, end, targets: [{ metric: 'dias', goal: 3 }] })

  const planWeek = (p: Plan, from: string, to: string): ChallengeTarget[] => {
    const goals = live(data.goals).filter((g) => g.planId === p.id && !g.done && g.date >= from && g.date <= to).length
    return [{ metric: 'dias', goal: WEEK_DAYS }, goals >= 5 ? { metric: 'metas', goal: Math.ceil(goals * 0.8) } : { metric: 'minutos', goal: WEEK_DAYS * (p.route?.dayMin ?? 120) }]
  }
  const debut = new Set<ID>()
  for (const p of plans) {
    const s = p.route?.start ?? (p.id === ENAP.id ? ENAP_START : '')
    if (!s || diffDays(s, t) > 14 || diffDays(t, s) > 1) continue
    debut.add(p.id)
    out.push({ key: 'estreia:' + p.id, kind: 'estreia', title: `Primeira semana: ${p.name}`, why: 'É a semana que dá o ritmo do cronograma. A folga e mais um dia ficam livres.', start: s, end: addDays(s, 6), targets: planWeek(p, s, addDays(s, 6)), planId: p.id, fixed: true })
  }
  // planos com metas na semana, mais o que ela mais estudou nos últimos 14 dias (a mesma matéria conta para vários planos)
  const recent = logs.filter((l) => l.date > addDays(t, -14) && !l.bulletinId)
  const studied = plans.filter((p) => !p.nucleus).map((p) => ({ p, n: recent.filter((l) => logInScope(data, scopeOf(data, p.id), l)).length }))
  const top = studied.sort((a, b) => b.n - a.n)[0]
  for (const { p } of studied) {
    if (debut.has(p.id)) continue
    const planned = live(data.goals).some((g) => g.planId === p.id && !g.done && g.date >= start && g.date <= end)
    if (planned || (p === top.p && top.n >= 5)) out.push({ key: 'semana:' + p.id, kind: 'semana', title: `Semana firme: ${p.name}`, why: 'Cinco dias de estudo, com a folga e mais um dia livres.', start, end, targets: planWeek(p, start, end), planId: p.id })
  }

  const due = new Set(effectiveReviews(live(data.reviews), t).filter((r) => r.status === 'pendente' && r.dueDate <= end).map((r) => r.topicId)).size
  if (due >= 4) {
    const goal = Math.min(Math.ceil(due * 0.8), 30)
    out.push({ key: 'revisoes', kind: 'revisoes', title: 'Memória em dia', why: `${due} assuntos têm revisão até ${fmtDate(end, true)}. O desafio pede ${goal}.`, start, end, targets: [{ metric: 'revisoes', goal }] })
  }

  const open = [...openErrors(data.logs, t).values()].reduce((a, e) => a + e.count, 0)
  if (open >= 8) out.push({ key: 'erros', kind: 'erros', title: 'Acerto de contas', why: `Você tem ${open} erros em aberto. Refaça nas revisões: só conta o que acertar.`, start, end, targets: [{ metric: 'erros', goal: Math.min(20, Math.ceil(open / 2)) }] })

  const min = data.settings.minScore ?? 70
  const score = new Map<ID, { r: number; q: number }>()
  for (const l of logs) {
    const q = l.qTotal - (l.redo?.total ?? 0)
    if (l.date < addDays(t, -60) || q <= 0) continue
    const s = score.get(l.subjectId) ?? { r: 0, q: 0 }
    score.set(l.subjectId, { r: s.r + l.qRight - (l.redo?.right ?? 0), q: s.q + q })
  }
  const weak = [...score].map(([id, s]) => ({ id, pct: (100 * s.r) / s.q, q: s.q })).filter((x) => x.q >= 20 && x.pct < min && data.subjects[x.id] && !data.subjects[x.id].deleted).sort((a, b) => a.pct - b.pct)[0]
  if (weak) out.push({ key: 'virada:' + weak.id, kind: 'virada', title: `Virar o jogo: ${data.subjects[weak.id].name}`, why: `Hoje você acerta ${Math.floor(weak.pct)}% (${weak.q} questões em 60 dias). O mínimo que você definiu é ${min}%.`, start, end: addDays(start, 13), targets: [{ metric: 'questoes', goal: 60 }, { metric: 'aproveitamento', goal: min }], subjectId: weak.id })

  out.push({ key: 'questoes', kind: 'questoes', title: 'Quinze por dia', why: 'Um bloco de 30 minutos em cinco dias da semana.', start, end, targets: [{ metric: 'questoes', goal: 75 }, { metric: 'dias', goal: WEEK_DAYS }] })
  out.push({ key: 'simulados', kind: 'simulados', title: 'Mês de simulados', why: 'Três simulados em quatro semanas, com uma semana de margem.', start, end: addDays(start, 27), targets: [{ metric: 'simulados', goal: 3 }] })

  const taken = new Set(challengeStates(data, t).filter((s) => isOpen(s) || (s.doneOn && s.challenge.end >= start)).map((s) => s.challenge.key))
  return out.filter((s) => !taken.has(s.key))
}
