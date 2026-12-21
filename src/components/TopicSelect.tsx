import { useMemo } from 'react'
import type { Data, ID } from '../types'
import type { Scope } from '../lib/stats'
import { subjectTree } from '../lib/tree'
import { live, useStore } from '../store'
import { useUI } from '../uiStore'
import { Picker } from './Picker'

/**
 * Escolha do tópico da disciplina. Com `allowCreate`, dá para digitar um tópico novo: ele entra no
 * catálogo e no edital do plano aberto (ou de todos os planos com a disciplina, na visão "Todos os planos").
 */
export function TopicSelect({ data, scope, subjectId, value, onChange, allowCreate }: { data: Data; scope: Scope; subjectId: ID | null; value: ID | null; onChange: (id: ID | null) => void; allowCreate?: boolean }) {
  const rows = useMemo(() => (subjectId ? subjectTree(data, scope, subjectId) : []), [data, scope, subjectId])
  const options = useMemo(() => rows.map((r) => ({ value: r.topic.id, label: r.topic.title, pre: r.num + '.', depth: r.depth, done: !!r.topic.done })), [rows])
  const notify = useUI((s) => s.notify)

  function create(title: string) {
    if (!subjectId) return
    const st = useStore.getState()
    const id = st.addTopic(subjectId, null, title)
    const plans = scope.plan ? [scope.plan] : live(data.plans).filter((p) => !p.archived && p.subjects.some((ps) => ps.subjectId === subjectId))
    plans.forEach((p) => st.addTopicToPlan(p.id, subjectId, id))
    onChange(id)
    notify(plans.length ? `Tópico “${title}” criado no edital de ${plans.map((p) => p.name).join(', ')}.` : `Tópico “${title}” criado no catálogo.`)
  }

  return (
    <Picker
      value={value}
      options={options}
      onChange={onChange}
      disabled={!subjectId}
      placeholder={subjectId ? 'Tópico' : 'Escolha a disciplina primeiro'}
      emptyLabel={rows.length ? 'Sem tópico específico' : allowCreate ? 'Sem tópico (digite para criar um)' : 'Nenhum tópico cadastrado'}
      onCreate={allowCreate && subjectId ? create : undefined}
      createLabel="Criar tópico"
      searchPlaceholder="Buscar tópico"
    />
  )
}
