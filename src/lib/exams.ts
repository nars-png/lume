// Regra da prova objetiva de cada concurso, para o termômetro. Arquivo puro.
// Só entra aqui o que está em edital; concurso sem edital conhecido não tem linha de corte (ver `ruleOf`).
import type { ExamKind, ID, Plan } from '../types'
import { CARGOS, GROUPS, type CargoKey } from './cargos'
import { ENAP } from './editaisData'

/** ids das disciplinas do catálogo: não mudam se ela renomear */
export const SUBJ: Record<string, ID> = {
  'Direito Constitucional': '259427ba-5d71-522c-a9e9-5ed837892ed5',
  'Direito Administrativo': '424fb91b-b22d-5ca5-abb2-f1f6ad38bb74',
  'Direito Civil': '289345d6-a7a2-5b8f-bf54-256e9fc1cd60',
  'Direito Processual Civil': 'ffadab26-80d9-5625-9cde-560577fa0911',
  'Direitos Humanos': '3daeb550-4770-592d-b147-6fbc208623da',
  'Direito Penal': '07b16779-fdf7-5661-8f70-85c7554248d4',
  'Direito Processual Penal': '3c44c718-76eb-5bd5-8963-0be5034703d2',
  'Legislação Penal e Processual Penal Especial': '4c743806-56b5-5daf-960f-b5d3d2b16279',
  'Direito Empresarial': 'b02f09d6-b88a-50b4-846d-7a40ed92fbd7',
  'Noções Gerais de Direito e Formação Humanística': '6ca33754-780a-5c2a-8236-2f1bac0edecb',
  'Direito Digital': '797073d7-056a-5e88-b019-079449d5b257',
  'Direito Previdenciário': 'd8528322-13c5-54fd-bb4d-fc6d6528ed72',
  'Direito Tributário': '058e759e-5bfc-5d93-b4b1-2dafaf3a9920',
  'Direito do Trabalho': 'bb74329b-fde1-529a-a499-cbc415eb187f',
  'Direito Processual do Trabalho': '29c6f556-7342-58cf-aa96-41aaaf37faff',
  'Direito Internacional Público e Privado': '16f9753f-8cf9-5ba5-a012-c91f0ce5f92d',
  'Direito Ambiental': 'f4a8ddc1-f967-5939-b7fc-bf926bfe56d0',
  'Direito Financeiro e Econômico': '54d68a3c-b3da-5c2c-b211-b41a1167c55e',
  'Direito Eleitoral': '97f850ad-9011-552d-93c4-65b4fe54a5a1',
  'Direito Agrário': '80c612a9-abd9-5fda-8bb7-e10e1150db71',
  'Legislação sobre Educação e Ciência, Tecnologia e Inovação': 'e0b209f3-14c8-5471-a473-53de13002171',
  'Legislação da AGU, Gestão de Conflitos e Governança': '20a61739-b0a3-5d32-8d39-176d7f5d7d48',
  'Direito do Consumidor': '0a1c24b5-f9bc-5784-ba4c-af4446680e88',
  Criminologia: '0d06a97e-d86b-571e-9f6b-9f8085d1c5d5',
  'Direito Penal Militar': 'e988cbfe-c188-5c28-b3ef-2eedb44406d7',
  'Direito Processual Penal Militar': 'b04424ea-3490-556e-a3c5-893df223d23a',
  'Princípios Institucionais da Defensoria Pública': '826ce3c7-f696-54ae-b5c6-b20198f3a96d',
  'Língua Portuguesa': '9b98ffb4-bcd2-5322-a373-6ca6915affa7',
  'Legislação do Servidor e da UFC': '2ceb276d-00de-573b-9762-9acb4dc3e612',
  'Políticas Públicas': '9f4b1a29-b490-5b4e-852d-47695323791d',
  'Direito das Relações Étnico-Raciais e Antidiscriminatório': '346efdba-45d1-5a8d-a5f2-5f32fbe2ef31',
  'Direito das Populações Vulneráveis': 'fec4b796-4444-5724-ab8f-2906fbd0fef5',
}

export interface ExamGroup {
  name: string
  q: number
  /** disciplinas do grupo; null = todas as que não estão em outro grupo */
  subjects: ID[] | null
  /** mínimo do grupo, na unidade da prova */
  min?: number
  /** o grupo elimina só abaixo disso, e o próprio valor não basta (DPU: acima de zero) */
  strict?: boolean
}

