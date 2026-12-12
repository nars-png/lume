// Paletas de cor do Lume. Cada uma tem versão clara e noturna.
// Os tokens viram variáveis CSS (--bg, --ink, ...) aplicadas no <html>.

export type PaletteId = 'classico' | 'rose' | 'ceu' | 'salvia' | 'lavanda'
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

const lightShadow = '0 1px 2px rgba(40, 30, 40, 0.04), 0 6px 20px rgba(40, 30, 40, 0.04)'

export const PALETTES: Record<PaletteId, { name: string; light: Tokens; dark: Tokens }> = {
  classico: {
    name: 'Clássico',
    light: {
      bg: '#f6f4ef', card: '#ffffff', ink: '#1d2340', muted: '#6b7090', line: '#e6e3da', soft: '#f1eee6',
      primary: '#3448b0', 'primary-soft': '#e8ebfb', 'on-primary': '#ffffff',
      accent: '#f3b23c', 'accent-soft': '#fdf3dc', 'on-accent': '#2a1d00',
      ok: '#2e9e6e', 'ok-soft': '#e2f4ec', bad: '#d4524a', 'bad-soft': '#fbe7e5', warn: '#9a6a06',
      side: '#1f2a5c', 'side-ink': '#c9cfee', 'side-hover': 'rgba(255,255,255,0.06)', 'side-on': 'rgba(243,178,60,0.16)', 'side-strong': '#ffffff', 'side-icon-on': '#f3b23c',
      'logo-bg': '#2b3878', 'logo-fg': '#f3b23c',
      c1: '#5b6fd6', c2: '#3fb68b', c3: '#f3b23c', shadow: lightShadow,
    },
    dark: {
      bg: '#12152a', card: '#1a1e38', ink: '#e8eaf6', muted: '#9aa0c3', line: '#2a2f52', soft: '#222748',
      primary: '#8798ff', 'primary-soft': '#262d5c', 'on-primary': '#10132a',
      accent: '#f3b23c', 'accent-soft': '#3a3220', 'on-accent': '#2a1d00',
      ok: '#4cc490', 'ok-soft': '#1d3a31', bad: '#f07a72', 'bad-soft': '#42262a', warn: '#f3b23c',
      side: '#0d1024', 'side-ink': '#a9b0dd', 'side-hover': 'rgba(255,255,255,0.05)', 'side-on': 'rgba(243,178,60,0.14)', 'side-strong': '#ffffff', 'side-icon-on': '#f3b23c',
      'logo-bg': '#2b3878', 'logo-fg': '#f3b23c',
      c1: '#8798ff', c2: '#4cc490', c3: '#f3b23c', shadow: 'none',
    },
  },
  rose: {
    name: 'Rose gold',
    light: {
      bg: '#fbf6f5', card: '#ffffff', ink: '#3f2e31', muted: '#8f7679', line: '#f0e3e1', soft: '#f8eeec',
      primary: '#b06f79', 'primary-soft': '#f7e6e8', 'on-primary': '#ffffff',
      accent: '#d8a77c', 'accent-soft': '#f9eee3', 'on-accent': '#3f2a17',
      ok: '#6d9e7c', 'ok-soft': '#e7f2ea', bad: '#c4615f', 'bad-soft': '#f9e5e3', warn: '#9a6b3e',
      side: '#f6e9e7', 'side-ink': '#6f5558', 'side-hover': '#f0dcda', 'side-on': '#ebd2d1', 'side-strong': '#4a2f33', 'side-icon-on': '#b06f79',
      'logo-bg': '#c98d95', 'logo-fg': '#fff7f2',
      c1: '#c98d95', c2: '#86b495', c3: '#dfb48c', shadow: lightShadow,
    },
    dark: {
      bg: '#1e1718', card: '#282021', ink: '#f4e8e8', muted: '#b59ea1', line: '#3b2f31', soft: '#31282a',
      primary: '#e2a7b0', 'primary-soft': '#47303a', 'on-primary': '#2a1a1d',
      accent: '#e2bb92', 'accent-soft': '#43362a', 'on-accent': '#2e1f12',
      ok: '#8fc39f', 'ok-soft': '#22352a', bad: '#ef8d88', 'bad-soft': '#46292a', warn: '#e2bb92',
      side: '#231b1c', 'side-ink': '#cbb2b5', 'side-hover': '#2e2324', 'side-on': '#3b2b2e', 'side-strong': '#f6dde0', 'side-icon-on': '#e2a7b0',
      'logo-bg': '#8a5560', 'logo-fg': '#f6dde0',
      c1: '#e2a7b0', c2: '#8fc39f', c3: '#e2bb92', shadow: 'none',
    },
  },
  ceu: {
    name: 'Blue sky',
    light: {
      bg: '#f4f8fc', card: '#ffffff', ink: '#23344b', muted: '#71839b', line: '#e0e9f2', soft: '#ecf3f9',
      primary: '#4f86c0', 'primary-soft': '#e2edf8', 'on-primary': '#ffffff',
      accent: '#efb29c', 'accent-soft': '#fcefe9', 'on-accent': '#4a2516',
      ok: '#5f9e86', 'ok-soft': '#e3f2ec', bad: '#cc6464', 'bad-soft': '#f9e6e6', warn: '#a4643f',
      side: '#e6f0f9', 'side-ink': '#4f6582', 'side-hover': '#d9e8f5', 'side-on': '#cde0f2', 'side-strong': '#1f3d63', 'side-icon-on': '#4f86c0',
      'logo-bg': '#7fa9d6', 'logo-fg': '#ffffff',
      c1: '#7fa9d6', c2: '#7cbfa6', c3: '#f0b8a2', shadow: lightShadow,
    },
    dark: {
      bg: '#131b25', card: '#1b2531', ink: '#e5eef8', muted: '#97a9c0', line: '#2a3747', soft: '#23303f',
      primary: '#93bde9', 'primary-soft': '#263b55', 'on-primary': '#0f1b2a',
      accent: '#f0b9a3', 'accent-soft': '#45332c', 'on-accent': '#2e170e',
      ok: '#86c7ad', 'ok-soft': '#1f3830', bad: '#ef8f8c', 'bad-soft': '#43292c', warn: '#f0b9a3',
      side: '#17202b', 'side-ink': '#a9bbd1', 'side-hover': '#1f2b39', 'side-on': '#273a50', 'side-strong': '#d7e7f8', 'side-icon-on': '#93bde9',
      'logo-bg': '#3d6590', 'logo-fg': '#d7e7f8',
      c1: '#93bde9', c2: '#86c7ad', c3: '#f0b9a3', shadow: 'none',
    },
  },
  salvia: {
    name: 'Sage green',
    light: {
      bg: '#f6f8f4', card: '#ffffff', ink: '#2e3b30', muted: '#79877b', line: '#e2e9df', soft: '#eef3eb',
      primary: '#6f9774', 'primary-soft': '#e6efe5', 'on-primary': '#ffffff',
      accent: '#d8b28a', 'accent-soft': '#f7efe4', 'on-accent': '#3d2a14',
      ok: '#5e9a6c', 'ok-soft': '#e3f1e6', bad: '#c66a5f', 'bad-soft': '#f8e7e4', warn: '#94683a',
      side: '#e9f0e6', 'side-ink': '#57695a', 'side-hover': '#dde8d9', 'side-on': '#d2e1cd', 'side-strong': '#2f4733', 'side-icon-on': '#6f9774',
      'logo-bg': '#93b597', 'logo-fg': '#ffffff',
      c1: '#93b597', c2: '#7fa8c2', c3: '#dfb991', shadow: lightShadow,
    },
    dark: {
      bg: '#151b16', card: '#1e2620', ink: '#e6eee4', muted: '#9dac9e', line: '#2e392f', soft: '#273129',
      primary: '#a6c8a9', 'primary-soft': '#2d4130', 'on-primary': '#142016',
      accent: '#dcbb93', 'accent-soft': '#3f3529', 'on-accent': '#2b1d0e',
      ok: '#9fcfa9', 'ok-soft': '#22372a', bad: '#ec9088', 'bad-soft': '#43292a', warn: '#dcbb93',
      side: '#19201a', 'side-ink': '#afc1b0', 'side-hover': '#222b23', 'side-on': '#2c3a2d', 'side-strong': '#d6e9d7', 'side-icon-on': '#a6c8a9',
      'logo-bg': '#4c6b50', 'logo-fg': '#d6e9d7',
      c1: '#a6c8a9', c2: '#93bde0', c3: '#dcbb93', shadow: 'none',
    },
  },
  lavanda: {
    name: 'Lavanda',
    light: {
      bg: '#f8f6fb', card: '#ffffff', ink: '#332d45', muted: '#7f7894', line: '#e8e3f0', soft: '#f1edf7',
      primary: '#8a76bf', 'primary-soft': '#ece7f7', 'on-primary': '#ffffff',
      accent: '#e7b2a5', 'accent-soft': '#fbefec', 'on-accent': '#43231b',
      ok: '#63a08a', 'ok-soft': '#e3f2ec', bad: '#c9646b', 'bad-soft': '#f9e6e8', warn: '#9c6447',
      side: '#efeaf7', 'side-ink': '#625a7a', 'side-hover': '#e5def2', 'side-on': '#dcd2ee', 'side-strong': '#3b2f5e', 'side-icon-on': '#8a76bf',
      'logo-bg': '#a898d3', 'logo-fg': '#ffffff',
      c1: '#a898d3', c2: '#80bfa8', c3: '#e9b8aa', shadow: lightShadow,
    },
    dark: {
      bg: '#17151f', card: '#211e2b', ink: '#ece8f5', muted: '#a8a0bf', line: '#332e42', soft: '#2a2637',
      primary: '#b9a8e8', 'primary-soft': '#38304f', 'on-primary': '#1b1530',
      accent: '#ebb9ab', 'accent-soft': '#45322e', 'on-accent': '#2f1711',
      ok: '#8ccbb2', 'ok-soft': '#213731', bad: '#ee8f95', 'bad-soft': '#45282c', warn: '#ebb9ab',
      side: '#1b1824', 'side-ink': '#b6aecd', 'side-hover': '#25212f', 'side-on': '#322b45', 'side-strong': '#e3daf8', 'side-icon-on': '#b9a8e8',
      'logo-bg': '#5d4f8a', 'logo-fg': '#e3daf8',
      c1: '#b9a8e8', c2: '#8ccbb2', c3: '#ebb9ab', shadow: 'none',
    },
  },
}

export function applyTheme(palette: PaletteId, mode: Mode) {
  const t = (PALETTES[palette] ?? PALETTES.classico)[mode]
  const root = document.documentElement
  Object.entries(t).forEach(([k, v]) => root.style.setProperty('--' + k, v))
  root.dataset.theme = mode
  root.dataset.palette = palette
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t.side)
}

export function tokens(palette: PaletteId, mode: Mode): Tokens {
  return (PALETTES[palette] ?? PALETTES.classico)[mode]
}
