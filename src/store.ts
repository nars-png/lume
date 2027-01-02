import { create } from 'zustand'
import { applyMove, type Move } from './lib/move'
import { persist } from 'zustand/middleware'
import type { CalEvent, Collection, Cycle, Data, Goal, ID, Plan, PlanHold, Review, RouteConfig, Settings, StudyLog, Subject, Topic } from './types'
import type { Changes } from './lib/goals'
import { restartCycle, resumePreview, type ResumeOptions } from './lib/hold'
import { COLLECTIONS } from './types'
import { addDays, today } from './lib/date'
import { isTheory, routineOf } from './lib/routine'
import { canUndoRoute, goalsMetBy, intervalsFor, replaceableGoals, routeGoals, routePreview } from './lib/route'
import { isBulletinReading, parseBulletinId } from './lib/bulletins'
import { normPalette, type PaletteId } from './themes'
import { DEFAULT_SOUNDS, type SoundSettings } from './lib/sounds'
import { DEFAULT_MUSIC, type MusicSettings } from './lib/focusMusic'

export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36))
const now = () => Date.now()

export const PALETTE = ['#5b7cfa', '#f08c5a', '#3fb68b', '#c86bd6', '#e5b93a', '#4cb3d4', '#e0607e', '#8a7bd8', '#7cbf4a', '#d9784a', '#5aa9a0', '#b0846a']

export const DEFAULT_INTERVALS = [1, 7, 14, 30, 60, 120]

export function emptyData(): Data {
  return {
    subjects: {},
    topics: {},
    plans: {},
    logs: {},
    reviews: {},
    cycles: {},
    events: {},
    goals: {},
    bulletins: {},
    devices: {},
    challenges: {},
    dayTemplates: {},
    routineDays: {},
    activities: {},
    settings: { updatedAt: 0, reviewIntervals: DEFAULT_INTERVALS, weeklyGoalMin: 0, weeklyQuestionsGoal: 0 },
  }
}

export type TimerMode = 'cronometro' | 'timer' | 'pomodoro'
export type TimerModel = 'classico' | 'anel'
export type PomoPhase = 'estudo' | 'curta' | 'longa'

export interface PomoSettings {
  focusMin: number
  shortMin: number
  longMin: number
  /** sessões de estudo antes da pausa longa */
  rounds: number
  /** ao fim de uma pausa, a sessão de estudo começa sozinha */
  autoStart: boolean
  /** ao fim de uma sessão, a pausa começa sozinha */
  autoBreak: boolean
}

export interface TimerState {
  running: boolean
  startedAt: number | null
  /** tempo corrido da fase atual (ou do cronômetro) */
  accumulatedMs: number
  subjectId: ID | null
  topicId: ID | null
  mode: TimerMode
  /** duração escolhida no modo timer */
  targetMs: number
  /** timer chegou a zero */
  finished: boolean
  phase: PomoPhase
  /** sessão de estudo atual no pomodoro (1..rounds) */
  session: number
  /** tempo de estudo já concluído nas sessões anteriores do pomodoro */
  studiedMs: number
  pomo: PomoSettings
  /** sons de alarme (por aparelho) */
  sounds: SoundSettings
  /** o botão do cronômetro abre a tela cheia (true) ou a janela pequena: vale a última usada */
  full: boolean
  /** aparência da tela cheia: barra ou anel de progresso */
  model: TimerModel
  /** atalhos de duração do modo timer, em minutos */
  presets: number[]
  music: MusicSettings
}

export const DEFAULT_TIMER: TimerState = {
  running: false,
  startedAt: null,
  accumulatedMs: 0,
  subjectId: null,
  topicId: null,
  mode: 'cronometro',
  targetMs: 25 * 60000,
  finished: false,
  phase: 'estudo',
  session: 1,
  studiedMs: 0,
  pomo: { focusMin: 25, shortMin: 5, longMin: 15, rounds: 4, autoStart: false, autoBreak: false },
  sounds: DEFAULT_SOUNDS,
  full: false,
  model: 'classico',
  presets: [15, 25, 45, 60],
  music: DEFAULT_MUSIC,
}

export interface UIState {
  activePlanId: ID | 'all'
  theme: 'light' | 'dark'
  palette: PaletteId
  /** 2 = já passou pela troca do padrão Clássico → Clareira (dez/2026) */
  themeV?: number
  timer: TimerState
}

