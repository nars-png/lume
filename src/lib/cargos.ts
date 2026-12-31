// Comparação dos cargos da AGU e da DPU e datas dos concursos, tirados dos editais de 29 e 30/12/2026.
// Arquivo puro. O conteúdo programático e a relevância não ficam aqui: vêm dos planos (Plan.subjects e Plan.relevance).
import type { CalEvent, Data, ID, Plan } from '../types'
import { AGU_PLANS, DPU, ENAP } from './editaisData'
import { ownRelevance, subjectRelevance } from './relevance'

export type CargoKey = 'au' | 'pf' | 'pfn' | 'dpu'

export interface Cargo {
  key: CargoKey
  planId: ID
  short: string
  name: string
  color: string
  /** leitura para ajudar a decidir; não está no edital */
  fits: string
  weigh: string
}

const agu = (role: string) => AGU_PLANS.find((p) => p.role === role)!

export const CARGOS: Cargo[] = [
  {
    key: 'au', planId: agu('Advogado da União').id, short: 'AU', name: 'Advogado da União', color: agu('Advogado da União').color,
    fits: 'Combina se você gosta de Constitucional, Administrativo e políticas públicas, e de atuar em temas variados: licitações, servidores, saúde, acordos.',
    weigh: 'É o edital mais aberto, com matérias novas (Políticas Públicas, Advocacia Pública Resolutiva) que têm pouca questão antiga para treinar.',
  },
  {
    key: 'pf', planId: agu('Procurador Federal').id, short: 'PF', name: 'Procurador Federal', color: agu('Procurador Federal').color,
    fits: 'Combina se você se vê defendendo uma autarquia ou fundação, como INSS, Ibama, Incra ou universidade federal, com Previdenciário, Ambiental ou Educação no dia a dia.',
    weigh: 'Sozinho, o Grupo I vale 44 das 80 questões e tem seis matérias. O trabalho muda bastante conforme a entidade em que você for lotada.',
  },
  {
    key: 'pfn', planId: agu('Procurador da Fazenda Nacional').id, short: 'PFN', name: 'Procurador da Fazenda Nacional', color: agu('Procurador da Fazenda Nacional').color,
    fits: 'Combina se você gosta de Tributário a ponto de trabalhar com isso todos os dias: dívida ativa, execução fiscal e transação.',
    weigh: 'É o mais especializado. Tributário é a matéria mais cobrada da objetiva, é prioritário nas três discursivas e volta na prova oral.',
  },
  {
    key: 'dpu', planId: DPU.id, short: 'DPU', name: 'Defensor Público Federal', color: '#8a7fb5',
    fits: 'Combina se você quer atender pessoas, e não o Estado: quem não pode pagar advogado, em causas previdenciárias, criminais e de direitos humanos.',
    weigh: 'Você decidiu não fazer em 2027. Fica aqui só como referência.',
  },
]

export const cargoOf = (k: CargoKey) => CARGOS.find((c) => c.key === k)!

export interface CompareRow {
  label: string
  /** igual para AU, PF e PFN, ou um texto por cargo */
  agu: string | Record<'au' | 'pf' | 'pfn', string>
  dpu: string
  /** de onde veio, quando não é (só) do edital */
  source?: string
}

