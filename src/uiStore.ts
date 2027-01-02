import { create } from 'zustand'
import type { StudyLog } from './types'

export type Page = 'inicio' | 'rotina' | 'planos' | 'cargos' | 'edital' | 'catalogo' | 'ciclo' | 'calendario' | 'revisoes' | 'erros' | 'informativos' | 'historico' | 'estatisticas' | 'conquistas' | 'ajustes'

export type StudyPrefill = Partial<StudyLog>

export type StatsTab = 'desempenho' | 'constancia' | 'balanco' | 'termometro'

interface UI {
  page: Page
  go(p: Page): void
  study: StudyPrefill | null
  openStudy(p?: StudyPrefill): void
  closeStudy(): void
  statsTab: StatsTab
  setStatsTab(t: StatsTab): void
  awardsTab: 'medalhas' | 'desafios'
  setAwardsTab(t: 'medalhas' | 'desafios'): void
  toast: string | null
  notify(msg: string): void
  /** dia aberto no Histórico (vindo do calendário); null = todos */
  historyDay: string | null
  openHistoryDay(d: string | null): void
}

const initial = (location.hash.replace('#', '') || 'inicio') as Page

export const useUI = create<UI>((set) => ({
  page: initial,
  go(p) {
    location.hash = p
    window.scrollTo(0, 0)
    set({ page: p })
  },
  study: null,
  openStudy: (p) => set({ study: p ?? {} }),
  closeStudy: () => set({ study: null }),
  statsTab: 'desempenho',
  setStatsTab: (t) => set({ statsTab: t }),
  awardsTab: 'medalhas',
  setAwardsTab: (t) => set({ awardsTab: t }),
  historyDay: null,
  openHistoryDay(d) {
    set({ historyDay: d })
    if (d) useUI.getState().go('historico')
  },
  toast: null,
  notify(msg) {
    set({ toast: msg })
    setTimeout(() => set((s) => (s.toast === msg ? { toast: null } : s)), 3200)
  },
}))

window.addEventListener('hashchange', () => {
  const p = location.hash.replace('#', '') as Page
  if (p && p !== useUI.getState().page) useUI.setState({ page: p })
})
