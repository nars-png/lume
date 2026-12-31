// Rota sugerida para o ENAP de 21/03/2027. Só preenche a tela da rota: nada é criado até ela tocar em "Criar cronograma".
import type { Data, ID, Plan, RouteConfig } from '../types'
import { ENAP } from './editaisData'
import { defaultRoute } from './route'

export const ENAP_START = '2027-01-04'
/** a última semana fica só para revisões */
const LAST = '2027-03-13'

/** disciplinas com 80% a 95% de acerto no TEC em 2026: Constitucional, Administrativo, Civil, Processo Civil e Digital */
const MASTERED: ID[] = [
  '259427ba-5d71-522c-a9e9-5ed837892ed5',
  '424fb91b-b22d-5ca5-abb2-f1f6ad38bb74',
  '289345d6-a7a2-5b8f-bf54-256e9fc1cd60',
  'ffadab26-80d9-5625-9cde-560577fa0911',
  '797073d7-056a-5e88-b019-079449d5b257',
]

/** Fazenda Pública em juízo: quase não aparece no TEC, mas é central na Advocacia Pública. Escolha nossa, não estatística. */
const FAZENDA: ID = 'd700b36f-c70d-54b7-aad1-61058bd28120'

export function suggestedRoute(data: Data, plan: Plan, t: string): { cfg: RouteConfig; start: string; dayLimit: number } | null {
  if (plan.id !== ENAP.id || t >= LAST) return null
  return {
    // 2h para a UFC e 2h para o ENAP, combinado com ela em 31/12/2026
    dayLimit: 240,
    start: t > ENAP_START ? t : ENAP_START,
    cfg: {
      ...defaultRoute(data, plan, 'personalizada'),
      first: plan.subjects.map((s) => s.subjectId),
      custom: { [FAZENDA]: { must: true } },
      dayMin: 120,
      until: LAST,
      topMin: 60,
      lowMin: 45,
      topIntervals: [7, 30],
      lowIntervals: [7],
      practice: MASTERED.filter((id) => plan.subjects.some((s) => s.subjectId === id)),
      practiceMin: 30,
      practiceIntervals: [14],
    },
  }
}
