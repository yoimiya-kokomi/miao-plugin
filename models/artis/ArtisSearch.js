/**
 * 圣遗物搭配搜索公共逻辑
 *
 * 约束解析（套装/主词条/指令参数拆分与伪指令构建）、
 * 搜索条目构建（来源面板 → 评分/搜索条目，搜索条目 → 面板变换数据）、
 * 评分计算与回溯搜索。供最高分/最强等面板搭配搜索复用。
 */
import { Artifact, ArtifactSet, Player, Weapon } from '#miao.models'
import ArtisMark from './ArtisMark.js'

/** 位置名（GS / SR） */
export const POS_NAMES = { gs: ['花', '羽', '沙', '杯', '头'], sr: ['头', '手', '衣', '鞋', '球', '绳'] }

/** 位置名 → 索引 */
export const POS_NAME_MAP = {
  gs: { '花': 1, '生之花': 1, '羽': 2, '死之羽': 2, '毛': 2, '沙': 3, '时之沙': 3, '杯': 4, '空之杯': 4, '头': 5, '理之冠': 5, '冠': 5, '帽子': 5, '帽': 5 },
  sr: { '头': 1, '帽子': 1, '头部': 1, '手': 2, '手套': 2, '手部': 2, '衣': 3, '衣服': 3, '甲': 3, '躯干': 3, '鞋': 4, '靴': 4, '鞋子': 4, '靴子': 4, '脚': 4, '脚部': 4, '球': 5, '位面球': 5, '绳': 6, '线': 6, '链接绳': 6, '连接绳': 6 }
}

/** 主词条中文别名（非元素） */
const MAIN_ATTR_ALIAS = {
  暴击: 'cpct', 暴击率: 'cpct',
  爆伤: 'cdmg', 暴伤: 'cdmg', 暴击伤害: 'cdmg',
  攻击: 'atk', 攻击力: 'atk', 大攻击: 'atk',
  生命: 'hp', 生命值: 'hp', 大生命: 'hp',
  防御: 'def', 防御力: 'def', 大防御: 'def',
  精通: 'mastery', 元素精通: 'mastery',
  充能: 'recharge', 充能效率: 'recharge', 元素充能: 'recharge', 元素充能效率: 'recharge', 能量恢复: 'recharge', 能量恢复效率: 'recharge',
  治疗: 'heal', 治疗加成: 'heal', 治疗量加成: 'heal',
  物伤: 'phy',
  速度: 'speed',
  命中: 'effPct', 效果命中: 'effPct',
  抵抗: 'effDef', 效果抵抗: 'effDef',
  击破: 'stance', 击破特攻: 'stance',
  欢愉: 'joy', 欢愉度: 'joy'
}

/** 元素主词条 key：原神与星铁的 ArtisAttr 命名不同 */
const MAIN_ELEM_KEYS = {
  gs: { 冰: 'cryo', 火: 'pyro', 水: 'hydro', 雷: 'electro', 风: 'anemo', 岩: 'geo', 草: 'dendro', 物理: 'phy' },
  sr: { 冰: 'ice', 火: 'fire', 雷: 'elec', 风: 'wind', 量子: 'quantum', 虚数: 'imaginary', 物理: 'phy' }
}
const MAIN_ELEM_SUFFIX = ['', '伤', '伤害', '元素', '元素伤害', '元素伤害加成', '属性伤害', '属性伤害加成', '属性伤害提高', '伤害加成', '伤害提高']
const MAIN_CN_TO_KEY = {}
for (let game of ['gs', 'sr']) {
  let map = { ...MAIN_ATTR_ALIAS }
  for (let [name, key] of Object.entries(MAIN_ELEM_KEYS[game])) {
    for (let suffix of MAIN_ELEM_SUFFIX) {
      map[name + suffix] = key
    }
  }
  MAIN_CN_TO_KEY[game] = map
}

