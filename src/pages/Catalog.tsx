import { useMemo, useState } from 'react'
import { useData } from '../hooks'
import { useStore, live, PALETTE } from '../store'
import { useUI } from '../uiStore'
import { Icon } from '../components/Icon'
import { Modal, SubjectChip, Empty } from '../components/ui'
import { LinkTopic } from '../components/LinkTopic'
import { buildTree, plansWithTopic } from '../lib/tree'
import { tokens } from '../lib/match'
import type { ID, Subject, Topic } from '../types'
import { Picker } from '../components/Picker'

export default function Catalog() {
  const data = useData()
  const st = useStore()
  const notify = useUI((s) => s.notify)
  const [open, setOpen] = useState<ID | null>(null)
  const [editS, setEditS] = useState<Subject | null>(null)
  const [linking, setLinking] = useState<ID | null>(null)
  const [dups, setDups] = useState<[Topic, Topic, number][] | null>(null)
  const subjects = live(data.subjects).sort((a, b) => a.name.localeCompare(b.name))
  const topics = live(data.topics)

  const plansOfSubject = (sid: ID) => live(data.plans).filter((p) => p.subjects.some((s) => s.subjectId === sid)).map((p) => p.name)

  function findDuplicates() {
    const tk = topics.map((t) => ({ t, k: tokens(t.title) }))
    const out: [Topic, Topic, number][] = []
    for (let i = 0; i < tk.length; i++)
      for (let j = i + 1; j < tk.length; j++) {
        const a = tk[i], b = tk[j]
        if (!a.k.size || !b.k.size || a.t.parentId === b.t.id || b.t.parentId === a.t.id) continue
        let inter = 0
        a.k.forEach((x) => b.k.has(x) && inter++)
        const sc = 0.5 * (inter / (a.k.size + b.k.size - inter)) + 0.5 * (inter / Math.min(a.k.size, b.k.size))
        if (sc >= 0.8) out.push([a.t, b.t, sc])
      }
    setDups(out.sort((a, b) => b[2] - a[2]).slice(0, 60))
  }

  return (
    <div className="stack">
      <div className="shared-note">
        <Icon name="layers" size={16} />
        <span>
          Aqui ficam todas as disciplinas e tópicos, uma vez só. Cada plano aponta para os tópicos do seu edital. Se o mesmo assunto foi cadastrado duas vezes (por exemplo, “Acentuação gráfica” num edital e “Acentuação” em outro), vincule os dois para que o estudo conte em ambos.
        </span>
      </div>
      <div className="row wrap between">
        <span className="muted">{subjects.length} disciplinas · {topics.length} tópicos</span>
        <div className="row">
          <button className="btn" onClick={findDuplicates}><Icon name="search" /> Procurar tópicos repetidos</button>
          <button className="btn primary" onClick={() => { const n = prompt('Nome da nova disciplina'); if (n?.trim()) st.addSubject(n) }}><Icon name="plus" /> Disciplina</button>
        </div>
      </div>

      {dups && (
        <div className="card">
          <div className="card-h">
            <span className="label">Possíveis tópicos repetidos ({dups.length})</span>
            <button className="btn icon ghost" onClick={() => setDups(null)}><Icon name="x" /></button>
          </div>
          {!dups.length && <div className="small muted">Nenhuma repetição provável encontrada.</div>}
          {dups.map(([a, b]) => (
            <div key={a.id + b.id} className="list-item">
              <div className="grow small">
                <div><b>{a.title}</b> <span className="xs muted">· {data.subjects[a.subjectId]?.name} · {plansWithTopic(data, a.id).join(', ') || 'catálogo'}</span></div>
                <div><b>{b.title}</b> <span className="xs muted">· {data.subjects[b.subjectId]?.name} · {plansWithTopic(data, b.id).join(', ') || 'catálogo'}</span></div>
              </div>
              <button className="btn sm" onClick={() => {
                const cnt = (id: ID) => live(data.logs).filter((l) => l.topicId === id).length
                const [k, d] = cnt(a.id) >= cnt(b.id) ? [a, b] : [b, a]
                st.mergeTopics(k.id, d.id)
                setDups(dups.filter(([x, y]) => x.id !== d.id && y.id !== d.id))
                notify('Tópicos unidos.')
              }}><Icon name="link" size={14} /> Unir</button>
            </div>
          ))}
        </div>
      )}

      {!subjects.length && <div className="card"><Empty title="Catálogo vazio">Crie um plano e importe o edital para preencher o catálogo.</Empty></div>}
      {subjects.map((s) => {
        const rows = buildTree(data, topics.filter((t) => t.subjectId === s.id).map((t) => t.id))
        const pl = plansOfSubject(s.id)
        const isOpen = open === s.id
        return (
          <div key={s.id} className="subj">
            <div className="subj-h" onClick={() => setOpen(isOpen ? null : s.id)}>
              <SubjectChip name={s.name} color={s.color} />
              <div className="grow">
                <b>{s.name}</b>
                <div className="xs muted">{rows.length} tópicos · {pl.length ? pl.join(', ') : 'em nenhum plano'}</div>
              </div>
              <button className="btn icon ghost" onClick={(e) => { e.stopPropagation(); setEditS(s) }}><Icon name="edit" size={16} /></button>
              <Icon name={isOpen ? 'up' : 'down'} />
            </div>
            {isOpen && (
              <>
                {rows.map((r) => {
                  const pls = plansWithTopic(data, r.topic.id)
                  return (
                    <div key={r.topic.id} className="row small" style={{ padding: '7px 16px', paddingLeft: 16 + r.depth * 18, borderTop: '1px solid var(--line)' }}>
                      <span style={{ color: 'var(--primary)', fontWeight: 700, fontSize: '0.8rem' }}>{r.num}</span>
                      <span className="grow">{r.topic.title}</span>
                      {pls.map((p) => <span key={p} className="tag hide-m">{p}</span>)}
                      {pls.length === 0 && <span className="tag">sem plano</span>}
                      <button className="btn icon ghost" title="Vincular a equivalente" onClick={() => setLinking(r.topic.id)}><Icon name="link" size={15} /></button>
                      <button className="btn icon ghost" title="Excluir do catálogo" onClick={() => confirm(`Excluir “${r.topic.title}” do catálogo e de todos os planos?`) && st.deleteTopic(r.topic.id)}><Icon name="trash" size={15} /></button>
                    </div>
                  )
                })}
                <div style={{ padding: '8px 16px', borderTop: '1px solid var(--line)' }}>
                  <button className="btn sm ghost" onClick={() => { const n = prompt('Nome do tópico'); if (n?.trim()) st.addTopic(s.id, null, n) }}><Icon name="plus" size={14} /> Tópico no catálogo</button>
                </div>
              </>
            )}
          </div>
        )
      })}
      {editS && <EditSubject s={editS} onClose={() => setEditS(null)} />}
      {linking && <LinkTopic topicId={linking} onClose={() => setLinking(null)} />}
    </div>
  )
}

