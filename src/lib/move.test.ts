import { describe, expect, it } from 'vitest'
import type { Data, Topic } from '../types'
import { buildTree } from './tree'
import { applyMove, planDrop, planMove } from './move'

const t = (id: string, parentId: string | null, order: number): Topic => ({ id, updatedAt: 0, subjectId: 's', parentId, title: id, order })

function setup(list: Topic[]) {
  const topics = Object.fromEntries(list.map((x) => [x.id, x]))
  const data = { topics } as unknown as Data
  return { topics, rows: () => buildTree(data, list.map((x) => x.id)) }
}
const shape = (rows: ReturnType<ReturnType<typeof setup>['rows']>) => rows.map((r) => `${r.num} ${r.topic.id}`)

describe('mover tópicos', () => {
  it('transforma em subtópico, promove e reordena', () => {
    const s = setup([t('a', null, 0), t('b', null, 1), t('c', null, 2)])
    const apply = (m: ReturnType<typeof planMove>) => applyMove(s.topics, m!).forEach((x) => (s.topics[x.id] = x))
    apply(planMove(s.rows(), 'b', 'indent'))
    apply(planMove(s.rows(), 'c', 'indent'))
    apply(planMove(s.rows(), 'c', 'indent'))
    expect(shape(buildTree({ topics: s.topics } as unknown as Data, ['a', 'b', 'c']))).toEqual(['1 a', '1.1 b', '1.1.1 c'])
    apply(planMove(buildTree({ topics: s.topics } as unknown as Data, ['a', 'b', 'c']), 'c', 'outdent'))
    expect(shape(buildTree({ topics: s.topics } as unknown as Data, ['a', 'b', 'c']))).toEqual(['1 a', '1.1 b', '1.2 c'])
    apply(planMove(buildTree({ topics: s.topics } as unknown as Data, ['a', 'b', 'c']), 'c', 'up'))
    expect(shape(buildTree({ topics: s.topics } as unknown as Data, ['a', 'b', 'c']))).toEqual(['1 a', '1.1 c', '1.2 b'])
  })
  it('arrastar para dentro, antes e depois; nunca para dentro de si mesmo', () => {
    const s = setup([t('a', null, 0), t('b', null, 1), t('c', 'b', 0)])
    expect(planDrop(s.rows(), 'b', 'c', 'inside')).toBeNull()
    const m = planDrop(s.rows(), 'a', 'b', 'inside')!
    expect(m).toEqual({ id: 'a', parentId: 'b', siblings: ['c', 'a'] })
    expect(planDrop(s.rows(), 'c', 'a', 'before')).toEqual({ id: 'c', parentId: null, siblings: ['c', 'a', 'b'] })
  })
  it('órfãos (pai apagado) entram na ordem do novo pai', () => {
    const s = setup([t('g', null, 0), t('x', null, 1), { ...t('f1', 'velho', 0) }, { ...t('f2', 'velho', 1) }])
    const m = planDrop(s.rows(), 'f1', 'g', 'inside')!
    expect(applyMove(s.topics, m).map((x) => [x.id, x.parentId, x.order])).toEqual([['f1', 'g', 0]])
  })
})
