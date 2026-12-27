export function buildCustomApiUrl (rawUrl, uid) {
  const url = String(rawUrl ?? '').trim()
  if (!url || url.includes('#')) return ''

  const uidStr = encodeURIComponent(String(uid))
  const hasPlaceholder = /\{uid\}/i.test(url)

  try {
    const rawParsed = new URL(url.replace(/\{uid\}/gi, uidStr))
    if (rawParsed.protocol !== 'http:' && rawParsed.protocol !== 'https:') return ''
    if (!rawParsed.hostname || rawParsed.username || rawParsed.password || rawParsed.hash) return ''
  } catch {
    return ''
  }

  let built
  if (hasPlaceholder) {
    built = url.replace(/\{uid\}/gi, uidStr)
  } else if (url.includes('?')) {
    if (!/=$/.test(url)) return ''
    built = `${url}${uidStr}`
  } else {
    built = `${url.replace(/\/+$/, '')}/${uidStr}`
  }

  try {
    const builtParsed = new URL(built)
    if (builtParsed.protocol !== 'http:' && builtParsed.protocol !== 'https:') return ''
    if (!builtParsed.hostname || builtParsed.username || builtParsed.password || builtParsed.hash) return ''
    return built
  } catch {
    return ''
  }
}

export function normalizeCustomUrl (val, oldVal = '') {
  const url = String(val ?? '').trim()
  if (!url || /^(清除|清空|无|关闭)$/.test(url)) return ''
  if (buildCustomApiUrl(url, '100000000')) return url
  logger?.warn?.(`[miao-plugin] 无效的自定义面板地址（需为 http(s) 且不含账号密码或 #；含查询参数时请使用 {uid} 占位符或以 = 结尾），已忽略: ${url}`)
  return typeof oldVal === 'string' ? oldVal : ''
}
