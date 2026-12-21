import { useMemo, useState } from 'react'
import { useData } from '../hooks'
import { useStore, live } from '../store'
import { useUI } from '../uiStore'
import { Modal } from './ui'
import { Icon } from './Icon'
import { parseEdital, type ParsedTopic } from '../lib/parseEdital'
import { bestMatches, similarity } from '../lib/match'
import { plansWithTopic } from '../lib/tree'
import type { ID, Plan } from '../types'
import { Picker } from './Picker'

interface Row {
  key: string
  title: string
  depth: number
  parentKey: string | null
  include: boolean
  link: ID | '' // '' = criar novo
  suggestions: { id: ID; title: string; score: number }[]
}
interface SubjRow {
  name: string
  target: ID | '' // '' = nova disciplina
  rows: Row[]
}

export const EXAMPLE = `LÍNGUA PORTUGUESA: 1 Compreensão e interpretação de textos. 2 Ortografia oficial. 3 Acentuação gráfica. 4 Emprego das classes de palavras. 5 Sintaxe da oração e do período.
NOÇÕES DE DIREITO ADMINISTRATIVO: 1 Ato administrativo. 1.1 Conceito, requisitos, atributos, classificação e espécies. 2 Agentes públicos. 3 Poderes administrativos.`

export function ImportEdital({ plan, onClose }: { plan: Plan; onClose: () => void }) {
  const data = useData()
  const st = useStore()
  const notify = useUI((s) => s.notify)
  const [text, setText] = useState('')
  const [subs, setSubs] = useState<SubjRow[] | null>(null)

  const inPlan = useMemo(() => new Set(plan.subjects.flatMap((s) => s.topicIds)), [plan])
  const catalog = useMemo(() => live(data.topics), [data])
  const subjects = useMemo(() => live(data.subjects).sort((a, b) => a.name.localeCompare(b.name)), [data])

  function analyze() {
    const parsed = parseEdital(text)
    const out: SubjRow[] = parsed.map((ps, si) => {
      const bestSubj = subjects.map((s) => ({ s, sc: similarity(ps.name, s.name) })).sort((a, b) => b.sc - a.sc)[0]
      const target = bestSubj && bestSubj.sc >= 0.6 ? bestSubj.s.id : ''
      const rows: Row[] = []
      const walk = (ts: ParsedTopic[], depth: number, parentKey: string | null) =>
        ts.forEach((t, i) => {
          const key = `${si}-${parentKey ?? 'r'}-${i}`
          const pool = catalog.filter((c) => !inPlan.has(c.id))
          const sug = bestMatches(t.title, pool, (c) => c.title, 0.5, 3).map((m) => ({
            id: m.item.id,
            title: m.item.title,
            score: m.score + (target && m.item.subjectId === target ? 0.1 : 0),
          }))
          sug.sort((a, b) => b.score - a.score)
          rows.push({ key, title: t.title, depth, parentKey, include: true, link: sug[0] && sug[0].score >= 0.75 ? sug[0].id : '', suggestions: sug })
          walk(t.children, depth + 1, key)
        })
      walk(ps.topics, 0, null)
      return { name: ps.name, target, rows }
    })
    setSubs(out)
  }

  const nTopics = subs?.reduce((a, s) => a + s.rows.filter((r) => r.include).length, 0) ?? 0
  const nLinked = subs?.reduce((a, s) => a + s.rows.filter((r) => r.include && r.link).length, 0) ?? 0

  function confirm() {
    if (!subs) return
    for (const s of subs) {
      const subjectId = s.target || st.addSubject(s.name)
      const created = new Map<string, ID>()
      for (const r of s.rows) {
        if (!r.include) continue
        let id: ID
        if (r.link) id = r.link
        else {
          const parent = r.parentKey ? created.get(r.parentKey) ?? null : null
          const parentSubject = parent ? useStore.getState().topics[parent]?.subjectId ?? subjectId : subjectId
          id = useStore.getState().addTopic(parentSubject, parent, r.title)
        }
        created.set(r.key, id)
        useStore.getState().addTopicToPlan(plan.id, subjectId, id)
      }
    }
    notify(`${nTopics} tópicos importados, ${nLinked} vinculados a tópicos que você já tinha.`)
    onClose()
  }

  const upd = (si: number, fn: (s: SubjRow) => SubjRow) => setSubs(subs!.map((s, i) => (i === si ? fn(s) : s)))

  return (
    <Modal
      wide
      title="Importar conteúdo programático"
      onClose={onClose}
      footer={
        subs ? (
          <>
            <button className="btn ghost" onClick={() => setSubs(null)}>Voltar ao texto</button>
            <div className="grow small muted">{nTopics} tópicos · {nLinked} vinculados</div>
            <button className="btn primary" disabled={!nTopics} onClick={confirm}>Importar para {plan.name}</button>
          </>
        ) : (
          <>
            <button className="btn ghost" onClick={() => setText(EXAMPLE)}>Colar exemplo</button>
            <div className="grow" />
            <button className="btn primary" disabled={!text.trim()} onClick={analyze}>Analisar texto</button>
          </>
        )
      }
    >
      {!subs ? (
        <>
          <div className="small muted">
            Copie o conteúdo programático do PDF do edital e cole abaixo. O Lume reconhece as disciplinas (linhas em maiúsculas ou terminadas em dois-pontos) e a numeração dos tópicos (1, 1.1, a)…). Na próxima tela você confere tudo e vincula os tópicos que já existem em outros planos.
          </div>
          <textarea className="in" style={{ minHeight: 260, fontSize: '0.85rem' }} value={text} onChange={(e) => setText(e.target.value)} placeholder="LÍNGUA PORTUGUESA: 1 Compreensão de textos. 2 Ortografia oficial. ..." />
        </>
      ) : (
        <div className="stack" style={{ gap: 18 }}>
          {!subs.length && <div className="muted">Não encontrei tópicos no texto. Verifique se a numeração (1, 2, 2.1…) veio junto ao copiar.</div>}
          {subs.map((s, si) => (
            <div key={si} className="subj">
              <div className="row wrap" style={{ padding: 12, background: 'var(--soft)' }}>
                <input className="in" style={{ maxWidth: 320, fontWeight: 600 }} value={s.name} onChange={(e) => upd(si, (x) => ({ ...x, name: e.target.value }))} />
                <Picker
                  style={{ maxWidth: 300 }}
                  value={s.target || null}
                  options={subjects.map((c) => ({ value: c.id, label: `Usar disciplina existente: ${c.name}` }))}
                  onChange={(v) => upd(si, (x) => ({ ...x, target: v ?? '' }))}
                  placeholder="Criar como nova disciplina"
                  emptyLabel="Criar como nova disciplina"
                  searchPlaceholder="Buscar disciplina"
                />
              </div>
              {s.rows.map((r, ri) => (
                <div key={r.key} className="row" style={{ padding: '6px 12px', borderTop: '1px solid var(--line)', paddingLeft: 12 + r.depth * 22, fontSize: '0.86rem' }}>
                  <input type="checkbox" checked={r.include} onChange={(e) => upd(si, (x) => ({ ...x, rows: x.rows.map((y, j) => (j === ri ? { ...y, include: e.target.checked } : y)) }))} />
                  <span className="grow" style={{ opacity: r.include ? 1 : 0.4 }}>{r.title}</span>
                  {r.suggestions.length > 0 && r.include && (
                    <Picker
                      style={{ maxWidth: 300, fontSize: '0.8rem', padding: '5px 8px', borderColor: r.link ? 'var(--accent)' : undefined }}
                      value={r.link || null}
                      options={r.suggestions.map((sg) => ({ value: sg.id, label: `🔗 Mesmo que: ${sg.title.slice(0, 50)} (${plansWithTopic(data, sg.id).join(', ') || 'catálogo'})` }))}
                      onChange={(v) => upd(si, (x) => ({ ...x, rows: x.rows.map((y, j) => (j === ri ? { ...y, link: v ?? '' } : y)) }))}
                      placeholder="Criar tópico novo"
                      emptyLabel="Criar tópico novo"
                    />
                  )}
                </div>
              ))}
            </div>
          ))}
          <div className="xs muted"><Icon name="link" size={12} /> Tópicos vinculados não são duplicados: o estudo que você já registrou neles passa a contar também para este plano.</div>
        </div>
      )}
    </Modal>
  )
}
