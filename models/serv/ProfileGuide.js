export function bindingState (e, uid, game) {
  const user = e.runtime?.user
  // 被提及用户的登录状态不能从发送者推断。
  if (e.at || !user?.getUidData) return 'unknown'
  if (user.getUidData(String(uid), game)?.type === 'ck') return 'bound'
  return user.hasCk ? 'mismatch' : 'unbound'
}

export function profileGuide (e, uid, game, reason, fromMys = false, service = '') {
  const prefix = game === 'sr' ? '*' : '#'
  const target = e.at || /\d{9,10}/.test(e.msg || '') ? uid : ''
  const refresh = `【${prefix}更新面板${target}】`
  const mys = `【${prefix}米游社更新面板${target}】`
  const retry = fromMys ? mys : refresh
  const state = bindingState(e, uid, game)
  const login = '发送【#Cookie帮助】并按提示绑定'
  let alternative = `如需更新自己的全部角色，请先${login}，绑定成功后发送${mys}。`
  if (state === 'bound') alternative = `也可以发送${mys}获取全部角色，无需设置展柜。`
  if (state === 'mismatch') alternative = `如需获取全部角色，请先登录 UID ${uid} 对应的米游社账号，再发送${mys}。`
  if (state === 'unknown') alternative = `若已绑定该角色的米游社账号，可发送${mys}获取全部角色。`
  switch (reason) {
    case 'unbound':
      return `尚未登录米游社。请先${login}，绑定成功后发送${mys}。\n也可以免登录发送${refresh}，只更新公开展柜角色。`
    case 'mismatch':
      return `当前米游社账号未绑定 UID ${uid}。请切换到对应账号后再发送${mys}，或发送${refresh}查询公开展柜。`
    case 'auth':
      return `无法获取 UID ${uid} 的登录信息。请${login}，再发送${mys}。`
    case 'empty':
      if (fromMys) return `米游社未返回 UID ${uid} 的角色，请核对游戏和绑定角色后再发送${mys}。`
      return `没有获取到 UID ${uid} 的公开角色详情。请${game === 'sr' ? '在游戏内设置支援角色或展示角色' : '将角色放入游戏展柜并开启「显示详情」'}，等待约 5 分钟后发送${refresh}。\n${alternative}`
    case 'timeout':
    case 'error': {
      const failure = reason === 'timeout' ? '请求超时' : '更新失败'
      const message = `UID ${uid} ${service || (fromMys ? '米游社' : '展柜面板')}${failure}，请稍后发送${retry}重试。`
      return fromMys ? message : message + '\n' + alternative
    }
    default:
      return reason
  }
}

export function replyProfileError (e, message) {
  if (!message || e._isReplyed) return
  e._isReplyed = true
  return e.reply(message)
}
