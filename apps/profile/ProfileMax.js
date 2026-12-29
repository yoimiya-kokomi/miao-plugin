/**
 * 面板搭配搜索 — 最高分 / 最强
 *
 * 路由：
 *   #我的胡桃最高分面板 魔女2+追忆2 火伤杯 换护摩之杖
 *   #我的胡桃最强面板   魔女4           换护摩之杖
 *
 * 公共逻辑位于 models/artis/ArtisSearch.js（约束/候选/评分回溯）与
 * models/artis/ArtisDmgSearch.js（伤害搜索），本文件只保留指令入口与编排。
 */
import lodash from 'lodash'
import { Format } from '#miao'
import { Character, MysApi, Player, Artifact, ArtifactSet, Weapon } from '#miao.models'
import ArtisMarkCfg from '../../models/artis/ArtisMarkCfg.js'
import ArtisMark from '../../models/artis/ArtisMark.js'
import {
  POS_NAMES,
  buildArtiChange,
  buildArtiEntry,
  buildMockCmd,
  findBestCombination,
  parseMaxParams,
  recalcArtisMark,
  resolveLockedArti,
  satisfiesConstraint
} from '../../models/artis/ArtisSearch.js'
import { searchBestDamage } from '../../models/artis/ArtisDmgSearch.js'
import ProfileChange from './ProfileChange.js'
import ProfileDetail from './ProfileDetail.js'
import { getTargetUid } from './ProfileCommon.js'

// 默认武器回退表
const DEF_WEAPON = {
  bow: '西风猎弓',
  catalyst: '西风秘典',
  claymore: '西风大剑',
  polearm: '西风长枪',
  sword: '西风剑'
}

/** 收集玩家全部 4/5 星圣遗物，构建搜索条目 */
function collectAllArtis (player, game, uid) {
  let allArtis = []
  let profiles = player.getProfiles()

  for (let id in profiles) {
    let profile = profiles[id]
    if (!profile || !profile.hasData || !profile.hasArtis()) continue

    let profChar = profile.char
    let artisObj = profile.artis

    artisObj.forEach((arti, idx) => {
      if (!arti || !arti.main || !arti.attrs) return
      if (arti.star !== undefined && arti.star < 4) return

      let rawMain = arti.main
      let rawAttrs = arti.attrs
      let mainDisplay = ArtisMark.formatArti(rawMain, null, true, game)
      let attrsDisplay = ArtisMark.formatArtiAttrs(rawAttrs, null, game)
      let artifactInfo = Artifact.get(arti, game)
      let name = artifactInfo?.name || ''
      let abbr = artifactInfo?.abbr || name
      let img = artifactInfo?.img || ''
      let set = artifactInfo?.setName || ''

      allArtis.push({
        name, abbr, img, set,
        level: arti.level || 0,
        main: mainDisplay, attrs: attrsDisplay,
        avatar: profile.name, charId: profile.charId,
        side: profChar?.side || '', uid, idx,
        elem: profChar?.elem || '',
        charWeight: {}, star: arti.star || 5,
        _raw: {
          main: rawMain, attrs: rawAttrs, idx, set,
          mainId: arti.mainId, attrIds: arti.attrIds,
          name: arti.name, artiId: arti.id
        }
      })
    })
  }
  return allArtis
}

/** 根据当前面板构造目标角色的评分规则候选（探测属性法） */
function getScoreRuleCandidates (char, targetProfile, game) {
  const isGs = game === 'gs'
  const isSr = !isGs
  let baseProfile = {
    char,
    weapon: targetProfile?.weapon || { name: '', affix: 1 },
    // 兜底假 artis：需实现 names getter（artis.js 直接访问 artis.names，参照真实 Artis.names= getSetData().names）
    artis: targetProfile?.artis || {
      is: () => false,
      getSetData: () => ({ sets: {}, abbrs: [], names: [] }),
      get names () { return this.getSetData().names || [] }
    },
    game, isGs, isSr,
    attr: {}, elem: char.elem,
    cons: targetProfile?.cons || 0, id: char.id,
    baseAttr: char.baseAttr || { hp: 14000, atk: 230, def: 700 }
  }
  let probeAttrs = [
    { mastery: 0, cpct: 0, cdmg: 0 },
    { mastery: 600, cpct: 50, cdmg: 200 },
    { mastery: 0, cpct: 10, cdmg: 310 }
  ]

  let seenCfg = new Map()
  for (let pa of probeAttrs) {
    let cfg = ArtisMarkCfg.getCfg({ ...baseProfile, attr: pa })
    if (cfg && !seenCfg.has(cfg.classTitle)) {
      cfg.id = char.id
      seenCfg.set(cfg.classTitle, cfg)
    }
  }
  return seenCfg
}

