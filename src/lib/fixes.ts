// Correções pontuais nos dados, aplicadas uma vez (marcadas em settings.fixes, que sincroniza).
import type { Data, ID, Plan, Topic } from '../types'
import type { Move } from './move'

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
const alive = (data: Data, id: ID) => !!data.topics[id] && !data.topics[id].deleted

/** 20/12/2026: os subtópicos de "Teoria da Gramática" foram recuperados como tópicos soltos.
 * Devolve-os para dentro do tópico "Gramática: morfologia, sintaxe…", na ordem original. */
export const GRAMATICA_FIX = 'gramatica-subtopicos-2026-12'
const SUBS = ['Fonética', 'Reforma Ortográfica', 'Acentuação', 'Divisão silábica', 'Ortografia', 'Formação de palavras'].map(norm)

export function gramaticaFix(data: Data): Move | null {
  for (const plan of Object.values(data.plans)) {
    if (plan.deleted) continue
    for (const ps of plan.subjects) {
      const ids = ps.topicIds.filter((id) => alive(data, id))
      const g = ids.map((id) => data.topics[id]).find((t) => norm(t.title).startsWith('gramatica: morfologia'))
      if (!g) continue
      const subs = SUBS.map((title) => ids.map((id) => data.topics[id]).find((t): t is Topic => norm(t.title) === title && t.id !== g.id)).filter((t): t is Topic => !!t)
      const loose = subs.filter((t) => t.parentId !== g.id)
      if (!loose.length) continue
      const others = ids.filter((id) => data.topics[id].parentId === g.id && !subs.some((s) => s.id === id)).sort((a, b) => data.topics[a].order - data.topics[b].order)
      return { id: loose[0].id, parentId: g.id, siblings: [...subs.map((t) => t.id), ...others], all: true }
    }
  }
  return null
}

/** 21/12/2026: relevância dos tópicos (% das questões nos cadernos do TEC) nos planos jurídicos.
 * Preenche só os tópicos que ainda não têm valor, então o que ela editar à mão continua valendo. */
export const RELEVANCIA_FIX = 'relevancia-tec-2026-12'

/** 21/12/2026: relevância do plano UFC (mapa da mina + TEC das provas da UFC + prioridades da professora), em % da nota. */
export const RELEVANCIA_UFC_FIX = 'relevancia-ufc-2026-12'

/** 22/12/2026: ela pediu o Núcleo Jurídico pausado até 01/03/2027, enquanto a mentoria da UFC vem primeiro. */
export const PAUSA_NUCLEO_FIX = 'pausa-nucleo-2026-12'
export const PAUSA_NUCLEO = { planId: '1c02de5f-9b0c-5bd0-b0d1-3d519110b9c0', until: '2027-03-01' }
/** 31/12/2026: pausado sem data de volta, até ela escolher a carreira depois do ENAP. */
export const NUCLEO_SEM_DATA_FIX = 'pausa-nucleo-sem-data-2026-12'

export function relevanceFix(data: Data, table: Record<string, { source: string; unit?: 'pontos'; values: Record<string, number> }>): Plan[] {
  const out: Plan[] = []
  for (const [pid, src] of Object.entries(table)) {
    const plan = data.plans[pid]
    if (!plan || plan.deleted) continue
    const inPlan = new Set(plan.subjects.flatMap((ps) => ps.topicIds))
    const relevance = { ...(plan.relevance ?? {}) }
    let changed = false
    for (const [tid, v] of Object.entries(src.values)) {
      if (!inPlan.has(tid) || relevance[tid] != null) continue
      relevance[tid] = v
      changed = true
    }
    if (!changed) continue
    out.push({ ...plan, relevance, relevanceSource: plan.relevanceSource ?? src.source, ...(src.unit && !plan.relevanceUnit ? { relevanceUnit: src.unit } : {}) })
  }
  return out
}
