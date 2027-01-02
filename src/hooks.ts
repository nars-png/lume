import { useMemo } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useStore, live } from './store'
import type { Data } from './types'
import { scopeOf } from './lib/stats'

export function useData(): Data {
  return useStore(
    useShallow((s) => ({ subjects: s.subjects, topics: s.topics, plans: s.plans, logs: s.logs, reviews: s.reviews, cycles: s.cycles, events: s.events, goals: s.goals, bulletins: s.bulletins, devices: s.devices, challenges: s.challenges, dayTemplates: s.dayTemplates, routineDays: s.routineDays, activities: s.activities, settings: s.settings }))
  )
}

export function useScope() {
  const data = useData()
  const planId = useStore((s) => s.activePlanId)
  const scope = useMemo(() => scopeOf(data, planId), [data, planId])
  return { data, scope, planId }
}

export function useSubjectsInScope() {
  const { data, scope } = useScope()
  return useMemo(() => {
    if (scope.plan) return scope.plan.subjects.map((ps) => data.subjects[ps.subjectId]).filter((s) => s && !s.deleted)
    return live(data.subjects).sort((a, b) => a.name.localeCompare(b.name))
  }, [data, scope])
}

import { tokens } from './themes'
export function useColors() {
  const palette = useStore((s) => s.palette)
  const theme = useStore((s) => s.theme)
  return tokens(palette, theme)
}
