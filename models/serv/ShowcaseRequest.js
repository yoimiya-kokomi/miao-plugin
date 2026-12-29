function retryStatus (status) {
  return status === 408 || (status >= 500 && status < 600)
}

export function requestError (err) {
  const seen = new Set()
  for (let cause = err; cause && !seen.has(cause); cause = cause.cause) {
    seen.add(cause)
    const code = cause.code
    if (code === 'UND_ERR_ABORTED') {
      // undici 7 将 CONNECT 状态码写入异常消息，无法识别时不自动直连。
      const status = /^Proxy response \((\d{3})\)/.exec(cause.message)?.[1]
      if (status) return { code: `Proxy ${status}`, reason: 'error', retry: retryStatus(Number(status)) }
      continue
    }
    if (['AbortError', 'TimeoutError'].includes(cause.name) ||
      ['ETIMEDOUT', 'UND_ERR_CONNECT_TIMEOUT', 'UND_ERR_HEADERS_TIMEOUT', 'UND_ERR_BODY_TIMEOUT'].includes(code)) {
      return { code: cause.name === 'AbortError' ? cause.name : code || cause.name, reason: 'timeout', retry: true }
    }
    if (/^E(CONN|HOST|NET|PIPE|AI_|NOTFOUND)|^UND_ERR_SOCKET$/.test(code)) {
      return { code, reason: 'error', retry: true }
    }
  }
  return { code: err?.code || err?.name, reason: 'error', retry: false }
}

export async function fetchShowcase ({ url, params = {} }, proxy, directIPv4, timeout) {
  let dispatcher, timer
  try {
    if (proxy || directIPv4) {
      const { Agent, ProxyAgent } = await import('undici')
      dispatcher = directIPv4 ? new Agent({ connect: { family: 4 } }) : new ProxyAgent(proxy)
    }
    const controller = new AbortController()
    timer = setTimeout(() => controller.abort(), timeout)
    const response = await fetch(url, { ...params, dispatcher, signal: controller.signal })
    if (!response.ok) {
      await response.body?.cancel()
      return { code: `HTTP ${response.status}`, reason: 'error', retry: retryStatus(response.status) }
    }
    return { data: await response.json() }
  } catch (err) {
    return requestError(err)
  } finally {
    clearTimeout(timer)
    await dispatcher?.destroy()
  }
}
