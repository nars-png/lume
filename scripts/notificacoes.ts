// Robô das notificações. Roda no GitHub Actions (.github/workflows/notificacoes.yml):
// - de hora em hora: para cada aparelho cuja hora escolhida é agora, envia o resumo do dia ou o lembrete do que falta;
// - a cada 5 minutos: envia os lembretes do calendário com aviso cuja hora chegou e marca como avisados.
//
// Segredos necessários no GitHub (Settings → Secrets and variables → Actions):
//   SUPABASE_SECRET_KEY  chave secreta (ou service_role) do projeto Supabase
//   VAPID_PRIVATE_KEY    chave privada das notificações (par da VITE_VAPID_PUBLIC_KEY)
//
// Teste manual: rodar o workflow com "forçar" = resumo, que envia o resumo agora para todos os aparelhos.
import { createClient } from '@supabase/supabase-js'
import * as webpush from 'web-push'
import { readFileSync } from 'node:fs'
import type { Data, PushDevice } from '../src/types'
import { localNow, messageFor, morningMessage, eveningMessage, type Message } from '../src/lib/notify'
import { dueReminders, reminderMessage } from '../src/lib/reminders'

function env(name: string): string {
  const fromEnv = process.env[name]
  if (fromEnv) return fromEnv
  // chaves públicas vêm do mesmo arquivo usado pelo app
  const line = readFileSync(new URL('../.env.production', import.meta.url), 'utf8')
    .split('\n')
    .find((l) => l.startsWith(name + '='))
  return line ? line.slice(name.length + 1).trim() : ''
}

const url = env('VITE_SUPABASE_URL')
const secret = process.env.SUPABASE_SECRET_KEY ?? ''
const vapidPublic = env('VITE_VAPID_PUBLIC_KEY')
const vapidPrivate = process.env.VAPID_PRIVATE_KEY ?? ''
const force = (process.env.FORCE ?? '').trim() // '', 'resumo' ou 'lembrete'
// cron que disparou esta execução; vazio = execução manual
const schedule = (process.env.SCHEDULE ?? '').trim()
const HOURLY = '2 * * * *'
const runHourly = !!force || !schedule || schedule === HOURLY
// lembretes ficam com a execução de 5 em 5 minutos (e a manual), para não avisar duas vezes
const runReminders = schedule !== HOURLY
const appUrl = process.env.APP_URL || 'https://nars-png.github.io/lume/'

if (!url || !secret || !vapidPublic || !vapidPrivate) {
  console.log('Notificações não configuradas (faltam SUPABASE_SECRET_KEY e/ou VAPID_PRIVATE_KEY). Nada a fazer.')
  process.exit(0)
}

webpush.setVapidDetails(appUrl, vapidPublic, vapidPrivate)
const db = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } })

function pick(data: Data, dev: PushDevice, at: Date): Message | null {
  if (!force) return messageFor(data, dev, at)
  const { date } = localNow(dev.tz || 'America/Sao_Paulo', at)
  const msg = force === 'lembrete' ? eveningMessage(data, date) : morningMessage(data, date)
  return msg ?? { title: 'Lume', body: 'Teste: notificações funcionando. Nada pendente para hoje.', tag: 'lume-teste' }
}

type Sub = Pick<PushDevice, 'endpoint' | 'p256dh' | 'auth' | 'label' | 'id'>

/** Envia; devolve false se a inscrição expirou (o aparelho é marcado como removido). */
async function send(userId: string, dev: Sub, msg: Message, extra: Record<string, unknown> = {}): Promise<boolean> {
  try {
    await webpush.sendNotification(
      { endpoint: dev.endpoint, keys: { p256dh: dev.p256dh, auth: dev.auth } },
      JSON.stringify({ ...msg, url: './#inicio', ...extra }),
      { TTL: 4 * 3600, urgency: extra.urgent ? 'high' : 'normal', topic: msg.tag.slice(0, 32) }
    )
    console.log(`enviado: ${dev.label} (${msg.tag})`)
    return true
  } catch (e) {
    const code = (e as { statusCode?: number }).statusCode
    if (code === 404 || code === 410) {
      // inscrição expirou (app desinstalado, permissão retirada): o app pede para ativar de novo
      console.log(`inscrição expirada: ${dev.label}`)
      await markGone(userId, dev.id)
    } else {
      console.error(`falha ao enviar para ${dev.label}:`, code ?? (e as Error).message)
    }
    return false
  }
}

async function main() {
  const at = new Date()
  const { data: rows, error } = await db.from('lume_state').select('user_id, data')
  if (error) throw new Error('Erro ao ler o Supabase: ' + error.message)
  let sent = 0
  for (const row of rows ?? []) {
    const userId = row.user_id as string
    const data = row.data as Data
    const devices = Object.values(data.devices ?? {}).filter((d) => !d.deleted && d.endpoint)
    if (!devices.length) continue

    // lembretes do calendário com hora e aviso (o horário do lembrete é o do fuso dos aparelhos)
    const { date, time } = localNow(devices[0].tz || 'America/Sao_Paulo', at)
    const due = runReminders ? dueReminders(data, date, time, 120) : []
    for (const ev of due) {
      for (const dev of devices) if (await send(userId, dev, reminderMessage(ev), { urgent: true, requireInteraction: true })) sent++
    }
    if (due.length) await markNotified(userId, due.map((e) => e.id))

    if (!runHourly) continue
    for (const dev of devices) {
      const msg = pick(data, dev, at)
      if (msg && (await send(userId, dev, msg))) sent++
    }
  }
  console.log(`${sent} notificação(ões) enviada(s).`)
}

/** Marca os lembretes como avisados, relendo os dados para não perder alterações feitas nesse meio-tempo. */
async function markNotified(userId: string, ids: string[]) {
  const { data: row } = await db.from('lume_state').select('data').eq('user_id', userId).maybeSingle()
  const data = row?.data as Data | undefined
  if (!data?.events) return
  const now = Date.now()
  for (const id of ids) if (data.events[id]) data.events[id] = { ...data.events[id], notifiedAt: now, updatedAt: now }
  await db.from('lume_state').update({ data, updated_at: new Date().toISOString() }).eq('user_id', userId)
}

/** Marca o aparelho como removido, relendo os dados para não perder alterações feitas nesse meio-tempo. */
async function markGone(userId: string, deviceId: string) {
  const { data: row } = await db.from('lume_state').select('data').eq('user_id', userId).maybeSingle()
  const data = row?.data as Data | undefined
  const dev = data?.devices?.[deviceId]
  if (!data || !dev) return
  data.devices[deviceId] = { ...dev, deleted: true, updatedAt: Date.now() }
  await db.from('lume_state').update({ data, updated_at: new Date().toISOString() }).eq('user_id', userId)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