type Draft<T> = Omit<T, 'id' | 'updatedAt'> & { id?: ID }

interface Actions {
  set<C extends Collection>(col: C, item: Data[C][string]): void
  remove(col: Collection, id: ID): void
  replaceData(d: Data): void
  setUI(p: Partial<UIState>): void
  setTimer(p: Partial<TimerState>): void
  updateSettings(p: Partial<Settings>): void

  addSubject(name: string, color?: string): ID
  addTopic(subjectId: ID, parentId: ID | null, title: string): ID
  toggleTopicDone(id: ID, done?: boolean): void
  deleteTopic(id: ID): void
  mergeTopics(keepId: ID, dropId: ID): void
  savePlan(p: Draft<Plan>): ID
  addTopicToPlan(planId: ID, subjectId: ID, topicId: ID): void
  removeTopicFromPlan(planId: ID, topicId: ID): void
  /** muda o pai e a ordem de um tópico (preserva estudos, revisões e conclusão) */
  moveTopic(m: Move): void
  /** questions: teoria gera questões no dia seguinte (padrão: o que está no Ritmo do estudo).
   * bulletinReviews: dias das revisões do informativo lido.
   * reviews: auto = agenda só se o tópico não tem revisões pendentes; yes = agenda (refaz as pendentes); no = não agenda */
  saveLog(l: Draft<StudyLog>, opts?: { markDone?: boolean; reviews?: 'auto' | 'yes' | 'no'; intervals?: number[]; questions?: boolean; bulletinReviews?: number[] }): ID
  scheduleReviews(topicId: ID, subjectId: ID, fromDate: string, intervals?: number[]): void
  setReviewStatus(id: ID, status: Review['status']): void
  rescheduleReview(id: ID, date: string): void
  saveCycle(c: Draft<Cycle>): ID
  saveEvent(e: Draft<CalEvent>): ID
  saveGoal(g: Draft<Goal>): ID
  setGoalDone(id: ID, done: boolean): void
  /** marca o informativo como lido no dia; null = lido antes de usar a meta. A leitura normal entra por saveLog. */
  readBulletin(id: ID, date: string | null): void
  /** volta a edição para a fila e apaga o registro da leitura e as revisões pendentes dela */
  unreadBulletin(id: ID): void
  /** aplica remarcações e devolve as datas antigas (para desfazer) */
  applyGoalChanges(ch: Changes): Changes
  /** pausa ou para sem data de volta: as metas pendentes ficam guardadas */
  holdPlan(id: ID, kind: PlanHold['kind']): void
  /** volta no dia escolhido (hoje ou no futuro) e leva o cronograma para lá; `kind` = como fica até o dia chegar */
  resumePlan(id: ID, o: ResumeOptions & { kind: PlanHold['kind']; uncheckTopics?: boolean }): void
  /** troca as metas pendentes do cronograma do plano pelas da rota; as cumpridas e as criadas à mão ficam */
  applyRoute(id: ID, cfg: RouteConfig, start: string): void
  /** volta ao cronograma anterior à rota */
  undoRoute(id: ID): void
  endPlan(id: ID): void
  /** apaga metas pendentes e ciclo; com `whole`, também o plano. Estudos, revisões e tópicos ficam. */
  erasePlan(id: ID, whole: boolean): void
  loadDemo(): void
}

export type Store = Data & UIState & Actions

