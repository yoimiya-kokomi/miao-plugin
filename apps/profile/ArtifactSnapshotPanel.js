import lodash from 'lodash'
import { Format } from '#miao'
import { Avatar, Character, Player } from '#miao.models'
import { isGhostEmptyArtifact } from './ArtifactSnapshotDiff.js'
import ProfileDetail from './ProfileDetail.js'
import { profileArtis } from './ProfileArtis.js'

const PANEL_REG = /^#(?:原神)?(?:配装|装备)?快照(面板|伤害|圣遗物)(?:\s*([\s\S]+))?$/
const CURRENT_ALIASES = new Set(['当前', '最新', '现在', '现面板'])
const MAX_BATCH_PANELS = 5

const ATTR_DIFF_META = [
  { key: 'hp', title: '生命', isPct: false },
  { key: 'atk', title: '攻击', isPct: false },
  { key: 'def', title: '防御', isPct: false },
  { key: 'mastery', title: '精通', isPct: false },
  { key: 'cpct', title: '暴击', isPct: true },
  { key: 'cdmg', title: '爆伤', isPct: true },
  { key: 'recharge', title: '充能', isPct: true },
  { key: 'dmg', title: '伤害加成', isPct: true }
]

function parseFormattedNumber (val) {
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : NaN
  }
  if (val == null) {
    return NaN
  }
  const str = String(val).replace(/,/g, '').trim()
  if (!str || str === 'NaN') {
    return NaN
  }
  const num = Number(str)
  return Number.isFinite(num) ? num : NaN
}

function buildPctDiff (curVal, baseVal) {
  const cur = parseFormattedNumber(curVal)
  const base = parseFormattedNumber(baseVal)
  if (!Number.isFinite(cur) || !Number.isFinite(base) || base <= 0) {
    return null
  }
  const pct = ((cur - base) / base) * 100
  if (Math.abs(pct) < 0.05) {
    return null
  }
  return {
    cls: pct > 0 ? 'up' : 'down',
    baseText: Format.comma(base, 0),
    arrow: pct > 0 ? '↑' : '↓',
    valText: `${Math.abs(pct).toFixed(1)}%`,
    text: `${pct > 0 ? '↑' : '↓'}${Math.abs(pct).toFixed(1)}%`,
    pct
  }
}

function buildAttrDiffMap (profile, compareProfile) {
  if (!profile?.attr || !compareProfile?.attr) {
    return { map: null, hasDiff: false }
  }
  const a = profile.attr
  const b = compareProfile.attr
  const map = {}
  let hasDiff = false
  for (const meta of ATTR_DIFF_META) {
    let keyA = meta.key
    let keyB = meta.key
    if (meta.key === 'dmg') {
      if ((Number(a.phy) || 0) > (Number(a.dmg) || 0)) keyA = 'phy'
      if ((Number(b.phy) || 0) > (Number(b.dmg) || 0)) keyB = 'phy'
    }
    const va = Number(a[keyA]) || 0
    const vb = Number(b[keyB]) || 0
    const baseText = meta.isPct
      ? Format.pct(vb)
      : Format.comma(vb, meta.key === 'hp' ? 0 : 1)
    // 物理加成与元素加成切换时不做跨类型相减
    if (meta.key === 'dmg' && keyA !== keyB) {
      map[meta.key] = {
        baseText,
        diffText: '—',
        cls: 'same'
      }
      continue
    }
    const delta = va - vb
    const threshold = meta.isPct ? 0.05 : (meta.key === 'hp' ? 1 : 0.05)
    if (Math.abs(delta) < threshold) {
      map[meta.key] = {
        baseText,
        diffText: '—',
        cls: 'same'
      }
      continue
    }
    hasDiff = true
    const sign = delta > 0 ? '+' : '-'
    const absText = meta.isPct
      ? `${Math.abs(delta).toFixed(1)}%`
      : Format.comma(Math.abs(delta), meta.key === 'hp' ? 0 : 1)
    map[meta.key] = {
      baseText,
      diffText: `${sign}${absText}`,
      cls: delta > 0 ? 'up' : 'down'
    }
  }
  return { map: hasDiff ? map : null, hasDiff }
}

