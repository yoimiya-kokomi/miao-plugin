import lodash from 'lodash'
import { Meta } from '#miao'
import { Artifact, ArtifactSet, Avatar, Character, Weapon } from '#miao.models'
import ArtisAttr from '../../models/artis/ArtisAttr.js'

export const SLOT_NAMES = {
  1: '生之花',
  2: '死之羽',
  3: '时之沙',
  4: '空之杯',
  5: '理之冠'
}

export const SLOT_SHORT_NAMES = {
  1: '花',
  2: '羽',
  3: '沙',
  4: '杯',
  5: '头'
}

const COMPACT_ATTR_TITLES = {
  hpPlus: '小生命',
  hp: '生命',
  atkPlus: '小攻击',
  atk: '攻击',
  defPlus: '小防御',
  def: '防御',
  cpct: '暴击',
  cdmg: '暴伤',
  mastery: '精通',
  recharge: '充能',
  heal: '治疗',
  phy: '物伤',
  pyro: '火伤',
  hydro: '水伤',
  cryo: '冰伤',
  electro: '雷伤',
  anemo: '风伤',
  geo: '岩伤',
  dendro: '草伤'
}

const DETAIL_ATTR_TITLES = {
  hpPlus: '小生命',
  hp: '大生命',
  atkPlus: '小攻击',
  atk: '大攻击',
  defPlus: '小防御',
  def: '大防御',
  cpct: '暴击率',
  cdmg: '暴击伤害',
  mastery: '元素精通',
  recharge: '充能效率',
  heal: '治疗加成',
  phy: '物伤加成',
  pyro: '火伤加成',
  hydro: '水伤加成',
  cryo: '冰伤加成',
  electro: '雷伤加成',
  anemo: '风伤加成',
  geo: '岩伤加成',
  dendro: '草伤加成'
}

const MAIN_SHORT_TITLES = {
  hpPlus: '生命',
  hp: '生命',
  atkPlus: '攻击',
  atk: '攻击',
  defPlus: '防御',
  def: '防御',
  cpct: '暴击',
  cdmg: '爆伤',
  mastery: '精通',
  recharge: '充能',
  heal: '治疗',
  phy: '物伤',
  pyro: '火伤',
  hydro: '水伤',
  cryo: '冰伤',
  electro: '雷伤',
  anemo: '风伤',
  geo: '岩伤',
  dendro: '草伤'
}

const WEAPON_TYPE_NAMES = {
  sword: '单手剑',
  claymore: '双手剑',
  polearm: '长柄武器',
  bow: '弓',
  catalyst: '法器'
}

const WEAPON_BONUS_TITLES = {
  atkPct: '大攻击',
  hpPct: '大生命',
  defPct: '大防御',
  cpct: '暴击率',
  cdmg: '暴击伤害',
  recharge: '充能效率',
  mastery: '元素精通',
  phy: '物伤加成'
}

export const DETAIL_MODE_ARTI_LIMIT = 10
export const DETAIL_MODE_TOTAL_LIMIT = 12
export const DETAIL_MODE_CHAR_LIMIT = 6
export const FORCE_DETAIL_MAX_ARTIS = 30
export const FORCE_DETAIL_MAX_CHARS = 15

function cleanResPath (p = '') {
  return String(p || '').replace(/^\/+/, '')
}

function getArtiAttrMap () {
  return Meta.getMeta('gs', 'arti')?.attrMap || {}
}

function isPctAttr (key) {
  const attrMap = getArtiAttrMap()
  if (attrMap[key]?.format) {
    return attrMap[key].format === 'pct'
  }
  return !['hpPlus', 'atkPlus', 'defPlus', 'mastery'].includes(key)
}

function formatAttrVal (key, value) {
  const num = Number(value) || 0
  if (isPctAttr(key)) {
    return `${num.toFixed(1)}%`
  }
  return `${Math.round(num)}`
}

function getDetailAttrTitle (key, keyTitleMap) {
  return DETAIL_ATTR_TITLES[key] || keyTitleMap[key] || key
}

function getCompactAttrTitle (key, keyTitleMap) {
  return COMPACT_ATTR_TITLES[key] || keyTitleMap[key] || key
}

function getMainShortTitle (key, keyTitleMap) {
  return MAIN_SHORT_TITLES[key] || keyTitleMap[key] || key
}