/**
 * 解析套装约束字符串
 * "魔女2+追忆2" → [{ set, abbr, count }]
 * 任一段非法则整体不视为套装约束
 */
export function parseSetConstraint (str, game) {
  str = (str || '').trim()
  if (!str) return []
  let constraints = []
  for (let part of str.split('+')) {
    let m = part.match(/^(.+?)(\d+)$/)
    if (!m) return []
    let count = Number(m[2])
    if (count !== 2 && count !== 4) return []
    let artiSet = ArtifactSet.get(m[1].trim(), game)
    if (!artiSet) return []
    constraints.push({ set: artiSet.meta.name, abbr: artiSet.meta.abbr || m[1], count })
  }
  return constraints
}

/** 检查套装计数是否满足约束（至少满足） */
export function satisfiesConstraint (setCounts, constraints) {
  for (let c of constraints) {
    if ((setCounts[c.set] || 0) < c.count) return false
  }
  return true
}

/**
 * 中文属性名 → 圣遗物原始主词条 key，仅用于主词条过滤
 */
function requireAttrKey (cn, game) {
  return MAIN_CN_TO_KEY[game]?.[cn] || null
}

/**
 * 解析主词条指定 token
 * "冰伤杯" → { pos:4, rawKey:'cryo' }
 */
export function parseMainStat (token, game) {
  let posMap = POS_NAME_MAP[game]
  if (!posMap) return null
  let matched = null
  let maxLen = 0
  for (let suffix in posMap) {
    if (token.endsWith(suffix) && suffix.length > maxLen) {
      matched = suffix
      maxLen = suffix.length
    }
  }
  if (!matched) return null
  let cnMain = token.slice(0, -matched.length)
  let meta = requireAttrKey(cnMain, game)
  if (!meta) return null
  return { pos: posMap[matched], rawKey: meta }
}

/**
 * 拆分参数 token：按空白分隔，同时在非首位「换」处拆开
 * "魔女4+追忆2换护摩之杖" → ["魔女4+追忆2", "换护摩之杖"]
 */
export function splitParamTokens (paramStr) {
  let tokens = []
  for (let token of (paramStr || '').trim().split(/\s+/)) {
    if (!token) continue
    for (let part of token.split(/(?=换)/)) {
      if (part) tokens.push(part)
    }
  }
  return tokens
}

/**
 * 判断 token 是否为武器相关片段（等级/精炼/已知武器名）
 * 用于将连续的武器片段合并为一个 matchMsg 片段
 */
export function isWepLike (token, game, charWeaponType) {
  if (/^\d{1,2}级$/.test(token) || /^等级\d{1,2}$/.test(token)) return true
  if (/^精(?:炼|影)?[1-5一二三四五满]$/.test(token)) return true
  if (/^[1-5一二三四五满]精(?:炼|影)?$/.test(token)) return true
  if (Weapon.get(token, game, charWeaponType)) return true
  if (Weapon.get(token, game)) return true
  return false
}

/**
 * 将换装令牌列表拼接为 matchMsg 可解析的伪指令
 * "#胡桃" + restTokens → "#胡桃换90级精5护摩之杖换+15暴击"
 * matchMsg 武器正则要求：等级/精炼在武器名之前，因此合并时做重排
 */
export function buildMockCmd (charName, restTokens, game, charWeaponType) {
  let mockFragments = []
  let pendingWeapon = []

  function flushWeapon () {
    if (!pendingWeapon.length) return
    // 重排：等级/精炼等修饰词在前，武器名在后
    let specs = []
    let names = []
    for (let t of pendingWeapon) {
      if (/^(?:\d{1,2}级|等级\d{1,2}|精(?:炼|影)?[1-5一二三四五满]|[1-5一二三四五满]精(?:炼|影)?|叠影[1-5])$/.test(t)) {
        specs.push(t)
      } else {
        names.push(t)
      }
    }
    mockFragments.push('换' + [...specs, ...names].join(''))
    pendingWeapon = []
  }

  for (let token of restTokens) {
    if (!token) continue
    let clean = token.replace(/^[换]/, '')
    if (isWepLike(clean, game, charWeaponType)) {
      pendingWeapon.push(clean)
    } else {
      flushWeapon()
      mockFragments.push('换' + clean)
    }
  }
  flushWeapon()

  if (!mockFragments.length) return ''
  return '#' + charName + mockFragments.join('')
}

