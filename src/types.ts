export type ID = string

export interface Base {
  id: ID
  updatedAt: number
  deleted?: boolean
}

/** Disciplina do catálogo compartilhado entre todos os planos */
export interface Subject extends Base {
  name: string
  color: string
}

/** Tópico do catálogo. O progresso (concluído) mora aqui, por isso vale para todos os planos. */
export interface Topic extends Base {
  subjectId: ID
  parentId: ID | null
  title: string
  order: number
  done?: boolean
  doneAt?: string
}

export interface PlanSubject {
  subjectId: ID
  /** tópicos do catálogo que fazem parte deste edital (qualquer nível) */
  topicIds: ID[]
  /** peso na prova, 0 = não sei, 1..4 */
  weight: number
  /** quanto já domina, 1..5 */
  knowledge: number
}

/** Planejamento pausado (volta de onde parou) ou parado (volta numa volta nova do ciclo). */
export interface PlanHold {
  kind: 'pausa' | 'parada'
  since: string // YYYY-MM-DD
  /** dia da volta; sem valor = até ela decidir */
  until?: string
}

export type RouteKind = 'expressa' | 'tradicional' | 'personalizada'

/** Como o cronograma do plano é montado (ver src/lib/route.ts) */
export interface RouteConfig {
  kind: RouteKind
  order: 'relevancia' | 'edital'
  /** os tópicos que somam esta % das questões são os prioritários */
  cut: number
  /** minutos de teoria de cada tópico prioritário e dos demais */
  topMin: number
  lowMin: number
  /** revisões, em dias, dos prioritários e dos demais */
  topIntervals: number[]
  lowIntervals: number[]
  /** disciplinas do 1º ciclo; as outras do plano ficam no 2º */
  first: ID[]
  /** disciplinas fora do cronograma */
  skip: ID[]
  /** tópicos que ela mandou antecipar ou deixar para o fim */
  pins: Record<ID, 'top' | 'low'>
  /** minutos por dia só deste plano, com questões e revisões; sem valor = o limite do dia dos Ajustes */
  dayMin?: number
  /** último dia com conteúdo novo: o que não couber até lá fica de fora do cronograma */
  until?: string
  /** disciplinas já dominadas, que vão direto para as questões */
  practice?: ID[]
  practiceMin?: number
  practiceIntervals?: number[]
  /** exceções tópico a tópico */
  custom?: Record<ID, TopicTreatment>
}

/** Como um tópico é estudado na rota; o que faltar segue a regra da disciplina */
export interface TopicTreatment {
  /** conta como prioritário mesmo com pouco peso, sem passar na frente dos outros */
  must?: boolean
  mode?: 'teoria' | 'questoes' | 'fora'
  minutes?: number
  intervals?: number[]
}

export interface PlanRoute extends RouteConfig {
  /** marca as metas criadas por esta rota (Goal.route) */
  id: ID
  start: string
  createdAt: string
  /** criada depois que os erros foram para as revisões: já usa a hora que era do caderno de sábado */
  errorsInReviews?: boolean
  /** metas do cronograma anterior, guardadas para desfazer */
  replaced: ID[]
  /** rota anterior, também para desfazer */
  prev?: PlanRoute
}

/** o que entra no núcleo (ver src/lib/nucleus.ts) */
export type NucleusScope = 'cobrados' | 'equilibrado' | 'tudo'

/** Plano que concilia outros planos e acompanha as mudanças deles */
export interface Nucleus {
  /** planos de origem */
  from: ID[]
  scope: NucleusScope
  start: string // YYYY-MM-DD
  end: string
  /** relevância gerada da última vez, por tópico; separa o que veio dos planos do que ela mudou à mão */
  auto: Record<ID, number>
  /** o conteúdo ou o período mudou depois que a rota foi criada */
  stale?: boolean
}

/** tipo de questão: 5 ou 4 alternativas, certo/errado, certo/errado em que erro anula acerto */
export type ExamKind = 'me5' | 'me4' | 'ce' | 'ce-'