/** 按评分规则回溯搜索 mark 最优组合 */
function findBestMarkCombination (artsByPos, setConstraints, seenCfg, game, char, posCount) {
  let bestTotal = 0
  let bestCombo = null
  let bestCfg = null

  for (let [, cfg] of seenCfg) {
    let scoreFn = (arti) => recalcArtisMark(arti, cfg, game, char.elem || '')
    let combo = findBestCombination(artsByPos, setConstraints, scoreFn, posCount)
    if (combo && combo.length === posCount) {
      let total = combo.reduce((s, a) => s + (a.score || 0), 0)
      if (total > bestTotal) {
        bestTotal = total; bestCombo = combo; bestCfg = cfg
      }
    }
  }
  return { bestTotal, bestCombo, bestCfg }
}

/** 解析搜索指令参数、伪指令换装与锁定圣遗物 */
function parseMaxRequest (char, paramStr, game, uid, posCount) {
  let parsed = parseMaxParams(paramStr, game)
  let pc = null
  if (parsed.restTokens.length) {
    let mockCmd = buildMockCmd(char.name, parsed.restTokens, game, char.weaponType)
    if (mockCmd) pc = ProfileChange.matchMsg(mockCmd)
  }

  let lockedByChange = {}
  if (pc) {
    for (let pos = 1; pos <= posCount; pos++) {
      let key = 'arti' + pos
      if (pc.change?.[key]) {
        let resolved = resolveLockedArti(pc.change[key], uid, game)
        if (resolved) lockedByChange[pos] = { ...resolved, layer: 'change' }
      }
    }
  }
  return { ...parsed, pc, lockedByChange }
}

/** 按位置分组、注入锁定位置、主词条过滤、检查缺失位置 */
function prepareArtsByPos (allArtis, lockedByChange, mainStats, game, posCount) {
  let artsByPos = {}
  for (let i = 1; i <= posCount; i++) artsByPos[i] = []
  for (let arti of allArtis) {
    if (artsByPos[arti.idx]) artsByPos[arti.idx].push(arti)
  }

  // 锁定位置用来源数据覆盖（单条数组 → 搜索时该位置只有这一个选择）
  for (let pos of Object.keys(lockedByChange)) {
    let lk = lockedByChange[Number(pos)]
    artsByPos[Number(pos)] = [buildArtiEntry(lk.arti, lk.pos, lk.srcProfile, game)]
  }

  for (let ms of mainStats) {
    if (artsByPos[ms.pos]) {
      artsByPos[ms.pos] = artsByPos[ms.pos].filter(
        arti => arti._raw.main.key === ms.rawKey
      )
    }
  }

  let posNames = POS_NAMES[game]
  let missing = []
  for (let pos = 1; pos <= posCount; pos++) {
    if (artsByPos[pos].length === 0) missing.push(posNames[pos - 1])
  }
  return { artsByPos, missing }
}