export function normalizeWeapon (raw) {
  if (!raw || !raw.name) {
    return null
  }
  const w = Weapon.get(raw.name, 'gs')
  const name = w?.name || raw.name
  const level = Number(raw.level) || 1
  const promote = Number(raw.promote) || 0
  const affix = Number(raw.affix) || 1
  const star = Number(w?.star || raw.star) || 4
  const type = w?.type || ''
  let atkBase = ''
  let bonusTitle = ''
  let bonusVal = ''
  try {
    const wAttr = w?.calcAttr?.(level, promote)
    if (wAttr?.atkBase) {
      atkBase = String(Math.round(wAttr.atkBase))
    }
    if (wAttr?.attr?.key && wAttr.attr.value != null) {
      const bk = wAttr.attr.key
      bonusTitle = WEAPON_BONUS_TITLES[bk] || bk
      bonusVal = bk === 'mastery'
        ? String(Math.round(wAttr.attr.value))
        : `${Number(wAttr.attr.value).toFixed(1)}%`
    }
  } catch {
    // 忽略武器数值计算异常，降级仅显示名称与等级
  }
  return {
    name,
    abbr: w?.abbr || name,
    level,
    promote,
    affix,
    affixClass: affix > 4 ? affix + 1 : affix,
    star,
    type,
    typeName: WEAPON_TYPE_NAMES[type] || '',
    atkBase,
    bonusTitle,
    bonusVal,
    img: cleanResPath(w?.img || ''),
    // 不纳入 promote，避免突破边界等级（20/40/50/60/70/80）跨源或重算导致的伪变动
    fp: `${name}|${level}|${affix}`
  }
}

/**
 * 当槽位在游戏内被脱空时，miao-plugin 会把 level 置为 0，却保留原先的高强化 attrIds（词条总次数超过该星级+等级的物理上限）。
 * 例如五星 +0 圣遗物最多只有 4 条初始词条，出现 5~9 条 attrIds 必然是已脱空的残留数据。
 */
export function isGhostEmptyArtifact (raw) {
  if (!raw || !Array.isArray(raw.attrIds)) {
    return false
  }
  const star = Number(raw.star) || 5
  const level = Number(raw.level) || 0
  const maxRolls = Math.max(1, star - 1) + Math.floor(level / 4)
  return raw.attrIds.length > maxRolls
}

/**
 * 过滤掉原始圣遗物表中的幽灵空槽残留数据，供构造临时 Avatar 评分或历史面板渲染复用
 */
export function filterCleanArtis (rawArtis) {
  const clean = {}
  if (rawArtis && typeof rawArtis === 'object') {
    for (const [slot, slotData] of Object.entries(rawArtis)) {
      if (slotData && !isGhostEmptyArtifact(slotData)) {
        clean[slot] = slotData
      }
    }
  }
  return clean
}

export function normalizeArtifact (slot, raw, keyTitleMap = null) {
  if (!raw || !raw.name || !raw.mainId || !Array.isArray(raw.attrIds)) {
    return null
  }
  if (isGhostEmptyArtifact(raw)) {
    return null
  }
  const slotIdx = Number(slot)
  const titles = keyTitleMap || Artifact.getArtisKeyTitle('gs')
  const artiObj = Artifact.get(raw.name, 'gs')
  const name = artiObj?.name || raw.name
  const setName = artiObj?.setName || Artifact.getSetNameByArti(name) || ''
  const artiSet = setName ? ArtifactSet.get(setName, 'gs') : null
  const setAbbr = artiSet?.abbr || setName || name
  const star = Number(raw.star) || 5
  const level = Number(raw.level) || 0

  const parsed = ArtisAttr.getData({
    mainId: raw.mainId,
    attrIds: raw.attrIds,
    level,
    star
  }, slotIdx, 'gs')

  const mainKey = parsed?.main?.key || ''
  if (!mainKey) {
    return null
  }

  const mainVal = Number(parsed.main.value) || 0
  const main = {
    key: mainKey,
    value: mainVal,
    title: getDetailAttrTitle(mainKey, titles),
    shortTitle: getMainShortTitle(mainKey, titles),
    valText: formatAttrVal(mainKey, mainVal)
  }

  const rawAttrs = (parsed?.attrs || []).filter(a => a && a.key)
  const attrs = rawAttrs.map(a => {
    const val = Number(a.value) || 0
    const upNum = Number(a.upNum) || 1
    return {
      key: a.key,
      value: val,
      upNum,
      title: getDetailAttrTitle(a.key, titles),
      shortTitle: getCompactAttrTitle(a.key, titles),
      valText: formatAttrVal(a.key, val)
    }
  })

  // 规范指纹：跨 Enka / Mgg / 米游社通用（不依赖原始 attrIds 顺序与反推档位）
  const sortedAttrs = [...attrs].sort((a, b) => a.key.localeCompare(b.key))
  const attrSig = sortedAttrs.map(a => `${a.key}:${a.upNum}:${a.valText}`).join(',')
  const fp = `${slotIdx}|${name}|${star}|${level}|${mainKey}|${attrSig}`

  const compactAttrsLines = []
  const compact4Lines = []
  if (attrs.length > 0) {
    compactAttrsLines.push(attrs.slice(0, 2).map(a => `${a.shortTitle}${a.valText}`).join(' · '))
    compact4Lines.push(attrs.slice(0, 2).map(a => `${a.shortTitle}${a.valText}`).join('·'))
  }
  if (attrs.length > 2) {
    compactAttrsLines.push(attrs.slice(2, 4).map(a => `${a.shortTitle}${a.valText}`).join(' · '))
    compact4Lines.push(attrs.slice(2, 4).map(a => `${a.shortTitle}${a.valText}`).join('·'))
  }
  const shortDesc = `${setAbbr}·${main.shortTitle}${SLOT_SHORT_NAMES[slotIdx]}+${level}`

  return {
    slot: slotIdx,
    slotName: SLOT_NAMES[slotIdx] || '',
    slotShort: SLOT_SHORT_NAMES[slotIdx] || '',
    name,
    setName,
    setAbbr,
    star,
    level,
    img: cleanResPath(artiObj?.img || ''),
    main,
    attrs,
    sortedAttrs,
    compactAttrsLines,
    compact4Lines,
    shortDesc,
    mark: '',
    markClass: '',
    fp
  }
}