export const COMPARE: { title: string; rows: CompareRow[] }[] = [
  {
    title: 'O trabalho',
    rows: [
      {
        label: 'Atribuições',
        agu: {
          au: 'Representa a União na Justiça e fora dela e dá assessoria jurídica aos órgãos da administração direta, como os ministérios: pareceres, licitações, contratos.',
          pf: 'Representa autarquias e fundações federais, dá consultoria a elas e inscreve e cobra os créditos delas em dívida ativa.',
          pfn: 'Inscreve e cobra a dívida ativa tributária da União, defende a União nas causas fiscais e assessora o Ministério da Fazenda.',
        },
        dpu: 'Dá assistência jurídica a quem não pode pagar, na Justiça Federal, do Trabalho, Eleitoral e Militar e na via administrativa.',
        source: 'O edital da PFN repete o texto do Advogado da União; a diferença entre os dois está na LC 73/1993, arts. 9º a 13. DPU: edital e LC 80/1994, arts. 18 e 20.',
      },
      {
        label: 'Lotação',
        agu: {
          au: 'Não está definida. As unidades saem na convocação para a escolha de vagas; você ordena as preferências e a classificação decide.',
          pf: 'Não está definida. Você escolhe a localidade pela classificação; dentro dela, a Procuradoria-Geral Federal distribui as unidades.',
          pfn: 'Não está definida. As unidades saem na convocação para a escolha de vagas; você ordena as preferências e a classificação decide.',
        },
        dpu: 'Não está definida. A lista de órgãos vagos sai na convocação, e a escolha segue a classificação.',
      },
      { label: 'Carga horária', agu: '40 horas semanais', dpu: 'O edital não informa' },
      {
        label: 'Advocacia particular',
        agu: 'Vedada fora das funções do cargo. Existe discussão sobre exceções, então confirme a regra vigente antes da posse.',
        dpu: 'Vedada fora das funções do cargo',
        source: 'Fora do edital: LC 73/1993, art. 28; MP 2.229-43/2001, art. 38 (Procurador Federal); LC 80/1994, art. 46.',
      },
    ],
  },
  {
    title: 'Remuneração e vagas',
    rows: [
      { label: 'Subsídio inicial', agu: 'R$ 27.264,30', dpu: 'R$ 28.955,25' },
      {
        label: 'Honorários',
        agu: 'Além do subsídio, em rateio igual para as três carreiras: metade da cota depois do 1º ano, 75% depois do 2º e a cota inteira depois do 3º. O valor muda todo mês.',
        dpu: 'Não recebe',
        source: 'Fora do edital: Lei 13.327/2016, arts. 29 a 31; LC 80/1994, art. 46.',
      },
      { label: 'Vagas', agu: '50 e cadastro de reserva (31 na ampla concorrência)', dpu: '14 e cadastro de reserva (7 na ampla concorrência)' },
      {
        label: 'Nomeados em 2024',
        agu: { au: '248', pf: '196', pfn: '186' },
        dpu: 'Não pesquisado',
        source: 'Fora do edital: notícia da AGU de 31/12/2024, sobre o concurso anterior.',
      },
      { label: 'Validade', agu: '1 ano, prorrogável por mais 1', dpu: '1 ano, prorrogável por mais 1' },
    ],
  },
  {
    title: 'O concurso',
    rows: [
      {
        label: 'Requisitos',
        agu: 'Direito, OAB, ENAP e 2 anos de prática forense, comprovados na inscrição definitiva. Estágio e advocacia contam.',
        dpu: 'Direito há pelo menos 3 anos e 3 anos de atividade jurídica depois de formada.',
      },
      { label: 'Taxa', agu: 'R$ 375, uma só para os três', dpu: 'R$ 300' },
      {
        label: 'Fases',
        agu: 'Objetiva, três discursivas, inscrição definitiva, oral, vida pregressa, títulos e programa de formação de 80 horas em Brasília.',
        dpu: 'Objetiva, quatro escritas, vida pregressa e inscrição definitiva, quatro orais e títulos.',
      },
      {
        label: 'Objetiva',
        agu: {
          au: '80 questões de múltipla escolha em 4h30. Grupos: 37, 27 e 16 questões.',
          pf: '80 questões de múltipla escolha em 4h30. Grupos: 44, 24 e 12 questões.',
          pfn: '80 questões de múltipla escolha em 4h30. Grupos: 28, 24 e 28 questões.',
        },
        dpu: '200 itens de certo ou errado em 5h, 50 por grupo. Um erro anula um acerto.',
      },
      {
        label: 'Corte da objetiva',
        agu: '60% no total e 50% em cada grupo. Seguem os 155 melhores da ampla concorrência.',
        dpu: '50 dos 100 pontos, já com os descontos, e acima de zero em cada grupo. Seguem os 300 melhores da ampla concorrência.',
      },
      {
        label: 'Discursivas',
        agu: 'Um parecer, uma peça e uma dissertação, cada um com 3 questões. O Grupo I tem prioridade nas três provas. Pode consultar a lei.',
        dpu: 'Uma por grupo, cada uma com 5 questões e uma peça ou dissertação. Pode consultar a lei.',
      },
      {
        label: 'Matérias da oral',
        agu: {
          au: 'Administrativo, Constitucional, Civil, Processo Civil e Políticas Públicas',
          pf: 'Constitucional, Administrativo, Tributário, Processo Civil e Seguridade Social',
          pfn: 'Administrativo, Constitucional, Tributário, Processo Civil, Econômico e Financeiro, Civil e Empresarial',
        },
        dpu: 'Os quatro grupos, sem Tributário, Filosofia, Sociologia, Ciência Política e Princípios Institucionais',
      },
    ],
  },
]

