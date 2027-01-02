// Página Rotina: o dia em blocos de horário, a partir de modelos, com planejado x feito. Arquivo puro.
//
// Cada dia segue o modelo do seu dia da semana. Ao ajustar ou marcar um bloco, o dia ganha um registro próprio
// (RoutineDay) e deixa de acompanhar o modelo. O tempo de estudo não é marcado aqui: vem dos registros de estudo.
import type { Activity, BlockKind, Data, DayBlock, DayTemplate, ID, RoutineDay, StudyLog } from '../types'
import { addDays, fmtMin, parseISO } from './date'
import { logEnd } from './agenda'

export interface Kind {
  v: string
  l: string
  icon: string
  color: string
  /** tem planejado x feito */
  tracked?: boolean
}

const BUILTIN: (Kind & { v: BlockKind })[] = [
  { v: 'estudo', l: 'Estudo', icon: 'book', color: 'var(--k-estudo)', tracked: true },
  { v: 'trabalho', l: 'Trabalho', icon: 'briefcase', color: 'var(--k-trabalho)', tracked: true },
  { v: 'treino', l: 'Treino', icon: 'dumbbell', color: 'var(--k-treino)', tracked: true },
  { v: 'descanso', l: 'Descanso', icon: 'couch', color: 'var(--k-descanso)', tracked: true },
  { v: 'lazer', l: 'Lazer', icon: 'tv', color: 'var(--k-lazer)', tracked: true },
  { v: 'leitura', l: 'Leitura', icon: 'openbook', color: 'var(--k-leitura)', tracked: true },
  { v: 'refeicao', l: 'Refeição', icon: 'food', color: 'var(--k-neutro)' },
  { v: 'pessoal', l: 'Casa e pessoal', icon: 'home', color: 'var(--k-neutro)' },
  { v: 'sono', l: 'Sono', icon: 'moon', color: 'var(--k-neutro)' },
  { v: 'fora', l: 'Fora de casa', icon: 'car', color: 'var(--k-fora)' },
]

/** cores e ícones das atividades criadas por ela */
export const ACT_COLORS = ['#a8483a', '#5a5fb8', '#77782a', '#8a6042', '#5f6f80', '#8d3f6b', '#c2641f', '#3d72b0', '#4d8a3c', '#8a5fb0', '#b5820f', '#c4487a']
export const ACT_ICONS = ['health', 'heart', 'people', 'cart', 'car', 'plane', 'phone', 'scale', 'cap', 'music', 'game', 'paw', 'gift', 'sun', 'flame', 'target']

export interface Kinds {
  /** tipos que ela pode escolher */
  list: Kind[]
  /** inclui atividade excluída, que continua nos dias antigos */
  of(kind: string): Kind
}

export function kindsOf(activities: Data['activities'] | undefined): Kinds {
  const own = (a: Activity): Kind => ({ v: a.id, l: a.name, icon: a.icon, color: a.color, tracked: a.tracked })
  const all = activities ?? {}
  return {
    list: [...BUILTIN, ...Object.values(all).filter((a) => !a.deleted).sort((a, b) => a.name.localeCompare(b.name)).map(own)],
    of: (kind) => BUILTIN.find((k) => k.v === kind) ?? (all[kind] ? own(all[kind]) : { v: kind, l: 'Atividade', icon: 'clock', color: 'var(--k-neutro)' }),
  }
}
const BASE = kindsOf({})

/** encolhem para dar lugar a outro bloco, em vez de empurrar o dia */
const FLEX: string[] = ['descanso', 'lazer', 'pessoal', 'sono']
const MIN_FLEX = 15
const DAY = 1440

/** "0630" vira 390 */
const at = (hhmm: string) => +hhmm.slice(0, 2) * 60 + +hhmm.slice(2)
const mk = (...rows: [string, string, BlockKind, string][]): DayBlock[] =>
  rows.map(([a, b, kind, title], i) => ({ id: 'b' + i, kind, title, start: at(a), min: (at(b) - at(a) + DAY) % DAY }))

export const NORMAL = 'modelo-normal'
export const REST = 'modelo-descanso'