function buildDmgLookup (retList) {
  const map = new Map()
  const counts = new Map()
  for (const ds of retList || []) {
    if (!ds || ds.type === 'text' || !ds.title) {
      continue
    }
    const idx = counts.get(ds.title) || 0
    counts.set(ds.title, idx + 1)
    map.set(`${ds.title}#${idx}`, {
      dmg: parseFormattedNumber(ds.dmg),
      avg: parseFormattedNumber(ds.avg)
    })
  }
  return map
}

/**
 * 为 ProfileDetail.render 的渲染数据附加快照对比涨跌信息（仅在快照面板对比时调用）
 */
export async function attachSnapshotCompareData ({
  profile,
  compareProfile,
  enemyLv,
  mode,
  params,
  artisDetail,
  dmgCalc,
  noticeTitle,
  noticeDesc,
  baseLabel
}) {
  let hasAnyDiff = false
  let attrDiffMap = null

  if (compareProfile && compareProfile.isProfile) {
    const attrDiffRes = buildAttrDiffMap(profile, compareProfile)
    if (attrDiffRes.hasDiff) {
      hasAnyDiff = true
      attrDiffMap = attrDiffRes.map
    }

    // 圣遗物总分差值
    try {
      const cmpArtisDetail = compareProfile.getArtisMark()
      const curMark = Number(artisDetail?._mark ?? artisDetail?.mark)
      const cmpMark = Number(cmpArtisDetail?._mark ?? cmpArtisDetail?.mark)
      if (Number.isFinite(curMark) && Number.isFinite(cmpMark)) {
        const diff = curMark - cmpMark
        if (Math.abs(diff) >= 0.05) {
          hasAnyDiff = true
          artisDetail.markDiff = {
            cls: diff > 0 ? 'up' : 'down',
            text: `${diff > 0 ? '+' : '-'}${Math.abs(diff).toFixed(1)}`
          }
        }
      }
    } catch {
      // 评分对比异常时降级不显示评分差值
    }

    // 伤害表格逐项百分比涨跌
    if (dmgCalc?.dmgData?.length > 0) {
      try {
        const cmpDmgCalc = await compareProfile.calcDmg({
          enemyLv,
          mode: mode === 'dmg' ? 'dmg' : 'profile',
          ...(params || {})
        })
        const cmpMap = buildDmgLookup(cmpDmgCalc?.ret)
        const seenCounts = new Map()
        for (const ds of dmgCalc.dmgData) {
          if (!ds || ds.type === 'text' || !ds.title) {
            continue
          }
          const idx = seenCounts.get(ds.title) || 0
          seenCounts.set(ds.title, idx + 1)
          const cmpRow = cmpMap.get(`${ds.title}#${idx}`)
          if (!cmpRow) {
            continue
          }
          const isSingleVal = !ds.dmg || ds.dmg === 'NaN'
          if (!isSingleVal) {
            const dDiff = buildPctDiff(ds._rawDmg ?? ds.dmg, cmpRow.dmg)
            if (dDiff) {
              ds.dmgDiff = dDiff
              hasAnyDiff = true
            }
          }
          const aDiff = buildPctDiff(ds._rawAvg ?? ds.avg, cmpRow.avg)
          if (aDiff) {
            ds.avgDiff = aDiff
            hasAnyDiff = true
          }
        }
      } catch {
        // 伤害对比计算异常时降级仅展示原伤害数值
      }
    }
  }

  return {
    title: noticeTitle,
    desc: noticeDesc,
    baseTitle: compareProfile && baseLabel ? (hasAnyDiff ? '对比基准：' : '') : '',
    baseDesc: compareProfile && baseLabel ? (hasAnyDiff ? baseLabel : `与${baseLabel}无差异`) : '',
    attrDiffMap
  }
}