/** grupo da objetiva em que a disciplina do Lume entra, por cargo (nome como está no catálogo) */
export const GROUPS: Record<CargoKey, Record<string, 'I' | 'II' | 'III' | 'IV'>> = {
  au: group({
    I: ['Direito Constitucional', 'Direito Administrativo', 'Direito Financeiro e Econômico', 'Direito Tributário', 'Políticas Públicas', 'Legislação da AGU, Gestão de Conflitos e Governança'],
    II: ['Direito Civil', 'Direito Processual Civil', 'Direito Empresarial', 'Direito Internacional Público e Privado', 'Direito Ambiental'],
    III: ['Direito Penal', 'Direito Processual Penal', 'Legislação Penal e Processual Penal Especial', 'Direito do Trabalho', 'Direito Processual do Trabalho', 'Direito Previdenciário', 'Direito Digital'],
  }),
  pf: group({
    I: ['Direito Constitucional', 'Direito Administrativo', 'Direito Financeiro e Econômico', 'Direito Tributário', 'Direito Previdenciário', 'Direito Ambiental', 'Legislação da AGU, Gestão de Conflitos e Governança'],
    II: ['Direito Civil', 'Direito Processual Civil', 'Direito Empresarial', 'Direito Internacional Público e Privado'],
    III: ['Direito Penal', 'Direito Processual Penal', 'Legislação Penal e Processual Penal Especial', 'Direito do Trabalho', 'Direito Processual do Trabalho', 'Direito Agrário', 'Legislação sobre Educação e Ciência, Tecnologia e Inovação'],
  }),
  pfn: group({
    I: ['Direito Tributário', 'Direito Financeiro e Econômico', 'Direito Previdenciário'],
    II: ['Direito Civil', 'Direito Processual Civil', 'Direito Empresarial', 'Direito Penal', 'Direito Processual Penal', 'Legislação Penal e Processual Penal Especial', 'Direito do Trabalho', 'Direito Processual do Trabalho'],
    III: ['Direito Constitucional', 'Direito Administrativo', 'Legislação da AGU, Gestão de Conflitos e Governança', 'Direito Internacional Público e Privado', 'Direito Digital'],
  }),
  dpu: group({
    I: ['Direito Civil', 'Direito Processual Civil', 'Direito do Consumidor', 'Direito do Trabalho', 'Direito Processual do Trabalho'],
    II: ['Direito Penal', 'Criminologia', 'Direito Processual Penal', 'Legislação Penal e Processual Penal Especial', 'Direito Penal Militar', 'Direito Processual Penal Militar', 'Direito Eleitoral'],
    III: ['Direito Constitucional', 'Direito Administrativo', 'Direito Ambiental', 'Direito Tributário', 'Direito Previdenciário', 'Princípios Institucionais da Defensoria Pública'],
    IV: ['Direitos Humanos', 'Direito Internacional Público e Privado', 'Noções Gerais de Direito e Formação Humanística', 'Direito das Relações Étnico-Raciais e Antidiscriminatório', 'Direito das Populações Vulneráveis'],
  }),
}

