import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { Common, Data } from '#miao'
import { Button, Character, Player } from '#miao.models'
import moment from '../../components/Moment.js'
import {
  DETAIL_MODE_ARTI_LIMIT,
  countEquipmentChanges,
  diffSnapshot,
  extractPlayerAvatars
} from './ArtifactSnapshotDiff.js'
import { renderSnapshotPanel } from './ArtifactSnapshotPanel.js'

const SNAPSHOT_DIR = '/data/UserData/snapshot/gs'
const MAX_MANUAL_SNAPSHOTS = 50
const MAX_AUTO_SNAPSHOTS = 5
const COMPACT_LIST_THRESHOLD = 10
const MAX_CHARS_PER_DIFF_IMAGE = 20
const MAX_NAME_LENGTH = 20
const UID_REG = /^(?:18|[1-9])\d{8}$/

const RESERVED_NAMES = new Set(['详细', '卡片', '紧凑', '精简', '全部', '确认', '列表', '查看', '对比', '还原', '删除', '移除', '清除', '帮助', '说明', '当前', '最新', '现在', '现面板', '面板', '伤害', '圣遗物'])
const NAME_SEP_REG = /[\s,，、/]/

const SAVE_REG = /^#(?:原神)?(?:保存|创建|新建)(?:配装|装备)?快照(?:\s+([\s\S]+))?$/
const DIFF_REG = /^#(?:原神)?(?:(?:配装|装备)?快照对比|(?:对比|还原)(?:配装|装备)?快照)(?:\s*([\s\S]+))?$/
const DEL_REG = /^#(?:原神)?(?:删除|移除|清除)(全部)?(?:配装|装备)?快照(?:\s*([\s\S]+))?$/

Data.createDir(SNAPSHOT_DIR, 'root')

function isSrMessage (e) {
  const rawMsg = (e.original_msg || e.msg || '').trim()
  return Boolean(e.isSr || rawMsg.startsWith('*') || /^#星铁/.test(rawMsg))
}

function checkSnapshotEnabled (e) {
  if (!Common.cfg('avatarProfile')) {
    return false
  }
  if (!Common.cfg('artifactSnapshot', true)) {
    e.reply('装备快照功能已禁用...')
    return 'disabled'
  }
  return true
}

function isAutoSnapshotEnabled () {
  return Boolean(Common.cfg('avatarProfile') && Common.cfg('artifactSnapshot', true) && Common.cfg('autoSnapshot', true))
}

function getRootAbsDir () {
  return path.join(Data.getRoot('root'), SNAPSHOT_DIR)
}

function getUidDir (uid) {
  return path.join(getRootAbsDir(), String(uid))
}

function getIndexAbsFile (uid) {
  return path.join(getUidDir(uid), 'index.json')
}

function sanitizeSnapId (id) {
  return String(id || '').replace(/[^a-zA-Z0-9_-]/g, '')
}

function getSnapshotDataAbsFile (uid, id) {
  const safeId = sanitizeSnapId(id)
  if (!safeId) {
    return ''
  }
  return path.join(getUidDir(uid), `${safeId}.json.gz`)
}

const UID_WRITE_LOCKS = new Map()

/**
 * 按 UID 维度串行执行写入操作，避免并发保存/删除时 index.json 发生读-改-写覆盖丢失
 */
async function withUidWriteLock (uid, fn) {
  const key = String(uid)
  const prev = UID_WRITE_LOCKS.get(key) || Promise.resolve()
  let release
  const next = new Promise(resolve => { release = resolve })
  const tail = prev.then(() => next)
  UID_WRITE_LOCKS.set(key, tail)
  await prev
  try {
    return await fn()
  } finally {
    release()
    if (UID_WRITE_LOCKS.get(key) === tail) {
      UID_WRITE_LOCKS.delete(key)
    }
  }
}

function writeFileAtomic (file, data) {
  const tmpFile = `${file}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 6)}.tmp`
  try {
    fs.writeFileSync(tmpFile, data)
    fs.renameSync(tmpFile, file)
  } catch (err) {
    try {
      if (fs.existsSync(tmpFile)) {
        fs.unlinkSync(tmpFile)
      }
    } catch {}
    throw err
  }
}

function writeSnapshotPayload (uid, id, avatars) {
  const dir = getUidDir(uid)
  fs.mkdirSync(dir, { recursive: true })
  const file = getSnapshotDataAbsFile(uid, id)
  if (!file) {
    return false
  }
  const gz = zlib.gzipSync(JSON.stringify({ id, avatars: avatars || {} }))
  writeFileAtomic(file, gz)
  return true
}

function readSnapshotPayload (uid, snapMeta) {
  if (!snapMeta) {
    return {}
  }
  // 兼容若内存对象已直接携带 avatars
  if (snapMeta.avatars && typeof snapMeta.avatars === 'object') {
    return snapMeta.avatars
  }
  const file = getSnapshotDataAbsFile(uid, snapMeta.id)
  if (!file || !fs.existsSync(file)) {
    return {}
  }
  try {
    const raw = zlib.gunzipSync(fs.readFileSync(file)).toString('utf8')
    const parsed = JSON.parse(raw)
    return parsed?.avatars && typeof parsed.avatars === 'object' ? parsed.avatars : {}
  } catch (err) {
    console.error(`读取快照压缩文件失败: ${file}`, err)
    return {}
  }
}

function deleteSnapshotPayload (uid, id) {
  const file = getSnapshotDataAbsFile(uid, id)
  if (file && fs.existsSync(file)) {
    try {
      fs.unlinkSync(file)
    } catch (err) {
      console.error(`删除快照文件失败: ${file}`, err)
    }
  }
}

function clearAllSnapshotPayloads (uid) {
  const dir = getUidDir(uid)
  if (!fs.existsSync(dir)) {
    return
  }
  try {
    for (const name of fs.readdirSync(dir)) {
      if (name.endsWith('.json.gz')) {
        fs.unlinkSync(path.join(dir, name))
      }
    }
  } catch (err) {
    console.error(`清理快照目录失败: ${dir}`, err)
  }
}

function formatTime (ts) {
  const num = Number(ts) || 0
  if (!num) {
    return '未知'
  }
  return moment(new Date(num)).format('MM-DD HH:mm')
}

function formatAutoName (ts) {
  return moment(new Date(ts)).format('MM-DD HH:mm')
}

function toMetaEntry (snap) {
  const auto = isAutoSnapshot(snap)
  return {
    id: snap.id,
    name: snap.name,
    isAuto: auto,
    autoNamed: auto,
    createdAt: Number(snap.createdAt) || 0,
    panelUpdatedAt: Number(snap.panelUpdatedAt) || 0,
    avatarCount: Number(snap.avatarCount) || Object.keys(snap.avatars || {}).length
  }
}

function writeSnapshotStore (uid, snapshots, ckProtected = false) {
  const dir = getUidDir(uid)
  fs.mkdirSync(dir, { recursive: true })
  const sorted = snapshots
    .map(toMetaEntry)
    .sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0))
  writeFileAtomic(getIndexAbsFile(uid), JSON.stringify({
    version: 2,
    uid: String(uid),
    ckProtected: Boolean(ckProtected),
    snapshots: sorted
  }))
  return sorted
}