/** Modelos iniciais, montados com a rotina que a Ariana descreveu em 02/01/2027. */
export const PRESETS: DayTemplate[] = [
  {
    id: NORMAL, updatedAt: 0, name: 'Dia normal', hint: 'Manhã firme, duas horas à tarde e fim das tarefas às 20h', weekdays: [1, 2, 3, 4, 5, 6],
    blocks: mk(
      ['0630', '0800', 'estudo', 'Estudo com café'],
      ['0800', '1000', 'treino', 'Academia e banho'],
      ['1000', '1100', 'estudo', 'Estudo antes do almoço'],
      ['1100', '1200', 'refeicao', 'Almoço'],
      ['1200', '1430', 'descanso', 'TV e soneca'],
      ['1430', '1630', 'estudo', 'Estudo da tarde'],
      ['1630', '1700', 'pessoal', 'Lanche e pausa'],
      ['1700', '1830', 'trabalho', 'Advocacia'],
      ['1830', '2000', 'lazer', 'Jantar e série ou jogo'],
      ['2000', '2130', 'leitura', 'Leitura até o sono'],
      ['2130', '0630', 'sono', 'Dormir'],
    ),
  },
  {
    id: 'modelo-trabalho', updatedAt: 0, name: 'Dia de muito trabalho', hint: 'Para prazo ou audiência: 4h de trabalho sem zerar o estudo', weekdays: [],
    blocks: mk(
      ['0630', '0800', 'estudo', 'Estudo com café'],
      ['0800', '1000', 'treino', 'Academia e banho'],
      ['1000', '1100', 'trabalho', 'Advocacia'],
      ['1100', '1200', 'refeicao', 'Almoço'],
      ['1200', '1330', 'descanso', 'TV e soneca'],
      ['1330', '1630', 'trabalho', 'Advocacia'],
      ['1630', '1700', 'pessoal', 'Lanche e pausa'],
      ['1700', '1830', 'estudo', 'Estudo da tarde'],
      ['1830', '2000', 'lazer', 'Jantar e série ou jogo'],
      ['2000', '2130', 'leitura', 'Leitura até o sono'],
      ['2130', '0630', 'sono', 'Dormir'],
    ),
  },
  {
    id: 'modelo-leve', updatedAt: 0, name: 'Dia leve', hint: 'Para indisposição: o mínimo que mantém o hábito de pé', weekdays: [],
    blocks: mk(
      ['0630', '0730', 'estudo', 'Revisões com café'],
      ['0730', '0830', 'pessoal', 'Manhã sem pressa'],
      ['0830', '0930', 'treino', 'Treino leve ou caminhada'],
      ['0930', '1100', 'pessoal', 'Banho e casa'],
      ['1100', '1200', 'refeicao', 'Almoço'],
      ['1200', '1500', 'descanso', 'TV e soneca'],
      ['1500', '1600', 'estudo', 'Questões, sem matéria nova'],
      ['1600', '1700', 'trabalho', 'Só o que for urgente'],
      ['1700', '2000', 'lazer', 'Jantar e série ou jogo'],
      ['2000', '2130', 'leitura', 'Leitura até o sono'],
      ['2130', '0630', 'sono', 'Dormir'],
    ),
  },
  {
    id: 'modelo-domingo', updatedAt: 0, name: 'Domingo', hint: 'Simulado de manhã e o resto do dia livre', weekdays: [0],
    blocks: mk(
      ['0700', '0800', 'refeicao', 'Café sem pressa'],
      ['0800', '1000', 'estudo', 'Simulado da semana'],
      ['1000', '1200', 'lazer', 'Série ou jogo'],
      ['1200', '1300', 'refeicao', 'Almoço'],
      ['1300', '1500', 'descanso', 'Soneca'],
      ['1500', '1800', 'lazer', 'Série, filme ou jogo'],
      ['1800', '1830', 'pessoal', 'Olhar a semana que vem'],
      ['1830', '2000', 'lazer', 'Jantar e filme'],
      ['2000', '2130', 'leitura', 'Leitura até o sono'],
      ['2130', '0630', 'sono', 'Dormir'],
    ),
  },
  {
    id: REST, updatedAt: 0, name: 'Dia de descanso', hint: 'Rede, séries e jogo no plano, sem culpa', weekdays: [],
    blocks: mk(
      ['0700', '0800', 'refeicao', 'Café sem pressa'],
      ['0800', '0900', 'pessoal', 'Casa em ordem'],
      ['0900', '1100', 'lazer', 'Série ou filme'],
      ['1100', '1200', 'refeicao', 'Almoço'],
      ['1200', '1430', 'descanso', 'Rede e soneca'],
      ['1430', '1730', 'lazer', 'Série, filme ou jogo'],
      ['1730', '1800', 'pessoal', 'Preparar o dia seguinte'],
      ['1800', '2000', 'lazer', 'Jantar e mais um episódio'],
      ['2000', '2130', 'leitura', 'Leitura até o sono'],
      ['2130', '0630', 'sono', 'Dormir'],
    ),
  },
]

type RoutineData = Pick<Data, 'dayTemplates' | 'routineDays' | 'settings'>

/** modelos iniciais (ou a versão dela) e os que ela criou */
export function templatesOf(data: Pick<Data, 'dayTemplates'>): DayTemplate[] {
  const saved = data.dayTemplates ?? {}
  const own = Object.values(saved).filter((x) => !x.deleted && !PRESETS.some((p) => p.id === x.id))
  return [...PRESETS.map((p) => (saved[p.id] && !saved[p.id].deleted ? saved[p.id] : p)), ...own.sort((a, b) => a.name.localeCompare(b.name))]
}

