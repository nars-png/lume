// Dados de exemplo: dois concursos com disciplinas em comum.
import { useStore, emptyData, uid } from './store'
import { addDays, today } from './lib/date'
import type { Data, ID, StudyType } from './types'

export function loadDemo() {
  const st = useStore.getState()
  if (Object.keys(st.subjects).length && !confirm('Adicionar os dados de exemplo aos seus dados atuais?')) return
  if (!Object.keys(st.subjects).length) st.replaceData({ ...emptyData(), settings: st.settings })
  const s = useStore.getState()
  const T = (subj: ID, title: string, parent: ID | null = null) => s.addTopic(subj, parent, title)

  const port = s.addSubject('Língua Portuguesa', '#5b7cfa')
  const adm = s.addSubject('Administração Geral', '#3fb68b')
  const dadm = s.addSubject('Direito Administrativo', '#c86bd6')
  const orc = s.addSubject('Orçamento Público', '#f08c5a')
  const rm = s.addSubject('Recursos Materiais', '#e0607e')
  const proj = s.addSubject('Gestão de Projetos', '#4cb3d4')

  const p1 = T(port, 'Compreensão e interpretação de textos')
  const p2 = T(port, 'Ortografia oficial')
  const p21 = T(port, 'Acentuação gráfica', p2)
  const p22 = T(port, 'Reforma ortográfica', p2)
  const p3 = T(port, 'Emprego das classes de palavras')
  const p4 = T(port, 'Sintaxe da oração e do período')
  const p5 = T(port, 'Crase')
  const a1 = T(adm, 'Processo administrativo: planejamento, organização, direção e controle')
  const a2 = T(adm, 'Planejamento estratégico')
  const a3 = T(adm, 'Gestão de processos')
  const a4 = T(adm, 'Gestão de pessoas por competências')
  const a5 = T(adm, 'Gestão da inovação no setor público')
  const d1 = T(dadm, 'Atos administrativos')
  const d2 = T(dadm, 'Licitações e contratos (Lei 14.133/2021)')
  const d3 = T(dadm, 'Agentes públicos')
  const o1 = T(orc, 'Princípios orçamentários')
  const o2 = T(orc, 'PPA, LDO e LOA')
  const r1 = T(rm, 'Administração de materiais e estoques')
  const r2 = T(rm, 'Administração patrimonial')
  const g1 = T(proj, 'Ciclo de vida do projeto')
  const g2 = T(proj, 'Metodologias ágeis')

  const ufc = s.savePlan({
    name: 'UFC — Analista em Gestão Pública', org: 'UFC', role: 'Técnico e Analista', color: '#8a7bd8', createdAt: addDays(today(), -20), examDate: addDays(today(), 75),
    subjects: [
      { subjectId: port, topicIds: [p1, p2, p21, p22, p3, p4, p5], weight: 3, knowledge: 3 },
      { subjectId: adm, topicIds: [a1, a2, a3, a4], weight: 4, knowledge: 3 },
      { subjectId: dadm, topicIds: [d1, d2], weight: 3, knowledge: 2 },
      { subjectId: orc, topicIds: [o1, o2], weight: 3, knowledge: 2 },
      { subjectId: rm, topicIds: [r1, r2], weight: 2, knowledge: 1 },
    ],
  })
  s.savePlan({
    name: 'ENAP — Analista Técnico', org: 'ENAP', role: 'Analista', color: '#e5b93a', createdAt: addDays(today(), -10),
    subjects: [
      { subjectId: port, topicIds: [p1, p2, p21, p3, p4], weight: 2, knowledge: 3 },
      { subjectId: adm, topicIds: [a2, a3, a5], weight: 4, knowledge: 3 },
      { subjectId: dadm, topicIds: [d1, d2, d3], weight: 3, knowledge: 2 },
      { subjectId: proj, topicIds: [g1, g2], weight: 3, knowledge: 1 },
    ],
  })

  let seed = 7
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  const plan: [ID, ID, StudyType, number, number][] = [
    [port, p1, 'teoria', 80, 0], [port, p21, 'teoria', 95, 0], [adm, a1, 'questoes', 50, 22], [port, p21, 'questoes', 40, 20],
    [dadm, d1, 'teoria', 70, 0], [port, p22, 'teoria', 67, 0], [adm, a2, 'teoria', 60, 0], [orc, o1, 'teoria', 45, 0],
    [dadm, d1, 'questoes', 35, 15], [port, p3, 'teoria', 75, 0], [adm, a3, 'questoes', 30, 12], [port, p1, 'questoes', 40, 20],
    [proj, g1, 'teoria', 55, 0], [dadm, d2, 'teoria', 90, 0], [rm, r1, 'teoria', 40, 0], [adm, a2, 'questoes', 25, 10],
  ]
  plan.forEach(([sj, tp, ty, min, q], i) => {
    const date = addDays(today(), -18 + i + (i > 10 ? 1 : 0))
    const right = q ? Math.round(q * (0.6 + rnd() * 0.35)) : 0
    useStore.getState().saveLog({ date, subjectId: sj, topicId: tp, type: ty, minutes: min, qRight: right, qTotal: q, pages: ty === 'teoria' ? Math.round(rnd() * 20) : 0, note: '', createdAt: new Date(date + 'T' + String(8 + Math.floor(rnd() * 12)).padStart(2, '0') + ':' + String(Math.floor(rnd() * 60)).padStart(2, '0')).getTime() })
  })
  const st2 = useStore.getState()
  Object.values(st2.reviews).forEach((r) => r.dueDate < addDays(today(), -2) && st2.setReviewStatus(r.id, 'feita'))
  ;[p21, p22, p1, d1, a1].forEach((t) => useStore.getState().toggleTopicDone(t, true))
  useStore.getState().saveEvent({ date: addDays(today(), 3), title: 'Pagar inscrição ENAP', kind: 'lembrete' })
  useStore.getState().saveCycle({
    planId: ufc, roundStart: addDays(today(), -4), roundStartTs: 0, rounds: 1,
    items: [port, adm, dadm, orc, adm, rm, port].map((sid) => ({ id: uid(), subjectId: sid, minutes: 60 })),
  })
  // cronograma de metas: 2 matérias por dia (1h de estudo + 30min de questões), com dois dias atrasados
  const pairs: [ID, ID][] = [[port, p3], [adm, a3], [dadm, d2], [orc, o1], [rm, r1], [proj, g1], [adm, a2], [port, p1]]
  for (let day = -2, k = 0; day < 10; day++) {
    const date = addDays(today(), day)
    let order = 0
    for (let j = 0; j < 2; j++, k++) {
      const [sj, tp] = pairs[k % pairs.length]
      const done = day < -1
      useStore.getState().saveGoal({ date, order: order++, kind: 'estudo', subjectId: sj, topicId: tp, title: '', minutes: 60, note: '', planId: ufc, done })
      useStore.getState().saveGoal({ date, order: order++, kind: 'questoes', subjectId: sj, topicId: tp, title: '', minutes: 30, note: 'Caderno do TEC', planId: ufc, done })
    }
  }
  // lembretes de exemplo
  useStore.getState().saveEvent({ date: today(), time: '19:30', title: 'Aula ao vivo de Português', kind: 'lembrete', notify: true })
  useStore.getState().saveEvent({ date: addDays(today(), 2), time: '10:00', title: 'Pagar inscrição', kind: 'lembrete', notify: true, note: 'boleto no e-mail' })
  useStore.getState().saveEvent({ date: addDays(today(), 5), title: 'Simulado da mentoria', kind: 'lembrete' })
  useStore.getState().setUI({ activePlanId: 'all' })
}

export type { Data }