export interface Plan extends Base {
  name: string
  org: string
  role: string
  color: string
  examDate?: string
  createdAt: string
  subjects: PlanSubject[]
  /** encerrado: sai das listas e as metas pendentes somem; o histórico fica */
  archived?: boolean
  endedAt?: string
  hold?: PlanHold
  /** relevância de cada tópico neste plano: % das questões das provas anteriores que caíram nele
   * (cadernos do TEC). Fica no plano porque o mesmo tópico pesa diferente em cada concurso. */
  relevance?: Record<ID, number>
  /** de onde veio a relevância, ex.: "TEC · Advogado da União 2015–2023 (261 questões)" */
  relevanceSource?: string
  /** 'pontos' = % da nota (provas com pesos diferentes, ex.: UFC); sem valor = % das questões */
  relevanceUnit?: 'pontos'
  route?: PlanRoute
  nucleus?: Nucleus
  /** prova informada por ela, para concurso sem regra em src/lib/exams.ts */
  exam?: { q: number; pass?: number; kind: ExamKind }
}

export type StudyType = 'teoria' | 'questoes' | 'revisao' | 'leitura' | 'videoaula'

/** por que errou a questão. 'atencao' juntava leitura e pegadinha até dez/2026: fica nos registros antigos, mas não é mais oferecido. */
export type ErrorCause = 'lei' | 'juris' | 'teoria' | 'memoria' | 'leitura' | 'pegadinha' | 'atencao'

export interface StudyLog extends Base {
  date: string // YYYY-MM-DD
  subjectId: ID
  topicId: ID | null
  minutes: number
  type: StudyType
  qRight: number
  qTotal: number
  pages: number
  note: string
  reviewId?: ID
  /** motivos das questões erradas; a soma pode ser menor que o total de erros */
  errors?: Partial<Record<ErrorCause, number>>
  /** erros antigos do assunto refeitos neste estudo. Já estão somados em qRight e qTotal. */
  redo?: { right: number; total: number }
  /** estudo feito num simulado; 'erros' = sessão do antigo caderno de sábado (até dez/2026) */
  routine?: 'erros' | 'simulado'
  /** concurso do simulado; o termômetro de cada concurso só conta como simulado os do próprio */
  mockPlan?: ID
  /** meta do calendário que este estudo cumpriu */
  goalId?: ID
  /** informativo lido (ou revisado, se tiver `reviewId`) neste estudo; é um id de `bulletins` */
  bulletinId?: ID
  /** quando o estudo foi registrado (ms). Registros antigos não têm. */
  createdAt?: number
}

export type ReviewStatus = 'pendente' | 'feita' | 'ignorada'

export interface Review extends Base {
  topicId: ID
  subjectId: ID
  dueDate: string
  intervalDays: number
  sourceDate: string
  status: ReviewStatus
  doneAt?: string
  /** questoes = no dia seguinte à teoria, valendo como revisão de 24h; erros = revisão curta, só dos erros (ver src/lib/errorReviews.ts) */
  kind?: 'questoes' | 'erros'
  /** retirada pelo app porque deixou de fazer falta (e não excluída por ela) */
  auto?: boolean
  /** revisão de um informativo; nesse caso `topicId` repete este id e não existe no catálogo */
  bulletinId?: ID
  /** como foi a revisão, marcado pela estudante */
  difficulty?: 'facil' | 'media' | 'dificil'
}

export interface CycleItem {
  id: ID
  subjectId: ID
  minutes: number
}

export interface Cycle extends Base {
  planId: ID
  items: CycleItem[]
  roundStart: string // YYYY-MM-DD (inclusive)
  roundStartTs: number
  rounds: number
}

export interface CalEvent extends Base {
  date: string
  title: string
  kind: 'prova' | 'lembrete'
  planId?: ID
  done?: boolean
  /** hora no formato HH:MM (opcional) */
  time?: string
  note?: string
  /** avisar com som e notificação na data e hora (precisa de `time`) */
  notify?: boolean
  /** quando o robô das notificações já avisou (ms), para não repetir */
  notifiedAt?: number
}