function EditSubject({ s, onClose }: { s: Subject; onClose: () => void }) {
  const st = useStore()
  const data = useData()
  const [name, setName] = useState(s.name)
  const [color, setColor] = useState(s.color)
  const others = useMemo(() => live(data.subjects).filter((x) => x.id !== s.id), [data, s])
  const [mergeInto, setMergeInto] = useState('')

  function mergeSubjects() {
    // move todos os tópicos e registros para a outra disciplina e remove esta
    const target = mergeInto
    live(data.topics).forEach((t) => t.subjectId === s.id && st.set('topics', { ...t, subjectId: target }))
    live(data.logs).forEach((l) => l.subjectId === s.id && st.set('logs', { ...l, subjectId: target }))
    live(data.reviews).forEach((r) => r.subjectId === s.id && st.set('reviews', { ...r, subjectId: target }))
    live(data.plans).forEach((p) => {
      const mine = p.subjects.find((x) => x.subjectId === s.id)
      if (!mine) return
      const tgt = p.subjects.find((x) => x.subjectId === target)
      const subjects = tgt
        ? p.subjects.filter((x) => x.subjectId !== s.id).map((x) => (x.subjectId === target ? { ...x, topicIds: Array.from(new Set([...x.topicIds, ...mine.topicIds])) } : x))
        : p.subjects.map((x) => (x.subjectId === s.id ? { ...x, subjectId: target } : x))
      st.set('plans', { ...p, subjects })
    })
    live(data.cycles).forEach((c) => c.items.some((i) => i.subjectId === s.id) && st.set('cycles', { ...c, items: c.items.map((i) => (i.subjectId === s.id ? { ...i, subjectId: target } : i)) }))
    st.remove('subjects', s.id)
    onClose()
  }

  return (
    <Modal title="Editar disciplina" onClose={onClose} footer={
      <>
        <button className="btn ghost danger" onClick={() => {
          if (live(data.topics).some((t) => t.subjectId === s.id)) return alert('Exclua ou mova os tópicos antes de excluir a disciplina.')
          st.remove('subjects', s.id); onClose()
        }}>Excluir</button>
        <div className="grow" />
        <button className="btn primary" disabled={!name.trim()} onClick={() => { st.set('subjects', { ...s, name: name.trim(), color }); onClose() }}>Salvar</button>
      </>
    }>
      <label className="field"><span>Nome</span><input className="in" value={name} onChange={(e) => setName(e.target.value)} /></label>
      <div className="row wrap">{PALETTE.map((c) => <button key={c} onClick={() => setColor(c)} style={{ width: 26, height: 26, borderRadius: 8, background: c, border: color === c ? '3px solid var(--ink)' : 0, cursor: 'pointer' }} aria-label={c} />)}</div>
      {others.length > 0 && (
        <div className="field">
          <span>Juntar com outra disciplina (ex.: “Português” e “Língua Portuguesa”)</span>
          <div className="row">
            <Picker value={mergeInto || null} options={others.map((o) => ({ value: o.id, label: o.name }))} onChange={(v) => setMergeInto(v ?? '')} placeholder="Escolha…" searchPlaceholder="Buscar disciplina" />
            <button className="btn" disabled={!mergeInto} onClick={() => confirm('Mover todos os tópicos e estudos desta disciplina para a escolhida?') && mergeSubjects()}>Juntar</button>
          </div>
        </div>
      )}
    </Modal>
  )
}
