import { afterEach, describe, expect, it, vi } from 'vitest'
import { explain, isNetworkError, NET_MESSAGES, retryNetwork } from './netError'

const URL_ = 'https://x.supabase.co'
const ff = new TypeError('NetworkError when attempting to fetch resource.')
const net = (cloud: boolean, site: boolean) =>
  vi.stubGlobal('fetch', async (u: string) => {
    if (u.startsWith(URL_) ? cloud : site) return {}
    throw ff
  })
afterEach(() => vi.unstubAllGlobals())

describe('erros de conexão', () => {
  it('reconhece o texto de cada navegador', () => {
    for (const m of [ff.message, 'Failed to fetch', 'Load failed', 'TypeError: NetworkError when attempting to fetch resource.']) expect(isNetworkError({ message: m })).toBe(true)
    expect(isNetworkError(new Error('Invalid login credentials'))).toBe(false)
  })
  it('diz onde a conexão parou', async () => {
    net(false, false)
    expect(await explain(ff, URL_)).toBe(NET_MESSAGES['sem-internet'])
    net(false, true)
    expect(await explain(ff, URL_)).toBe(NET_MESSAGES['nuvem-inacessivel'])
    net(true, true)
    expect(await explain(ff, URL_)).toBe(NET_MESSAGES['nuvem-recusou'])
  })
  it('traduz senha errada', async () => {
    expect(await explain(new Error('Invalid login credentials'), URL_)).toBe('E-mail ou senha não conferem.')
  })
  it('repete só falha de conexão', async () => {
    const flaky = vi.fn().mockResolvedValueOnce({ error: ff }).mockResolvedValue({ error: null })
    expect((await retryNetwork(flaky, [0, 0])).error).toBeNull()
    expect(flaky).toHaveBeenCalledTimes(2)
    const wrong = vi.fn().mockResolvedValue({ error: new Error('Invalid login credentials') })
    await retryNetwork(wrong, [0, 0])
    expect(wrong).toHaveBeenCalledTimes(1)
  })
})