export type GoalKind = 'estudo' | 'questoes' | 'revisao' | 'resumo' | 'especial'

/** Meta com data no calendário (cronograma). Pode ser remarcada empurrando as seguintes. */
export interface Goal extends Base {
  date: string // YYYY-MM-DD
  /** posição dentro do dia */
  order: number
  kind: GoalKind
  title: string
  subjectId: ID | null
  topicId: ID | null
  minutes: number
  note: string
  planId?: ID
  done?: boolean
  doneAt?: string
  /** dia original da meta que atrasou e foi remarcada: passa na frente do conteúdo novo */
  lateFrom?: string
  /** rota que criou a meta */
  route?: ID
}

export type Court = 'stf' | 'stj'

/** Informativo comentado já lido (ver src/lib/bulletins.ts). O id é "stf-1238"; edição não lida não tem registro. */
export interface Bulletin extends Base {
  court: Court
  number: number
  /** dia da leitura; null = lido antes de usar a meta (não conta em nenhuma semana) */
  readAt: string | null
}

/** quantas edições a semana pede */
export interface BulletinPace {
  perWeek: Record<Court, number>
  extraFrom: string | null
  extra: Record<Court, number>
}

/** Meta semanal de leitura dos informativos */
export interface BulletinGoal {
  on: boolean
  perWeek: Record<Court, number>
  /** a partir deste dia a semana pede também as edições de `extra`; null = sem extra */
  extraFrom: string | null
  extra: Record<Court, number>
  /** tempo previsto por edição */
  minutes: number
  /** intervalos sugeridos para revisar um informativo, em dias */
  reviewIntervals: number[]
  /** o registro da leitura já vem com "Programar revisões" marcado */
  reviewOn: boolean
  /** lê as edições deste ano em diante */
  fromYear: number
  /** edição mais recente publicada no site */
  latest: Record<Court, number>
  /** metas anteriores, da mais antiga para a mais nova: cada uma vale para as semanas que começam antes de `until` */
  past?: (BulletinPace & { until: string })[]
}

export type ChallengeKind = 'estreia' | 'semana' | 'retomada' | 'revisoes' | 'erros' | 'virada' | 'questoes' | 'simulados' | 'proprio'
export type ChallengeMetric = 'dias' | 'minutos' | 'questoes' | 'aproveitamento' | 'erros' | 'simulados' | 'revisoes' | 'metas' | 'topicos' | 'paginas' | 'informativos' | 'manual'
export interface ChallengeTarget {
  metric: ChallengeMetric
  goal: number
  /** só em `manual`: o que ela combinou consigo mesma */
  label?: string
}

/** Desafio que ela aceitou (ver src/lib/challenges.ts). O progresso não fica aqui: sai dos registros. */
export interface Challenge extends Base {
  /** qual sugestão deu origem, para não oferecer de novo enquanto estiver aberto */
  key: string
  kind: ChallengeKind
  title: string
  start: string // YYYY-MM-DD
  end: string
  /** todas precisam ser cumpridas */
  targets: ChallengeTarget[]
  /** conta só o que vale para este plano */
  planId?: ID
  /** conta só esta disciplina */
  subjectId?: ID
  /** dias marcados à mão, para a meta `manual` (AAAA-MM-DD) */
  marks?: string[]
}

/** tipos de bloco da página Rotina; refeição, pessoal, sono e fora (imprevisto) compõem o dia, mas não são cobrados */
export type BlockKind = 'estudo' | 'trabalho' | 'treino' | 'descanso' | 'lazer' | 'leitura' | 'refeicao' | 'pessoal' | 'sono' | 'fora'

/** Atividade criada por ela para os blocos da Rotina */
export interface Activity extends Base {
  name: string
  icon: string
  color: string
  /** tem planejado x feito, como treino ou leitura */
  tracked?: boolean
}