export function parsePanelArgs (argText, snapshots, helpers) {
  const { splitTokens, findSnapshotBySelector } = helpers
  const tokens = splitTokens(argText)
  const selectors = []
  let targetChar = null
  const unknown = []

  const hasAnotherCharToken = (fromIdx) => {
    for (let j = fromIdx + 1; j < tokens.length; j++) {
      const c = Character.get(tokens[j], 'gs')
      if (c && !c.isSr) return true
    }
    return false
  }

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]

    // 1. 优先识别纯数字编号（如 1、#2）
    if (/^#?\d+$/.test(token)) {
      const hit = findSnapshotBySelector(snapshots, token)
      if (hit) {
        selectors.push({ isCurrent: false, ...hit })
      } else {
        unknown.push(token)
      }
      continue
    }

    // 2. 兼容带空格的时间命名快照（如 "12-25 00:02"）
    if (i + 1 < tokens.length) {
      const joined = `${token} ${tokens[i + 1]}`
      const joinedHit = findSnapshotBySelector(snapshots, joined)
      if (joinedHit) {
        selectors.push({ isCurrent: false, ...joinedHit })
        i++
        continue
      }
    }

    // 3. 识别「当前」关键词（用于与某份快照互比）
    if (CURRENT_ALIASES.has(token)) {
      const snapHit = findSnapshotBySelector(snapshots, token)
      if (snapHit) {
        selectors.push({ isCurrent: false, ...snapHit })
      } else {
        selectors.push({ isCurrent: true, label: '当前面板' })
      }
      continue
    }

    // 4. 精确匹配快照名 vs 角色名（若重名，优先保证能解析出一个角色名）
    const snapHit = findSnapshotBySelector(snapshots, token)
    const charHit = Character.get(token, 'gs')
    const validChar = charHit && !charHit.isSr ? charHit : null

    if (snapHit && (!validChar || targetChar || hasAnotherCharToken(i))) {
      selectors.push({ isCurrent: false, ...snapHit })
      continue
    }

    if (validChar && !targetChar) {
      targetChar = validChar
      continue
    }

    if (snapHit) {
      selectors.push({ isCurrent: false, ...snapHit })
      continue
    }

    unknown.push(token)
  }

  return {
    selectors,
    targetChar,
    unknown
  }
}

function buildAvatarFromRaw (uid, rawAv, snapMeta, player, char) {
  if (!rawAv) {
    return null
  }
  const curAvatar = player?.getAvatar?.(rawAv.id) || player?.getAvatar?.(char.id)
  // 过滤脱空残留的幽灵圣遗物
  const cleanArtis = {}
  if (rawAv.artis && typeof rawAv.artis === 'object') {
    for (const [slot, slotData] of Object.entries(rawAv.artis)) {
      if (slotData && !isGhostEmptyArtifact(slotData)) {
        cleanArtis[slot] = slotData
      }
    }
  }
  const avatarData = {
    ...rawAv,
    artis: cleanArtis,
    promote: rawAv.promote ?? curAvatar?.promote ?? 0,
    fetter: rawAv.fetter ?? curAvatar?.fetter ?? 0,
    talent: rawAv.talent || curAvatar?.originalTalent || { a: 1, e: 1, q: 1 },
    _source: rawAv.source || 'share',
    _time: rawAv.time || snapMeta?.panelUpdatedAt || snapMeta?.createdAt || Date.now()
  }
  const avatar = Avatar.create(avatarData, 'gs')
  if (!avatar || !avatar.isProfile) {
    return null
  }
  avatar.uid = uid
  return avatar
}