function readSnapshotStore (uid) {
  const indexFile = getIndexAbsFile(uid)
  if (!fs.existsSync(indexFile)) {
    return {
      version: 2,
      uid: String(uid),
      ckProtected: false,
      snapshots: []
    }
  }
  try {
    const data = JSON.parse(fs.readFileSync(indexFile, 'utf8'))
    const snapshots = Array.isArray(data?.snapshots) ? data.snapshots.map(toMetaEntry) : []
    snapshots.sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0))
    return {
      version: 2,
      uid: String(uid),
      ckProtected: Boolean(data?.ckProtected),
      snapshots
    }
  } catch (err) {
    console.error(`读取快照索引失败: ${indexFile}`, err)
    return {
      version: 2,
      uid: String(uid),
      ckProtected: false,
      snapshots: []
    }
  }
}

function loadFullSnapshot (uid, snapMeta) {
  return {
    ...snapMeta,
    avatars: readSnapshotPayload(uid, snapMeta)
  }
}

function isSelfCkUid (e, uid) {
  const user = e.runtime?.user || e.user
  if (!user) {
    return false
  }
  let ckList = []
  if (typeof user.getCkUidList === 'function') {
    ckList = user.getCkUidList('gs') || []
  } else if (Array.isArray(user.ckUids)) {
    ckList = user.ckUids
  }
  return ckList.some(item => String(item?.uid ?? item) === String(uid))
}

async function hasAnyBoundCkForUid (e, uid) {
  const MysUser = e.runtime?.MysUser
  if (!MysUser) {
    return null
  }
  try {
    // 优先走 Yunzai 原生 O(1) 缓存按 UID 精确查询，避免全库 MysUser.forEach 扫描
    if (typeof MysUser.getByQueryUid === 'function') {
      const ckUser = await MysUser.getByQueryUid(uid, 'gs', true)
      return Boolean(ckUser?.ck && typeof ckUser.ownUid === 'function' && ckUser.ownUid(uid, 'gs'))
    }
    if (typeof MysUser.forEach === 'function') {
      let found = false
      await MysUser.forEach((mys) => {
        if (mys?.ck && typeof mys.ownUid === 'function' && mys.ownUid(uid, 'gs')) {
          found = true
          return false
        }
      })
      return found
    }
  } catch (err) {
    console.error('查询 UID 绑定 CK 状态失败:', err)
    return null
  }
  return null
}

