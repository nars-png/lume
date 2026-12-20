// Som curto de aviso dos lembretes, gerado pelo navegador (Web Audio): sem arquivo de áudio.
let ctx: AudioContext | null = null

export function chime(volume = 0.6): void {
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return
    ctx ??= new AC()
    if (ctx.state === 'suspended') void ctx.resume()
    const t0 = ctx.currentTime + 0.02
    // sino em três notas, repetido duas vezes
    ;[0, 1.4].forEach((rep) =>
      [[0, 784], [0.22, 988], [0.44, 1175]].forEach(([d, f]) => {
        const o = ctx!.createOscillator()
        const g = ctx!.createGain()
        o.type = 'sine'
        o.frequency.value = f
        g.gain.setValueAtTime(0, t0 + rep + d)
        g.gain.linearRampToValueAtTime(volume * 0.35, t0 + rep + d + 0.01)
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + rep + d + 1.1)
        o.connect(g).connect(ctx!.destination)
        o.start(t0 + rep + d)
        o.stop(t0 + rep + d + 1.2)
      })
    )
    navigator.vibrate?.([200, 100, 200])
  } catch {
    /* sem som neste navegador */
  }
}
