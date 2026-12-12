// Converte o texto do conteúdo programático de um edital em disciplinas e tópicos.
// Aceita os dois formatos mais comuns:
//  - uma linha por item ("1. Ortografia", "1.1 Acentuação", "a) ...")
//  - parágrafo corrido no estilo Cebraspe ("1 Compreensão de textos. 2 Ortografia. 2.1 ...")

export interface ParsedTopic {
  num: string
  title: string
  depth: number
  children: ParsedTopic[]
}
export interface ParsedSubject {
  name: string
  topics: ParsedTopic[]
}

const isUpperish = (s: string) => {
  const letters = s.replace(/[^A-Za-zÀ-ÿ]/g, '')
  if (letters.length < 3) return false
  const up = letters.replace(/[^A-ZÀ-Þ]/g, '').length
  return up / letters.length > 0.7
}

function splitTopics(text: string): { num: string; title: string }[] {
  const out: { num: string; title: string }[] = []
  // marcadores: número (1, 1.1, 1.1.1) ou letra a) no início ou após ponto/ponto-e-vírgula
  const re = /(?:^|(?<=[.;:]\s)|(?<=\n))\s*((?:\d{1,2}(?:\.\d{1,2})*)|[a-z])[.)\-–]?\s+(?=[A-ZÀ-Úa-zà-ú(“"])/g
  const marks: { idx: number; end: number; num: string }[] = []
  let m: RegExpExecArray | null
  while ((m = re.exec(text))) {
    const num = m[1]
    // letras só valem se seguidas de ')' no texto original
    if (/^[a-z]$/.test(num) && text[m.index + m[0].indexOf(num) + 1] !== ')') continue
    marks.push({ idx: m.index, end: m.index + m[0].length, num })
  }
  if (!marks.length) {
    return text
      .split(/\n|;\s/)
      .map((s) => s.trim())
      .filter(Boolean)
      .map((t) => ({ num: '', title: t.replace(/[.;]$/, '') }))
  }
  marks.forEach((mk, i) => {
    const end = i + 1 < marks.length ? marks[i + 1].idx : text.length
    const title = text.slice(mk.end, end).replace(/\s+/g, ' ').trim().replace(/[.;,]\s*$/, '')
    if (title) out.push({ num: mk.num, title })
  })
  return out
}

function depthOf(num: string) {
  if (!num) return 1
  if (/^[a-z]$/.test(num)) return 99 // sub-item de letra: filho do último
  return num.split('.').length
}

function buildTree(flat: { num: string; title: string }[]): ParsedTopic[] {
  const roots: ParsedTopic[] = []
  const stack: ParsedTopic[] = []
  let lastNumbered = 0
  for (const f of flat) {
    let depth = depthOf(f.num)
    if (depth === 99) depth = lastNumbered + 1
    else lastNumbered = depth
    const node: ParsedTopic = { num: f.num, title: f.title, depth, children: [] }
    while (stack.length && stack[stack.length - 1].depth >= depth) stack.pop()
    if (stack.length) stack[stack.length - 1].children.push(node)
    else roots.push(node)
    stack.push(node)
  }
  return roots
}

export function parseEdital(raw: string): ParsedSubject[] {
  const lines = raw.replace(/\r/g, '').split('\n')
  const subjects: { name: string; body: string[] }[] = []
  let cur: { name: string; body: string[] } | null = null

  const clean = lines.map((l) => l.trim()).filter(Boolean)
  for (let i = 0; i < clean.length; i++) {
    const line = clean[i]
    const next = clean[i + 1] ?? ''
    // "LÍNGUA PORTUGUESA: 1 Compreensão..." ou "Língua Portuguesa:" sozinho
    const colon = line.match(/^([^:\d]{3,90}):\s*(.*)$/)
    if (colon && (isUpperish(colon[1]) || !colon[2])) {
      cur = { name: titleCase(colon[1]), body: colon[2] ? [colon[2]] : [] }
      subjects.push(cur)
      continue
    }
    // linha toda em maiúsculas sem numeração = disciplina
    const unnumbered = !/^\s*(\d|[a-z]\))/.test(line)
    const headerBeforeList = unnumbered && line.length < 70 && !/[.;]$/.test(line) && /^\s*1[.)\s]/.test(next)
    if ((unnumbered && isUpperish(line) && line.length < 90) || headerBeforeList) {
      cur = { name: titleCase(line.replace(/[.:]$/, '')), body: [] }
      subjects.push(cur)
      continue
    }
    if (!cur) {
      cur = { name: 'Disciplina', body: [] }
      subjects.push(cur)
    }
    cur.body.push(line)
  }

  return subjects
    .map((s) => ({ name: s.name, topics: buildTree(splitTopics(s.body.join('\n'))) }))
    .filter((s) => s.topics.length)
}

const LOWER = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'em', 'a', 'o', 'à', 'aos', 'para', 'com'])
export function titleCase(s: string): string {
  const t = s.trim().replace(/\s+/g, ' ')
  if (!isUpperish(t)) return t
  return t
    .toLowerCase()
    .split(' ')
    .map((w, i) => (i > 0 && LOWER.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ')
}