export function isSameArtifact (a, b) {
  if (!a || !b) {
    return false
  }
  if (a.fp === b.fp) {
    return true
  }
  if (a.slot !== b.slot || a.name !== b.name || a.star !== b.star || a.level !== b.level || a.main.key !== b.main.key) {
    return false
  }
  if (a.sortedAttrs.length !== b.sortedAttrs.length) {
    return false
  }
  for (let i = 0; i < a.sortedAttrs.length; i++) {
    const sa = a.sortedAttrs[i]
    const sb = b.sortedAttrs[i]
    if (sa.key !== sb.key || sa.upNum !== sb.upNum) {
      return false
    }
    const tol = isPctAttr(sa.key) ? 0.16 : 1.5
    if (Math.abs(sa.value - sb.value) > tol) {
      return false
    }
  }
  return true
}

// 判定 b 是否为 a 经过升级强化后的同一件圣遗物（同部位/同套装/同星级/同主词条，等级更高且原有副词条单调不减）
export function isUpgradedArtifact (oldArti, newArti) {
  if (!oldArti || !newArti) {
    return false
  }
  if (oldArti.slot !== newArti.slot || oldArti.name !== newArti.name || oldArti.star !== newArti.star || oldArti.main.key !== newArti.main.key) {
    return false
  }
  if (newArti.level <= oldArti.level) {
    return false
  }
  const oldTier = Math.floor(oldArti.level / 4)
  const newTier = Math.floor(newArti.level / 4)
  const oldRolls = oldArti.sortedAttrs.reduce((sum, a) => sum + (Number(a.upNum) || 0), 0)
  const newRolls = newArti.sortedAttrs.reduce((sum, a) => sum + (Number(a.upNum) || 0), 0)
  if (newTier > oldTier && newRolls <= oldRolls) {
    return false
  }
  const newMap = new Map(newArti.sortedAttrs.map(a => [a.key, a]))
  for (const oa of oldArti.sortedAttrs) {
    const na = newMap.get(oa.key)
    if (!na) {
      return false
    }
    const tol = isPctAttr(oa.key) ? 0.16 : 1.5
    if (na.upNum < oa.upNum || na.value < oa.value - tol) {
      return false
    }
  }
  return true
}

export function isSameWeapon (a, b) {
  return !!(a && b && a.fp === b.fp)
}

export function isUpgradedWeapon (oldW, newW) {
  if (!oldW || !newW || oldW.name !== newW.name) {
    return false
  }
  return newW.level >= oldW.level && newW.affix >= oldW.affix && oldW.fp !== newW.fp
}

function rawWeaponFastKey (raw) {
  if (!raw || !raw.name) {
    return ''
  }
  return `${raw.name}|${Number(raw.level) || 1}|${Number(raw.affix) || 1}`
}

function rawArtiFastKey (raw) {
  if (!raw || !raw.name || !raw.mainId || !Array.isArray(raw.attrIds) || isGhostEmptyArtifact(raw)) {
    return ''
  }
  const attrSig = raw.attrIds.map(String).sort().join(',')
  return `${raw.name}|${Number(raw.star) || 5}|${Number(raw.level) || 0}|${raw.mainId}|${attrSig}`
}

/**
 * 轻量纯指纹装备差异计数（供自动快照检测与去重使用，跳过角色资源加载、圣遗物评分与 UI 卡片组装）
 * @param {object} avatarsA
 * @param {object} avatarsB
 * @param {object} options { ignoreUpgrades?: boolean }
 * @returns {number}
 */
