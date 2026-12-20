// Mover tópicos na edição do edital (arquivo puro, sem store).
import type { ID, Topic } from '../types'
import type { TreeRow } from './tree'

// ——— mover tópicos na edição do edital ———

/** Pai visível de cada linha da árvore (null = raiz) */
export function visibleParents(rows: TreeRow[]): Map<ID, ID | null> {
  const ids = new Set(rows.map((r) => r.topic.id))
  return new Map(rows.map((r) => [r.topic.id, r.topic.parentId && ids.has(r.topic.parentId) ? r.topic.parentId : null]))
}

/** Irmãos visíveis (na ordem mostrada) sob um pai */
export function childrenOf(rows: TreeRow[], parentId: ID | null): ID[] {
  const vp = visibleParents(rows)
  return rows.filter((r) => vp.get(r.topic.id) === parentId).map((r) => r.topic.id)
}

/** O tópico e todos os seus descendentes visíveis */
function subtree(rows: TreeRow[], id: ID): Set<ID> {
  const vp = visibleParents(rows)
  const out = new Set<ID>([id])
  let grew = true
  while (grew) {
    grew = false
    for (const r of rows) if (!out.has(r.topic.id) && out.has(vp.get(r.topic.id) ?? '')) (out.add(r.topic.id), (grew = true))
  }
  return out
}

/** Destino de uma movimentação: novo pai e a ordem final dos irmãos (com o tópico movido incluído) */
export interface Move {
  id: ID
  parentId: ID | null
  siblings: ID[]
  /** coloca todos os irmãos sob `parentId` (não só o movido) */
  all?: boolean
}

export type MoveKind = 'indent' | 'outdent' | 'up' | 'down'

/** Transformar em subtópico (do irmão de cima), promover a tópico, mover para cima/baixo */
export function planMove(rows: TreeRow[], id: ID, kind: MoveKind): Move | null {
  const vp = visibleParents(rows)
  const parent = vp.get(id) ?? null
  const sibs = childrenOf(rows, parent)
  const i = sibs.indexOf(id)
  if (i < 0) return null
  if (kind === 'up' || kind === 'down') {
    const j = kind === 'up' ? i - 1 : i + 1
    if (j < 0 || j >= sibs.length) return null
    const next = [...sibs]
    ;[next[i], next[j]] = [next[j], next[i]]
    return { id, parentId: parent, siblings: next }
  }
  if (kind === 'indent') {
    if (i === 0) return null
    const newParent = sibs[i - 1]
    return { id, parentId: newParent, siblings: [...childrenOf(rows, newParent), id] }
  }
  // outdent
  if (!parent) return null
  const grand = vp.get(parent) ?? null
  const up = childrenOf(rows, grand)
  const at = up.indexOf(parent)
  return { id, parentId: grand, siblings: [...up.slice(0, at + 1), id, ...up.slice(at + 1)] }
}

/** Arrastar `id` para antes, para depois ou para dentro de `target` */
export function planDrop(rows: TreeRow[], id: ID, target: ID, where: 'before' | 'after' | 'inside'): Move | null {
  if (id === target || subtree(rows, id).has(target)) return null
  const vp = visibleParents(rows)
  if (where === 'inside') return { id, parentId: target, siblings: [...childrenOf(rows, target).filter((x) => x !== id), id] }
  const parent = vp.get(target) ?? null
  const sibs = childrenOf(rows, parent).filter((x) => x !== id)
  const at = sibs.indexOf(target) + (where === 'after' ? 1 : 0)
  return { id, parentId: parent, siblings: [...sibs.slice(0, at), id, ...sibs.slice(at)] }
}

/** Alterações nos tópicos para aplicar uma movimentação (só os que mudam) */
export function applyMove(topics: Record<ID, Topic>, m: Move): Topic[] {
  const out: Topic[] = []
  m.siblings.forEach((sid, order) => {
    const t = topics[sid]
    if (!t) return
    // irmãos "órfãos" (pai apagado) passam a ter o mesmo pai visível, para a ordem valer
    const orphan = !!t.parentId && (!topics[t.parentId] || topics[t.parentId].deleted)
    const parentId = sid === m.id || orphan || m.all ? m.parentId : t.parentId
    if (t.order !== order || t.parentId !== parentId) out.push({ ...t, order, parentId })
  })
  return out
}
