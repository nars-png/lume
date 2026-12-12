import { useMemo } from 'react'
import type { Data, ID } from '../types'
import type { Scope } from '../lib/stats'
import { subjectTree } from '../lib/tree'

export function TopicSelect({ data, scope, subjectId, value, onChange }: { data: Data; scope: Scope; subjectId: ID | null; value: ID | null; onChange: (id: ID | null) => void }) {
  const rows = useMemo(() => (subjectId ? subjectTree(data, scope, subjectId) : []), [data, scope, subjectId])
  return (
    <select className="in" value={value ?? ''} onChange={(e) => onChange(e.target.value || null)} disabled={!subjectId}>
      <option value="">{rows.length ? 'Sem tópico específico' : 'Nenhum tópico cadastrado'}</option>
      {rows.map((r) => (
        <option key={r.topic.id} value={r.topic.id}>
          {'  '.repeat(r.depth)}
          {r.num}. {r.topic.title.length > 90 ? r.topic.title.slice(0, 90) + '…' : r.topic.title}
          {r.topic.done ? ' ✓' : ''}
        </option>
      ))}
    </select>
  )
}
