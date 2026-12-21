// Paletas de cor do Lume. Todas usam o mesmo "papel" (fundo creme, cartões, fios e o destaque
// laranja da chama). O tema dá a cor da barra lateral, dos botões, dos gráficos, das barras e dos
// checks; nos temas coloridos o texto é cinza neutro, para combinar com qualquer cor.
// Cada uma tem versão clara e noturna. Os tokens viram variáveis CSS (--bg, --ink, ...) no <html>.

export type PaletteId = 'clareira' | 'rose' | 'ceu' | 'lavanda'
export type Mode = 'light' | 'dark'

export interface Tokens {
  bg: string; card: string; ink: string; muted: string; line: string; soft: string
  primary: string; 'primary-soft': string; 'on-primary': string
  accent: string; 'accent-soft': string; 'on-accent': string
  ok: string; 'ok-soft': string; bad: string; 'bad-soft': string; warn: string
  side: string; 'side-ink': string; 'side-hover': string; 'side-on': string; 'side-strong': string; 'side-icon-on': string
  'logo-bg': string; 'logo-fg': string
  /** cores dos gráficos: série principal, questões, destaque */
  c1: string; c2: string; c3: string
  shadow: string
}

type ThemePart = Pick<Tokens, 'primary' | 'primary-soft' | 'side' | 'side-ink' | 'side-on' | 'c1' | 'c2' | 'ok' | 'ok-soft'>

/** Texto cinza neutro dos temas coloridos (o Clássico mantém a tinta sépia do papel). */
const NEUTRAL: Record<Mode, Partial<Tokens>> = {
  light: { ink: '#2f2f30', muted: '#6c6a68' },
  dark: { ink: '#eeedeb', muted: '#b3b1ad' },
}

/** O papel: igual em todos os temas. */
const PAPER: Record<Mode, Omit<Tokens, keyof ThemePart>> = {
  light: {
    bg: '#eae2d3', card: '#f4efe6', ink: '#2b241e', muted: '#6b5743', line: '#d6cab3', soft: '#ede6d9',
    'on-primary': '#f4efe6',
    accent: '#c8702a', 'accent-soft': '#f3e0cc', 'on-accent': '#fbf4ea',
    bad: '#8a5a3b', 'bad-soft': '#f0e0d4', warn: '#8a6a2e',
    'side-hover': 'rgba(244,239,230,0.08)', 'side-strong': '#f4efe6', 'side-icon-on': '#c8702a',
    'logo-bg': 'transparent', 'logo-fg': '#c8702a',
    c3: '#c8702a', shadow: 'none',
  },
  dark: {
    bg: '#1f1d1a', card: '#282521', ink: '#ede6d8', muted: '#b4a990', line: '#3b3731', soft: '#302c27',
    'on-primary': '#1d1a16',
    accent: '#e0893d', 'accent-soft': '#3d2e20', 'on-accent': '#1d1a12',
    bad: '#d98c7a', 'bad-soft': '#3d2b25', warn: '#e0a25a',
    'side-hover': 'rgba(244,239,230,0.06)', 'side-strong': '#f4efe6', 'side-icon-on': '#e0893d',
    'logo-bg': 'transparent', 'logo-fg': '#e0893d',
    c3: '#e0893d', shadow: 'none',
  },
}

function theme(name: string, light: ThemePart, dark: ThemePart, opts: { darkPaper?: Partial<Tokens>; neutral?: boolean } = {}) {
  return {
    name,
    light: { ...PAPER.light, ...(opts.neutral ? NEUTRAL.light : {}), ...light } as Tokens,
    dark: { ...PAPER.dark, ...opts.darkPaper, ...(opts.neutral ? NEUTRAL.dark : {}), ...dark } as Tokens,
  }
}

export const PALETTES: Record<PaletteId, { name: string; light: Tokens; dark: Tokens }> = {
  // o tema da Clareira virou o Clássico do Lume (o id continua "clareira" para não perder a escolha salva)
  clareira: theme(
    'Clássico',
    { primary: '#3a4430', 'primary-soft': '#e1e0cf', side: '#3a4430', 'side-ink': '#e6e0d2', 'side-on': '#f4efe6', c1: '#5e6b4e', c2: '#5f6f73', ok: '#5e6b4e', 'ok-soft': '#e2e3d1' },
    { primary: '#a7ae92', 'primary-soft': '#343b2c', side: '#252b20', 'side-ink': '#cfc9b8', 'side-on': '#3a4430', c1: '#a7ae92', c2: '#8fa3a8', ok: '#a7ae92', 'ok-soft': '#2c3526' },
    { darkPaper: { bg: '#1d211a', card: '#252a21', line: '#373d30', soft: '#2d3328' } },
  ),
  rose: theme(
    'Rose gold',
    { primary: '#7a4e52', 'primary-soft': '#efdedb', side: '#7a4e52', 'side-ink': '#f2e2df', 'side-on': '#f4efe6', c1: '#a06a6e', c2: '#c49a8a', ok: '#8e5a5f', 'ok-soft': '#f0dcd8' },
    { primary: '#d9aaa9', 'primary-soft': '#45302f', side: '#3a2629', 'side-ink': '#dcc7c5', 'side-on': '#5c3c40', c1: '#d9aaa9', c2: '#c8a796', ok: '#d9aaa9', 'ok-soft': '#3f2c2c' },
    { neutral: true },
  ),
  ceu: theme(
    'Blue sky',
    { primary: '#3f5d7a', 'primary-soft': '#dfe5ea', side: '#3f5d7a', 'side-ink': '#e1e8ef', 'side-on': '#f4efe6', c1: '#5b7c9c', c2: '#8fa9bf', ok: '#4a6b8a', 'ok-soft': '#dce4eb' },
    { primary: '#9fbad3', 'primary-soft': '#283646', side: '#1f2d3b', 'side-ink': '#c3d0dc', 'side-on': '#34506b', c1: '#9fbad3', c2: '#7f9cb5', ok: '#9fbad3', 'ok-soft': '#26323f' },
    { neutral: true },
  ),
  lavanda: theme(
    'Lavanda',
    { primary: '#5b4f7c', 'primary-soft': '#e4dfec', side: '#5b4f7c', 'side-ink': '#e8e3f1', 'side-on': '#f4efe6', c1: '#7b6ea0', c2: '#a89cc4', ok: '#6a5d8e', 'ok-soft': '#e3def0' },
    { primary: '#bcb0dc', 'primary-soft': '#352f48', side: '#2b2540', 'side-ink': '#cec7e0', 'side-on': '#4a3f68', c1: '#bcb0dc', c2: '#9b90bd', ok: '#bcb0dc', 'ok-soft': '#312b42' },
    { neutral: true },
  ),
}

/** "Sage green" e o antigo Clássico azul saíram: quem usava passa para o Clássico (Clareira). */
export function normPalette(p: string | undefined): PaletteId {
  return p && p in PALETTES ? (p as PaletteId) : 'clareira'
}

export function applyTheme(palette: PaletteId, mode: Mode) {
  const t = PALETTES[normPalette(palette)][mode]
  const root = document.documentElement
  Object.entries(t).forEach(([k, v]) => root.style.setProperty('--' + k, v))
  root.dataset.theme = mode
  root.dataset.palette = normPalette(palette)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t.side)
}

export function tokens(palette: PaletteId, mode: Mode): Tokens {
  return PALETTES[normPalette(palette)][mode]
}