function group(g: Partial<Record<'I' | 'II' | 'III' | 'IV', string[]>>) {
  return Object.fromEntries(Object.entries(g).flatMap(([k, names]) => names!.map((n) => [n, k]))) as Record<string, 'I' | 'II' | 'III' | 'IV'>
}

const plan = (data: Data, id: ID): Plan | null => (data.plans[id] && !data.plans[id].deleted ? data.plans[id] : null)
export const cargoPlan = (data: Data, k: CargoKey) => plan(data, cargoOf(k).planId)
export const enapPlan = (data: Data) => plan(data, ENAP.id)

const topicIds = (data: Data, p: Plan) => new Set(p.subjects.flatMap((s) => s.topicIds).filter((id) => data.topics[id] && !data.topics[id].deleted))

/** quanto do que cai em `target` (pela relevância) está em tópicos que o plano `studied` também tem, em % */
export function coverage(data: Data, studied: Plan, target: Plan): number | null {
  const mine = topicIds(data, studied)
  let total = 0
  let hit = 0
  for (const id of topicIds(data, target)) {
    const v = ownRelevance(target, id) ?? 0
    total += v
    if (mine.has(id)) hit += v
  }
  return total ? Math.round((100 * hit) / total) : null
}

export type Contest = 'enap' | 'agu' | 'dpu'
export const CONTEST_LABEL: Record<Contest, string> = { enap: 'ENAP', agu: 'AGU', dpu: 'DPU' }

export interface KeyDate {
  id: ID
  contest: Contest
  date: string
  /** último dia, quando é um período */
  end?: string
  what: string
  note?: string
  /** as que decidem o ano dela */
  main?: boolean
  /** prova do plano: já aparece no calendário pela data da prova */
  examOf?: ID
  /** só destes cargos; sem valor = de todos os do concurso */
  cargos?: CargoKey[]
}