/** 构建最终虚拟面板的武器 change 数据（换层优先，否则回退目标面板武器） */
function getWeaponChange (specWeapon, targetProfile, char, game) {
  if (specWeapon?.weapon) {
    let wepInfo = Weapon.get(specWeapon.weapon, game, char.weaponType) || Weapon.get(specWeapon.weapon, game)
    return {
      weapon: wepInfo?.name || specWeapon.weapon,
      affix: Math.min(wepInfo?.maxAffix || 5, specWeapon.affix || 5),
      level: Math.min(wepInfo?.maxLv || 90, specWeapon.level || 90)
    }
  }
  let wSource = targetProfile?.weapon || {}
  let wName = wSource.name || ''
  let weaponInfo = Weapon.get(wName, game)
  if (!weaponInfo && wName) {
    weaponInfo = Weapon.get(wName, game, char.weaponType)
  }
  if (!weaponInfo) {
    wName = DEF_WEAPON[char.weaponType] || '西风剑'
    weaponInfo = Weapon.get(wName, game)
  }
  return {
    weapon: weaponInfo?.name || '',
    affix: Math.min(weaponInfo?.maxAffix || 5, wSource.affix || 5),
    level: Math.min(weaponInfo?.maxLv || 90, wSource.level || 90)
  }
}

/**
 * 最高分面板搭配搜索
 * @param {Object} e        - 事件对象
 * @param {Object} char     - 角色 Character 对象
 * @param {string} paramStr - 参数字符串
 * @param {string} game     - 'gs' | 'sr'
 * @param {number} uid      - 当前用户 UID
 * @returns {Promise<{profile:Avatar, char:Object, summary:string}|null>}
 */