async function ensureSnapshotPermission (e, uid, store, actionText = '操作') {
  const hasSelfCk = isSelfCkUid(e, uid)
  if (e.isMaster || hasSelfCk) {
    return { allowed: true, hasSelfCk }
  }

  // 已持久化的 CK 保护标记不会因原号主 CK 过期清理而被绕过
  if (store?.ckProtected) {
    e.reply(`UID ${uid} 已绑定米游社 CK，仅绑定该 UID 对应 CK 的账号可${actionText}快照`)
    return { allowed: false, hasSelfCk: false }
  }

  const dbHasCk = await hasAnyBoundCkForUid(e, uid)
  if (dbHasCk) {
    e.reply(`UID ${uid} 已绑定米游社 CK，仅绑定该 UID 对应 CK 的账号可${actionText}快照`)
    return { allowed: false, hasSelfCk: false }
  }

  return { allowed: true, hasSelfCk: false }
}

async function resolveSelfUid (e) {
  // 仅允许操作发送者自己绑定的UID
  if (e.at && !e.atBot && String(e.at) !== String(e.user_id)) {
    e.reply('配装快照仅支持操作自己账号')
    return false
  }

  e.isSr = false
  e.game = 'gs'

  let uid = ''
  try {
    if (e.runtime && !e.runtime.user && typeof e.runtime.initUser === 'function') {
      await e.runtime.initUser()
    }
    const user = e.runtime?.user || e.user
    if (user) {
      if (typeof user.getUid === 'function') {
        uid = user.getUid('gs') || ''
      } else if (user.uid) {
        uid = user.uid
      }
    }
    if (!uid && e.runtime?.uid) {
      uid = e.runtime.uid
    }
  } catch (err) {
    console.error('解析用户绑定 UID 失败:', err)
  }

  uid = String(uid || '').trim()
  if (!UID_REG.test(uid)) {
    e.reply(['请先绑定账号', new Button(e).bindUid()])
    return false
  }

  e.uid = uid
  return uid
}

function getLatestLocalPanelTime (player) {
  let latest = Number(player._profile) || 0
  const profiles = player.getProfiles()
  for (const profile of Object.values(profiles)) {
    const t = Number(profile._time) || 0
    if (t > latest) {
      latest = t
    }
  }
  return latest
}

function isAutoSnapshot (snap) {
  if (typeof snap?.isAuto === 'boolean') {
    return snap.isAuto
  }
  return Boolean(snap?.autoNamed)
}

function countSnapshotPools (snapshots) {
  let manualCount = 0
  let autoCount = 0
  for (const snap of snapshots) {
    if (isAutoSnapshot(snap)) autoCount++
    else manualCount++
  }
  return { manualCount, autoCount }
}

function buildListRenderData (uid, snapshots, currentPanelTime, extra = {}) {
  const { manualCount, autoCount } = countSnapshotPools(snapshots)
  const justSavedId = extra.justSavedId || ''
  return {
    save_id: uid,
    uid,
    maxManual: MAX_MANUAL_SNAPSHOTS,
    maxAuto: MAX_AUTO_SNAPSHOTS,
    manualCount,
    autoCount,
    count: snapshots.length,
    isCompactList: snapshots.length > COMPACT_LIST_THRESHOLD,
    currentPanelTimeText: formatTime(currentPanelTime),
    hasJustSaved: Boolean(justSavedId),
    saveStatusText: extra.saveStatusText || '',
    stalePanelWarning: Boolean(extra.stalePanelWarning),
    snapshots: snapshots.map((snap, idx) => {
      const auto = isAutoSnapshot(snap)
      return {
        index: idx + 1,
        isLatest: idx === 0,
        isJustSaved: Boolean(justSavedId && snap.id === justSavedId),
        name: snap.name,
        isAuto: auto,
        autoNamed: auto,
        createdAtText: formatTime(snap.createdAt),
        panelUpdatedAtText: formatTime(snap.panelUpdatedAt),
        avatarCount: Number(snap.avatarCount) || 0
      }
    })
  }
}

async function renderSnapshotListImage (e, uid, snapshots, currentPanelTime, extra = {}) {
  const img = await Common.render('character/artifact-snapshot-list', buildListRenderData(uid, snapshots, currentPanelTime, extra), {
    e,
    scale: 1.5,
    retType: 'base64'
  })
  return img
}

function splitTokens (text) {
  return String(text || '')
    .trim()
    .split(/[\s,，、/]+/)
    .map(s => s.trim())
    .filter(Boolean)
}

function findSnapshotBySelector (snapshots, selector) {
  const token = String(selector || '').trim()
  if (!token) {
    return null
  }
  const idxMatch = /^#?(\d+)$/.exec(token)
  if (idxMatch) {
    const idx = Number(idxMatch[1])
    if (idx >= 1 && idx <= snapshots.length) {
      return { snapshot: snapshots[idx - 1], index: idx }
    }
    return null
  }
  const foundIdx = snapshots.findIndex(s => s.name === token)
  if (foundIdx !== -1) {
    return { snapshot: snapshots[foundIdx], index: foundIdx + 1 }
  }
  return null
}

