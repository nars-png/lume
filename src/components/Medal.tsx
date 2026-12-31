import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useData } from '../hooks'
import { useUI } from '../uiStore'
import { achievements, earnedMedals, fmtN, targetText, type FamilyId, type Medal } from '../lib/achievements'
import { addDays, today } from '../lib/date'
import { Modal } from './ui'

// Desenho próprio do Lume: cada medalha é um nicho em arco com uma fonte de luz dentro.
// Sem conquistar, o nicho está às escuras; os raios em volta do arco acendem a cada nível.
const SKY: Record<FamilyId, [string, string]> = {
  semanas: ['#4d5a40', '#36402d'],
  sequencia: ['#8f4322', '#6b2f17'],
  revisoes: ['#3d6066', '#2a464b'],
  erros: ['#7a3b46', '#582932'],
  virada: ['#b0673a', '#7c4a5c'],
  dominio: ['#3d4a70', '#2a3452'],
  acertos: ['#4f6b45', '#33492f'],
  simulados: ['#3f5d7a', '#2a4159'],
  corte: ['#6a5d8e', '#483e66'],
  informativos: ['#7d6134', '#594421'],
  desafios: ['#54402f', '#3a2b1f'],
  primeira: ['#a8762c', '#7c5419'],
  recomeco: ['#4a5672', '#333d55'],
}
const CREAM = '#f4e9d2'