/** Os ids "edital-…" são os mesmos dos lembretes criados por editaisFix: assim não duplica. */
export const DATES: KeyDate[] = [
  { id: 'edital-enap-inicio', contest: 'enap', date: '2027-01-06', what: 'Abre a inscrição', note: 'R$ 96. O pedido de isenção abre no mesmo dia.', main: true },
  { id: 'data-enap-isencao', contest: 'enap', date: '2027-01-12', what: 'Último dia para pedir isenção da taxa', note: 'Até as 18h de Brasília.' },
  { id: 'edital-enap-fim', contest: 'enap', date: '2027-01-28', what: 'Último dia de inscrição', main: true },
  { id: 'edital-enap-taxa', contest: 'enap', date: '2027-02-01', what: 'Último dia para pagar a taxa', note: 'Também é o prazo para reenviar a foto, se ela for recusada.', main: true },
  { id: 'data-enap-locais', contest: 'enap', date: '2027-03-05', what: 'Sai o edital com a consulta aos locais de prova' },
  { id: 'data-enap-prova', contest: 'enap', date: '2027-03-21', what: 'Prova objetiva', note: 'À tarde.', main: true, examOf: ENAP.id },
  { id: 'data-enap-recursos', contest: 'enap', date: '2027-03-24', end: '2027-03-25', what: 'Recursos contra o gabarito', note: 'O gabarito preliminar abre em 23/03/2027, às 19h.' },
  { id: 'data-enap-resultado', contest: 'enap', date: '2027-04-30', what: 'Resultado final', note: 'A habilitação vale 2 anos, prorrogável por mais 2.', main: true },
  { id: 'edital-agu-inicio', contest: 'agu', date: '2027-05-11', what: 'Abre a inscrição', note: 'R$ 375. Você marca as objetivas que vai fazer e uma escolha preliminar de cargo.', main: true },
  { id: 'data-agu-isencao', contest: 'agu', date: '2027-05-17', what: 'Último dia para pedir isenção da taxa', note: 'Até as 18h de Brasília.' },
  { id: 'edital-agu-fim', contest: 'agu', date: '2027-06-03', what: 'Último dia de inscrição', note: 'Até as 18h de Brasília.', main: true },
  { id: 'data-agu-taxa', contest: 'agu', date: '2027-06-07', what: 'Último dia para pagar a taxa', note: 'Também é o prazo para reenviar a foto, se ela for recusada.', main: true },
  { id: 'data-agu-relacao', contest: 'agu', date: '2027-06-22', what: 'Relação provisória de inscritos', note: 'Recursos em 23 e 24/06/2027. A relação final sai em 07/07/2027.' },
  { id: 'data-agu-locais', contest: 'agu', date: '2027-07-09', what: 'Sai o edital com a consulta aos locais de prova' },
  { id: 'data-agu-prova-au', cargos: ['au'], contest: 'agu', date: '2027-07-25', what: 'Objetiva de Advogado da União', note: 'De manhã.', main: true, examOf: cargoOf('au').planId },
  { id: 'data-agu-prova-pf', cargos: ['pf'], contest: 'agu', date: '2027-07-25', what: 'Objetiva de Procurador Federal', note: 'À tarde, no mesmo dia da AU.', main: true, examOf: cargoOf('pf').planId },
  { id: 'data-agu-recursos-1', cargos: ['au', 'pf'], contest: 'agu', date: '2027-07-28', end: '2027-07-29', what: 'Recursos contra o gabarito (AU e PF)', note: 'O gabarito preliminar abre em 27/07/2027, às 19h.' },
  { id: 'data-agu-prova-pfn', cargos: ['pfn'], contest: 'agu', date: '2027-08-01', what: 'Objetiva da Fazenda Nacional', note: 'De manhã. À tarde é a do Banco Central.', main: true, examOf: cargoOf('pfn').planId },
  { id: 'data-agu-recursos-2', cargos: ['pfn'], contest: 'agu', date: '2027-08-04', end: '2027-08-05', what: 'Recursos contra o gabarito (PFN)', note: 'O gabarito preliminar abre em 03/08/2027, às 19h.' },
  { id: 'data-agu-resultado', contest: 'agu', date: '2027-09-10', what: 'Resultado das objetivas e convocação para escolher o cargo' },
  { id: 'data-agu-escolha', contest: 'agu', date: '2027-09-13', end: '2027-09-15', what: 'Escolha definitiva do cargo', note: 'Quem não se manifesta fica com a escolha preliminar da inscrição.', main: true },
  { id: 'data-agu-discursivas', contest: 'agu', date: '2027-09-24', what: 'Classificação definitiva e convocação para as discursivas', note: 'As datas das discursivas ainda não foram divulgadas.' },
  { id: 'data-dpu-isencao', contest: 'dpu', date: '2027-01-05', what: 'Último dia para pedir isenção da taxa', note: 'Até as 18h de Brasília.' },
  { id: 'data-dpu-fim', contest: 'dpu', date: '2027-01-25', what: 'Último dia de inscrição', note: 'R$ 300. Aberta desde 31/12/2026.', main: true },
  { id: 'data-dpu-taxa', contest: 'dpu', date: '2027-01-27', what: 'Último dia para pagar a taxa' },
  { id: 'data-dpu-locais', contest: 'dpu', date: '2027-02-12', what: 'Relação final de inscritos e consulta aos locais de prova' },
  { id: 'data-dpu-prova', contest: 'dpu', date: '2027-03-14', what: 'Prova objetiva', note: 'À tarde, uma semana antes do ENAP.', main: true, examOf: DPU.id },
  { id: 'data-dpu-recursos', contest: 'dpu', date: '2027-03-17', end: '2027-03-18', what: 'Recursos contra o gabarito', note: 'O gabarito preliminar sai em 16/03/2027.' },
  { id: 'data-dpu-resultado', contest: 'dpu', date: '2027-04-09', what: 'Resultado da objetiva e convocação para as escritas' },
  { id: 'data-dpu-escritas', contest: 'dpu', date: '2027-04-17', end: '2027-04-18', what: 'Provas escritas', main: true },
  { id: 'data-dpu-escritas-res', contest: 'dpu', date: '2027-05-19', what: 'Resultado provisório das escritas' },
]