export const useStore = create<Store>()(
  persist(
    (setState, get) => {
      const put = <C extends Collection>(col: C, item: Data[C][string]) =>
        setState((s) => ({ [col]: { ...s[col], [item.id]: { ...item, updatedAt: now() } } }) as Partial<Store>)

      // a revisão curta de erros não conta no lugar das outras; as outras já incluem os erros
      const closeOlder = (r: Review) =>
        r.kind !== 'erros' &&
        Object.values(get().reviews).forEach((o) => {
          if (!o.deleted && o.id !== r.id && o.topicId === r.topicId && o.status === 'pendente' && (o.kind === 'erros' || o.dueDate < r.dueDate)) put('reviews', { ...o, status: 'feita', doneAt: r.doneAt ?? today() })
        })

      return {
        ...emptyData(),
        activePlanId: 'all',
        theme: 'light',
        palette: 'clareira',
        themeV: 2,
        timer: DEFAULT_TIMER,

        set: put,
        remove(col, id) {
          const it = get()[col][id]
          if (!it) return
          put(col, { ...it, deleted: true } as never)
          // sem o registro da leitura, o informativo volta para a fila
          if (col === 'logs' && isBulletinReading(it as StudyLog)) get().unreadBulletin((it as StudyLog).bulletinId!)
        },
        replaceData(d) {
          setState({ ...d })
        },
        setUI(p) {
          setState(p)
        },
        updateSettings(p) {
          setState((s) => ({ settings: { ...s.settings, ...p, updatedAt: now() } }))
        },
        setTimer(p) {
          setState((s) => ({ timer: { ...s.timer, ...p } }))
        },

        addSubject(name, color) {
          const n = Object.values(get().subjects).filter((s) => !s.deleted).length
          const s: Subject = { id: uid(), updatedAt: now(), name: name.trim(), color: color ?? PALETTE[n % PALETTE.length] }
          put('subjects', s)
          return s.id
        },
        addTopic(subjectId, parentId, title) {
          const siblings = Object.values(get().topics).filter((t) => !t.deleted && t.subjectId === subjectId && t.parentId === parentId)
          const t: Topic = { id: uid(), updatedAt: now(), subjectId, parentId, title: title.trim(), order: siblings.length }
          put('topics', t)
          return t.id
        },
        toggleTopicDone(id, done) {
          const t = get().topics[id]
          if (!t) return
          const v = done ?? !t.done
          put('topics', { ...t, done: v, doneAt: v ? t.doneAt ?? today() : undefined })
        },
        deleteTopic(id) {
          const s = get()
          const ids = [id, ...descendants(s.topics, id)]
          ids.forEach((tid) => s.remove('topics', tid))
          Object.values(s.plans).forEach((p) => {
            if (p.subjects.some((ps) => ps.topicIds.some((t) => ids.includes(t))))
              put('plans', { ...p, subjects: p.subjects.map((ps) => ({ ...ps, topicIds: ps.topicIds.filter((t) => !ids.includes(t)) })) })
          })
        },
        mergeTopics(keepId, dropId) {
          // Une dois tópicos equivalentes: tudo que estava no descartado passa para o mantido.
          const s = get()
          const keep = s.topics[keepId]
          const drop = s.topics[dropId]
          if (!keep || !drop || keepId === dropId) return
          Object.values(s.logs).forEach((l) => l.topicId === dropId && put('logs', { ...l, topicId: keepId, subjectId: keep.subjectId }))
          Object.values(s.reviews).forEach((r) => r.topicId === dropId && put('reviews', { ...r, topicId: keepId, subjectId: keep.subjectId }))
          Object.values(s.topics).forEach((t) => t.parentId === dropId && put('topics', { ...t, parentId: keepId }))
          Object.values(s.plans).forEach((p) => {
            if (!p.subjects.some((ps) => ps.topicIds.includes(dropId))) return
            put('plans', {
              ...p,
              subjects: p.subjects.map((ps) => ({
                ...ps,
                topicIds: Array.from(new Set(ps.topicIds.map((t) => (t === dropId ? keepId : t)))),
              })),
            })
          })
          if (drop.done && !keep.done) put('topics', { ...keep, done: true, doneAt: drop.doneAt })
          get().remove('topics', dropId)
        },
        savePlan(p) {
          const id = p.id ?? uid()
          put('plans', { ...(p as Plan), id })
          return id
        },
        addTopicToPlan(planId, subjectId, topicId) {
          const p = get().plans[planId]
          if (!p) return
          let subjects = p.subjects
          if (!subjects.some((ps) => ps.subjectId === subjectId)) subjects = [...subjects, { subjectId, topicIds: [], weight: 0, knowledge: 3 }]
          subjects = subjects.map((ps) => (ps.subjectId === subjectId && !ps.topicIds.includes(topicId) ? { ...ps, topicIds: [...ps.topicIds, topicId] } : ps))
          put('plans', { ...p, subjects })
        },
        moveTopic(m) {
          applyMove(get().topics, m).forEach((t) => put('topics', t))
        },
        removeTopicFromPlan(planId, topicId) {
          const p = get().plans[planId]
          if (!p) return
          const ids = [topicId, ...descendants(get().topics, topicId)]
          put('plans', { ...p, subjects: p.subjects.map((ps) => ({ ...ps, topicIds: ps.topicIds.filter((t) => !ids.includes(t)) })) })
        },
        saveLog(l, opts) {
          const s = get()
          const isNew = !l.id
          const id = l.id ?? uid()
          put('logs', { ...(l as StudyLog), id, ...(isNew && !l.createdAt ? { createdAt: Date.now() } : {}) })
          if (l.reviewId) {
            const r = s.reviews[l.reviewId]
            if (r && r.status !== 'feita') {
              put('reviews', { ...r, status: 'feita', doneAt: l.date })
              closeOlder(r)
            }
          }
          const rv = opts?.reviews ?? 'auto'
          if (isNew && l.topicId && rv !== 'no' && (rv === 'yes' || l.type !== 'revisao')) {
            const pending = Object.values(get().reviews).filter((r) => !r.deleted && r.topicId === l.topicId && r.status === 'pendente' && r.kind !== 'erros')
            if (rv === 'yes') pending.forEach((r) => put('reviews', { ...r, deleted: true }))
            if (rv === 'yes' || !pending.length) get().scheduleReviews(l.topicId, l.subjectId, l.date, opts?.intervals)
          }
          // cada dia de teoria pede questões no dia seguinte, mesmo que o assunto já tenha revisões agendadas
          if (isNew && l.topicId && isTheory(l.type) && (opts?.questions ?? routineOf(get().settings).nextDayQuestions)) {
            const due = addDays(l.date, 1)
            const same = Object.values(get().reviews).find((r) => !r.deleted && r.topicId === l.topicId && r.status === 'pendente' && r.dueDate === due && r.kind !== 'erros')
            if (same) put('reviews', { ...same, kind: 'questoes' })
            else put('reviews', { id: uid(), updatedAt: now(), topicId: l.topicId, subjectId: l.subjectId, intervalDays: 1, sourceDate: l.date, dueDate: due, status: 'pendente', kind: 'questoes' })
          }
          if (l.goalId) get().setGoalDone(l.goalId, true)
          else if (isNew) goalsMetBy(getData(), l as StudyLog).forEach((g) => get().setGoalDone(g.id, true))
          if (l.bulletinId && isBulletinReading(l)) {
            const bid = l.bulletinId
            get().readBulletin(bid, l.date)
            const pending = Object.values(get().reviews).filter((r) => !r.deleted && r.bulletinId === bid && r.status === 'pendente')
            if (isNew) {
              pending.forEach((r) => get().remove('reviews', r.id))
              for (const d of opts?.bulletinReviews ?? [])
                put('reviews', { id: uid(), updatedAt: now(), topicId: bid, bulletinId: bid, subjectId: l.subjectId, intervalDays: d, sourceDate: l.date, dueDate: addDays(l.date, d), status: 'pendente' })
            } else {
              // mudou a data da leitura: as revisões que ela não reagendou à mão andam junto
              pending.filter((r) => r.sourceDate !== l.date && r.dueDate === addDays(r.sourceDate, r.intervalDays)).forEach((r) => put('reviews', { ...r, sourceDate: l.date, dueDate: addDays(l.date, r.intervalDays) }))
            }
          }
          if (opts?.markDone && l.topicId) get().toggleTopicDone(l.topicId, true)
          return id
        },
        scheduleReviews(topicId, subjectId, fromDate, intervals) {
          for (const d of intervals ?? intervalsFor(getData(), topicId, null, today())) {
            put('reviews', { id: uid(), updatedAt: now(), topicId, subjectId, intervalDays: d, sourceDate: fromDate, dueDate: addDays(fromDate, d), status: 'pendente' })
          }
        },
        setReviewStatus(id, status) {
          const r = get().reviews[id]
          if (!r) return
          put('reviews', { ...r, status, doneAt: status === 'feita' ? today() : undefined })
          if (status === 'feita') closeOlder(r)
        },
        rescheduleReview(id, date) {
          const r = get().reviews[id]
          if (r) put('reviews', { ...r, dueDate: date })
        },
        saveCycle(c) {
          const id = c.id ?? uid()
          put('cycles', { ...(c as Cycle), id })
          return id
        },
        saveEvent(e) {
          const id = e.id ?? uid()
          put('events', { ...(e as CalEvent), id })
          return id
        },
        saveGoal(g) {
          const id = g.id ?? uid()
          put('goals', { ...(g as Goal), id })
          return id
        },
        setGoalDone(id, done) {
          const g = get().goals[id]
          if (g && !!g.done !== done) put('goals', { ...g, done, doneAt: done ? today() : undefined })
        },
        readBulletin(id, date) {
          put('bulletins', { id, updatedAt: now(), ...parseBulletinId(id), readAt: date })
        },
        unreadBulletin(id) {
          const s = get()
          const del = { deleted: true, updatedAt: now() }
          live(s.logs).filter((l) => l.bulletinId === id && isBulletinReading(l)).forEach((l) => put('logs', { ...l, ...del }))
          live(s.reviews).filter((r) => r.bulletinId === id && r.status === 'pendente').forEach((r) => put('reviews', { ...r, ...del }))
          s.remove('bulletins', id)
        },
        applyGoalChanges(ch) {
          const goals = get().goals
          const prev: Changes = {}
          const next = { ...goals }
          for (const [id, c] of Object.entries(ch)) {
            const g = goals[id]
            if (!g) continue
            prev[id] = { date: g.date, order: g.order, lateFrom: g.lateFrom }
            next[id] = { ...g, ...c, updatedAt: now() }
          }
          setState({ goals: next })
          return prev
        },
        holdPlan(id, kind) {
          const p = get().plans[id]
          if (p) put('plans', { ...p, hold: { kind, since: p.hold?.since ?? today() } })
        },
        resumePlan(id, { kind, uncheckTopics, ...o }) {
          const p = get().plans[id]
          if (!p) return
          const t = today()
          const r = resumePreview(getData(), id, o)
          const reopen = new Set(r.reopen)
          setState((s) => {
            const goals = { ...s.goals }
            for (const gid of new Set([...Object.keys(r.changes), ...r.reopen])) {
              goals[gid] = { ...goals[gid], ...r.changes[gid], ...(reopen.has(gid) ? { done: false, doneAt: undefined, lateFrom: undefined } : {}), updatedAt: now() }
            }
            return { goals }
          })
          if (o.mode === 'recomecar') {
            live(get().cycles).filter((c) => c.planId === id).forEach((c) => put('cycles', restartCycle(c, o.date, t, now(), o.zero)))
            if (o.zero && uncheckTopics) p.subjects.flatMap((ps) => ps.topicIds).forEach((tid) => get().topics[tid]?.done && get().toggleTopicDone(tid, false))
          }
          put('plans', { ...p, archived: false, endedAt: undefined, hold: o.date > t ? { kind, since: p.hold?.since ?? t, until: o.date } : undefined })
        },
        applyRoute(id, cfg, start) {
          const data = getData()
          const p = data.plans[id]
          if (!p) return
          const routeId = uid()
          const ts = now()
          const old = replaceableGoals(data, id)
          const goals = { ...data.goals }
          old.forEach((g) => (goals[g.id] = { ...g, deleted: true, updatedAt: ts }))
          for (const g of routeGoals(data, p, cfg, routePreview(data, p, cfg, start, today()), routeId)) {
            const gid = uid()
            goals[gid] = { ...g, id: gid, updatedAt: ts }
          }
          setState({ goals })
          const prev = p.route ? { ...p.route, prev: undefined } : undefined
          put('plans', { ...p, ...(p.nucleus ? { nucleus: { ...p.nucleus, stale: undefined } } : {}), route: { ...cfg, id: routeId, start, createdAt: today(), errorsInReviews: true, replaced: old.map((g) => g.id), prev } })
        },
        undoRoute(id) {
          const data = getData()
          const p = data.plans[id]
          if (!p?.route || !canUndoRoute(data, p)) return
          const { id: routeId, replaced, prev } = p.route
          const ts = now()
          const goals = { ...data.goals }
          Object.values(goals).forEach((g) => g.route === routeId && !g.deleted && (goals[g.id] = { ...g, deleted: true, updatedAt: ts }))
          replaced.forEach((gid) => goals[gid] && (goals[gid] = { ...goals[gid], deleted: false, updatedAt: ts }))
          setState({ goals })
          put('plans', { ...p, route: prev })
        },
        endPlan(id) {
          const p = get().plans[id]
          if (p) put('plans', { ...p, archived: true, endedAt: today(), hold: undefined })
          if (get().activePlanId === id) setState({ activePlanId: 'all' })
        },
        erasePlan(id, whole) {
          const s = get()
          setState({ goals: Object.fromEntries(Object.entries(s.goals).map(([gid, g]) => [gid, g.planId === id && !g.done && !g.deleted ? { ...g, deleted: true, updatedAt: now() } : g])) })
          live(s.cycles).filter((c) => c.planId === id).forEach((c) => s.remove('cycles', c.id))
          if (whole) s.remove('plans', id)
          else if (s.plans[id]) put('plans', { ...s.plans[id], hold: undefined, route: undefined })
        },
        loadDemo() {
          import('./demo').then((m) => m.loadDemo())
        },
      }
    },
    {
      name: 'lume-data-v1',
      partialize: (s) => {
        const out: Record<string, unknown> = { activePlanId: s.activePlanId, theme: s.theme, palette: s.palette, themeV: s.themeV, timer: s.timer, settings: s.settings }
        COLLECTIONS.forEach((c) => (out[c] = s[c]))
        return out as Partial<Store>
      },
      // estados salvos antes do timer/pomodoro não têm os campos novos
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<Store>
        const t = (p.timer ?? {}) as Partial<TimerState>
        return { ...current, ...p, palette: p.themeV === 2 ? normPalette(p.palette ?? current.palette) : migratePalette(p.palette), themeV: 2, timer: { ...DEFAULT_TIMER, ...t, pomo: mergePomo(t.pomo), sounds: { ...DEFAULT_SOUNDS, ...t.sounds }, music: { ...DEFAULT_MUSIC, ...t.music } } }
      },
    }
  )
)

