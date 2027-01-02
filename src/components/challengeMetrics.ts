import type { ChallengeMetric, ChallengeTarget } from '../types'
import { fmtMin } from '../lib/date'

export const METRIC: Record<ChallengeMetric, { l: string; field: string }> = {
  dias: { l: 'Dias de estudo', field: 'Dias de estudo' },
  minutos: { l: 'Tempo', field: 'Horas de estudo' },
  questoes: { l: 'Questões', field: 'Questões' },
  aproveitamento: { l: 'Acerto no período', field: 'Acerto mínimo (%)' },
  erros: { l: 'Erros recuperados', field: 'Erros recuperados' },
  simulados: { l: 'Simulados', field: 'Simulados' },
  revisoes: { l: 'Revisões feitas', field: 'Revisões feitas' },
  metas: { l: 'Metas cumpridas', field: 'Metas cumpridas' },
  topicos: { l: 'Tópicos concluídos', field: 'Tópicos concluídos' },
  paginas: { l: 'Páginas lidas', field: 'Páginas lidas' },
  informativos: { l: 'Informativos lidos', field: 'Informativos lidos' },
  manual: { l: 'Marcado por você', field: 'Quantos dias' },
}
export const labelOf = (x: ChallengeTarget) => x.label || METRIC[x.metric].l
export const val = (m: ChallengeMetric, n: number) => (m === 'minutos' ? fmtMin(n) : m === 'aproveitamento' ? `${n}%` : String(n))
/** horas com vírgula no campo; o resto é o próprio número */
export const toField = (m: ChallengeMetric, n: number) => String(m === 'minutos' ? Math.round((n / 60) * 100) / 100 : n).replace('.', ',')
export const fromField = (m: ChallengeMetric, s: string) => {
  const n = Number(s.trim().replace(',', '.'))
  return Number.isFinite(n) ? Math.round(m === 'minutos' ? n * 60 : n) : 0
}