export function countEquipmentChanges (avatarsA = {}, avatarsB = {}, { ignoreUpgrades = true } = {}) {
  const allIds = new Set([...Object.keys(avatarsA || {}), ...Object.keys(avatarsB || {})])
  let changes = 0
  let keyTitleMap = null

  for (const id of allIds) {
    const avA = avatarsA?.[id] || null
    const avB = avatarsB?.[id] || null

    // 1. 武器比对
    const wA = avA?.weapon || null
    const wB = avB?.weapon || null
    const wkA = rawWeaponFastKey(wA)
    const wkB = rawWeaponFastKey(wB)
    if (wkA !== wkB) {
      const upgraded = ignoreUpgrades && wkA && wkB &&
        wA.name === wB.name &&
        (Number(wB.level) || 1) >= (Number(wA.level) || 1) &&
        (Number(wB.affix) || 1) >= (Number(wA.affix) || 1)
      if (!upgraded) {
        changes++
      }
    }

    // 2. 圣遗物比对（快路径字符串一致直接跳过；仅原始字段不同时才做规范化与容差/升级判定）
    for (let slot = 1; slot <= 5; slot++) {
      const rawA = avA?.artis?.[slot] || avA?.artis?.[String(slot)] || null
      const rawB = avB?.artis?.[slot] || avB?.artis?.[String(slot)] || null
      const akA = rawArtiFastKey(rawA)
      const akB = rawArtiFastKey(rawB)
      if (akA === akB) {
        continue
      }
      if (!akA || !akB) {
        changes++
        continue
      }
      if (!keyTitleMap) {
        keyTitleMap = Artifact.getArtisKeyTitle('gs')
      }
      const normA = normalizeArtifact(slot, rawA, keyTitleMap)
      const normB = normalizeArtifact(slot, rawB, keyTitleMap)
      if (!normA && !normB) {
        continue
      }
      if (!normA || !normB) {
        changes++
        continue
      }
      if (isSameArtifact(normA, normB)) {
        continue
      }
      if (ignoreUpgrades && isUpgradedArtifact(normA, normB)) {
        continue
      }
      changes++
    }
  }

  return changes
}

function summarizeSetText (artisMap) {
  const counts = {}
  for (let slot = 1; slot <= 5; slot++) {
    const arti = artisMap[slot]
    if (arti?.setAbbr) {
      counts[arti.setAbbr] = (counts[arti.setAbbr] || 0) + 1
    }
  }
  const parts = Object.entries(counts)
    .filter(([, cnt]) => cnt >= 2)
    .sort((a, b) => b[1] - a[1])
    .map(([abbr, cnt]) => `${abbr}${cnt >= 4 ? 4 : 2}`)
  if (parts.length > 0) {
    return parts.join('+')
  }
  const total = Object.values(artisMap).filter(Boolean).length
  return total > 0 ? `散件${total}` : '未装备'
}

function buildAvatarMeta (raw) {
  const char = Character.get({ id: raw.id, elem: raw.elem }, 'gs') || Character.get(raw.id, 'gs')
  const imgs = char ? char.getImgs(raw.costume || 0) : {}
  return {
    id: String(raw.id),
    name: char?.displayName || char?.name || raw.name || String(raw.id),
    abbr: char?.abbr || char?.displayName || char?.name || raw.name || String(raw.id),
    star: Number(char?.star) || 5,
    level: Number(raw.level) || 1,
    cons: Number(raw.cons) || 0,
    elem: raw.elem || char?.elem || 'hydro',
    face: cleanResPath(imgs.qFace || imgs.face || char?.face || ''),
    side: cleanResPath(imgs.side || char?.side || ''),
    source: raw.source || raw._source || '',
    time: Number(raw.time || raw._time) || 0
  }
}

export function extractPlayerAvatars (player) {
  const avatars = {}
  let latestPanelTime = Number(player._profile) || 0
  const profiles = player.getProfiles()
  lodash.forEach(profiles, (profile, id) => {
    const time = Number(profile._time) || 0
    if (time > latestPanelTime) {
      latestPanelTime = time
    }
    const weapon = profile.weapon?.name
      ? {
          name: profile.weapon.name,
          level: Number(profile.weapon.level) || 1,
          promote: Number(profile.weapon.promote) || 0,
          affix: Number(profile.weapon.affix) || 1
        }
      : null
    const artis = profile.artis ? profile.artis.toJSON() : {}
    const originalTalent = profile.originalTalent
    const talent = (originalTalent && Object.keys(originalTalent).length > 0)
      ? originalTalent
      : null
    avatars[String(id)] = {
      id: Number(profile.id) || Number(id),
      name: profile.name || profile.char?.name || '',
      elem: profile.elem || profile.char?.elem || '',
      level: Number(profile.level) || 1,
      promote: Number(profile.promote) || 0,
      fetter: Number(profile.fetter) || 0,
      cons: Number(profile.cons) || 0,
      costume: profile.costume || 0,
      ...(talent ? { talent } : {}),
      source: profile._source || '',
      time,
      weapon,
      artis
    }
  })
  return {
    avatars,
    avatarCount: Object.keys(avatars).length,
    panelUpdatedAt: latestPanelTime
  }
}