export interface DayView {
  templateId: ID
  blocks: DayBlock[]
  /** tem registro próprio */
  saved: boolean
  /** antes do começo da rotina e sem registro */
  before: boolean
}

export function dayOf(data: RoutineData, date: string): DayView {
  const r = data.routineDays?.[date]
  if (r && !r.deleted) return { templateId: r.templateId, blocks: r.blocks, saved: true, before: false }
  const tpls = templatesOf(data)
  const dow = parseISO(date).getDay()
  const start = data.settings.dayStart
  const before = !!start && date < start
  const weekend = dow === 0 || dow === 6
  const id = before || (!start && weekend) ? REST : tpls.find((x) => x.weekdays.includes(dow))?.id ?? NORMAL
  const tpl = tpls.find((x) => x.id === id)!
  return { templateId: id, blocks: tpl.blocks, saved: false, before }
}

/** segunda que vem no fim de semana; hoje nos outros dias */
export function suggestedStart(t: string): string {
  const dow = parseISO(t).getDay()
  return dow === 6 ? addDays(t, 2) : dow === 0 ? addDays(t, 1) : t
}

const byStart = (a: DayBlock, b: DayBlock) => a.start - b.start
export const endOf = (b: DayBlock) => b.start + b.min

/**
 * Encaixa um bloco novo ou alterado sem sobreposição. O anterior termina quando ele começa; os seguintes
 * esperam ele acabar, e descanso, lazer, pessoal e sono encolhem antes de empurrar o resto.
 * null = não cabe no dia.
 */
export function place(blocks: DayBlock[], b: DayBlock): DayBlock[] | null {
  if (b.min < 5 || b.start < 0 || b.start >= DAY) return null
  const before: DayBlock[] = []
  const after: DayBlock[] = []
  for (const x of blocks.filter((o) => o.id !== b.id).sort(byStart)) {
    if (x.start >= b.start) after.push(x)
    else before.push(endOf(x) > b.start ? { ...x, min: b.start - x.start } : x)
  }
  const out = [...before, b]
  let end = endOf(b)
  for (const x of after) {
    let y = x
    if (x.start < end) {
      const late = end - x.start
      const min = FLEX.includes(x.kind) ? Math.max(Math.min(MIN_FLEX, x.min), x.min - late) : x.min
      y = { ...x, start: end, min }
    }
    out.push(y)
    end = endOf(y)
  }
  return out.some((x) => x.start >= DAY || (x.kind !== 'sono' && endOf(x) > DAY)) ? null : out
}

/**
 * Imprevisto: o bloco toma o horário para si e o resto do dia fica onde está. O que ele cobre inteiro sai;
 * o que ele cobre em parte encolhe (ou se divide em dois). Sobra menor que 15 minutos também sai.
 */
export function takeOver(blocks: DayBlock[], b: DayBlock): DayBlock[] | null {
  if (b.min < 5 || b.start < 0 || endOf(b) > DAY) return null
  const out = [b]
  for (const x of blocks.filter((o) => o.id !== b.id)) {
    if (x.start >= endOf(b) || endOf(x) <= b.start) {
      out.push(x)
      continue
    }
    const head = b.start - x.start
    const tail = endOf(x) - endOf(b)
    if (head >= 15) out.push({ ...x, min: head })
    if (tail >= 15) out.push({ ...x, id: head >= 15 ? `${x.id}-${endOf(b)}` : x.id, start: endOf(b), min: tail, ...(head >= 15 ? { done: undefined } : {}) })
  }
  return out.sort(byStart)
}

/** Troca o modelo do dia sem perder o que já foi marcado nem os imprevistos. */
export function switchTemplate(current: DayBlock[], tpl: DayTemplate): DayBlock[] {
  const kept = current.filter((b) => b.done != null)
  const fresh = tpl.blocks.filter((b) => !kept.some((k) => k.start < endOf(b) && b.start < endOf(k)))
  const day = [...kept.map((b) => ({ ...b, id: 'k-' + b.id })), ...fresh].sort(byStart)
  return current.filter((b) => b.kind === 'fora').reduce((d, b) => takeOver(d, b) ?? d, day)
}

/** Passa um dia da semana para outro modelo; devolve só os modelos que mudaram. */
export function assignWeekday(tpls: DayTemplate[], id: ID, dow: number): DayTemplate[] {
  return tpls
    .filter((x) => x.id === id || x.weekdays.includes(dow))
    .map((x) => ({ ...x, weekdays: [...x.weekdays.filter((d) => d !== dow), ...(x.id === id ? [dow] : [])].sort() }))
}