export async function profileMaxScoreBuild (e, char, paramStr, game, uid) {
  const isGs = game === 'gs'
  const isSr = !isGs
  const POS_COUNT = isSr ? 6 : 5
  const posNames = POS_NAMES[game]

  // ============================================================
  // 阶段 1+2：解析约束/换装参数与锁定圣遗物
  // ============================================================
  let { setConstraints, mainStats, pc, lockedByChange } = parseMaxRequest(char, paramStr, game, uid, POS_COUNT)

  // ============================================================
  // 阶段 3：收集该玩家全部 4/5 星圣遗物
  // ============================================================
  let player = Player.create(uid, game)
  let allArtis = collectAllArtis(player, game, uid)

  if (allArtis.length === 0) {
    e.reply(`未找到可用的${isSr ? '遗器' : '圣遗物'}数据，请先使用 #mys更新面板 获取角色面板后再查看。`)
    return null
  }

  // ============================================================
  // 阶段 4-6：分组、锁定、主词条过滤与缺位检查
  // ============================================================
  let { artsByPos, missing } = prepareArtsByPos(allArtis, lockedByChange, mainStats, game, POS_COUNT)
  if (missing.length > 0) {
    let reason = mainStats.length ? '（可能是主词条过滤导致）' : ''
    e.reply(`${isSr ? '遗器' : '圣遗物'}数据不完整，缺少位置：${missing.join('、')}${reason}。请先获取角色面板。`)
    return null
  }

  // ============================================================
  // 阶段 7：枚举评分规则 + 搜索
  // ============================================================
  let targetProfile = player.getProfile(char.id)
  let seenCfg = getScoreRuleCandidates(char, targetProfile, game)

  if (seenCfg.size === 0) {
    e.reply(`无法获取${char.name}的评分规则`)
    return null
  }

  let { bestTotal, bestCombo, bestCfg } = findBestMarkCombination(artsByPos, setConstraints, seenCfg, game, char, POS_COUNT)

  if (!bestCombo) {
    let label = setConstraints.length
      ? setConstraints.map(c => c.abbr + c.count).join('+')
      : '散件'
    e.reply(`未找到满足「${label}」约束的${isSr ? '遗器' : '圣遗物'}组合，可能对应套装数量不足`)
    return null
  }

  // ============================================================
  // 阶段 7.5：评分规则对齐收敛
  // 搜索阶段用「探测属性」判定规则分支（probeAttrs），渲染阶段（getArtisMark）
  // 用「虚拟面板真实属性」判定 → 两者可能不一致（如胡桃核爆/常规流的条件分支）。
  // 此处用当前组合构建临时虚拟面板，以真实属性回验渲染端规则：
  //   若与 bestCfg 不同 → 以渲染端规则重新搜索，迭代直至规则稳定（最多 3 次）。
  // 收敛后阶段 8/9 基于 bestCombo/bestCfg 工作，保证摘要评分与面板渲染同规则。
  // ============================================================
  let MAX_RULE_ITER = 3
  for (let iter = 0; iter < MAX_RULE_ITER; iter++) {
    // 临时虚拟面板：圣遗物（搜索结果 + 锁定覆盖）+ 武器 + 角色基础
    let tmpChange = {}
    for (let arti of bestCombo) {
      tmpChange['arti' + arti._raw.idx] = buildArtiChange(arti, isSr)
    }
    for (let pos of Object.keys(lockedByChange)) {
      let lk = lockedByChange[Number(pos)]
      tmpChange['arti' + Number(pos)] = {
        mode: 'raw', level: lk.arti.level || 0,
        mainId: lk.arti.mainId, attrIds: lk.arti.attrIds,
        ...(isSr
          ? { id: lk.arti.id || lk.arti.name }
          : { name: lk.arti.name, star: lk.arti.star || 5 })
      }
    }
    // 武器（换层优先），回退到目标面板武器
    let tmpWeaponSrc = pc?.change?.weapon
    let tmpWeapon = tmpWeaponSrc?.weapon
      ? (() => {
          let wepInfo = Weapon.get(tmpWeaponSrc.weapon, game, char.weaponType) || Weapon.get(tmpWeaponSrc.weapon, game)
          return {
            weapon: wepInfo?.name || tmpWeaponSrc.weapon,
            affix: Math.min(wepInfo?.maxAffix || 5, tmpWeaponSrc.affix || 5),
            level: Math.min(wepInfo?.maxLv || 90, tmpWeaponSrc.level || 90)
          }
        })()
      : (targetProfile?.weapon?.name
          ? { ...targetProfile.weapon, affix: targetProfile.weapon.affix || 1, level: targetProfile.weapon.level || 90 }
          : { weapon: DEF_WEAPON[char.weaponType] || '西风剑', affix: 1, level: 90 })
    if (tmpWeapon) tmpChange.weapon = tmpWeapon
    // 角色等级/命座/天赋（换层）
    let tmpChar = { ...(pc?.change?.char || {}) }
    if (!lodash.isEmpty(tmpChar)) tmpChange.char = tmpChar
    // 属性加减同样影响面板属性，需纳入规则回验
    if (pc?.change?.statMods?.length) tmpChange.statMods = pc.change.statMods

    let tmpVirtual = ProfileChange.getProfile(uid, char.id, tmpChange, game)
    if (!tmpVirtual?.char) break
    let renderCfg = ArtisMarkCfg.getCfg(tmpVirtual)
    if (!renderCfg) break
    if (renderCfg.classTitle === bestCfg.classTitle) break // 已收敛

    // 规则错位：以渲染端规则重新搜索
    bestCfg = renderCfg
    bestCfg.id = char.id
    let scoreFn = (arti) => recalcArtisMark(arti, bestCfg, game, char.elem || '')
    bestCombo = findBestCombination(artsByPos, setConstraints, scoreFn, POS_COUNT)
    if (!bestCombo || bestCombo.length !== POS_COUNT) {
      bestCombo = null
      break
    }
    bestTotal = bestCombo.reduce((s, a) => s + (a.score || 0), 0)
  }

  if (!bestCombo) {
    let label = setConstraints.length
      ? setConstraints.map(c => c.abbr + c.count).join('+')
      : '散件'
    e.reply(`未找到满足「${label}」约束的${isSr ? '遗器' : '圣遗物'}组合，可能对应套装数量不足`)
    return null
  }

  // ============================================================
  // 阶段 8：文本摘要
  // ============================================================
  let totalMark = Math.round(bestTotal * 10) / 10
  let setLabel = setConstraints.length
    ? setConstraints.map(c => c.abbr + c.count).join('+')
    : '散件'

  let ruleName = bestCfg.classTitle.replace(/^[^-]+-?/, '')

  let summaryLines = [
    `「${char.name}」最高分${isSr ? '遗器' : '面板'}（${setLabel}）`
  ]

  // 武器（换层）
  let specWeapon = pc?.change?.weapon
  if (specWeapon?.weapon) {
    let wepInfo = Weapon.get(specWeapon.weapon, game, char.weaponType) || Weapon.get(specWeapon.weapon, game)
    let wParts = [wepInfo?.abbr || wepInfo?.name || specWeapon.weapon]
    if (specWeapon.affix) wParts.push(`精${specWeapon.affix}`)
    if (specWeapon.level) wParts.push(`${specWeapon.level}级`)
    summaryLines.push(`┃ 武器：${wParts.join(' ')}`)
  }

  // 等级（换层）
  let specLevel = pc?.change?.char?.level
  if (specLevel) {
    summaryLines.push(`┃ 等级：${specLevel}`)
  }

  summaryLines.push(`┃ 评分规则：${ruleName}`)
  summaryLines.push(`┃ 总评分：${totalMark}`)

  if (mainStats.length) {
    summaryLines.push(`┃ 主词条限定：${mainStats.map(m => posNames[m.pos - 1] + '→' + m.rawKey).join(' ')}`)
  }

  summaryLines.push('┃ ──────────────')

  let artiLines = bestCombo.map((arti) => {
    let posName = posNames[arti.idx - 1]
    let aset = ArtifactSet.get(arti.set, game)
    let setAbbr = aset?.meta?.abbr || arti.set
    let score = Math.round((arti.score || 0) * 10) / 10
    return `┃ ${posName}·${setAbbr}  ← ${arti.avatar}  ${score}分`
  })
  summaryLines.push(...artiLines)

  let summary = summaryLines.join('\n')

  // ============================================================
  // 阶段 9：构建虚拟面板 change 对象
  // ============================================================

  // --- 9a. 圣遗物（搜索结果 + 锁定覆盖）---
  let mergedChange = {}

  // 搜索结果的圣遗物
  for (let arti of bestCombo) {
    let pos = arti._raw.idx
    mergedChange['arti' + pos] = buildArtiChange(arti, isSr)
  }

  // 锁定位置用 change 层覆盖（高于搜索结果）
  for (let pos of Object.keys(lockedByChange)) {
    let lk = lockedByChange[Number(pos)]
    let arti = lk.arti
    let data = {
      mode: 'raw', level: arti.level || 0,
      mainId: arti.mainId, attrIds: arti.attrIds
    }
    if (isSr) {
      data.id = arti.id || arti.name
    } else {
      data.name = arti.name
      data.star = arti.star || 5
    }
    mergedChange['arti' + Number(pos)] = data
  }

  // --- 9b. 武器 ---
  mergedChange.weapon = getWeaponChange(specWeapon, targetProfile, char, game)

  // --- 9c. 角色等级/命座/天赋（换层）---
  let specChar = { ...(pc?.change?.char || {}) }
  if (!lodash.isEmpty(specChar)) {
    mergedChange.char = specChar
  }

  // --- 9d. statMods（属性加减）---
  if (pc?.change?.statMods?.length) {
    mergedChange.statMods = pc.change.statMods
  }

  let virtual = ProfileChange.getProfile(uid, char.id, mergedChange, game)
  if (!virtual || !virtual.char) {
    return null
  }

  return {
    profile: virtual,
    char,
    summary
  }
}