function normalizeAvatarCollection (rawAvatars, keyTitleMap) {
  const ret = {}
  lodash.forEach(rawAvatars, (raw, id) => {
    const key = String(id)
    const meta = buildAvatarMeta(raw)
    const weapon = normalizeWeapon(raw.weapon)
    const artis = {}
    for (let slot = 1; slot <= 5; slot++) {
      const slotData = raw.artis?.[slot] || raw.artis?.[String(slot)]
      const norm = normalizeArtifact(slot, slotData, keyTitleMap)
      if (norm) {
        artis[slot] = norm
      }
    }
    ret[key] = {
      ...meta,
      weapon,
      artis
    }
  })
  return ret
}

/**
 * 针对 miao-plugin 原生 Artis.setArtisData 不清空空槽位的历史行为做分身反推：
 * 若某件圣遗物在快照里只有 N 份（位于 A），而在当前面板中突然变成 >N 份（同时出现在 A 和新穿戴者 B），
 * 说明该件已被拆给 B 且 A 对应槽位实际为空（本地残留），将 A 的当前槽位标记为虚拟空槽位。
 */
function deduplicateGhostArtifacts (snapMap, curMap) {
  const snapByFp = new Map()
  for (const [charId, av] of Object.entries(snapMap)) {
    for (let slot = 1; slot <= 5; slot++) {
      const arti = av.artis[slot]
      if (!arti) continue
      if (!snapByFp.has(arti.fp)) snapByFp.set(arti.fp, [])
      snapByFp.get(arti.fp).push({ charId, slot })
    }
  }

  const curByFp = new Map()
  for (const [charId, av] of Object.entries(curMap)) {
    for (let slot = 1; slot <= 5; slot++) {
      const arti = av.artis[slot]
      if (!arti) continue
      if (!curByFp.has(arti.fp)) curByFp.set(arti.fp, [])
      curByFp.get(arti.fp).push({ charId, slot, time: av.time })
    }
  }

  const ghostCleared = new Set()
  for (const [fp, curList] of curByFp.entries()) {
    const snapList = snapByFp.get(fp) || []
    if (snapList.length === 0 || curList.length <= snapList.length) {
      continue
    }
    const snapKeySet = new Set(snapList.map(i => `${i.charId}:${i.slot}`))
    const oldHolders = curList.filter(i => snapKeySet.has(`${i.charId}:${i.slot}`))
    const newHolders = curList.filter(i => !snapKeySet.has(`${i.charId}:${i.slot}`))
    const excess = Math.min(curList.length - snapList.length, oldHolders.length, newHolders.length)
    if (excess <= 0) {
      continue
    }
    // 优先将面板时间更早的旧持有者判定为残留空槽位
    oldHolders.sort((a, b) => a.time - b.time)
    for (let i = 0; i < excess; i++) {
      const ghost = oldHolders[i]
      delete curMap[ghost.charId].artis[ghost.slot]
      ghostCleared.add(`${ghost.charId}:${ghost.slot}`)
    }
  }
  return ghostCleared
}

/**
 * 计算快照与当前面板的完整配装差异与还原清单
 * @param {object} snapshot 单条快照对象
 * @param {object} currentState extractPlayerAvatars(player) 返回对象
 * @param {object} options { filterCharIds?: Set<string>, forceMode?: 'detail'|'compact'|'' }
 */
function attachSnapshotArtisMark (rawSnapAvatar, artiNeeds) {
  if (!rawSnapAvatar || !artiNeeds?.length) {
    return
  }
  try {
    const tempAvatar = Avatar.create({
      ...rawSnapAvatar,
      artis: filterCleanArtis(rawSnapAvatar.artis),
      _source: rawSnapAvatar.source || 'share',
      talent: rawSnapAvatar.talent || { a: 1, e: 1, q: 1 }
    }, 'gs')
    if (!tempAvatar || !tempAvatar.isProfile) {
      return
    }
    const markDetail = tempAvatar.getArtisMark(true)
    const charWeight = markDetail?.charWeight || {}
    for (const need of artiNeeds) {
      const slotMark = markDetail?.artis?.[need.slot]
      if (slotMark) {
        need.snapItem.mark = slotMark.mark || ''
        need.snapItem.markClass = slotMark.markClass || ''
      }
      for (const attr of need.snapItem.attrs || []) {
        const w = Number(charWeight[attr.key]) || 0
        attr.weightClass = w > 79.9 ? 'great' : (w > 0 ? 'useful' : 'nouse')
      }
    }
  } catch {
    // 评分计算异常时降级不展示评分，不影响还原清单主体
  }
}

