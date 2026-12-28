/**
 * 面板搭配搜索 — 最高分面板
 *
 * 路由：#我的胡桃最高分面板 魔女2+追忆2 火伤杯 换护摩之杖
 *
 * 搜索公共逻辑（约束解析、候选构建、评分回溯）位于 models/artis/ArtisSearch.js，
 * 本文件只保留指令入口、数据收集与结果编排。
 */
import lodash from 'lodash'
import { Character, Player, Artifact, ArtifactSet, Weapon } from '#miao.models'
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
  resolveLockedArti
} from '../../models/artis/ArtisSearch.js'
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
  // 阶段 1：剥离搜索独有令牌 + matchMsg 解析换装
  // ============================================================
  let { setConstraints, mainStats, restTokens } = parseMaxParams(paramStr, game)

  let pc = null
  if (restTokens.length) {
    let mockCmd = buildMockCmd(char.name, restTokens, game, char.weaponType)
    if (mockCmd) pc = ProfileChange.matchMsg(mockCmd)
  }

  // ============================================================
  // 阶段 2：解析锁定位置（换指定圣遗物位置 → 从来源取实际数据）
  // ============================================================
  let lockedByChange = {}

  if (pc) {
    for (let pos = 1; pos <= POS_COUNT; pos++) {
      let key = 'arti' + pos
      if (pc.change?.[key]) {
        let resolved = resolveLockedArti(pc.change[key], uid, game)
        if (resolved) lockedByChange[pos] = { ...resolved, layer: 'change' }
      }
    }
  }

  // ============================================================
  // 阶段 3：收集该玩家全部 4/5 星圣遗物
  // ============================================================
  let allArtis = []
  let player = Player.create(uid, game)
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

  if (allArtis.length === 0) {
    e.reply(`未找到可用的${isSr ? '遗器' : '圣遗物'}数据，请先使用 #mys更新面板 获取角色面板后再查看。`)
    return null
  }

  // ============================================================
  // 阶段 4：按位置分组 + 注入锁定位置
  // ============================================================
  let artsByPos = {}
  for (let i = 1; i <= POS_COUNT; i++) artsByPos[i] = []
  for (let arti of allArtis) {
    if (artsByPos[arti.idx]) artsByPos[arti.idx].push(arti)
  }

  // 锁定位置用来源数据覆盖（单条数组 → 搜索时该位置只有这一个选择）
  for (let pos of Object.keys(lockedByChange)) {
    let lk = lockedByChange[Number(pos)]
    artsByPos[Number(pos)] = [buildArtiEntry(lk.arti, lk.pos, lk.srcProfile, game)]
  }

  // ============================================================
  // 阶段 5：主词条过滤
  // ============================================================
  for (let ms of mainStats) {
    if (artsByPos[ms.pos]) {
      artsByPos[ms.pos] = artsByPos[ms.pos].filter(
        arti => arti._raw.main.key === ms.rawKey
      )
    }
  }

  // ============================================================
  // 阶段 6：检查位置缺失
  // ============================================================
  let missing = []
  for (let pos = 1; pos <= POS_COUNT; pos++) {
    if (artsByPos[pos].length === 0) missing.push(posNames[pos - 1])
  }
  if (missing.length > 0) {
    let reason = mainStats.length ? '（可能是主词条过滤导致）' : ''
    e.reply(`${isSr ? '遗器' : '圣遗物'}数据不完整，缺少位置：${missing.join('、')}${reason}。请先获取角色面板。`)
    return null
  }

  // ============================================================
  // 阶段 7：枚举评分规则 + 搜索
  // ============================================================
  let targetProfile = player.getProfile(char.id)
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

  if (seenCfg.size === 0) {
    e.reply(`无法获取${char.name}的评分规则`)
    return null
  }

  let bestTotal = 0
  let bestCombo = null
  let bestCfg = null

  for (let [, cfg] of seenCfg) {
    let scoreFn = (arti) => recalcArtisMark(arti, cfg, game, char.elem || '')
    let combo = findBestCombination(artsByPos, setConstraints, scoreFn, POS_COUNT)
    if (combo && combo.length === POS_COUNT) {
      let total = combo.reduce((s, a) => s + (a.score || 0), 0)
      if (total > bestTotal) {
        bestTotal = total; bestCombo = combo; bestCfg = cfg
      }
    }
  }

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
  if (specWeapon?.weapon) {
    let wepInfo = Weapon.get(specWeapon.weapon, game, char.weaponType) || Weapon.get(specWeapon.weapon, game)
    mergedChange.weapon = {
      weapon: wepInfo?.name || specWeapon.weapon,
      affix: Math.min(wepInfo?.maxAffix || 5, specWeapon.affix || 5),
      level: Math.min(wepInfo?.maxLv || 90, specWeapon.level || 90)
    }
  } else {
    // 回退到目标面板武器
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
    mergedChange.weapon = {
      weapon: weaponInfo?.name || '',
      affix: Math.min(weaponInfo?.maxAffix || 5, wSource.affix || 5),
      level: Math.min(weaponInfo?.maxLv || 90, wSource.level || 90)
    }
  }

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
 * 最高分面板指令入口
 * 路由：#我的xxx最高分面板 [套装约束] [主词条] [换装参数]
 * @param {Object} e 消息事件
 */
export async function profileMaxEntry (e) {
  let msg = (e.original_msg || e.msg || '').trim()
  let ret = /^#(?:星铁|原神)?我的(.+?)最高分面板(\d*)\s*(.*)$/.exec(msg)
  if (!ret) return false

  let game = /星铁/.test(msg) ? 'sr' : 'gs'
  e.game = game
  e.isSr = game === 'sr'

  let charInput = ret[1].trim()
  let dmgIdx = ret[2] ? Number(ret[2]) : 0
  let paramStr = (ret[3] || '').trim()
  let char = Character.get(charInput, game)
  if (!char) return false

  let uid = await getTargetUid(e)
  if (!uid) return true
  e.uid = uid
  e.avatar = char.id

  let result = await profileMaxScoreBuild(e, char, paramStr, game, uid)
  if (!result) return true

  await e.reply(result.summary)
  e._profile = result.profile
  e._profileMsg = `#${char.name}最高分面板`
  return ProfileDetail.render(e, char, 'profile', { dmgIdx, idxIsInput: false })
}