function resolveCharacterIds (token, availableIds) {
  const char = Character.get(token, 'gs')
  if (!char || char.isSr) {
    return []
  }
  const ids = new Set([String(char.id)])
  if (char.isTraveler) {
    ids.add('10000005')
    ids.add('10000007')
    ids.add('20000000')
  }
  const baseId = Character.getBaseId(char.id)
  const enhId = Character.getEnhancedId(char.id, 'gs')
  if (baseId) ids.add(String(baseId))
  if (enhId) ids.add(String(enhId))
  if (availableIds) {
    return Array.from(ids).filter(id => availableIds.has(id))
  }
  return Array.from(ids)
}

function parseDiffArgs (argText, snapshots) {
  const tokens = splitTokens(argText)
  let forceMode = ''
  let selected = null
  const filterCharIds = new Set()
  const filterCharNames = []
  const unknown = []

  // 先检查整段参数是否恰好命中某个带空格的快照名称（如 "12-23 19:10"）
  const trimmed = String(argText || '').trim()
  if (trimmed) {
    const exactFull = snapshots.findIndex(s => s.name === trimmed)
    if (exactFull !== -1) {
      return {
        selected: { snapshot: snapshots[exactFull], index: exactFull + 1 },
        forceMode: '',
        filterCharIds,
        filterCharNames,
        unknown
      }
    }
  }

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]

    if (['详细', '卡片'].includes(token)) {
      forceMode = 'detail'
      continue
    }
    if (['紧凑', '精简'].includes(token)) {
      forceMode = 'compact'
      continue
    }

    // 兼容按自动命名（如 "12-23 19:10" 被空格拆成两个 token）查找快照
    if (!selected && i + 1 < tokens.length) {
      const joined = `${token} ${tokens[i + 1]}`
      const joinedMatch = findSnapshotBySelector(snapshots, joined)
      if (joinedMatch) {
        selected = joinedMatch
        i++
        continue
      }
    }

    if (!selected) {
      const hit = findSnapshotBySelector(snapshots, token)
      if (hit) {
        selected = hit
        continue
      }
    }

    const charIds = resolveCharacterIds(token)
    if (charIds.length > 0) {
      const char = Character.get(token, 'gs')
      charIds.forEach(id => filterCharIds.add(id))
      if (char?.name && !filterCharNames.includes(char.name)) {
        filterCharNames.push(char.name)
      }
      continue
    }

    unknown.push(token)
  }

  return {
    selected,
    forceMode,
    filterCharIds,
    filterCharNames,
    unknown
  }
}

