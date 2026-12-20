// Notificações do Lume neste aparelho.
// O navegador cria uma "inscrição" (endereço para receber avisos) que fica salva junto com os
// dados na nuvem. Um robô no GitHub Actions lê esses dados de hora em hora e manda o resumo
// do dia / o lembrete do que falta, mesmo com o Lume fechado.
import { useStore, uid } from '../store'
import type { PushDevice } from '../types'
import type { Message } from './notify'

const DEVICE_KEY = 'lume-device-id'
export const VAPID_PUBLIC_KEY = (import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined) ?? ''

export function pushSupported(): boolean {
  return typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
}

export function permission(): NotificationPermission | 'unsupported' {
  return 'Notification' in window ? Notification.permission : 'unsupported'
}

/** id fixo deste navegador, para achar a inscrição dele entre os aparelhos sincronizados */
export function deviceId(): string {
  let id = localStorage.getItem(DEVICE_KEY)
  if (!id) {
    id = uid()
    localStorage.setItem(DEVICE_KEY, id)
  }
  return id
}

export function thisDevice(devices: Record<string, PushDevice>): PushDevice | undefined {
  const d = devices[deviceId()]
  return d && !d.deleted ? d : undefined
}

export function deviceLabel(ua = navigator.userAgent): string {
  const os = /Android/i.test(ua) ? 'Android' : /iPhone|iPad/i.test(ua) ? 'iPhone' : /Windows/i.test(ua) ? 'Windows' : /Mac OS/i.test(ua) ? 'Mac' : /Linux/i.test(ua) ? 'Linux' : 'Aparelho'
  const br = /Firefox|FxiOS/i.test(ua) ? 'Firefox' : /Edg\//i.test(ua) ? 'Edge' : /SamsungBrowser/i.test(ua) ? 'Samsung Internet' : /Chrome|CriOS/i.test(ua) ? 'Chrome' : /Safari/i.test(ua) ? 'Safari' : 'navegador'
  return `${os} · ${br}`
}

async function registration(): Promise<ServiceWorkerRegistration> {
  const reg = await Promise.race([
    navigator.serviceWorker.ready,
    new Promise<never>((_, rej) => setTimeout(() => rej(new Error('O Lume ainda não terminou de instalar neste navegador. Recarregue a página e tente de novo.')), 8000)),
  ])
  return reg
}

function keyBytes(b64url: string): Uint8Array<ArrayBuffer> {
  const pad = '='.repeat((4 - (b64url.length % 4)) % 4)
  const raw = atob((b64url + pad).replace(/-/g, '+').replace(/_/g, '/'))
  const out = new Uint8Array(new ArrayBuffer(raw.length))
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i)
  return out
}

const b64 = (buf: ArrayBuffer | null) => (buf ? btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : '')

/** Pede permissão, inscreve este navegador e salva os horários. */
export async function enablePush(morningHour: number | null, eveningHour: number | null): Promise<void> {
  if (!pushSupported()) throw new Error('Este navegador não aceita notificações de sites.')
  if (!VAPID_PUBLIC_KEY) throw new Error('As notificações não estão configuradas nesta versão do Lume.')
  const perm = await Notification.requestPermission()
  if (perm !== 'granted') throw new Error('O navegador não deu permissão. Libere as notificações do site nas configurações do navegador e tente de novo.')
  const reg = await registration()
  let sub = await reg.pushManager.getSubscription()
  if (!sub) {
    try {
      sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID_PUBLIC_KEY) })
    } catch (e) {
      throw new Error(`Não consegui ativar as notificações neste navegador (${(e as Error).message}). Em aba anônima/privada elas não funcionam.`)
    }
  }
  const st = useStore.getState()
  const prev = st.devices[deviceId()]
  st.set('devices', {
    id: deviceId(),
    updatedAt: Date.now(),
    label: prev?.label && !prev.deleted ? prev.label : deviceLabel(),
    endpoint: sub.endpoint,
    p256dh: b64(sub.getKey('p256dh')),
    auth: b64(sub.getKey('auth')),
    tz: Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Sao_Paulo',
    morningHour,
    eveningHour,
  })
}

export function updateHours(morningHour: number | null, eveningHour: number | null) {
  const st = useStore.getState()
  const d = thisDevice(st.devices)
  if (d) st.set('devices', { ...d, morningHour, eveningHour })
}

export async function disablePush(id = deviceId()): Promise<void> {
  const st = useStore.getState()
  if (st.devices[id]) st.remove('devices', id)
  if (id === deviceId() && pushSupported()) {
    const reg = await navigator.serviceWorker.getRegistration()
    const sub = await reg?.pushManager.getSubscription()
    await sub?.unsubscribe().catch(() => {})
  }
}

/** Mostra uma notificação agora, neste aparelho (usado no botão "Testar" e no cronômetro). */
export async function showNow(msg: Pick<Message, 'title' | 'body'> & { tag?: string }): Promise<boolean> {
  if (!('Notification' in window) || Notification.permission !== 'granted') return false
  const opts: NotificationOptions = { body: msg.body, tag: msg.tag ?? 'lume', icon: 'icon-192.png', badge: 'icon-192.png', lang: 'pt-BR' }
  try {
    const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : undefined
    if (reg) {
      await reg.showNotification(msg.title, opts)
      return true
    }
    new Notification(msg.title, opts)
    return true
  } catch {
    return false
  }
}