/**
 * 解析 matchMsg 锁定的圣遗物位置，从来源面板获取原始数据
 * @returns {Object|null} arti 原始数据（含 main/attrs/idx/set 等）
 */
export function resolveLockedArti (lockCfg, uid, game) {
  if (!lockCfg) return null
  let pos = lockCfg.type ? parseInt(lockCfg.type.replace('arti', '')) : null
  if (!pos) return null
  let srcUid = lockCfg.uid || uid
  let srcCharId = lockCfg.char
  let srcPlayer = Player.create(srcUid, game)
  let srcProfile = srcPlayer.getProfile(srcCharId)
  if (!srcProfile?.artis || !srcProfile.artis[pos]) return null

  let arti = srcProfile.artis[pos]
  if (!arti || !arti.main || !arti.attrs) return null
  return { arti, pos, set: arti.set || '', srcProfile }
}

/**
 * 将来源圣遗物原始数据构建为 artsByPos 条目（供搜索/评分用）
 */
export function buildArtiEntry (arti, pos, srcProfile, game) {
  let rawMain = arti.main
  let rawAttrs = arti.attrs
  let mainDisplay = ArtisMark.formatArti(rawMain, null, true, game)
  let attrsDisplay = ArtisMark.formatArtiAttrs(rawAttrs, null, game)
  let artifactInfo = Artifact.get(arti, game)

  return {
    name: artifactInfo?.name || (arti.name || ''),
    abbr: artifactInfo?.abbr || '',
    img: artifactInfo?.img || '',
    set: artifactInfo?.setName || arti.set || '',
    level: arti.level || 0,
    main: mainDisplay,
    attrs: attrsDisplay,
    avatar: srcProfile?.name || '',
    charId: srcProfile?.charId || '',
    side: srcProfile?.char?.side || '',
    uid: srcProfile?.uid || '',
    idx: pos,
    elem: srcProfile?.char?.elem || '',
    charWeight: {},
    star: arti.star || 5,
    _raw: {
      main: rawMain, attrs: rawAttrs, idx: pos,
      set: artifactInfo?.setName || arti.set || '',
      mainId: arti.mainId, attrIds: arti.attrIds,
      name: arti.name, artiId: arti.id
    }
  }
}

/**
 * 将搜索/锁定圣遗物构建为 getProfile change 格式
 */
export function buildArtiChange (arti, isSr) {
  let raw = arti._raw
  let data = { mode: 'raw', level: arti.level, mainId: raw.mainId, attrIds: raw.attrIds }
  if (isSr) {
    data.id = raw.artiId || arti.name
  } else {
    data.name = raw.name || arti.name
    data.star = arti.star || 5
  }
  return data
}

/**
 * 统一解析指令参数
 * 剥离搜索独有令牌（套装约束/主词条），剩余的留给 matchMsg
 * "魔女2+追忆2 火伤杯 换护摩之杖 90级 精5 +15暴击"
 *   → { setConstraints:[], mainStats:[], restTokens:[] }
 */
