import { useEffect, useLayoutEffect, useState, type ReactNode } from 'react'
import { applyTheme } from './themes'
import { useStore, live } from './store'
import { useUI, type Page } from './uiStore'
import { useData } from './hooks'
import { Icon } from './components/Icon'
import { StudyForm } from './components/StudyForm'
import { Timer } from './components/Timer'
import { ReminderAlarms } from './components/Reminders'
import { HoverTip } from './components/HoverTip'
import { SyncWarning } from './components/SyncWarning'
import { useSync, useSyncStatus } from './lib/sync'
import { EDITAIS_FIX, PFN_TEC_FIX, editaisFix, pfnFix } from './lib/editais'
import { GRAMATICA_FIX, NUCLEO_SEM_DATA_FIX, PAUSA_NUCLEO, PAUSA_NUCLEO_FIX, RELEVANCIA_FIX, RELEVANCIA_UFC_FIX, gramaticaFix, relevanceFix } from './lib/fixes'
import { today } from './lib/date'
import { syncNucleus } from './lib/nucleus'
import { errorReviewChanges } from './lib/errorReviews'
import { TEC_RELEVANCE, UFC_RELEVANCE } from './lib/relevanceData'
import Home from './pages/Home'
import DayRoutine from './pages/DayRoutine'
import Plans from './pages/Plans'
import Careers from './pages/Careers'
import Edital from './pages/Edital'
import Catalog from './pages/Catalog'
import CyclePage from './pages/Cycle'
import CalendarPage from './pages/Calendar'
import Reviews from './pages/Reviews'
import Errors from './pages/Errors'
import BulletinsPage from './pages/Bulletins'
import History from './pages/History'
import Stats from './pages/Stats'
import Achievements from './pages/Achievements'
import { MedalWatcher } from './components/Medal'
import SettingsPage from './pages/Settings'
import { Picker } from './components/Picker'

const NAV: { p: Page; l: string; i: string; sub: string }[] = [
  { p: 'inicio', l: 'Início', i: 'home', sub: 'O que vamos estudar hoje?' },
  { p: 'rotina', l: 'Rotina', i: 'clock', sub: 'Seu dia em blocos: estudo, treino, trabalho e descanso, cada um na sua hora' },
  { p: 'planos', l: 'Planos', i: 'folder', sub: 'Seus concursos. O estudo de um tópico vale para todos os planos que o têm.' },
  { p: 'cargos', l: 'Cargos', i: 'compare', sub: 'Cada cargo em detalhe, comparativos e datas dos concursos' },
  { p: 'edital', l: 'Edital', i: 'list', sub: 'Edital verticalizado: tópicos, progresso e desempenho' },
  { p: 'ciclo', l: 'Ciclo de estudos', i: 'cycle', sub: 'Disciplinas em rodízio, sem depender do dia da semana' },
  { p: 'calendario', l: 'Calendário', i: 'calendar', sub: 'Estudos, revisões, provas e lembretes por dia' },
  { p: 'revisoes', l: 'Revisões', i: 'review', sub: 'Revisões espaçadas agendadas automaticamente' },
  { p: 'erros', l: 'Caderno de erros', i: 'book', sub: 'Onde você erra e por quê. Refazer os erros já faz parte das revisões.' },
  { p: 'informativos', l: 'Informativos', i: 'scale', sub: 'STF e STJ comentados, uma meta por semana' },
  { p: 'historico', l: 'Histórico', i: 'history', sub: 'Todos os seus registros de estudo' },
  { p: 'estatisticas', l: 'Estatísticas', i: 'chart', sub: 'Sua evolução nos estudos' },
  { p: 'conquistas', l: 'Conquistas', i: 'medal', sub: 'Medalhas e desafios pelo que aproxima você da aprovação, somando todos os planos' },
  { p: 'catalogo', l: 'Disciplinas e tópicos', i: 'layers', sub: 'Catálogo compartilhado entre os planos e vínculos entre editais' },
  { p: 'ajustes', l: 'Ajustes', i: 'settings', sub: 'Conta, sincronização, backup e preferências' },
]
const MOBILE_MAIN: Page[] = ['inicio', 'edital', 'revisoes', 'estatisticas']

function PageView({ page }: { page: Page }) {
  switch (page) {
    case 'rotina': return <DayRoutine />
    case 'planos': return <Plans />
    case 'cargos': return <Careers />
    case 'edital': return <Edital />
    case 'catalogo': return <Catalog />
    case 'ciclo': return <CyclePage />
    case 'calendario': return <CalendarPage />
    case 'revisoes': return <Reviews />
    case 'erros': return <Errors />
    case 'informativos': return <BulletinsPage />
    case 'historico': return <History />
    case 'estatisticas': return <Stats />
    case 'conquistas': return <Achievements />
    case 'ajustes': return <SettingsPage />
    default: return <Home />
  }
}

