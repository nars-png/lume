import { useEffect, useState } from 'react'

interface TipState {
  text: string
  x: number
  y: number
  below: boolean
}

/**
 * Balão flutuante único do app, no lugar do balão nativo do navegador (que usa a fonte do sistema).
 * Qualquer elemento com `title` ou `data-tip` ganha o balão; o `title` é trocado por `data-tip`
 * para o navegador não mostrar o dele. A primeira linha do texto sai em negrito.
 */
export function HoverTip() {
  const [tip, setTip] = useState<TipState | null>(null)

  useEffect(() => {
    let current: Element | null = null
    const show = (el: Element) => {
      const t = el.getAttribute('title')
      if (t) {
        el.setAttribute('data-tip', t)
        el.removeAttribute('title')
        if (!el.getAttribute('aria-label')) el.setAttribute('aria-label', t)
      }
      const text = el.getAttribute('data-tip')
      if (!text) return
      current = el
      const r = el.getBoundingClientRect()
      // balão com muitas linhas precisa de mais espaço em cima
      const below = r.top < Math.max(70, 30 + 19 * text.split('\n').length)
      setTip({ text, x: r.left + r.width / 2, y: below ? r.bottom + 8 : r.top - 8, below })
    }
    const hide = () => {
      current = null
      setTip(null)
    }
    // depois do toque o navegador simula o mouse, e isso fecharia o balão recém-aberto
    let touched = 0
    const over = (e: Event) => {
      if (e.type === 'touchstart') touched = Date.now()
      else if (e.type === 'mouseover' && Date.now() - touched < 1000) return
      const el = (e.target as Element | null)?.closest?.('[title], [data-tip]')
      if (el && el !== current) show(el)
      else if (!el && current) hide()
    }
    const out = (e: MouseEvent) => {
      if (Date.now() - touched < 1000) return
      if (current && !current.contains(e.relatedTarget as Node | null)) hide()
    }
    document.addEventListener('mouseover', over)
    document.addEventListener('mouseout', out)
    document.addEventListener('focusin', over)
    document.addEventListener('focusout', hide)
    // no celular não existe "passar o mouse": um toque mostra o balão
    document.addEventListener('touchstart', over, { passive: true })
    window.addEventListener('scroll', hide, true)
    return () => {
      document.removeEventListener('mouseover', over)
      document.removeEventListener('mouseout', out)
      document.removeEventListener('focusin', over)
      document.removeEventListener('focusout', hide)
      document.removeEventListener('touchstart', over)
      window.removeEventListener('scroll', hide, true)
    }
  }, [])

  if (!tip) return null
  const [head, ...rest] = tip.text.split('\n')
  const left = Math.min(Math.max(tip.x, 110), window.innerWidth - 110)
  return (
    <div className={'hover-tip' + (tip.below ? ' below' : '')} role="tooltip" style={{ left, top: tip.y }}>
      <b>{head}</b>
      {rest.map((l, i) => <span key={i}>{l}</span>)}
    </div>
  )
}