export interface ExamRule {
  /** 'percent' = plano sem prova conhecida: mede o acerto médio, sem corte */
  unit: 'acertos' | 'pontos' | 'percent'
  groups: ExamGroup[]
  /** pontos de cada questão, por grupo */
  pts: number[]
  kind: ExamKind
  pass?: number
  /** duração da prova inteira, em minutos */
  minutes: number
  /** de onde vem a regra */
  basis: string
  /** prioridade dela: aparece primeiro entre os concursos */
  first?: boolean
  /** regra tirada de edital anterior: pode mudar */
  old?: boolean
  note?: string
  /** o edital não divide as questões e nunca houve prova: metade do peso vem da divisão igual */
  blend?: boolean
  /** disciplina do Lume que a prova cobra dentro de outra */
  alias?: Record<ID, ID>
  /** o mesmo, para um tópico */
  topics?: Record<ID, ID>
  /** nome da matéria no edital, quando é outro */
  names?: Record<ID, string>
  /** o que marcar no TEC */
  tec: string
}

const s = (n: string) => SUBJ[n]
const to = (o: Record<string, string>) => Object.fromEntries(Object.entries(o).map(([a, b]) => [s(a), s(b)]))

const enap: ExamRule = {
  first: true,
  unit: 'acertos', kind: 'me5', pass: 48, minutes: 240, blend: true, pts: [1],
  groups: [{ name: 'Prova', q: 80, subjects: ['Direito Constitucional', 'Direito Administrativo', 'Direitos Humanos', 'Direito Processual Civil', 'Direito Civil', 'Direito Digital', 'Políticas Públicas', 'Noções Gerais de Direito e Formação Humanística'].map(s) }],
  basis: 'Edital do ENAP de 29/12/2026: 80 questões, 60% para habilitar.',
  alias: to({ 'Direito Tributário': 'Direito Processual Civil', 'Direito do Consumidor': 'Direito Civil', 'Legislação da AGU, Gestão de Conflitos e Governança': 'Direito Constitucional' }),
  topics: {
    '2a24649d-05a6-55e9-aa94-41d83fef5b9c': s('Direito Processual Civil'), // autocomposição: eixo 12
    '53db5ea0-5231-59e2-a490-534f915721d0': s('Direito Processual Civil'), // arbitragem: eixo 12
    '0c2f072d-f65d-50c5-8927-786afb16c62e': s('Noções Gerais de Direito e Formação Humanística'), // deveres dos membros: eixo 14
    'd14b61ff-8769-5f55-8f8a-c799e8e28a1e': s('Noções Gerais de Direito e Formação Humanística'), // ética na Advocacia Pública: eixo 14
  },
  names: { [s('Noções Gerais de Direito e Formação Humanística')]: 'Teoria Geral do Direito e Humanística' },
  tec: 'Banca Cebraspe, múltipla escolha.',
}

const cargoGroups = (k: CargoKey, q: number[], min: (q: number) => number, strict?: boolean): ExamGroup[] =>
  (['I', 'II', 'III', 'IV'] as const).slice(0, q.length).map((g, i) => ({
    name: `Grupo ${g}`, q: q[i], min: min(q[i]), ...(strict ? { strict } : {}),
    subjects: Object.entries(GROUPS[k]).filter(([, x]) => x === g).map(([n]) => s(n)).filter(Boolean),
  }))

const agu = (k: CargoKey, q: number[], alias: Record<string, string>): ExamRule => ({
  unit: 'acertos', kind: 'me5', pass: 48, minutes: 270, pts: q.map(() => 1),
  groups: cargoGroups(k, q, (n) => n / 2),
  basis: `Edital do cargo de 29/12/2026: 80 questões, 60% no total e 50% em cada grupo (${q.slice(0, -1).join(', ')} e ${q.at(-1)} questões).`,
  note: 'Passar do corte não garante a próxima fase: seguem os 155 melhores da ampla concorrência.',
  alias: to(alias),
  tec: 'Banca Cebraspe, múltipla escolha.',
})