/** Um pedaço do dia na página Rotina (ver src/lib/dayRoutine.ts) */
export interface DayBlock {
  id: ID
  /** BlockKind ou o id de uma atividade dela (`activities`) */
  kind: string
  title: string
  /** minutos desde 00:00 */
  start: number
  min: number
  /** minutos feitos; 0 = não rolou; sem valor = ainda não marcado. Nos blocos de estudo vem dos registros. */
  done?: number
}

/** Modelo de dia, aplicado aos dias da semana marcados */
export interface DayTemplate extends Base {
  name: string
  hint?: string
  /** 0 = domingo; cada dia da semana pertence a um modelo só */
  weekdays: number[]
  blocks: DayBlock[]
}

/** Dia ajustado ou marcado na Rotina. O id é a data; dia sem registro segue o modelo. */
export interface RoutineDay extends Base {
  templateId: ID
  blocks: DayBlock[]
}

/** Aparelho (navegador) que recebe notificações. Cada aparelho é uma entrada separada,
 * então o celular e o computador podem ter horários diferentes. */
export interface PushDevice extends Base {
  label: string
  endpoint: string
  p256dh: string
  auth: string
  /** fuso do aparelho, ex.: America/Fortaleza */
  tz: string
  /** hora do resumo do dia (0–23); null = desligado */
  morningHour: number | null
  /** hora do lembrete do que falta (0–23); null = desligado */
  eveningHour: number | null
}

/** Ritmo do estudo: o que entra no dia e quanto tempo cada coisa leva (ver src/lib/routine.ts) */
export interface Routine {
  /** teoria hoje gera questões do mesmo assunto amanhã */
  nextDayQuestions: boolean
  /** mostrar só o que cabe no limite do dia */
  fitDay: boolean
  questionsMin: number
  reviewMin: number
  /** revisão curta, só dos erros, de um assunto sem revisão próxima */
  shortMin: number
  /** revisão rápida de informativo (versão resumida + Anki) */
  bulletinReviewMin: number
  /** dia da semana (0 = domingo) ou null = desligado */
  mockDay: number | null
  mockMin: number
  /** disciplinas do último simulado, por plano ('all' = todos os planos): a próxima lista começa por elas */
  mockSubjects?: Record<ID, ID[]>
}

export interface Settings {
  updatedAt: number
  reviewIntervals: number[]
  weeklyGoalMin: number
  weeklyQuestionsGoal: number
  /** metas semanais: automática (segue as metas do calendário) ou manual */
  weeklyGoalMode?: 'auto' | 'manual'
  /** limite de minutos de metas por dia usado ao remarcar (padrão 180) */
  goalDayMin?: number
  /** dias da semana sem estudo, 0 = domingo */
  restDays?: number[]
  routine?: Partial<Routine>
  bulletins?: Partial<BulletinGoal>
  /** correções pontuais de dados já aplicadas (ver src/lib/fixes.ts) */
  fixes?: string[]
  /** desempenho mínimo desejado nas questões (%), usado no filtro do edital (padrão 70) */
  minScore?: number
  /** primeiro dia da página Rotina; antes dele os dias são de descanso */
  dayStart?: string
  /** dia do último backup salvo, em qualquer aparelho (YYYY-MM-DD) */
  lastBackup?: string
}

export interface Data {
  subjects: Record<ID, Subject>
  topics: Record<ID, Topic>
  plans: Record<ID, Plan>
  logs: Record<ID, StudyLog>
  reviews: Record<ID, Review>
  cycles: Record<ID, Cycle>
  events: Record<ID, CalEvent>
  goals: Record<ID, Goal>
  bulletins: Record<ID, Bulletin>
  devices: Record<ID, PushDevice>
  challenges: Record<ID, Challenge>
  dayTemplates: Record<ID, DayTemplate>
  routineDays: Record<ID, RoutineDay>
  activities: Record<ID, Activity>
  settings: Settings
}

export type Collection = Exclude<keyof Data, 'settings'>
export const COLLECTIONS: Collection[] = ['subjects', 'topics', 'plans', 'logs', 'reviews', 'cycles', 'events', 'goals', 'bulletins', 'devices', 'challenges', 'dayTemplates', 'routineDays', 'activities']