function resolveSelectorTarget (uid, selector, char, player, helpers) {
  const { loadFullSnapshot, resolveCharacterIds } = helpers

  if (selector.isCurrent) {
    const candidateIds = resolveCharacterIds(char.name)
    let curAvatar = null
    for (const cid of candidateIds) {
      const av = player?.getAvatar?.(cid)
      if (av && av.isProfile) {
        curAvatar = av
        break
      }
    }
    if (!curAvatar) {
      return { error: `本地当前面板中未找到 ${char.name} 的面板数据，请先更新面板。` }
    }
    curAvatar.uid = uid
    return {
      avatar: curAvatar,
      shortLabel: '当前面板',
      desc: '当前面板',
      titlePrefix: '所用面板：',
      isCurrent: true
    }
  }

  const fullSnap = loadFullSnapshot(uid, selector.snapshot)
  const availableIds = new Set(Object.keys(fullSnap.avatars || {}))
  const matchedIds = resolveCharacterIds(char.name, availableIds)
  const rawAv = matchedIds.length > 0 ? fullSnap.avatars[matchedIds[0]] : null
  if (!rawAv) {
    return { error: `快照「#${selector.index} ${selector.snapshot.name}」中未记录 ${char.name} 的面板数据。` }
  }
  const avatar = buildAvatarFromRaw(uid, rawAv, selector.snapshot, player, char)
  if (!avatar) {
    return { error: `快照「#${selector.index} ${selector.snapshot.name}」中的 ${char.name} 数据不完整，无法生成面板。` }
  }
  return {
    avatar,
    shortLabel: `#${selector.index} ${selector.snapshot.name}`,
    desc: `#${selector.index} ${selector.snapshot.name}`,
    titlePrefix: '所用快照：',
    isCurrent: false
  }
}

