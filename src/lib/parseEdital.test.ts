import { describe, it, expect } from 'vitest'
import { parseEdital } from './parseEdital'
import { similarity } from './match'

describe('parseEdital', () => {
  it('lê formato Cebraspe corrido', () => {
    const r = parseEdital(
      'LÍNGUA PORTUGUESA: 1 Compreensão e interpretação de textos. 2 Ortografia oficial. 2.1 Acentuação gráfica. 3 Emprego das classes de palavras.\nNOÇÕES DE DIREITO ADMINISTRATIVO: 1 Ato administrativo. 1.1 Conceito, requisitos e atributos. 2 Licitações.'
    )
    expect(r.map((s) => s.name)).toEqual(['Língua Portuguesa', 'Noções de Direito Administrativo'])
    expect(r[0].topics.length).toBe(3)
    expect(r[0].topics[1].children[0].title).toBe('Acentuação gráfica')
    expect(r[1].topics[0].children[0].title).toBe('Conceito, requisitos e atributos')
  })
  it('lê uma linha por item', () => {
    const r = parseEdital('Português\n1. Fonética\n1.1 Ortografia\n2. Sintaxe\na) termos da oração\nb) período composto')
    expect(r[0].name).toBe('Português')
    expect(r[0].topics.length).toBe(2)
    expect(r[0].topics[1].children.length).toBe(2)
  })
})

describe('similarity', () => {
  it('reconhece tópicos equivalentes', () => {
    expect(similarity('2.1 Acentuação gráfica', 'Acentuação')).toBeGreaterThan(0.55)
    expect(similarity('Ato administrativo: conceito, requisitos e atributos', 'Atos administrativos - requisitos, atributos')).toBeGreaterThan(0.55)
    expect(similarity('Licitações', 'Orçamento público')).toBeLessThan(0.3)
  })
})