const RULES: Record<ID, ExamRule> = {
  [ENAP.id]: enap,
  // disciplinas com poucos tópicos no cargo seguem a matéria do edital em que a maior parte deles está
  [CARGOS.find((c) => c.key === 'au')!.planId]: agu('au', [37, 27, 16], { 'Noções Gerais de Direito e Formação Humanística': 'Direito Constitucional', 'Direito Eleitoral': 'Direito Administrativo', 'Legislação sobre Educação e Ciência, Tecnologia e Inovação': 'Direito Administrativo', 'Direito do Consumidor': 'Direito Civil', 'Direitos Humanos': 'Direito Internacional Público e Privado' }),
  [CARGOS.find((c) => c.key === 'pf')!.planId]: agu('pf', [44, 24, 12], { 'Políticas Públicas': 'Direito Administrativo', 'Direito Digital': 'Direito Civil', 'Direito do Consumidor': 'Direito Civil', 'Direitos Humanos': 'Direito Internacional Público e Privado' }),
  [CARGOS.find((c) => c.key === 'pfn')!.planId]: agu('pfn', [28, 24, 28], { 'Direitos Humanos': 'Direito Internacional Público e Privado' }),
  [CARGOS.find((c) => c.key === 'dpu')!.planId]: {
    unit: 'pontos', kind: 'ce-', pass: 50, minutes: 300, pts: [0.5, 0.5, 0.5, 0.5],
    groups: cargoGroups('dpu', [50, 50, 50, 50], () => 0, true),
    basis: 'Edital da DPU de 30/12/2026: 200 itens de certo ou errado, 0,5 ponto cada, e um erro anula um acerto. Mínimo de 50 pontos no total e acima de zero em cada grupo.',
    note: 'Passar do corte não garante a próxima fase: seguem os 300 melhores da ampla concorrência.',
    alias: to({ 'Direito Digital': 'Direito Administrativo', 'Direito Agrário': 'Direito Administrativo', 'Políticas Públicas': 'Noções Gerais de Direito e Formação Humanística' }),
    tec: 'Banca Cebraspe, certo ou errado.',
  },
  // ENAM 2027
  '8ed5f32e-e33c-5f92-8dc2-d9bdbf1de750': {
    unit: 'acertos', kind: 'me5', pass: 56, minutes: 300, old: true, pts: Array(8).fill(1),
    groups: ([['Direito Constitucional', 16], ['Direito Administrativo', 10], ['Noções Gerais de Direito e Formação Humanística', 6], ['Direitos Humanos', 6], ['Direito Processual Civil', 12], ['Direito Civil', 12], ['Direito Empresarial', 6], ['Direito Penal', 12]] as const).map(([n, q]) => ({ name: n, q, subjects: [s(n)] })),
    basis: 'Edital do ENAM 2026.2, porque o de 2027 ainda não saiu: 80 questões, 70% para habilitar.',
    alias: to({ 'Direito do Consumidor': 'Direito Civil', 'Direito Digital': 'Noções Gerais de Direito e Formação Humanística', 'Legislação Penal e Processual Penal Especial': 'Direito Penal' }),
    tec: 'Banca FGV, múltipla escolha.',
  },
}

const LEGIS = ['Legislação do Servidor e da UFC', 'Direito Constitucional', 'Direito Administrativo', 'Direito Digital', 'Direitos Humanos', 'Legislação Penal e Processual Penal Especial', 'Direito das Relações Étnico-Raciais e Antidiscriminatório']
const ufc: ExamRule = {
  first: true,
  unit: 'pontos', kind: 'me4', minutes: 240, old: true, pts: [2, 3, 4],
  groups: [
    { name: 'Língua Portuguesa', q: 10, min: 10, subjects: [s('Língua Portuguesa')] },
    { name: 'Legislação', q: 10, min: 15, subjects: LEGIS.map(s) },
    { name: 'Conhecimentos Específicos', q: 30, min: 60, subjects: null },
  ],
  basis: 'Último edital da UFC, o nº 1/2025, porque o próximo ainda não saiu: 50 questões, 170 pontos e metade dos acertos em cada prova.',
  note: 'Os mínimos só evitam a eliminação. A vaga depende da classificação, e o Lume não tem como saber a nota dos outros candidatos.',
  tec: 'Bancas FCPC e CCV-UFC, múltipla escolha.',
}

export const EXAM_KINDS: { v: ExamKind; l: string }[] = [
  { v: 'me5', l: 'Múltipla escolha, 5 alternativas' },
  { v: 'me4', l: 'Múltipla escolha, 4 alternativas' },
  { v: 'ce', l: 'Certo ou errado' },
  { v: 'ce-', l: 'Certo ou errado, erro anula acerto' },
]

export const hasOfficialRule = (plan: Plan) => !!RULES[plan.id] || /\bUFC\b/.test(`${plan.name} ${plan.org}`)

/** Regra do plano. Sem edital conhecido, vale a que ela informou; sem isso, só o acerto médio. */
export function ruleOf(plan: Plan): ExamRule {
  if (RULES[plan.id]) return RULES[plan.id]
  // a estrutura do edital da UFC é a mesma para todos os cargos
  if (hasOfficialRule(plan)) return ufc
  const e = plan.exam
  if (!e) return { unit: 'percent', kind: 'me5', groups: [{ name: 'Prova', q: 100, subjects: null }], pts: [1], minutes: 300, basis: 'Este plano não tem uma prova cadastrada, então o termômetro mostra só o acerto médio, sem linha de corte.', tec: 'A banca do concurso e o mesmo tipo de questão da prova.' }
  return { unit: 'acertos', kind: e.kind, groups: [{ name: 'Prova', q: e.q, subjects: null }], pts: [1], pass: e.pass, minutes: 3 * e.q, basis: `Regra informada por você: ${e.q} questões${e.pass ? `, mínimo de ${e.pass}` : ', sem mínimo'}.`, tec: 'A banca do concurso e o mesmo tipo de questão da prova.' }
}