export async function renderSnapshotPanel (e, helpers) {
  const {
    isSrMessage,
    resolveSelfUid,
    readSnapshotStore,
    ensureSnapshotPermission,
    resolveCharacterIds
  } = helpers

  if (isSrMessage(e)) {
    return false
  }
  const rawMsg = (e.original_msg || e.msg || '').trim()
  const match = PANEL_REG.exec(rawMsg)
  if (!match) {
    return false
  }

  const modeKey = match[1]
  const argText = (match[2] || '').trim()
  const mode = modeKey === '伤害' ? 'dmg' : (modeKey === '圣遗物' ? 'artis' : 'profile')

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
    e.reply(`UID ${uid} 暂无已保存的配装快照，请先发送 #保存快照 [名称] 保存基准配装。`)
    return true
  }

  const parsed = parsePanelArgs(argText, store.snapshots, helpers)
  if (!parsed.targetChar) {
    const lines = mode === 'profile'
      ? [
          '请指定要查看的角色名，例如：',
          '• #快照面板 1 雷神（查看 #1 快照的雷神面板，并标注相对当前面板的涨跌）',
          '• #快照面板 1 2 雷神（对比两份快照面板，两张图互标涨跌）',
          '• #快照面板 1 2 3 雷神（查看多份快照面板，均以当前面板为对比基准）'
        ]
      : [
          '请指定要查看的角色名，例如：',
          `• #快照${modeKey} 1 雷神（查看 #1 快照中的雷神${modeKey}详情）`,
          `• #快照${modeKey} 1 2 雷神（依次查看多份快照中的雷神${modeKey}详情）`
        ]
    e.reply(lines.join('\n'))
    return true
  }

  if (parsed.unknown.length > 0) {
    e.reply(`未找到匹配的快照或角色：${parsed.unknown.join('、')}\n发送 #快照列表 查看已有快照编号与名称。`)
    return true
  }

  const char = parsed.targetChar
  if (char.isCustom) {
    e.reply(`暂不支持自定义角色 ${char.name} 的快照面板查看`)
    return true
  }

  const rawSelectors = parsed.selectors.length > 0
    ? parsed.selectors
    : [{ isCurrent: false, snapshot: store.snapshots[0], index: 1 }]

  // 按顺序去重
  const seenKeys = new Set()
  const selectors = []
  for (const sel of rawSelectors) {
    const key = sel.isCurrent ? '__current__' : `snap:${sel.snapshot?.id}`
    if (!seenKeys.has(key)) {
      seenKeys.add(key)
      selectors.push(sel)
    }
  }

  if (rawSelectors.length === 2 && selectors.length < 2) {
    e.reply('请指定两份不同的快照（或一份快照与「当前」）进行对比。')
    return true
  }

  if (selectors.length > MAX_BATCH_PANELS) {
    e.reply(`单次最多同时查看 ${MAX_BATCH_PANELS} 份快照${modeKey}，请分次查看。`)
    return true
  }

  const player = Player.create(uid, 'gs')
  const resolved = []
  for (const sel of selectors) {
    const item = resolveSelectorTarget(uid, sel, char, player, helpers)
    if (item.error) {
      e.reply(item.error)
      return true
    }
    resolved.push(item)
  }

  // 组装待渲染列表：
  // - 仅 #快照面板 做跨面板涨跌对比（2份互标，1份或3份+以当前面板为基准）
  // - #快照伤害 与 #快照圣遗物 仅做纯查看，不做跨面板对比
  const enableCompare = mode === 'profile'
  const renderJobs = []
  if (enableCompare && resolved.length === 2) {
    const [t1, t2] = resolved
    renderJobs.push({
      target: t1,
      compareAvatar: t2.avatar,
      baseLabel: t2.shortLabel,
      noticeTitle: t1.titlePrefix,
      noticeDesc: t1.desc
    })
    renderJobs.push({
      target: t2,
      compareAvatar: t1.avatar,
      baseLabel: t1.shortLabel,
      noticeTitle: t2.titlePrefix,
      noticeDesc: t2.desc
    })
  } else {
    let curAvatar = null
    if (enableCompare && player) {
      const candidateIds = resolveCharacterIds(char.name)
      for (const cid of candidateIds) {
        const av = player.getAvatar(cid)
        if (av && av.isProfile) {
          curAvatar = av
          break
        }
      }
    }
    for (const target of resolved) {
      const cmp = (enableCompare && !target.isCurrent) ? curAvatar : null
      renderJobs.push({
        target,
        compareAvatar: cmp,
        baseLabel: cmp ? '当前面板' : '',
        noticeTitle: target.titlePrefix,
        noticeDesc: target.desc
      })
    }
  }

  // 备份并在渲染后还原 e 上的临时属性，防止污染后续事件处理
  const prevState = {
    uid: e.uid,
    avatar: e.avatar,
    game: e.game,
    isSr: e.isSr,
    _profile: e._profile,
    _profileMsg: e._profileMsg,
    _snapshotCompare: e._snapshotCompare,
    _snapshotNotice: e._snapshotNotice
  }

  try {
    for (const job of renderJobs) {
      e.uid = uid
      e.avatar = job.target.avatar.id
      e.game = 'gs'
      e.isSr = false
      e._profile = job.target.avatar
      e._profileMsg = `${job.noticeTitle}${job.noticeDesc}`

      if (mode === 'artis') {
        e._snapshotCompare = null
        e._snapshotNotice = {
          title: job.noticeTitle,
          desc: job.noticeDesc
        }
        await profileArtis(e)
      } else {
        e._snapshotNotice = null
        e._snapshotCompare = {
          apply: async ({ profile, enemyLv, mode: renderMode, params, artisDetail, dmgCalc }) =>
            await attachSnapshotCompareData({
              profile,
              compareProfile: job.compareAvatar,
              enemyLv,
              mode: renderMode,
              params,
              artisDetail,
              dmgCalc,
              noticeTitle: job.noticeTitle,
              noticeDesc: job.noticeDesc,
              baseLabel: job.baseLabel
            })
        }
        await ProfileDetail.render(e, job.target.avatar.char || char, mode, { dmgIdx: 0, idxIsInput: false })
      }
    }
  } finally {
    lodash.assign(e, prevState)
  }

  return true
}