const ArtifactSnapshot = {
  /**
   * 在 #米游社更新面板 覆盖本地面板前捕获更新前状态（内存）
   * @param {object} player
   * @returns {object|null}
   */
  capturePreRefresh (player) {
    try {
      if (!isAutoSnapshotEnabled()) {
        return null
      }
      if (!player || !player.isGs || !player.uid || !player.hasProfile) {
        return null
      }
      const extracted = extractPlayerAvatars(player)
      if (!extracted || extracted.avatarCount === 0) {
        return null
      }
      return {
        uid: String(player.uid),
        capturedAt: Date.now(),
        ...extracted
      }
    } catch {
      return null
    }
  },

  /**
   * #米游社更新面板 成功后，若检测到配装确有变动且与最新快照不同，则将更新前状态自动存入自动快照池（上限 5 份，自动顶掉最早的版本）
   * @param {object} player
   * @param {object} preSnapshot
   * @returns {boolean}
   */
  async commitAutoSnapshot (player, preSnapshot) {
    try {
      if (!isAutoSnapshotEnabled()) {
        return false
      }
      if (!player || !player.isGs || !preSnapshot || preSnapshot.avatarCount === 0) {
        return false
      }
      const uid = String(preSnapshot.uid || player.uid || '')
      if (!UID_REG.test(uid)) {
        return false
      }

      const postState = extractPlayerAvatars(player)
      if (!postState || postState.avatarCount === 0) {
        return false
      }

      // 轻量纯指纹双向检测本次更新是否有真实武器或圣遗物变动（兼顾空槽位新穿装备，不跑评分/UI组装）
      const changeCount = countEquipmentChanges(preSnapshot.avatars, postState.avatars, { ignoreUpgrades: true })
      if (changeCount === 0) {
        return false
      }

      return await withUidWriteLock(uid, () => {
        const store = readSnapshotStore(uid)
        const snapshots = store.snapshots

        // 仅与最新一条自动快照双向去重（不再因与手动快照相同而跳过自动保底留存）
        const latestAutoMeta = snapshots.find(s => isAutoSnapshot(s))
        if (latestAutoMeta) {
          const latestAuto = loadFullSnapshot(uid, latestAutoMeta)
          if (countEquipmentChanges(latestAuto.avatars, preSnapshot.avatars, { ignoreUpgrades: false }) === 0) {
            return false
          }
        }

        const now = preSnapshot.capturedAt || Date.now()
        let snapName = formatAutoName(now)
        if (snapshots.some(s => s.name === snapName)) {
          snapName = moment(new Date(now)).format('MM-DD HH:mm:ss')
          let seq = 2
          const baseAutoName = snapName
          while (snapshots.some(s => s.name === snapName)) {
            snapName = `${baseAutoName}(${seq++})`
          }
        }

        const { autoCount } = countSnapshotPools(snapshots)
        if (autoCount >= MAX_AUTO_SNAPSHOTS) {
          let oldestAutoIdx = -1
          let oldestTime = Infinity
          snapshots.forEach((s, idx) => {
            if (isAutoSnapshot(s)) {
              const t = Number(s.createdAt) || 0
              if (t < oldestTime) {
                oldestTime = t
                oldestAutoIdx = idx
              }
            }
          })
          if (oldestAutoIdx !== -1) {
            const evicted = snapshots.splice(oldestAutoIdx, 1)[0]
            if (evicted?.id) {
              deleteSnapshotPayload(uid, evicted.id)
            }
          }
        }

        const newId = `${now}-${Math.random().toString(36).slice(2, 6)}`
        writeSnapshotPayload(uid, newId, preSnapshot.avatars)
        snapshots.unshift({
          id: newId,
          name: snapName,
          isAuto: true,
          autoNamed: true,
          createdAt: now,
          panelUpdatedAt: preSnapshot.panelUpdatedAt,
          avatarCount: preSnapshot.avatarCount
        })
        writeSnapshotStore(uid, snapshots, true)
        global.Bot?.logger?.mark?.(`【配装快照】UID:${uid} 已自动留存更新前快照「${snapName}」（检测到 ${changeCount} 处装备变动）`)
        return true
      })
    } catch (err) {
      global.logger?.error?.(`【配装快照】自动留存快照异常: ${err?.message || err}`)
      return false
    }
  },

  async save (e) {
    if (isSrMessage(e)) {
      return false
    }
    const enabled = checkSnapshotEnabled(e)
    if (enabled !== true) {
      return enabled === 'disabled'
    }
    const rawMsg = (e.original_msg || e.msg || '').trim()
    const match = SAVE_REG.exec(rawMsg)
    if (!match) {
      return false
    }

    const rawArg = (match[1] || '').trim()

    const uid = await resolveSelfUid(e)
    if (!uid) {
      return true
    }

    const player = Player.create(uid, 'gs')
    if (!player || !player.hasProfile) {
      e.reply([`本地暂无 UID ${uid} 的面板数据，请先发送 #米游社更新面板 或 #更新面板 获取后再保存快照`, new Button(e).profileList(uid)])
      return true
    }

    const extracted = extractPlayerAvatars(player)
    if (extracted.avatarCount === 0) {
      e.reply([`本地暂无 UID ${uid} 的有效角色面板数据，请先更新面板后再试`, new Button(e).profileList(uid)])
      return true
    }

    const now = Date.now()
    let snapName = rawArg.replace(/[\r\n]+/g, ' ').trim()
    let unnamed = false

    if (!snapName) {
      snapName = formatAutoName(now)
      unnamed = true
    } else {
      if (/^#?\d+$/.test(snapName)) {
        e.reply('快照名称不能为纯数字，请换一个名称，如：#保存快照 幽境危战前')
        return true
      }
      if (NAME_SEP_REG.test(snapName)) {
        e.reply('快照名称不能包含空格或分隔符（, 、 /），请换一个名称，如：#保存快照 幽境危战前')
        return true
      }
      if (RESERVED_NAMES.has(snapName)) {
        e.reply(`「${snapName}」为指令保留词，请换一个快照名称`)
        return true
      }
      if (snapName.length > MAX_NAME_LENGTH) {
        e.reply(`快照名称最多 ${MAX_NAME_LENGTH} 个字`)
        return true
      }
    }

    const initialStore = readSnapshotStore(uid)
    const perm = await ensureSnapshotPermission(e, uid, initialStore, '保存')
    if (!perm.allowed) {
      return true
    }

    // 写锁仅覆盖纯索引读-改-写临界区；权限校验与耗时的出图/回复均在锁外执行
    const writeRes = await withUidWriteLock(uid, () => {
      const store = readSnapshotStore(uid)
      const snapshots = store.snapshots
      let finalName = snapName

      // 未指定名称时按时间命名，同分钟碰撞自动附加秒数避免重名；仍归入手动快照池
      if (unnamed && snapshots.some(s => s.name === finalName)) {
        finalName = moment(new Date(now)).format('MM-DD HH:mm:ss')
        let seq = 2
        const baseName = finalName
        while (snapshots.some(s => s.name === finalName)) {
          finalName = `${baseName}(${seq++})`
        }
      }

      const finalExistingIdx = snapshots.findIndex(s => !isAutoSnapshot(s) && s.name === finalName)
      const isOverwrite = !unnamed && finalExistingIdx !== -1
      const { manualCount } = countSnapshotPools(snapshots)

      if (!unnamed && !isOverwrite && snapshots.some(s => isAutoSnapshot(s) && s.name === finalName)) {
        return { errorMsg: `名称「${finalName}」与已有自动快照重名` }
      }

      // 手动快照（含未指定名称）满上限时拦截并返回快照列表，提示用户删除旧手动快照
      if (!isOverwrite && manualCount >= MAX_MANUAL_SNAPSHOTS) {
        return { capReached: true, snapshots, manualCount }
      }

      const newId = `${now}-${Math.random().toString(36).slice(2, 6)}`
      const newSnap = {
        id: newId,
        name: finalName,
        isAuto: false,
        autoNamed: false,
        createdAt: now,
        panelUpdatedAt: extracted.panelUpdatedAt,
        avatarCount: extracted.avatarCount
      }

      writeSnapshotPayload(uid, newId, extracted.avatars)
      if (isOverwrite) {
        const oldSnap = snapshots.splice(finalExistingIdx, 1)[0]
        if (oldSnap?.id && oldSnap.id !== newId) {
          deleteSnapshotPayload(uid, oldSnap.id)
        }
      }
      snapshots.unshift(newSnap)
      const saved = writeSnapshotStore(uid, snapshots, store.ckProtected || perm.hasSelfCk)
      return {
        ok: true,
        saved,
        newId,
        snapName: finalName,
        isOverwrite,
        afterCounts: countSnapshotPools(saved)
      }
    })

    if (writeRes.errorMsg) {
      e.reply(writeRes.errorMsg)
      return true
    }

    if (writeRes.capReached) {
      const img = await renderSnapshotListImage(e, uid, writeRes.snapshots, extracted.panelUpdatedAt)
      const tip = `UID ${uid} 已保存 ${writeRes.manualCount}/${MAX_MANUAL_SNAPSHOTS} 份手动快照。\n请先发送 #删除快照 1 3 5... 清理后再保存。`
      if (img) {
        await e.reply([img, tip])
      } else {
        await e.reply(tip)
      }
      return true
    }

    const { saved, newId, snapName: savedName, isOverwrite, afterCounts } = writeRes
    const panelTimeText = formatTime(extracted.panelUpdatedAt)
    const stalePanelWarning = Boolean(extracted.panelUpdatedAt && (now - extracted.panelUpdatedAt > 3600 * 1000))
    const saveStatusText = `已${isOverwrite ? '覆盖更新' : '保存'}手动快照「#1 ${savedName}」`

    const img = await renderSnapshotListImage(e, uid, saved, extracted.panelUpdatedAt, {
      justSavedId: newId,
      saveStatusText,
      stalePanelWarning
    })
    if (img) {
      await e.reply(img)
      return true
    }

    const staleHint = stalePanelWarning
      ? '\n提示：当前本地面板更新时间较早，如刚调整过装备建议先 #米游社更新面板 再重新保存'
      : ''
    e.reply([
      `${saveStatusText}（手动 ${afterCounts.manualCount}/${MAX_MANUAL_SNAPSHOTS} · 自动 ${afterCounts.autoCount}/${MAX_AUTO_SNAPSHOTS}）`,
      `UID：${uid} ｜ 记录角色：${extracted.avatarCount} 名`,
      `当前面板最近更新：${panelTimeText}${staleHint}`,
      '后续更新面板后发送 #快照对比 即可生成还原清单'
    ].join('\n'))
    return true
  },

  async list (e) {
    if (isSrMessage(e)) {
      return false
    }
    const enabled = checkSnapshotEnabled(e)
    if (enabled !== true) {
      return enabled === 'disabled'
    }
    const uid = await resolveSelfUid(e)
    if (!uid) {
      return true
    }

    const store = readSnapshotStore(uid)
    const perm = await ensureSnapshotPermission(e, uid, store, '查看')
    if (!perm.allowed) {
      return true
    }
    if (store.snapshots.length === 0) {
      e.reply(`UID ${uid} 暂无已保存的配装快照。\n发送 #保存快照 [名称] 即可保存当前面板配装。`)
      return true
    }

    const player = Player.create(uid, 'gs')
    const currentPanelTime = player ? getLatestLocalPanelTime(player) : 0
    const img = await renderSnapshotListImage(e, uid, store.snapshots, currentPanelTime)
    if (!img) {
      const { manualCount, autoCount } = countSnapshotPools(store.snapshots)
      const lines = store.snapshots.map((s, i) => `#${i + 1} [${isAutoSnapshot(s) ? '自动' : '手动'}] ${s.name}（存盘 ${formatTime(s.createdAt)} / 面板 ${formatTime(s.panelUpdatedAt)} / ${s.avatarCount}角色）`)
      e.reply([`UID ${uid} 快照列表（手动 ${manualCount}/${MAX_MANUAL_SNAPSHOTS} · 自动 ${autoCount}/${MAX_AUTO_SNAPSHOTS}）：`, ...lines].join('\n'))
      return true
    }

    await e.reply(img)
    return true
  },

  async diff (e) {
    if (isSrMessage(e)) {
      return false
    }
    const enabled = checkSnapshotEnabled(e)
    if (enabled !== true) {
      return enabled === 'disabled'
    }
    const rawMsg = (e.original_msg || e.msg || '').trim()
    const match = DIFF_REG.exec(rawMsg)
    if (!match) {
      return false
    }
    return await ArtifactSnapshot.doDiff(e, match[1] || '')
  },

  async doDiff (e, argText = '') {
    const uid = await resolveSelfUid(e)
    if (!uid) {
      return true
    }

    const store = readSnapshotStore(uid)
    const perm = await ensureSnapshotPermission(e, uid, store, '对比')
    if (!perm.allowed) {
      return true
    }
    if (store.snapshots.length === 0) {
      e.reply(`UID ${uid} 暂无已保存的配装快照，请先发送 #保存快照 [名称] 保存基准配装。`)
      return true
    }

    const parsed = parseDiffArgs(argText, store.snapshots)
    if (parsed.unknown.length > 0) {
      e.reply(`未找到匹配的快照或角色：${parsed.unknown.join('、')}\n发送 #快照列表 查看已有快照，或使用 #快照对比 [编号/名称] [角色名]`)
      return true
    }

    const target = parsed.selected || { snapshot: store.snapshots[0], index: 1 }
    const snapshot = loadFullSnapshot(uid, target.snapshot)

    const player = Player.create(uid, 'gs')
    if (!player || !player.hasProfile) {
      e.reply([`本地暂无 UID ${uid} 的当前面板数据，请先发送 #米游社更新面板 或 #更新面板`, new Button(e).profileList(uid)])
      return true
    }

    const currentState = extractPlayerAvatars(player)
    const result = diffSnapshot(snapshot, currentState, {
      filterCharIds: parsed.filterCharIds,
      forceMode: parsed.forceMode
    })

    const snapTimeText = formatTime(snapshot.createdAt)
    const curPanelTimeText = formatTime(currentState.panelUpdatedAt)

    if (result.summary.totalChanges === 0) {
      const scopeText = parsed.filterCharNames.length > 0
        ? `（筛选角色：${parsed.filterCharNames.join('、')}）`
        : ''
      const emptyFillLine = result.emptyFilledHints.length > 0
        ? `\n另有原空槽位新穿装备（按需手动卸下）：${result.emptyFilledHints.join('、')}`
        : ''
      const refreshHint = result.summary.refreshedAfterSnap === 0
        ? '\n提示：快照保存后尚无角色面板变动，请先发送 #米游社更新面板 或 #更新面板 再对比。'
        : `\n快照后已刷新面板角色：${result.summary.refreshedAfterSnap}/${result.summary.totalSnapAvatars} 名`
      e.reply([
        `UID ${uid} 与快照「#${target.index} ${snapshot.name}」（${snapTimeText}）对比完成${scopeText}：未发现需还原的原有配装变动。${emptyFillLine}`,
        `当前本地面板最近更新：${curPanelTimeText}${refreshHint}`
      ].join('\n'))
      return true
    }

    const chunks = []
    for (let i = 0; i < result.chars.length; i += MAX_CHARS_PER_DIFF_IMAGE) {
      chunks.push(result.chars.slice(i, i + MAX_CHARS_PER_DIFF_IMAGE))
    }
    const totalPages = chunks.length
    const filterText = parsed.filterCharNames.length > 0 ? parsed.filterCharNames.join(' · ') : ''
    let sentCount = 0

    for (let pageIdx = 0; pageIdx < totalPages; pageIdx++) {
      const img = await Common.render('character/artifact-snapshot-diff', {
        save_id: totalPages > 1 ? `${uid}-${pageIdx + 1}` : uid,
        uid,
        snapshotIndex: target.index,
        snapshotName: snapshot.name,
        snapshotTimeText: snapTimeText,
        snapshotPanelTimeText: formatTime(snapshot.panelUpdatedAt),
        currentPanelTimeText: curPanelTimeText,
        filterText,
        detailLimit: DETAIL_MODE_ARTI_LIMIT,
        ...result,
        chars: chunks[pageIdx],
        pageIndex: pageIdx + 1,
        totalPages,
        showSummary: pageIdx === 0,
        showNotice: pageIdx === totalPages - 1
      }, { e, scale: 1.5, retType: 'base64' })

      if (img) {
        await e.reply(img)
        sentCount++
      }
    }

    if (sentCount === 0) {
      e.reply('图片生成失败，请稍后重试')
    }
    return true
  },

  async remove (e) {
    if (isSrMessage(e)) {
      return false
    }
    const enabled = checkSnapshotEnabled(e)
    if (enabled !== true) {
      return enabled === 'disabled'
    }
    const rawMsg = (e.original_msg || e.msg || '').trim()
    const match = DEL_REG.exec(rawMsg)
    if (!match) {
      return false
    }
    return await ArtifactSnapshot.doRemove(e, Boolean(match[1]), match[2] || '')
  },

  async doRemove (e, isAllCmd = false, argText = '') {
    const uid = await resolveSelfUid(e)
    if (!uid) {
      return true
    }

    const initialStore = readSnapshotStore(uid)
    const perm = await ensureSnapshotPermission(e, uid, initialStore, '删除')
    if (!perm.allowed) {
      return true
    }

    const delRes = await withUidWriteLock(uid, () => {
      const store = readSnapshotStore(uid)
      const snapshots = store.snapshots
      if (snapshots.length === 0) {
        return { replyMsg: `UID ${uid} 当前没有已保存的配装快照。` }
      }

      const tokens = splitTokens(argText)

      // 清空全部快照需要二次确认
      if (isAllCmd || (tokens.length > 0 && tokens[0] === '全部')) {
        const confirmed = tokens.includes('确认')
        if (!confirmed) {
          return { replyMsg: `确认要清空 UID ${uid} 的全部 ${snapshots.length} 份配装快照吗？\n请发送 #删除全部快照 确认 以执行清空。` }
        }
        clearAllSnapshotPayloads(uid)
        writeSnapshotStore(uid, [], store.ckProtected || perm.hasSelfCk)
        return { replyMsg: `已清空 UID ${uid} 的全部 ${snapshots.length} 份配装快照。` }
      }

      if (tokens.length === 0) {
        return { replyMsg: '请指定要删除的快照编号或名称（支持空格分隔批量删除），例如：\n#删除快照 1 2 3\n发送 #快照列表 可查看全部编号。' }
      }

      const removeIdxSet = new Set()
      const notFound = []

      // 先检查整段参数是否恰好是带空格的快照名（如 "12-23 19:10"）
      const trimmed = String(argText || '').trim()
      const exactFullIdx = snapshots.findIndex(s => s.name === trimmed)
      if (exactFullIdx !== -1) {
        removeIdxSet.add(exactFullIdx)
      } else {
        for (let i = 0; i < tokens.length; i++) {
          const token = tokens[i]
          if (i + 1 < tokens.length) {
            const joined = `${token} ${tokens[i + 1]}`
            const hitJoined = findSnapshotBySelector(snapshots, joined)
            if (hitJoined) {
              removeIdxSet.add(hitJoined.index - 1)
              i++
              continue
            }
          }
          const hit = findSnapshotBySelector(snapshots, token)
          if (hit) {
            removeIdxSet.add(hit.index - 1)
          } else {
            notFound.push(token)
          }
        }
      }

      if (removeIdxSet.size === 0) {
        return { replyMsg: `未找到指定的快照：${notFound.join('、')}\n发送 #快照列表 可查看当前编号与名称。` }
      }

      const removedLabels = []
      const remaining = []
      snapshots.forEach((snap, idx) => {
        if (removeIdxSet.has(idx)) {
          removedLabels.push(`#${idx + 1} ${snap.name}`)
          if (snap?.id) {
            deleteSnapshotPayload(uid, snap.id)
          }
        } else {
          remaining.push(snap)
        }
      })

      writeSnapshotStore(uid, remaining, store.ckProtected || perm.hasSelfCk)
      const afterCounts = countSnapshotPools(remaining)

      const lines = [
        `已删除 ${removedLabels.length} 份快照：${removedLabels.join('、')}`,
        `UID ${uid} 当前剩余：手动 ${afterCounts.manualCount}/${MAX_MANUAL_SNAPSHOTS} 份 · 自动 ${afterCounts.autoCount}/${MAX_AUTO_SNAPSHOTS} 份`
      ]
      if (notFound.length > 0) {
        lines.push(`未匹配项（已忽略）：${notFound.join('、')}`)
      }
      return { replyMsg: lines.join('\n') }
    })

    if (delRes?.replyMsg) {
      e.reply(delRes.replyMsg)
    }
    return true
  },

  async panel (e) {
    if (isSrMessage(e)) {
      return false
    }
    const enabled = checkSnapshotEnabled(e)
    if (enabled !== true) {
      return enabled === 'disabled'
    }
    return await renderSnapshotPanel(e, {
      isSrMessage,
      resolveSelfUid,
      readSnapshotStore,
      loadFullSnapshot,
      ensureSnapshotPermission,
      findSnapshotBySelector,
      resolveCharacterIds,
      splitTokens,
      formatTime
    })
  }
}

export default ArtifactSnapshot