/**
 * 最强面板搭配搜索
 * @param {Object} e           - 事件对象
 * @param {Object} char        - 角色 Character 对象
 * @param {string} paramStr    - 参数字符串
 * @param {string} game        - 'gs' | 'sr'
 * @param {number} uid         - 当前用户 UID
 * @param {number} routeDmgIdx - 路由捕获的伤害序号
 * @returns {Promise<{profile:Avatar, char:Object, summary:string}|null>}
 */
export async function profileMaxDmgBuild (e, char, paramStr, game, uid, routeDmgIdx = 0) {
  const isGs = game === 'gs'
  const isSr = !isGs
  const POS_COUNT = isSr ? 6 : 5
  const posNames = POS_NAMES[game]

  let { setConstraints, mainStats, dmgIdx: paramDmgIdx, hasUserDmgIdx: paramHasDmgIdx, pc, lockedByChange } = parseMaxRequest(char, paramStr, game, uid, POS_COUNT)
  let dmgIdx = routeDmgIdx || paramDmgIdx
  let hasUserDmgIdx = routeDmgIdx > 0 || paramHasDmgIdx

  if (!setConstraints.length) {
    e.reply('最强面板必须指定套装（如：魔女4、绝缘2+追忆2）')
    return null
  }

  let player = Player.create(uid, game)
  let allArtis = collectAllArtis(player, game, uid)
  if (allArtis.length === 0) {
    e.reply(`未找到可用的${isSr ? '遗器' : '圣遗物'}数据，请先使用 #mys更新面板 获取角色面板后再查看。`)
    return null
  }

  let { artsByPos, missing } = prepareArtsByPos(allArtis, lockedByChange, mainStats, game, POS_COUNT)
  if (missing.length > 0) {
    let reason = mainStats.length ? '（可能是主词条过滤导致）' : ''
    e.reply(`${isSr ? '遗器' : '圣遗物'}数据不完整，缺少位置：${missing.join('、')}${reason}。请先获取角色面板。`)
    return null
  }

  let targetProfile = player.getProfile(char.id)

  // 敌人等级与 ProfileDetail.render 保持一致
  let enemyLv = 80
  if (isGs) {
    try {
      let selfUser = await MysApi.initUser(e)
      enemyLv = selfUser ? await selfUser.getCfg('char.enemyLv', 103) : 103
    } catch (_) {
      enemyLv = 103
    }
  }

  // 初始解：mark 评分回溯
  let seenCfg = getScoreRuleCandidates(char, targetProfile, game)
  if (seenCfg.size === 0) {
    e.reply(`无法获取${char.name}的评分规则`)
    return null
  }
  let { bestCombo: initialCombo } = findBestMarkCombination(artsByPos, setConstraints, seenCfg, game, char, POS_COUNT)
  if (!initialCombo) {
    let label = setConstraints.length
      ? setConstraints.map(c => c.abbr + c.count).join('+')
      : '散件'
    e.reply(`未找到满足「${label}」约束的${isSr ? '遗器' : '圣遗物'}组合，可能对应套装数量不足`)
    return null
  }

  // 换层：武器/角色/属性加减（不含圣遗物）
  let specWeapon = pc?.change?.weapon
  let specChar = { ...(pc?.change?.char || {}) }
  let mergedBase = {}
  if (specWeapon?.weapon) {
    let wepInfo = Weapon.get(specWeapon.weapon, game, char.weaponType) || Weapon.get(specWeapon.weapon, game)
    mergedBase.weapon = {
      weapon: wepInfo?.name || specWeapon.weapon,
      affix: Math.min(wepInfo?.maxAffix || 5, specWeapon.affix || 5),
      level: Math.min(wepInfo?.maxLv || 90, specWeapon.level || 90)
    }
  }
  if (!lodash.isEmpty(specChar)) mergedBase.char = specChar
  if (pc?.change?.statMods?.length) mergedBase.statMods = pc.change.statMods

  // 用户当前面板组合作为多起点之一：强制锁定件并校验主词条
  let userCombo = null
  if (targetProfile?.artis) {
    let tmp = []
    targetProfile.artis.forEach((arti, idx) => {
      if (!arti || !arti.main || (arti.star !== undefined && arti.star < 4)) return
      tmp.push(buildArtiEntry(arti, idx, targetProfile, game))
    })
    if (tmp.length === POS_COUNT) {
      for (let pos of Object.keys(lockedByChange)) {
        let lk = lockedByChange[Number(pos)]
        tmp[Number(pos) - 1] = buildArtiEntry(lk.arti, lk.pos, lk.srcProfile, game)
      }
      let mainOk = mainStats.every(ms => tmp[ms.pos - 1]?._raw?.main?.key === ms.rawKey)
      let setCounts = {}
      for (let a of tmp) {
        if (a.set) setCounts[a.set] = (setCounts[a.set] || 0) + 1
      }
      if (mainOk && satisfiesConstraint(setCounts, setConstraints)) userCombo = tmp
    }
  }

  const evalCombo = async (combo) => {
    let change = lodash.cloneDeep(mergedBase)
    for (let arti of combo) {
      change['arti' + arti._raw.idx] = buildArtiChange(arti, isSr)
    }
    let profile = ProfileChange.getProfile(uid, char.id, change, game)
    if (!profile?.char) return -Infinity
    try {
      let calc
      let avg
      if (hasUserDmgIdx) {
        calc = await profile.calcDmg({ enemyLv, mode: 'profile', dmgIdx })
        avg = calc?.ret?.[dmgIdx]?.avg
      } else {
        calc = await profile.calcDmg({ enemyLv, mode: 'single' })
        avg = calc?.avg
      }
      return (avg && isFinite(avg)) ? avg : -Infinity
    } catch (_) {
      return -Infinity
    }
  }

  let search = await searchBestDamage({
    artsByPos,
    setConstraints,
    posCount: POS_COUNT,
    evalCombo,
    baseCombos: [userCombo, initialCombo]
  })
  let bestCombo = search.bestCombo
  let bestDmg = search.bestDmg
  logger?.info?.(`[miao-plugin] 最强面板搜索 ${char.name}: eval=${search.stats.evaluated}/${search.stats.maxEval} cacheHit=${search.stats.cacheHits} jobs=${search.stats.completedJobs}/${search.stats.jobs} budgetHit=${search.stats.budgetHit} pair=${search.stats.pairImproved}`)

  if (!bestCombo || !isFinite(bestDmg) || bestDmg <= 0) {
    e.reply(`${char.name} 伤害计算失败，请检查伤害计算规则是否可用`)
    return null
  }

  // 最终虚拟面板
  let mergedChange = lodash.cloneDeep(mergedBase)
  for (let arti of bestCombo) {
    mergedChange['arti' + arti._raw.idx] = buildArtiChange(arti, isSr)
  }
  for (let pos of Object.keys(lockedByChange)) {
    let lk = lockedByChange[Number(pos)]
    let arti = lk.arti
    let data = {
      mode: 'raw', level: arti.level || 0,
      mainId: arti.mainId, attrIds: arti.attrIds
    }
    if (isSr) {
      data.id = arti.id || arti.name
    } else {
      data.name = arti.name
      data.star = arti.star || 5
    }
    mergedChange['arti' + Number(pos)] = data
  }
  if (!mergedChange.weapon) mergedChange.weapon = getWeaponChange(null, targetProfile, char, game)

  let virtual = ProfileChange.getProfile(uid, char.id, mergedChange, game)
  if (!virtual || !virtual.char) return null

  let bestAvgNum = 0
  let dmgTitle = ''
  if (hasUserDmgIdx) {
    let bestDmgCalc = await virtual.calcDmg({ enemyLv, mode: 'profile', dmgIdx })
    let bestDmgRet = bestDmgCalc?.ret?.[dmgIdx]
    bestAvgNum = bestDmgRet?.avg || 0
    dmgTitle = bestDmgRet?.title || ''
  } else {
    let bestDmgCalc = await virtual.calcDmg({ enemyLv, mode: 'single' })
    bestAvgNum = bestDmgCalc?.avg || 0
    dmgTitle = bestDmgCalc?.title || ''
  }

  let originalAvgNum = 0
  try {
    let origProfile = ProfileChange.getProfile(uid, char.id, mergedBase, game)
    if (origProfile?.char) {
      if (hasUserDmgIdx) {
        let origCalc = await origProfile.calcDmg({ enemyLv, mode: 'profile', dmgIdx })
        originalAvgNum = origCalc?.ret?.[dmgIdx]?.avg || 0
      } else {
        let origCalc = await origProfile.calcDmg({ enemyLv, mode: 'single' })
        originalAvgNum = origCalc?.avg || 0
      }
    }
  } catch (_) {
    // 原面板伤害仅用于摘要对比
  }

  let improvePct = ''
  if (originalAvgNum > 0 && bestAvgNum > 0) {
    let pct = ((bestAvgNum - originalAvgNum) / originalAvgNum * 100)
    improvePct = pct > 0 ? `↑${pct.toFixed(1)}%` : `（${pct.toFixed(1)}%）`
  }

  let setLabel = setConstraints.map(c => c.abbr + c.count).join('+')
  let summaryLines = [`「${char.name}」最强面板（${setLabel}）`]

  if (specWeapon?.weapon) {
    let wepInfo = Weapon.get(specWeapon.weapon, game, char.weaponType) || Weapon.get(specWeapon.weapon, game)
    let wParts = [wepInfo?.abbr || wepInfo?.name || specWeapon.weapon]
    if (specWeapon.affix) wParts.push(`精${specWeapon.affix}`)
    if (specWeapon.level) wParts.push(`${specWeapon.level}级`)
    summaryLines.push(`┃ 武器：${wParts.join(' ')}`)
  }

  let specLevel = pc?.change?.char?.level
  if (specLevel) summaryLines.push(`┃ 等级：${specLevel}`)

  let dmgInfo = `┃ 期望伤害：${Format.comma(bestAvgNum, 0)}`
  if (dmgTitle) dmgInfo += `（${dmgTitle}）`
  if (improvePct) dmgInfo += `  ${improvePct}`
  summaryLines.push(dmgInfo)

  if (mainStats.length) {
    summaryLines.push(`┃ 主词条限定：${mainStats.map(m => posNames[m.pos - 1] + '→' + m.rawKey).join(' ')}`)
  }
  summaryLines.push('┃ ──────────────')

  for (let arti of bestCombo) {
    let posName = posNames[arti.idx - 1]
    let aset = ArtifactSet.get(arti.set, game)
    let setAbbr = aset?.meta?.abbr || arti.set
    summaryLines.push(`┃ ${posName}·${setAbbr}  ← ${arti.avatar}`)
  }

  // 启发式搜索说明：仅在本轮搜索确实被截断时提升提示等级
  let truncated = search.stats.budgetHit || search.stats.completedJobs < search.stats.jobs
  summaryLines.push(truncated
    ? '※ 启发式搜索且搜索达到上限，结果可能不是全局最优'
    : '※ 最强面板为启发式搜索，个别情况下可能不是全局最优')

  return {
    profile: virtual,
    char,
    summary: summaryLines.join('\n')
  }
}

