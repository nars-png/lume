import { describe, expect, it } from 'vitest'
import type { Data, Topic } from '../types'
import { gramaticaFix } from './fixes'
import { applyMove } from './move'

const t = (id: string, title: string, parentId: string | null, order: number, extra: Partial<Topic> = {}): Topic => ({ id, updatedAt: 0, subjectId: 'pt', parentId, title, order, ...extra })

describe('correção dos subtópicos de gramática', () => {
  it('põe os seis subtópicos dentro de Gramática, preservando ids', () => {
    const list = [
      t('g', 'Gramática: morfologia, sintaxe, concordância, regência, crase e pontuação', null, 1),
      t('r', 'Redação oficial', null, 2),
      t('f', 'Fonética', 'teoria', 0, { done: true }),
      t('ro', 'Reforma Ortográfica', 'teoria', 1),
      t('ac', 'Acentuação', null, 5),
      t('ds', 'Divisão silábica', null, 6),
      t('or', 'Ortografia', null, 7),
      t('fp', 'Formação de palavras', null, 8),
      t('teoria', 'Teoria da Gramática', 'g', 0, { deleted: true }),
    ]
    const topics = Object.fromEntries(list.map((x) => [x.id, x]))
    const data = { topics, plans: { p: { id: 'p', subjects: [{ subjectId: 'pt', topicIds: list.filter((x) => !x.deleted).map((x) => x.id) }] } } } as unknown as Data
    const m = gramaticaFix(data)!
    expect(m.siblings).toEqual(['f', 'ro', 'ac', 'ds', 'or', 'fp']); expect(m.all).toBe(true)
    const changed = applyMove(topics, m)
    changed.forEach((x) => (topics[x.id] = x))
    expect(m.siblings.map((id) => [topics[id].parentId, topics[id].order])).toEqual([['g', 0], ['g', 1], ['g', 2], ['g', 3], ['g', 4], ['g', 5]])
    expect(topics.f.done).toBe(true)
    expect(gramaticaFix(data)).toBeNull()
  })
})