export function diffSnapshot (snapshot, currentState, options = {}) {
  const keyTitleMap = Artifact.getArtisKeyTitle('gs')
  const snapMap = normalizeAvatarCollection(snapshot.avatars || {}, keyTitleMap)
  const curMap = normalizeAvatarCollection(currentState.avatars || {}, keyTitleMap)

  // 反推并修正空槽位本地残留分身
  const ghostCleared = deduplicateGhostArtifacts(snapMap, curMap)

  const snapCreatedAt = Number(snapshot.createdAt) || 0
  const allSnapIds = Object.keys(snapMap)
  const allCurIds = Object.keys(curMap)
  const allIds = Array.from(new Set([...allSnapIds, ...allCurIds]))

  let refreshedAfterSnap = 0
  const staleCharIds = new Set()
  for (const id of allSnapIds) {
    const curAv = curMap[id]
    const snapAv = snapMap[id]
    if (curAv && (curAv.time > snapCreatedAt || (curAv.time > snapAv.time))) {
      refreshedAfterSnap++
    } else {
      staleCharIds.add(id)
    }
  }

  // 预统计当前出现的新武器（供判断是否真发生武器替换而非原地升级）
  const newlyGainedWeapons = new Map()
  for (const id of allIds) {
    const sw = snapMap[id]?.weapon || null
    const cw = curMap[id]?.weapon || null
    if (cw && (!sw || !isSameWeapon(sw, cw))) {
      newlyGainedWeapons.set(cw.fp, (newlyGainedWeapons.get(cw.fp) || 0) + 1)
    }
  }

  // 1. 识别每个角色的武器与圣遗物变动，并构建「当前可用池（已变动槽位里的现穿装备）」
  const weaponNeeds = []
  const weaponSupply = []
  const artiNeeds = []
  const artiSupply = []
  const emptyFilledByBag = []

  // 先判定每个角色槽位是否变动
  const charStateMap = new Map()
  for (const id of allIds) {
    const snapAv = snapMap[id] || null
    const curAv = curMap[id] || null
    const meta = curAv || snapAv
    const state = {
      id,
      meta,
      snapAv,
      curAv,
      weaponNeed: null,
      artiNeeds: []
    }
    charStateMap.set(id, state)

    // 武器比对
    const sw = snapAv?.weapon || null
    const cw = curAv?.weapon || null
    const weaponUpgradedInPlace = sw && cw && isUpgradedWeapon(sw, cw) && !newlyGainedWeapons.get(sw.fp)
    const weaponUnchanged = (!sw && !cw) || isSameWeapon(sw, cw) || weaponUpgradedInPlace
    if (!weaponUnchanged) {
      if (sw) {
        const need = {
          charId: id,
          snapItem: sw,
          curItem: cw,
          location: null,
          curOwner: null
        }
        state.weaponNeed = need
        weaponNeeds.push(need)
      }
      if (cw) {
        weaponSupply.push({
          charId: id,
          meta,
          item: cw,
          usedByNeed: null
        })
      }
    }

    // 圣遗物比对（1~5号位）
    for (let slot = 1; slot <= 5; slot++) {
      const sa = snapAv?.artis?.[slot] || null
      const ca = curAv?.artis?.[slot] || null
      const artiUpgradedInPlace = sa && ca && isUpgradedArtifact(sa, ca)
      const artiUnchanged = (!sa && !ca) || isSameArtifact(sa, ca) || artiUpgradedInPlace
      if (!artiUnchanged) {
        if (sa) {
          const need = {
            charId: id,
            slot,
            snapItem: sa,
            curItem: ca,
            isGhostEmpty: !ca && ghostCleared.has(`${id}:${slot}`),
            location: null,
            curOwner: null
          }
          state.artiNeeds.push(need)
          artiNeeds.push(need)
        }
        if (ca) {
          artiSupply.push({
            charId: id,
            slot,
            meta,
            item: ca,
            origEmpty: !sa,
            usedByNeed: null
          })
        }
      }
    }
  }

  // 2. 武器去向配对（精确匹配优先，其次同武器升级匹配）
  for (const need of weaponNeeds) {
    let match = weaponSupply.find(s => !s.usedByNeed && s.charId !== need.charId && isSameWeapon(need.snapItem, s.item))
    let matchType = 'char'
    if (!match) {
      match = weaponSupply.find(s => !s.usedByNeed && s.charId !== need.charId && isUpgradedWeapon(need.snapItem, s.item))
      matchType = 'char_upgraded'
    }
    if (match) {
      match.usedByNeed = need
      need.location = {
        type: matchType,
        charId: match.charId,
        name: match.meta.name,
        abbr: match.meta.abbr,
        face: match.meta.face,
        side: match.meta.side,
        curLevel: match.item.level,
        curAffix: match.item.affix
      }
    } else {
      need.location = {
        type: 'bag'
      }
    }
  }

  // 回填武器「现穿件原属谁」
  for (const need of weaponNeeds) {
    if (!need.curItem) {
      need.curOwner = { type: 'empty' }
      continue
    }
    const sup = weaponSupply.find(s => s.charId === need.charId && s.item === need.curItem)
    if (sup?.usedByNeed) {
      const ownerMeta = charStateMap.get(sup.usedByNeed.charId)?.meta
      need.curOwner = {
        type: 'char',
        charId: sup.usedByNeed.charId,
        name: ownerMeta?.name || '',
        abbr: ownerMeta?.abbr || ''
      }
    } else {
      need.curOwner = { type: 'bag' }
    }
  }

  // 3. 圣遗物去向配对（严格指纹 -> 浮点容差 -> 同件已强化）
  for (const need of artiNeeds) {
    let match = artiSupply.find(s => !s.usedByNeed && s.charId !== need.charId && s.item.fp === need.snapItem.fp)
    let matchType = 'char'
    if (!match) {
      match = artiSupply.find(s => !s.usedByNeed && s.charId !== need.charId && isSameArtifact(need.snapItem, s.item))
      matchType = 'char'
    }
    if (!match) {
      match = artiSupply.find(s => !s.usedByNeed && s.charId !== need.charId && isUpgradedArtifact(need.snapItem, s.item))
      matchType = 'char_upgraded'
    }
    if (match) {
      match.usedByNeed = need
      need.location = {
        type: matchType,
        charId: match.charId,
        name: match.meta.name,
        abbr: match.meta.abbr,
        face: match.meta.face,
        side: match.meta.side,
        curLevel: match.item.level
      }
    } else {
      // 兜底：若该件当前正穿在另一名（本轮未判定变动的）角色身上，仍应准确指向该角色而非误报背包
      let fallbackHolder = null
      for (const [cid, av] of Object.entries(curMap)) {
        if (cid === need.charId) continue
        const candidate = av.artis?.[need.slot]
        if (candidate && isSameArtifact(need.snapItem, candidate)) {
          fallbackHolder = av
          break
        }
      }
      if (fallbackHolder) {
        need.location = {
          type: 'char',
          charId: fallbackHolder.id,
          name: fallbackHolder.name,
          abbr: fallbackHolder.abbr,
          face: fallbackHolder.face,
          side: fallbackHolder.side,
          curLevel: fallbackHolder.artis[need.slot].level
        }
      } else {
        // 未在其他角色身上找到：按星级满级上限判断是否可能已强化
        const maxLv = { 5: 20, 4: 16, 3: 12, 2: 4, 1: 4 }[need.snapItem.star] || 20
        need.location = {
          type: need.snapItem.level < maxLv ? 'bag_or_upgraded' : 'bag'
        }
      }
    }
  }

  // 回填圣遗物「现穿件原属谁」
  for (const need of artiNeeds) {
    if (!need.curItem) {
      need.curOwner = {
        type: 'empty',
        isGhostEmpty: need.isGhostEmpty
      }
      continue
    }
    const sup = artiSupply.find(s => s.charId === need.charId && s.slot === need.slot && s.item === need.curItem)
    if (sup?.usedByNeed) {
      const ownerMeta = charStateMap.get(sup.usedByNeed.charId)?.meta
      need.curOwner = {
        type: 'char',
        charId: sup.usedByNeed.charId,
        name: ownerMeta?.name || '',
        abbr: ownerMeta?.abbr || ''
      }
    } else {
      need.curOwner = { type: 'bag' }
    }
  }

  // 记录「原槽位为空、现穿着背包散件」的角色（仅做末尾轻量提示）
  for (const sup of artiSupply) {
    if (sup.origEmpty && !sup.usedByNeed && snapMap[sup.charId]) {
      emptyFilledByBag.push({
        charId: sup.charId,
        name: sup.meta.abbr || sup.meta.name,
        slotShort: SLOT_SHORT_NAMES[sup.slot] || ''
      })
    }
  }

  // 4. 组装按目标角色分组的还原清单
  const filterSet = options.filterCharIds instanceof Set && options.filterCharIds.size > 0
    ? options.filterCharIds
    : null

  const chars = []
  let totalWeaponChanges = 0
  let totalArtiChanges = 0
  let locCharCount = 0
  let locBagCount = 0
  let locWarnCount = 0

  for (const state of charStateMap.values()) {
    if (!state.weaponNeed && state.artiNeeds.length === 0) {
      continue
    }
    if (filterSet && !filterSet.has(state.id)) {
      continue
    }

    const itemsCount = (state.weaponNeed ? 1 : 0) + state.artiNeeds.length
    if (state.weaponNeed) {
      totalWeaponChanges++
      const t = state.weaponNeed.location.type
      if (t === 'char' || t === 'char_upgraded') locCharCount++
      else locBagCount++
    }
    for (const a of state.artiNeeds) {
      totalArtiChanges++
      const t = a.location.type
      if (t === 'char' || t === 'char_upgraded') locCharCount++
      else if (t === 'bag_or_upgraded') locWarnCount++
      else locBagCount++
    }

    const snapSetText = summarizeSetText(state.snapAv?.artis || {})
    const curSetText = summarizeSetText(state.curAv?.artis || {})
    const setChangeText = snapSetText === curSetText
      ? `${snapSetText}（同套装替换）`
      : `${snapSetText} → ${curSetText}`

    const sortedArtis = state.artiNeeds.sort((a, b) => a.slot - b.slot)
    attachSnapshotArtisMark(snapshot.avatars?.[state.id], sortedArtis)

    chars.push({
      id: state.id,
      name: state.meta.name,
      abbr: state.meta.abbr,
      star: state.meta.star,
      level: state.meta.level,
      cons: state.meta.cons,
      elem: state.meta.elem,
      face: state.meta.face,
      side: state.meta.side,
      isStale: staleCharIds.has(state.id),
      setChangeText: state.artiNeeds.length > 0 ? setChangeText : '仅武器变动',
      itemsCount,
      weapon: state.weaponNeed,
      weaponAsCard: Boolean(state.weaponNeed && [1, 2, 4, 5].includes(sortedArtis.length)),
      compactCols: sortedArtis.length >= 5 ? 5 : (sortedArtis.length === 4 ? 4 : 3),
      artis: sortedArtis
    })
  }

  // 排序：待还原件数多 -> 五星优先 -> 等级高 -> ID
  chars.sort((a, b) => {
    if (b.itemsCount !== a.itemsCount) return b.itemsCount - a.itemsCount
    if (b.star !== a.star) return b.star - a.star
    if (b.level !== a.level) return b.level - a.level
    return Number(a.id) - Number(b.id)
  })

  // 动态排版判定：变动圣遗物/总件数/角色数任一超阈值自动切紧凑；强制详细时防超大 diff 撑爆渲染
  const totalChanges = totalWeaponChanges + totalArtiChanges
  const autoCompact = totalArtiChanges > DETAIL_MODE_ARTI_LIMIT ||
    totalChanges > DETAIL_MODE_TOTAL_LIMIT ||
    chars.length > DETAIL_MODE_CHAR_LIMIT
  let layoutMode = autoCompact ? 'compact' : 'detail'
  let layoutAuto = true
  let detailBlockedByLimit = false
  if (options.forceMode === 'compact') {
    layoutMode = 'compact'
    layoutAuto = false
  } else if (options.forceMode === 'detail') {
    if (totalArtiChanges > FORCE_DETAIL_MAX_ARTIS || chars.length > FORCE_DETAIL_MAX_CHARS) {
      layoutMode = 'compact'
      layoutAuto = true
      detailBlockedByLimit = true
    } else {
      layoutMode = 'detail'
      layoutAuto = false
    }
  }

  // 汇总「原空槽位现穿背包件」文案
  const emptyFilledMap = new Map()
  for (const item of emptyFilledByBag) {
    if (filterSet && !filterSet.has(item.charId)) continue
    if (!emptyFilledMap.has(item.name)) emptyFilledMap.set(item.name, [])
    emptyFilledMap.get(item.name).push(item.slotShort)
  }
  const emptyFilledHints = Array.from(emptyFilledMap.entries()).map(([name, slots]) => `${name}(${slots.join('/')})`)

  return {
    layoutMode,
    layoutAuto,
    detailBlockedByLimit,
    summary: {
      totalSnapAvatars: allSnapIds.length,
      refreshedAfterSnap,
      staleCount: staleCharIds.size,
      changedCharCount: chars.length,
      totalWeaponChanges,
      totalArtiChanges,
      totalChanges,
      locCharCount,
      locBagCount,
      locWarnCount,
      ghostCorrectedCount: ghostCleared.size
    },
    chars,
    emptyFilledHints
  }
}
