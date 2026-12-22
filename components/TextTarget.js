import lodash from 'lodash'

const LEADING_RE = /^(?:[&＆]|[@＠])\s*([^&＆@＠\s]+)\s+([#/／].*)$/
const TRAILING_RE = /^([#/／].*?)(?:(?<![A-Za-z0-9])[&＆]|[@＠])\s*([^&＆@＠]+?)\s*$/

function extractTarget (msg) {
  const s = String(msg || '').trim()
  if (!s) return null
  let m = s.match(LEADING_RE)
  if (m) return { spec: m[1].trim(), rest: m[2].trim() }
  if (!/^[#/／]/.test(s)) return null
  m = s.match(TRAILING_RE)
  if (!m) return null
  const rest = m[1].trim()
  if (!rest || rest === '#' || rest === '/' || rest === '／') return null
  return { spec: m[2].trim(), rest }
}

function normalizeUserId (e, rawId) {
  const id = String(rawId || '').trim()
  if (!id) return ''
  if (id.includes(':')) return id
  const senderId = String(e.user_id || e.sender?.user_id || '')
  if (senderId.includes(':')) return senderId.slice(0, senderId.indexOf(':') + 1) + id
  if (/^[0-9A-Fa-f]{24,}$/.test(id) && e.self_id) return `${e.self_id}:${id}`
  return id
}

function addCandidate (list, e, rawId, names, keyword) {
  const id = normalizeUserId(e, rawId)
  if (!id || id === String(e.self_id || '')) return
  const values = names.filter(Boolean).map(name => String(name).trim()).filter(Boolean)
  const kw = keyword.toLowerCase()
  let score = 0
  if (values.some(name => name === keyword || name.toLowerCase() === kw)) score = 2
  else if (values.some(name => name.toLowerCase().includes(kw))) score = 1
  if (!score) return
  if (list.some(item => item.id === id)) return
  list.push({ id, name: values[0] || keyword, score })
}

async function findGroupMember (e, keyword) {
  const matches = []
  const add = (rawId, info) => {
    if (!info || info.bot) return
    addCandidate(matches, e, rawId, [info.card, info.nickname, info.username, info.name], keyword)
  }
  try {
    const map = await e.group?.getMemberMap?.()
    if (map) {
      const entries = typeof map.entries === 'function' ? [...map.entries()] : Object.entries(map)
      for (const [key, info] of entries) add(info?.user_id || key, info)
    }
  } catch (err) {}
  if (!matches.some(item => item.score === 2) && typeof e.group?.getGroupMemberList === 'function') {
    try {
      const list = await e.group.getGroupMemberList()
      const members = Array.isArray(list) ? list : (Array.isArray(list?.members) ? list.members : [])
      for (const m of members) {
        if (!m || m.bot) continue
        const rawId = m.user_id || m.member_openid || m.openid || m.id
        add(rawId, {
          card: m.card || m.member_nickname,
          nickname: m.nickname || m.member_nickname,
          username: m.username || m.nickname
        })
      }
    } catch (err) {}
  }
  if (!matches.length) return null
  const bestScore = Math.max(...matches.map(item => item.score))
  const best = matches.filter(item => item.score === bestScore)
  if (best.length === 1) return best[0]
  return { ambiguous: true, names: best.map(item => item.name).slice(0, 5) }
}

function addDirectCandidate (e, keyword) {
  const spec = String(keyword || '').trim()
  if (!spec) return null
  const senderId = String(e.user_id || e.sender?.user_id || '')
  if (spec.includes(':')) return { id: spec, name: spec }
  if (/^[0-9A-Fa-f]{24,}$/.test(spec)) return { id: normalizeUserId(e, spec), name: spec }
  if (/^\d{5,12}$/.test(spec) && !senderId.includes(':')) return { id: spec, name: spec }
  return null
}

/**
 * 将消息文本中的 &昵称 / &QQ号 / &openid（或纯文本 @昵称）解析为目标用户并写入 e.at。
 * 仅处理以 # / ／ 开头的命令或以 &目标 开头的消息，不影响普通聊天。
 * @returns {Promise<void|'stop'>} 返回 'stop' 表示目标无法解析且已回复提示，调用方应终止后续处理
 */
export async function resolveTextTarget (e) {
  if (!e || e._miaoTextTargetChecked || !e.group) return
  e._miaoTextTargetChecked = true
  const parsed = extractTarget(e.msg)
  if (!parsed) return
  let target = await findGroupMember(e, parsed.spec)
  if (!target) target = addDirectCandidate(e, parsed.spec)
  if (target && !target.ambiguous && target.id) {
    e.at = target.id
    e.atBot = false
    e.msg = parsed.rest
    if (e.original_msg) e.original_msg = parsed.rest
    return
  }
  const kw = lodash.escape(String(parsed.spec || ''))
  if (target?.ambiguous) {
    const names = (target.names || []).join('、')
    await e.reply(`匹配到多个群成员「${kw}」${names ? `（${names}）` : ''}，请写完整昵称或使用完整 QQ/OpenID。`)
  } else {
    await e.reply(`未找到群成员「${kw}」，请检查昵称写法或使用完整昵称。`)
  }
  return 'stop'
}