/**
 * 面板搭配搜索指令入口（最高分 / 最强）
 * 路由：#我的xxx最高分面板 / #我的xxx最强面板 [套装约束] [主词条] [换装参数]
 * @param {Object} e 消息事件
 */
export async function profileMaxEntry (e) {
  let msg = (e.original_msg || e.msg || '').trim()
  let ret = /^#(?:星铁|原神)?我的(.+?)(最高分|最强)面板(\d*)\s*(.*)$/.exec(msg)
  if (!ret) return false

  let game = /星铁/.test(msg) ? 'sr' : 'gs'
  e.game = game
  e.isSr = game === 'sr'

  let charInput = ret[1].trim()
  let modeWord = ret[2]
  let dmgIdx = ret[3] ? Number(ret[3]) : 0
  let paramStr = (ret[4] || '').trim()
  let char = Character.get(charInput, game)
  if (!char) return false

  let uid = await getTargetUid(e)
  if (!uid) return true
  e.uid = uid
  e.avatar = char.id

  let result = modeWord === '最强'
    ? await profileMaxDmgBuild(e, char, paramStr, game, uid, dmgIdx)
    : await profileMaxScoreBuild(e, char, paramStr, game, uid)
  if (!result) return true

  await e.reply(result.summary)
  e._profile = result.profile
  e._profileMsg = `#${char.name}${modeWord}面板`
  return ProfileDetail.render(e, char, 'profile', { dmgIdx, idxIsInput: modeWord === '最强' && dmgIdx > 0 })
}
