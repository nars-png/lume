// Erros de conexão com o Supabase explicados em português.
// O navegador só diz "NetworkError…"; aqui dois pedidos simples (ao próprio site do Lume e ao
// Supabase) mostram onde a conexão parou.

/** Falha antes de o servidor responder (Firefox, Chrome e Safari usam textos diferentes). */
export function isNetworkError(e: unknown): boolean {
  const msg = String((e as Error)?.message ?? e)
  return /NetworkError|Failed to fetch|Load failed|fetch failed|network request failed/i.test(msg)
}

/** true se o endereço respondeu qualquer coisa, mesmo um erro ou uma resposta sem permissão de leitura. */
async function answers(url: string, timeoutMs = 8000): Promise<boolean> {
  const ctl = new AbortController()
  const t = setTimeout(() => ctl.abort(), timeoutMs)
  try {
    await fetch(url, { mode: 'no-cors', cache: 'no-store', credentials: 'omit', signal: ctl.signal })
    return true
  } catch {
    return false
  } finally {
    clearTimeout(t)
  }
}

export type Where = 'sem-internet' | 'nuvem-recusou' | 'nuvem-inacessivel'

/** `?rede=` evita que o service worker responda com a cópia guardada no aparelho. */
export async function locate(supabaseUrl: string): Promise<Where> {
  const [cloud, site] = await Promise.all([answers(`${supabaseUrl}/auth/v1/health`), answers(`./favicon-32.png?rede=${Date.now()}`)])
  if (cloud) return 'nuvem-recusou'
  return site ? 'nuvem-inacessivel' : 'sem-internet'
}

const SAFE = 'O que está salvo neste aparelho continua aqui.'
export const NET_MESSAGES: Record<Where, string> = {
  'sem-internet': `Este aparelho está sem internet. Confira o Wi-Fi ou os dados móveis e tente de novo. ${SAFE}`,
  'nuvem-recusou': `A nuvem do Lume (Supabase) respondeu, mas o pedido não foi concluído. Tente de novo em alguns minutos. Se continuar, abra supabase.com e veja se o projeto está pausado. ${SAFE}`,
  'nuvem-inacessivel': `A internet funciona, mas este aparelho não chegou à nuvem do Lume (Supabase). O projeto pode estar pausado ou fora do ar, ou um bloqueador de anúncios, VPN, DNS privado ou o Wi-Fi está barrando o acesso. Teste em outra rede e veja em supabase.com se o projeto está ativo. ${SAFE}`,
}

/** Mensagem para mostrar na tela, no lugar do texto em inglês. */
export async function explain(e: unknown, supabaseUrl: string): Promise<string> {
  const msg = String((e as Error)?.message ?? e)
  if (isNetworkError(e)) return NET_MESSAGES[await locate(supabaseUrl)]
  if (/invalid login credentials/i.test(msg)) return 'E-mail ou senha não conferem.'
  if (/email not confirmed/i.test(msg)) return 'Falta confirmar o e-mail: abra o link que o Supabase enviou e tente de novo.'
  return msg
}

/** Repete só quando a conexão falha; senha errada, por exemplo, volta na hora. */
export async function retryNetwork<T extends { error: unknown }>(fn: () => Promise<T>, waits = [1000, 2500]): Promise<T> {
  let r = await fn()
  for (const ms of waits) {
    if (!r.error || !isNetworkError(r.error)) return r
    await new Promise((ok) => setTimeout(ok, ms))
    r = await fn()
  }
  return r
}
