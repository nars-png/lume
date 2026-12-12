import { useMemo, useState } from 'react'
import { useData } from '../hooks'
import { useStore, live } from '../store'
import { useUI } from '../uiStore'
import { Modal } from './ui'
import { Icon } from './Icon'
import { bestMatches, normalize } from '../lib/match'
import { plansWithTopic } from '../lib/tree'
import type { ID, Topic } from '../types'

/** Vincula um tópico a outro equivalente (de outro edital). Os dois passam a ser um só no catálogo. */
export function LinkTopic({ topicId, onClose }: { topicId: ID; onClose: () => void }) {
  const data = useData()
  const merge = useStore((s) => s.mergeTopics)
  const notify = useUI((s) => s.notify)
  const t = data.topics[topicId]
  const [q, setQ] = useState('')
  const pool = useMemo(() => live(data.topics).filter((x) => x.id !== topicId && x.parentId !== topicId), [data, topicId])
  const suggestions = useMemo(() => bestMatches(t.title, pool, (x) => x.title, 0.4, 6), [t, pool])
  const results: Topic[] = q.trim().length >= 2 ? pool.filter((x) => normalize(x.title).includes(normalize(q))).slice(0, 12) : suggestions.map((s) => s.item)

  function link(target: Topic) {
    // mantém o tópico que já tem mais histórico; o outro é absorvido
    const count = (id: ID) => live(data.logs).filter((l) => l.topicId === id).length
    const [keep, drop] = count(target.id) >= count(topicId) ? [target.id, topicId] : [topicId, target.id]
    merge(keep, drop)
    notify('Tópicos vinculados. O histórico dos dois agora vale para todos os planos que os contêm.')
    onClose()
  }

  return (
    <Modal title="Vincular a um tópico equivalente" onClose={onClose}>
      <div className="small">
        Tópico: <b>{t.title}</b>
        <div className="muted xs">Disciplina: {data.subjects[t.subjectId]?.name} · em: {plansWithTopic(data, topicId).join(', ') || 'nenhum plano'}</div>
      </div>
      <div className="small muted">
        Escolha o tópico que é o mesmo assunto em outro edital. Os dois viram um só: horas, questões, revisões e conclusão passam a contar para todos os planos.
      </div>
      <input className="in" placeholder="Buscar no catálogo…" value={q} onChange={(e) => setQ(e.target.value)} />
      {!q && suggestions.length > 0 && <div className="label">Sugestões</div>}
      <div>
        {results.map((x) => (
          <div key={x.id} className="list-item">
            <div className="grow">
              <div className="small bold">{x.title}</div>
              <div className="xs muted">{data.subjects[x.subjectId]?.name} · {plansWithTopic(data, x.id).join(', ') || 'só no catálogo'}</div>
            </div>
            <button className="btn sm" onClick={() => link(x)}><Icon name="link" size={14} /> Vincular</button>
          </div>
        ))}
        {!results.length && <div className="small muted">Nenhum tópico parecido encontrado. Busque pelo nome.</div>}
      </div>
    </Modal>
  )
}