/** antes havia uma opção só para começar sessões e pausas sozinho: quem a usava fica com as duas ligadas */
export function mergePomo(p: Partial<PomoSettings> | undefined): PomoSettings {
  return { ...DEFAULT_TIMER.pomo, ...p, autoBreak: p?.autoBreak ?? p?.autoStart ?? false }
}

// O Clareira virou o tema padrão: quem estava no Clássico (o antigo padrão) ou no Sage green passa para ele uma vez.
function migratePalette(p: string | undefined): PaletteId {
  return !p || p === 'classico' ? 'clareira' : normPalette(p)
}

export function descendants(topics: Record<ID, Topic>, id: ID): ID[] {
  const out: ID[] = []
  const walk = (pid: ID) =>
    Object.values(topics).forEach((t) => {
      if (!t.deleted && t.parentId === pid) {
        out.push(t.id)
        walk(t.id)
      }
    })
  walk(id)
  return out
}

/** lista de itens ativos (não excluídos) */
export function live<T extends { deleted?: boolean }>(rec: Record<string, T>): T[] {
  return Object.values(rec).filter((x) => !x.deleted)
}

export function getData(): Data {
  const s = useStore.getState()
  return { subjects: s.subjects, topics: s.topics, plans: s.plans, logs: s.logs, reviews: s.reviews, cycles: s.cycles, events: s.events, goals: s.goals, bulletins: s.bulletins, devices: s.devices, challenges: s.challenges, dayTemplates: s.dayTemplates, routineDays: s.routineDays, activities: s.activities, settings: s.settings }
}

/** Mescla dois estados por entidade, vencendo a versão mais recente (usado na sincronização) */
export function mergeData(a: Data, b: Data): Data {
  const out = emptyData()
  for (const c of COLLECTIONS) {
    const merged: Record<string, { updatedAt: number }> = { ...((a[c] ?? {}) as Record<string, { updatedAt: number }>) }
    for (const [id, item] of Object.entries((b[c] ?? {}) as Record<string, { updatedAt: number }>)) {
      if (!merged[id] || (item.updatedAt ?? 0) > (merged[id].updatedAt ?? 0)) merged[id] = item
    }
    ;(out as unknown as Record<string, unknown>)[c] = merged
  }
  out.settings = (b.settings?.updatedAt ?? 0) > (a.settings?.updatedAt ?? 0) ? b.settings : a.settings
  // a data do backup anda separada: salvar uma cópia não pode fazer ajustes antigos de um aparelho vencerem os novos
  const last = [a.settings?.lastBackup, b.settings?.lastBackup].filter((x) => !!x).sort().at(-1)
  if (last && out.settings.lastBackup !== last) out.settings = { ...out.settings, lastBackup: last }
  return out
}