export default function App() {
  const page = useUI((s) => s.page)
  const go = useUI((s) => s.go)
  const study = useUI((s) => s.study)
  const openStudy = useUI((s) => s.openStudy)
  const toast = useUI((s) => s.toast)
  const theme = useStore((s) => s.theme)
  const setUI = useStore((s) => s.setUI)
  const activePlanId = useStore((s) => s.activePlanId)
  const data = useData()
  const sync = useSyncStatus()
  const [more, setMore] = useState(false)
  const plans = live(data.plans).filter((p) => !p.archived)
  const nav = NAV.find((n) => n.p === page) ?? NAV[0]

  const palette = useStore((s) => s.palette)
  // saudação em Cormorant no topo do Início, com o nome da página em cima
  const greet = page === 'inicio'
  useLayoutEffect(() => {
    applyTheme(palette, theme)
  }, [palette, theme])
  useEffect(() => {
    if (activePlanId !== 'all' && (!data.plans[activePlanId] || data.plans[activePlanId].deleted)) setUI({ activePlanId: 'all' })
  }, [activePlanId, data.plans, setUI])

  // correção pontual dos subtópicos de gramática: só depois de baixar os dados da nuvem
  const syncState = useSync()
  useEffect(() => {
    const ready = syncState.status === 'off' || syncState.status === 'signed-out' || !!syncState.lastSync
    if (!ready || data.settings.fixes?.includes(GRAMATICA_FIX)) return
    const m = gramaticaFix(data)
    if (!m) return
    const st = useStore.getState()
    st.moveTopic(m)
    st.updateSettings({ fixes: [...(data.settings.fixes ?? []), GRAMATICA_FIX] })
  }, [data, syncState.status, syncState.lastSync])

  // relevância dos tópicos (cadernos do TEC nos jurídicos; mapa da mina + TEC na UFC): aplica uma vez, depois de baixar da nuvem
  useEffect(() => {
    const ready = syncState.status === 'off' || syncState.status === 'signed-out' || !!syncState.lastSync
    if (!ready) return
    for (const [fix, table] of [[RELEVANCIA_FIX, TEC_RELEVANCE], [RELEVANCIA_UFC_FIX, UFC_RELEVANCE]] as const) {
      if (data.settings.fixes?.includes(fix)) continue
      // só marca como feita quando os planos já existem neste aparelho
      if (!Object.keys(table).some((id) => data.plans[id] && !data.plans[id].deleted)) continue
      const st = useStore.getState()
      relevanceFix(data, table).forEach((p) => st.savePlan(p))
      st.updateSettings({ fixes: [...(useStore.getState().settings.fixes ?? []), fix] })
    }
  }, [data, syncState.status, syncState.lastSync])

  // pausa do Núcleo Jurídico pedida em 22/12/2026: aplica uma vez; depois ela muda a data em Planos
  useEffect(() => {
    const ready = syncState.status === 'off' || syncState.status === 'signed-out' || !!syncState.lastSync
    const plan = data.plans[PAUSA_NUCLEO.planId]
    if (!ready || !plan || plan.deleted || data.settings.fixes?.includes(PAUSA_NUCLEO_FIX)) return
    const st = useStore.getState()
    if (!plan.hold && !plan.archived && today() < PAUSA_NUCLEO.until) st.resumePlan(plan.id, { date: PAUSA_NUCLEO.until, mode: 'continuar', kind: 'pausa' })
    st.updateSettings({ fixes: [...(useStore.getState().settings.fixes ?? []), PAUSA_NUCLEO_FIX] })
  }, [data, syncState.status, syncState.lastSync])

  // e sem data de volta, pedida em 31/12/2026: aplica uma vez, depois da pausa com data
  useEffect(() => {
    const ready = syncState.status === 'off' || syncState.status === 'signed-out' || !!syncState.lastSync
    const plan = data.plans[PAUSA_NUCLEO.planId]
    if (!ready || !plan || plan.deleted || !data.settings.fixes?.includes(PAUSA_NUCLEO_FIX) || data.settings.fixes.includes(NUCLEO_SEM_DATA_FIX)) return
    const st = useStore.getState()
    if (!plan.archived) st.holdPlan(plan.id, 'pausa')
    st.updateSettings({ fixes: [...(useStore.getState().settings.fixes ?? []), NUCLEO_SEM_DATA_FIX] })
  }, [data, syncState.status, syncState.lastSync])

  // planos do ENAP e da AGU conforme os editais de 29/12/2026: aplica uma vez, depois da relevância original
  useEffect(() => {
    const ready = syncState.status === 'off' || syncState.status === 'signed-out' || !!syncState.lastSync
    if (!ready || data.settings.fixes?.includes(EDITAIS_FIX) || !data.settings.fixes?.includes(RELEVANCIA_FIX)) return
    const ch = editaisFix(data)
    if (!ch) return
    const st = useStore.getState()
    ch.subjects.forEach((x) => st.set('subjects', x))
    ch.topics.forEach((x) => st.set('topics', x))
    ch.plans.forEach((x) => st.set('plans', x))
    ch.events.forEach((x) => st.set('events', x))
    if (ch.plans.some((p) => p.archived && p.id === st.activePlanId)) st.setUI({ activePlanId: 'all' })
    st.updateSettings({ fixes: [...(useStore.getState().settings.fixes ?? []), EDITAIS_FIX] })
  }, [data, syncState.status, syncState.lastSync])

  // números do caderno TEC da Fazenda Nacional no lugar da estimativa: aplica uma vez, depois dos planos dos editais
  useEffect(() => {
    const ready = syncState.status === 'off' || syncState.status === 'signed-out' || !!syncState.lastSync
    if (!ready || data.settings.fixes?.includes(PFN_TEC_FIX) || !data.settings.fixes?.includes(EDITAIS_FIX)) return
    const plan = pfnFix(data)
    if (!plan) return
    const st = useStore.getState()
    st.savePlan(plan)
    st.updateSettings({ fixes: [...(useStore.getState().settings.fixes ?? []), PFN_TEC_FIX] })
  }, [data, syncState.status, syncState.lastSync])

  // os núcleos acompanham os planos de origem; depois das correções acima, para não refazer duas vezes
  useEffect(() => {
    const ready = syncState.status === 'off' || syncState.status === 'signed-out' || !!syncState.lastSync
    if (!ready) return
    for (const p of live(data.plans)) {
      const next = syncNucleus(data, p)
      if (next) useStore.getState().savePlan(next)
    }
  }, [data.plans, data.topics, syncState.status, syncState.lastSync])

  // assunto com erros e sem revisão próxima ganha uma revisão curta
  useEffect(() => {
    const ready = syncState.status === 'off' || syncState.status === 'signed-out' || !!syncState.lastSync
    if (ready) errorReviewChanges(data, today()).forEach((r) => useStore.getState().set('reviews', r))
  }, [data, syncState.status, syncState.lastSync])

  const navBtn = (n: (typeof NAV)[number]): ReactNode => (
    <button key={n.p} className={page === n.p ? 'on' : ''} onClick={() => go(n.p)}>
      <Icon name={n.i} /> {n.l}
    </button>
  )

  return (
    <div className="app">
      <aside className="side">
        <div className="brand brand-cl">
          <small>Estudos</small>
          <b className="lume-word">Lume</b>
        </div>
        <nav className="nav">{NAV.slice(0, 13).map(navBtn)}</nav>
        <div className="sep">Organização</div>
        <nav className="nav">{NAV.slice(13).map(navBtn)}</nav>
        <div className="grow" />
        <div className="sync-pill" title={sync.detail}>
          <span className="dot" style={{ background: sync.color }} /> {sync.label}
        </div>
      </aside>

      <div className="main">
        <header className="top">
          <div className="title">
            <span className="kicker">Lume · {nav.l}</span>
            <h1>{greet ? nav.sub : nav.l}</h1>
            {!greet && <p>{nav.sub}</p>}
          </div>
          <div className="plan-switch">
            <Picker
              ariaLabel="Plano ativo"
              value={activePlanId}
              options={[{ value: 'all', label: 'Todos os planos' }, ...plans.map((p) => ({ value: p.id, label: p.name }))]}
              onChange={(v) => setUI({ activePlanId: v ?? 'all' })}
              placeholder="Todos os planos"
              searchPlaceholder="Buscar plano"
            />
          </div>
          <button className="btn primary" onClick={() => openStudy()}>
            <Icon name="plus" /> <span className="hide-m">Registrar estudo</span>
          </button>
          <button className="btn icon ghost" onClick={() => setUI({ theme: theme === 'dark' ? 'light' : 'dark' })} aria-label="Tema">
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
          </button>
        </header>
        <main className="content">
          <SyncWarning />
          <PageView page={page} />
        </main>
        <ReminderAlarms />
      </div>

      <nav className="mobile-nav">
        {NAV.filter((n) => MOBILE_MAIN.includes(n.p)).map((n) => (
          <button key={n.p} className={page === n.p ? 'on' : ''} onClick={() => { setMore(false); go(n.p) }}>
            <Icon name={n.i} size={22} />
            {n.l.split(' ')[0]}
          </button>
        ))}
        <button className={more || !MOBILE_MAIN.includes(page) ? 'on' : ''} onClick={() => setMore(!more)}>
          <Icon name="more" size={22} />
          Mais
        </button>
      </nav>
      {more && (
        <>
          <div style={{ position: 'fixed', inset: 0, zIndex: 45 }} onClick={() => setMore(false)} />
          <div className="more-menu">
            {NAV.filter((n) => !MOBILE_MAIN.includes(n.p)).map((n) => (
              <button key={n.p} onClick={() => { setMore(false); go(n.p) }}>
                <Icon name={n.i} size={22} />
                {n.l}
              </button>
            ))}
          </div>
        </>
      )}

      <Timer />
      <HoverTip />
      {!study && (syncState.status === 'off' || syncState.status === 'signed-out' || !!syncState.lastSync) && <MedalWatcher />}
      {study && <StudyForm />}
      {toast && (
        <div style={{ position: 'fixed', left: '50%', transform: 'translateX(-50%)', bottom: 100, background: 'var(--ink)', color: 'var(--bg)', padding: '10px 18px', borderRadius: 12, zIndex: 60, fontSize: '0.9rem', boxShadow: '0 8px 30px rgba(0,0,0,.25)' }}>
          {toast}
        </div>
      )}
    </div>
  )
}