function Scene({ id, on }: { id: FamilyId; on: boolean }): ReactNode {
  const f = on ? '#f6b64f' : 'none' // chama
  const h = on ? '#fff1c9' : 'none' // miolo da chama
  const s = on ? CREAM : 'currentColor' // objeto
  const d = on ? '#d9b98a' : 'currentColor' // sombra do objeto
  const glow = (cx: number, cy: number, r: number) => on && <><circle cx={cx} cy={cy} r={r} fill="#f6b64f" opacity=".16" /><circle cx={cx} cy={cy} r={r * 0.62} fill="#f6b64f" opacity=".2" /></>
  const flame = (x: number, y: number, k = 1) => (
    <g transform={`translate(${x} ${y}) scale(${k})`} stroke={on ? 'none' : 'currentColor'} strokeWidth={1.6 / k} strokeDasharray={on ? undefined : '3 3'}>
      <path d="M0-20c6 7 9 11 9 16a9 9 0 0 1-18 0c0-5 3-9 9-16z" fill={f} />
      <path d="M0-8c3 3 4 5 4 7a4 4 0 0 1-8 0c0-2 1-4 4-7z" fill={h} stroke="none" />
    </g>
  )
  switch (id) {
    case 'semanas':
      return <>{glow(60, 66, 30)}{flame(60, 72)}<path d="M60 76v5" stroke={d} strokeWidth="2" /><rect x="51" y="81" width="18" height="27" rx="2" fill={s} /><path d="M51 85c4 0 4 7 7 7s2-7 11-7v-2a2 2 0 0 0-2-2H53a2 2 0 0 0-2 2z" fill={d} /><path d="M40 108h40l-5 8H45z" fill={s} /><path d="M79 109a6 6 0 1 1 1 7" fill="none" stroke={s} strokeWidth="3" /></>
    case 'sequencia':
      return <>{glow(60, 64, 34)}{flame(60, 78, 1.75)}<path d="M47 90h26l-3 8H50z" fill={d} /><path d="M52 98h16l-4 22h-8z" fill={s} /><path d="M54 105h12M55 112h10" stroke={d} strokeWidth="2" /></>
    case 'revisoes':
      return <>{glow(84, 72, 24)}{flame(84, 80, 0.8)}<path d="M34 90c0 14 12 20 26 20s22-9 26-22c-7 2-12-2-20-2H40c-4 0-6 1-6 4z" fill={s} /><path d="M36 92c-9-4-10 12 3 11" fill="none" stroke={s} strokeWidth="3.5" /><path d="M50 86c0-6 16-6 16 0z" fill={d} /><circle cx="58" cy="79" r="2.6" fill={d} /><path d="M52 110h16l5 9H47z" fill={d} /></>
    case 'erros':
      return <>{glow(72, 62, 28)}<path d="M69 72 40 114" stroke={s} strokeWidth="5" strokeLinecap="round" /><circle cx="70" cy="70" r="5" fill={on ? '#c9502c' : 'currentColor'} />{flame(73, 70, 1.15)}<g stroke={on ? '#f6b64f' : 'currentColor'} strokeWidth="2" strokeLinecap="round"><path d="m50 58-6-3M52 48l-4-6M88 82l6 3" /></g><path d="M62 104h26v14H62z" fill={d} /><path d="M62 108h26" stroke={s} strokeWidth="2" /></>
    case 'virada':
      return <>{glow(60, 88, 34)}<g stroke={on ? '#f6b64f' : 'currentColor'} strokeWidth="2.4" strokeLinecap="round"><path d="M60 58v-9M44 62l-5-8M76 62l5-8M33 75l-6-4M87 75l6-4" /></g><circle cx="60" cy="88" r="20" fill={f} stroke={on ? 'none' : 'currentColor'} strokeDasharray={on ? undefined : '3 3'} strokeWidth="1.6" /><path d="M24 98c12-12 26-10 38-1 11-8 23-9 34-1v30H24z" fill={d} /><path d="M24 110c16-9 34-7 72 2v14H24z" fill={s} /></>
    case 'dominio':
      return <><path d="m36 62 17-8 13 15 19-9M66 69l-7 22 19 13" fill="none" stroke={s} strokeWidth="1.6" strokeDasharray={on ? undefined : '3 3'} opacity=".8" />{([[36, 62, 5], [53, 54, 3.4], [66, 69, 6.5], [85, 60, 4], [59, 91, 5], [78, 104, 6]] as const).map(([x, y, r]) => <g key={x}>{glow(x, y, r * 1.9)}<path d={`M${x} ${y - r * 1.4}l${r * 0.4} ${r} ${r} ${r * 0.4}-${r} ${r * 0.4}-${r * 0.4} ${r}-${r * 0.4}-${r}-${r}-${r * 0.4} ${r}-${r * 0.4}z`} fill={on ? '#fff1c9' : 'currentColor'} /></g>)}{on && <g fill={CREAM} opacity=".6"><circle cx="40" cy="82" r="1.2" /><circle cx="76" cy="44" r="1.2" /><circle cx="44" cy="108" r="1.2" /><circle cx="86" cy="84" r="1.2" /></g>}</>
    case 'acertos':
      return <><path d="M44 62h32v5c5 3 8 7 8 13v28a8 8 0 0 1-8 8H44a8 8 0 0 1-8-8V80c0-6 3-10 8-13z" fill={on ? '#f4e9d2' : 'none'} fillOpacity=".18" stroke={s} strokeWidth="2.4" /><rect x="42" y="54" width="36" height="9" rx="2.5" fill={d} />{([[50, 84], [68, 78], [60, 97], [73, 103], [47, 106]] as const).map(([x, y]) => <g key={x}>{glow(x, y, 9)}<circle cx={x} cy={y} r="2.8" fill={on ? '#ffe28a' : 'currentColor'} /></g>)}<path d="M41 80v22" stroke={s} strokeWidth="2" strokeLinecap="round" opacity=".5" /></>
    case 'simulados':
      return <>{on && <path d="M58 60 24 48v26zM62 60l34-12v26z" fill="#f6b64f" opacity=".45" />}{glow(60, 60, 16)}<path d="M53 68h14l5 46H48z" fill={s} /><path d="M52.2 78h15.600l1.1 10H51.100zM50 98h20l1.1 10H48.900z" fill={on ? '#c8702a' : 'currentColor'} /><rect x="53" y="54" width="14" height="13" rx="1.5" fill={on ? '#fff1c9' : 'none'} stroke={d} strokeWidth="2" /><path d="M51 54c2-7 16-7 18 0z" fill={d} /><path d="M24 114c6-4 12-4 18 0s12 4 18 0 12-4 18 0 12 4 18 0v12H24z" fill={d} /></>
    case 'corte':
      return <><path d="M28 104h64" stroke={s} strokeWidth="2.4" strokeDasharray="6 5" strokeLinecap="round" />{glow(60, 72, 28)}<path d="M44 58c0-10 32-10 32 0l-4 28H48z" fill={on ? '#f0a045' : 'none'} stroke={on ? 'none' : 'currentColor'} strokeWidth="2" strokeDasharray={on ? undefined : '3 3'} /><path d="M52 52c-1 12 0 24 2 34h12c2-10 3-22 2-34z" fill={h} opacity=".55" /><path d="M48 86h24l-1 4H49z" fill={d} />{on && <path d="M60 113v-5m0 0-3 3m3-3 3 3" stroke={CREAM} strokeWidth="2" strokeLinecap="round" fill="none" />}</>
    case 'informativos':
      return <>{on && <path d="M46 72h28l14 30H32z" fill="#f6b64f" opacity=".32" />}<path d="M50 50h20l8 22H42z" fill={s} /><path d="M42 72h36" stroke={d} strokeWidth="2.4" /><circle cx="60" cy="75" r="4" fill={f} stroke={on ? 'none' : 'currentColor'} /><path d="M60 106c-8-6-18-6-27-3v13c9-3 19-3 27 3 8-6 18-6 27-3v-13c-9-3-19-3-27 3z" fill={s} /><path d="M60 106v13M39 108c5-1 10 0 15 2M81 108c-5-1-10 0-15 2" stroke={d} strokeWidth="1.8" fill="none" /></>
    case 'desafios':
      return <>{glow(60, 78, 34)}{flame(47, 100, 1.05)}{flame(74, 100, 1)}{flame(60, 100, 1.9)}<g strokeLinecap="round" strokeWidth="8"><path d="m38 116 42-12" stroke={d} /><path d="m82 116-42-12" stroke={s} /></g>{on && <g fill="#f6b64f"><circle cx="44" cy="62" r="1.6" /><circle cx="78" cy="58" r="1.6" /><circle cx="70" cy="46" r="1.3" /></g>}</>
    case 'primeira':
      return <>{glow(60, 78, 34)}<path d="M60 46c2 22 8 30 30 32-22 2-28 10-30 32-2-22-8-30-30-32 22-2 28-10 30-32z" fill={on ? '#fff1c9' : 'none'} stroke={on ? 'none' : 'currentColor'} strokeWidth="2" strokeDasharray={on ? undefined : '3 3'} /><g stroke={s} strokeWidth="2" strokeLinecap="round"><path d="m42 60-4-4M78 60l4-4M42 96l-4 4M78 96l4 4" /></g></>
    case 'recomeco':
      return <>{on && <path d="M46 40a9 9 0 1 0 10 12 8 8 0 0 1-10-12z" fill={CREAM} opacity=".8" />}{glow(62, 92, 26)}<path d="M34 82 60 60l26 22v38H34z" fill={d} /><path d="M29 84 60 57l31 27" stroke={s} strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" /><rect x="50" y="84" width="20" height="22" rx="1.5" fill={on ? f : 'var(--soft)'} stroke={s} strokeWidth="2.4" /><path d="M60 84v22M50 95h20" stroke={s} strokeWidth="2" /></>
  }
}