/** Dias passados que ainda acompanham o modelo, para guardar como eram antes de o modelo mudar. */
export function freezePast(data: RoutineData, t: string): Pick<RoutineDay, 'id' | 'templateId' | 'blocks'>[] {
  const start = data.settings.dayStart
  if (!start) return []
  const out = []
  for (let d = start > addDays(t, -90) ? start : addDays(t, -90); d < t; d = addDays(d, 1)) {
    const v = dayOf(data, d)
    if (!v.saved) out.push({ id: d, templateId: v.templateId, blocks: v.blocks })
  }
  return out
}

/** Tempo feito de cada bloco. Cada estudo conta no bloco de estudo mais próximo do horário em que foi feito. */
export function doneByBlock(blocks: DayBlock[], logs: StudyLog[]): Map<ID, number> {
  const out = new Map<ID, number>()
  for (const b of blocks) if (b.kind !== 'estudo' && b.done != null) out.set(b.id, b.done)
  const study = blocks.filter((b) => b.kind === 'estudo')
  if (!study.length) return out
  const timed = (l: StudyLog) => logEnd(l)
  for (const l of [...logs].sort((a, b) => Number(timed(a) == null) - Number(timed(b) == null))) {
    const end = timed(l)
    let target: DayBlock | undefined
    if (end != null) {
      const mid = end - l.minutes / 2
      const gap = (b: DayBlock) => Math.max(0, b.start - mid, mid - endOf(b))
      target = study.reduce((a, b) => (gap(b) < gap(a) ? b : a))
    } else target = study.find((b) => (out.get(b.id) ?? 0) < b.min) ?? study[study.length - 1]
    out.set(target.id, (out.get(target.id) ?? 0) + l.minutes)
  }
  return out
}

export interface KindTotal {
  kind: string
  planned: number
  done: number
}

/** planejado x feito por tipo; estudo sem bloco no plano também aparece */
export function totalsByKind(blocks: DayBlock[], logs: StudyLog[], kinds: Kinds = BASE): KindTotal[] {
  return ids(blocks, kinds, ['estudo']).filter((k) => kinds.of(k).tracked).map((kind) => {
    const of = blocks.filter((b) => b.kind === kind)
    return {
      kind,
      planned: of.reduce((a, b) => a + b.min, 0),
      done: kind === 'estudo' ? logs.reduce((a, l) => a + l.minutes, 0) : of.reduce((a, b) => a + (b.done ?? 0), 0),
    }
  }).filter((x) => x.planned > 0 || x.done > 0)
}

/** imprevistos e atividades sem planejado x feito: só o tempo que ocuparam */
export function extrasByKind(blocks: DayBlock[], kinds: Kinds): { kind: string; min: number }[] {
  const plain = ['refeicao', 'pessoal', 'sono']
  return ids(blocks, kinds).filter((k) => !kinds.of(k).tracked && !plain.includes(k)).map((kind) => ({ kind, min: blocks.filter((b) => b.kind === kind).reduce((a, b) => a + b.min, 0) }))
}

/** tipos usados no dia, na ordem da lista; os excluídos vão para o fim */
function ids(blocks: DayBlock[], kinds: Kinds, always: string[] = []): string[] {
  const used = new Set([...always, ...blocks.map((b) => b.kind)])
  const listed = kinds.list.map((k) => k.v).filter((v) => used.has(v))
  return [...listed, ...[...used].filter((v) => !listed.includes(v))]
}

/** balão do modelo: o total previsto de cada coisa no dia, dos principais ao sono */
export function dayTip(name: string, blocks: DayBlock[], kinds: Kinds = BASE): string {
  const label = (k: string) => (k === 'refeicao' ? 'refeições' : kinds.of(k).l.toLowerCase())
  const lines = ids(blocks, kinds).map((k) => ({ k, min: blocks.filter((b) => b.kind === k).reduce((a, b) => a + b.min, 0) }))
  return [name, ...lines.map((x) => (BUILTIN.some((b) => b.v === x.k && b.v !== 'fora') ? `${fmtMin(x.min)} de ${label(x.k)}` : `${fmtMin(x.min)}: ${label(x.k)}`))].join('\n')
}

export const logsOn = (data: Pick<Data, 'logs'>, date: string) => Object.values(data.logs ?? {}).filter((l) => !l.deleted && l.date === date)

/** bloco em andamento e o próximo */
export function nowAndNext(blocks: DayBlock[], min: number): { now?: DayBlock; next?: DayBlock } {
  const s = [...blocks].sort(byStart)
  // de madrugada, o sono começou na véspera
  const night = s.find((b) => endOf(b) > DAY && min < endOf(b) - DAY)
  return { now: s.find((b) => b.start <= min && min < endOf(b)) ?? (min < (s[0]?.start ?? 0) ? night : undefined), next: s.find((b) => b.start > min) }
}
