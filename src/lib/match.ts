// Sugestões de equivalência entre tópicos de editais diferentes.
const STOP = new Set(
  'a o as os e de da do das dos em no na nos nas um uma uns umas com por para pela pelo pelas pelos ao aos à às sua seu suas seus lei n nº art arts ou que se sobre entre conceito conceitos noções nocoes'.split(' ')
)

export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/^\s*[\d.]+\s*[-.)]?\s*/, '')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function stem(w: string) {
  // radical simples para português: remove plural e sufixos comuns
  return w.replace(/(coes|cao|oes|ais|eis|ios|ias|s)$/, '').slice(0, 7)
}

export function tokens(s: string): Set<string> {
  return new Set(
    normalize(s)
      .split(' ')
      .filter((w) => w.length > 1 && !STOP.has(w))
      .map(stem)
  )
}

/** 0..1 — combina Jaccard e cobertura do menor conjunto */
export function similarity(a: string, b: string): number {
  const ta = tokens(a)
  const tb = tokens(b)
  if (!ta.size || !tb.size) return 0
  let inter = 0
  ta.forEach((t) => tb.has(t) && inter++)
  const jac = inter / (ta.size + tb.size - inter)
  const cov = inter / Math.min(ta.size, tb.size)
  return 0.5 * jac + 0.5 * cov * (Math.min(ta.size, tb.size) >= 2 ? 1 : 0.8)
}

export interface Candidate<T> {
  item: T
  score: number
}

export function bestMatches<T>(title: string, pool: T[], getTitle: (t: T) => string, min = 0.55, max = 3): Candidate<T>[] {
  return pool
    .map((item) => ({ item, score: similarity(title, getTitle(item)) }))
    .filter((c) => c.score >= min)
    .sort((a, b) => b.score - a.score)
    .slice(0, max)
}