/** `level` 0 = às escuras. `rays` = quantos níveis a medalha tem. */
export function MedalArt({ id, level, rays, plate, size = 96 }: { id: FamilyId; level: number; rays: number; plate?: string; size?: number }) {
  const on = level > 0
  const n = Math.max(rays, 1)
  return (
    <svg className={'medal-art' + (on ? ' on' : '')} width={size} height={(size * 146) / 120} viewBox="0 0 120 146" aria-hidden>
      <defs>
        <linearGradient id={'sky-' + id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={SKY[id][1]} /><stop offset="1" stopColor={SKY[id][0]} /></linearGradient>
        <clipPath id="nicho"><path d="M24 126V64a36 36 0 0 1 72 0v62z" /></clipPath>
      </defs>
      {Array.from({ length: n }, (_, i) => {
        const a = ((n === 1 ? -90 : -165 + (150 * i) / (n - 1)) * Math.PI) / 180
        const p = (r: number) => `${(60 + r * Math.cos(a)).toFixed(1)} ${(64 + r * Math.sin(a)).toFixed(1)}`
        return <path key={i} d={`M${p(47)}L${p(56)}`} className={i < level ? 'ray on' : 'ray'} />
      })}
      <path className="frame" d="M19 128V64a41 41 0 0 1 82 0v64z" />
      <path d="M24 126V64a36 36 0 0 1 72 0v62z" fill={on ? `url(#sky-${id})` : 'var(--soft)'} />
      <g clipPath="url(#nicho)" className="scene"><Scene id={id} on={on} /></g>
      <rect className="plate" x="12" y="124" width="96" height="20" rx="5" />
      {plate && <text x="60" y="138.5" textAnchor="middle" className="plate-t">{plate}</text>}
    </svg>
  )
}

export const plateText = (id: FamilyId, target: number, percent?: boolean) => (id === 'primeira' || id === 'recomeco' ? '' : percent ? `${target}%` : fmtN(target))

const SEEN = 'lume-medalhas-vistas'
const readSeen = (): string[] | null => {
  try {
    const v = JSON.parse(localStorage.getItem(SEEN) ?? 'null')
    return Array.isArray(v) ? v : null
  } catch {
    return null
  }
}
const writeSeen = (ids: string[]) => {
  try {
    localStorage.setItem(SEEN, JSON.stringify(ids))
  } catch { /* sem armazenamento: só não lembra */ }
}

/** Avisa quando sai uma medalha. Só monta depois de baixar da nuvem; as antigas entram caladas. */
export function MedalWatcher() {
  const data = useData()
  const t = today()
  const medals = useMemo(() => earnedMedals(achievements(data, t)), [data, t])
  const [fresh, setFresh] = useState<Medal[]>([])
  const go = useUI((s) => s.go)
  const setTab = useUI((s) => s.setAwardsTab)
  const seen = useRef<string[] | null>(readSeen())
  useEffect(() => {
    const known = seen.current
    const news = medals.filter((m) => !known?.includes(m.id))
    if (known && !news.length) return
    // a lista só cresce: apagar e refazer um registro não comemora de novo
    seen.current = [...(known ?? []), ...news.map((m) => m.id)]
    writeSeen(seen.current)
    // estudo de outro aparelho ou importado: aparece na página, sem interromper
    const now = known ? news.filter((m) => m.date >= addDays(t, -1)) : []
    if (now.length) setFresh((f) => [...f, ...now])
  }, [medals, t])
  if (!fresh.length) return null
  const close = () => setFresh([])
  // se dois níveis da mesma família saem juntos, mostra o maior
  const show = fresh.filter((m) => !fresh.some((o) => o.family.id === m.family.id && o.level > m.level)).slice(0, 3)
  return (
    <Modal
      title={show.length === 1 ? 'Uma luz nova na sua estante' : 'Luzes novas na sua estante'}
      onClose={close}
      footer={<><button className="btn" onClick={() => { close(); setTab('medalhas'); go('conquistas') }}>Ver a estante</button><button className="btn primary" onClick={close}>Continuar</button></>}
    >
      <div className="medal-new">
        {show.map((m) => (
          <div key={m.id}>
            <MedalArt id={m.family.id} level={m.level} rays={m.family.levels.length} plate={plateText(m.family.id, m.target, m.family.percent)} size={show.length === 1 ? 150 : 104} />
            <b>{m.family.name}</b>
            <span className="small muted">{targetText(m.family, m.target)}</span>
          </div>
        ))}
      </div>
    </Modal>
  )
}