export function parseMaxParams (paramStr, game) {
  let result = { setConstraints: [], mainStats: [], dmgIdx: 0, hasUserDmgIdx: false, restTokens: [] }
  for (let token of splitParamTokens(paramStr)) {
    // 套装约束
    let sc = parseSetConstraint(token, game)
    if (sc.length) {
      result.setConstraints.push(...sc)
      continue
    }

    // 主词条
    let ms = parseMainStat(token, game)
    if (ms) {
      result.mainStats.push(ms)
      continue
    }

    // 最强面板伤害序号（如 伤害2 / 伤害）
    let dmgRet = /^伤害(\d*)$/.exec(token)
    if (dmgRet) {
      result.dmgIdx = dmgRet[1] ? Number(dmgRet[1]) : 0
      result.hasUserDmgIdx = !!dmgRet[1]
      continue
    }

    // 其余令牌 → 交 matchMsg 统一解析换装
    result.restTokens.push(token)
  }
  return result
}

/**
 * 用目标角色的评分规则重新计算圣遗物评分
 */
export function recalcArtisMark (arti, charCfg, game, elem) {
  let raw = arti._raw
  let mark = ArtisMark.getMark({
    charCfg,
    idx: raw.idx,
    arti: { main: raw.main, attrs: raw.attrs },
    elem,
    game,
    id: charCfg.id
  })
  return Math.round(mark * 10) / 10
}

/**
 * 回溯搜索最优圣遗物组合（算法保持原样）
 * @param {Function} scoreFn - 评分函数 (arti) => number
 * @returns {Array|null} 最优组合 [pos1, ..., posN]
 */
export function findBestCombination (artsByPos, constraints, scoreFn, posCount) {
  // 预计算每件评分并排序
  for (let pos = 1; pos <= posCount; pos++) {
    for (let arti of artsByPos[pos]) {
      arti.score = scoreFn(arti)
    }
    artsByPos[pos].sort((a, b) => (b.score || 0) - (a.score || 0))
  }

  // 后缀最大和（用于剪枝）
  let maxSuffix = new Array(posCount + 2).fill(0)
  for (let pos = posCount; pos >= 1; pos--) {
    let best = artsByPos[pos][0]?.score || 0
    maxSuffix[pos] = best + maxSuffix[pos + 1]
  }

  // 检查是否有位置缺数据
  for (let pos = 1; pos <= posCount; pos++) {
    if (artsByPos[pos].length === 0) return null
  }

  // 贪心初始解（每位置最高分）作为剪枝下界
  let greedy = []
  let gCnt = {}
  for (let pos = 1; pos <= posCount; pos++) {
    let arti = artsByPos[pos][0]
    greedy.push(arti)
    gCnt[arti.set] = (gCnt[arti.set] || 0) + 1
  }

  let bestScore = 0
  let bestCombo = null

  if (!constraints.length || satisfiesConstraint(gCnt, constraints)) {
    bestScore = greedy.reduce((s, a) => s + (a.score || 0), 0)
    bestCombo = [...greedy]
  }

  // 回溯 DFS
  let selected = []

  function dfs (pos, setCounts, currentScore) {
    if (pos > posCount) {
      if (!constraints.length || satisfiesConstraint(setCounts, constraints)) {
        if (currentScore > bestScore) {
          bestScore = currentScore
          bestCombo = [...selected]
        }
      }
      return
    }

    // 剪枝 1：后续位置全拿最高分也无法超越当前最优
    if (currentScore + maxSuffix[pos] <= bestScore) return

    // 剪枝 2：剩余空位已无法凑齐套装所需件数
    if (constraints.length) {
      let unmet = 0
      let remain = posCount - pos + 1
      for (let c of constraints) {
        unmet += Math.max(0, c.count - (setCounts[c.set] || 0))
      }
      if (unmet > remain) return
    }

    for (let arti of artsByPos[pos]) {
      // 剪枝 3：该位置最高分（已排序）也追不上
      if (currentScore + arti.score + maxSuffix[pos + 1] <= bestScore) break

      selected[pos - 1] = arti
      let nxt = {}
      for (let k in setCounts) nxt[k] = setCounts[k]
      nxt[arti.set] = (nxt[arti.set] || 0) + 1
      dfs(pos + 1, nxt, currentScore + arti.score)
    }
  }

  dfs(1, {}, 0)
  return bestCombo
}