export const contestOf = (k: CargoKey): Contest => (k === 'dpu' ? 'dpu' : 'agu')
/** datas do concurso que interessam a um cargo */
export const datesOf = (k: CargoKey) => DATES.filter((d) => d.contest === contestOf(k) && (!d.cargos || d.cargos.includes(k)))

/** o texto da linha para um cargo */
export const valueOf = (r: CompareRow, k: CargoKey) => (k === 'dpu' ? r.dpu : typeof r.agu === 'string' ? r.agu : r.agu[k])

export interface Weight { id: ID; name: string; v: number }
/** matérias do plano, da mais cobrada para a menos cobrada */
export function subjectWeights(data: Data, p: Plan): Weight[] {
  return p.subjects
    .filter((s) => data.subjects[s.subjectId] && !data.subjects[s.subjectId].deleted && s.topicIds.length > 0)
    .map((s) => ({ id: s.subjectId, name: data.subjects[s.subjectId].name, v: subjectRelevance(data, p, s.subjectId) ?? 0 }))
    .sort((a, b) => b.v - a.v)
}

export interface TopTopic { id: ID; title: string; subject: string; v: number; done: boolean }
/** os tópicos mais cobrados do plano */
export function topTopics(data: Data, p: Plan, n: number): TopTopic[] {
  return [...topicIds(data, p)]
    .map((id) => ({ id, title: data.topics[id].title, subject: data.subjects[data.topics[id].subjectId]?.name ?? '', v: ownRelevance(p, id) ?? 0, done: !!data.topics[id].done }))
    .filter((t) => t.v > 0)
    .sort((a, b) => b.v - a.v)
    .slice(0, n)
}

const dmy = (s: string) => s.split('-').reverse().join('/')
/** "25/07/2027" ou "13 a 15/09/2027" */
export function fmtPeriod(a: string, b?: string): string {
  if (!b || b === a) return dmy(a)
  return a.slice(0, 7) === b.slice(0, 7) ? `${a.slice(8)} a ${dmy(b)}` : `${dmy(a)} a ${dmy(b)}`
}

/** lembrete já criado para a data (o apagado não conta) */
export function reminderFor(data: Pick<Data, 'events'>, d: KeyDate): CalEvent | null {
  const e = data.events[d.id]
  return e && !e.deleted ? e : null
}

/** a prova já está no calendário quando o plano está ativo e com a mesma data */
export function examInCalendar(data: Pick<Data, 'plans'>, d: KeyDate): boolean {
  const p = d.examOf ? data.plans[d.examOf] : undefined
  return !!p && !p.deleted && !p.archived && p.examDate === d.date
}

/** lembrete preenchido, para ela conferir e salvar */
export function reminderDraft(d: KeyDate): Partial<CalEvent> & { id: ID; date: string; title: string } {
  return { id: d.id, date: d.date, time: '09:00', title: `${CONTEST_LABEL[d.contest]}: ${d.what.charAt(0).toLowerCase()}${d.what.slice(1)}`, note: d.note, kind: 'lembrete', planId: d.contest === 'enap' ? ENAP.id : d.contest === 'dpu' ? DPU.id : d.examOf }
}
