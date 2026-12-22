// Sincronização opcional com o Supabase (plano gratuito).
// O app funciona 100% offline; quando a pessoa entra na conta, os dados locais e os da nuvem
// são mesclados entidade por entidade (vence a alteração mais recente) e enviados de volta.
import { createClient, type SupabaseClient, type Session } from '@supabase/supabase-js'
import { create } from 'zustand'
import { useStore, getData, mergeData, emptyData } from '../store'
import type { Data } from '../types'

const CFG_KEY = 'lume-sync-config'
const TABLE = 'lume_state'

export interface SyncConfig {
  url: string
  anonKey: string
}

export function getConfig(): SyncConfig | null {
  const envUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
  const envKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
  if (envUrl && envKey) return { url: envUrl, anonKey: envKey }
  try {
    const c = JSON.parse(localStorage.getItem(CFG_KEY) || 'null')
    return c?.url && c?.anonKey ? c : null
  } catch {
    return null
  }
}
export function setConfig(c: SyncConfig | null) {
  if (c) localStorage.setItem(CFG_KEY, JSON.stringify(c))
  else localStorage.removeItem(CFG_KEY)
  client = null
  init()
}

type Status = 'off' | 'signed-out' | 'syncing' | 'ok' | 'error'
interface SyncState {
  status: Status
  email: string | null
  lastSync: number | null
  error: string | null
}
export const useSync = create<SyncState>(() => ({ status: 'off', email: null, lastSync: null, error: null }))

let client: SupabaseClient | null = null
let session: Session | null = null
let applyingRemote = false
let pushTimer: ReturnType<typeof setTimeout> | null = null

export function getClient(): SupabaseClient | null {
  if (client) return client
  const cfg = getConfig()
  if (!cfg) return null
  client = createClient(cfg.url, cfg.anonKey, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'lume-auth' } })
  return client
}

async function init() {
  const c = getClient()
  if (!c) {
    useSync.setState({ status: 'off', email: null })
    return
  }
  const { data } = await c.auth.getSession()
  session = data.session
  useSync.setState({ status: session ? 'ok' : 'signed-out', email: session?.user.email ?? null })
  c.auth.onAuthStateChange((_e, s) => {
    const was = session?.user.id
    session = s
    useSync.setState({ status: s ? 'ok' : 'signed-out', email: s?.user.email ?? null })
    if (s && s.user.id !== was) syncNow()
  })
  if (session) syncNow()
}

export async function syncNow(): Promise<void> {
  const c = getClient()
  if (!c || !session) return
  useSync.setState({ status: 'syncing', error: null })
  try {
    const { data: row, error } = await c.from(TABLE).select('data').eq('user_id', session.user.id).maybeSingle()
    if (error) throw error
    const remote: Data = row?.data ? { ...emptyData(), ...(row.data as Data) } : emptyData()
    const merged = mergeData(getData(), remote)
    applyingRemote = true
    useStore.getState().replaceData(merged)
    applyingRemote = false
    const { error: e2 } = await c.from(TABLE).upsert({ user_id: session.user.id, data: merged, updated_at: new Date().toISOString() })
    if (e2) throw e2
    useSync.setState({ status: 'ok', lastSync: Date.now() })
  } catch (e) {
    applyingRemote = false
    useSync.setState({ status: 'error', error: (e as Error).message })
  }
}

export async function signIn(email: string, password: string) {
  const c = getClient()
  if (!c) throw new Error('Configure o Supabase primeiro.')
  const { error } = await c.auth.signInWithPassword({ email, password })
  if (error) throw error
}
export async function signUp(email: string, password: string) {
  const c = getClient()
  if (!c) throw new Error('Configure o Supabase primeiro.')
  const { data, error } = await c.auth.signUp({ email, password })
  if (error) throw error
  return !data.session // true = precisa confirmar e-mail
}
export async function signOut() {
  await getClient()?.auth.signOut()
}

export function startSync() {
  init()
  // envia alterações locais alguns segundos depois de cada mudança
  useStore.subscribe((s, prev) => {
    if (applyingRemote || !session) return
    const changed = s.logs !== prev.logs || s.topics !== prev.topics || s.plans !== prev.plans || s.subjects !== prev.subjects || s.reviews !== prev.reviews || s.cycles !== prev.cycles || s.events !== prev.events || s.goals !== prev.goals || s.bulletins !== prev.bulletins || s.devices !== prev.devices || s.settings !== prev.settings
    if (!changed) return
    if (pushTimer) clearTimeout(pushTimer)
    pushTimer = setTimeout(syncNow, 2500)
  })
  window.addEventListener('focus', () => session && syncNow())
  window.addEventListener('online', () => session && syncNow())
}

export function useSyncStatus() {
  const s = useSync()
  switch (s.status) {
    case 'ok':
      return { label: 'Sincronizado', color: '#4cc490', detail: s.email ?? '' }
    case 'syncing':
      return { label: 'Sincronizando…', color: '#f3b23c', detail: '' }
    case 'error':
      return { label: 'Erro ao sincronizar', color: '#f07a72', detail: s.error ?? '' }
    case 'signed-out':
      return { label: 'Não conectado', color: '#9aa0c3', detail: 'Entre na conta em Ajustes' }
    default:
      return { label: 'Só neste aparelho', color: '#9aa0c3', detail: 'Ative a sincronização em Ajustes' }
  }
}

export const SETUP_SQL = `create table if not exists public.lume_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.lume_state enable row level security;
create policy "dono lê" on public.lume_state for select using (auth.uid() = user_id);
create policy "dono insere" on public.lume_state for insert with check (auth.uid() = user_id);
create policy "dono atualiza" on public.lume_state for update using (auth.uid() = user_id);`
