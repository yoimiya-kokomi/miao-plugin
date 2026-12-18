// 角色筛选与排序：星级 / 武器 / 元素 / 地区 / 性别 / 体型 / 体系 / 功能性 / 圣遗物主词条 / 指定角色名，可任意组合

export const FILTER_HINT = '支持星级、武器、元素、地区、性别、萝莉、体系、功能性与圣遗物主词条等组合筛选，发送 #角色筛选帮助 查看全部用法'

const TRAVELER_IDS = new Set([10000005, 10000007, 20000000])
const UID_REG = /^(?:18|[1-9])\d{8}$/

// 天赋书地区与实际归属不一致的角色修正（其余角色自动由天赋书所属地区推导）
export const REGION_OVERRIDE = {
  10000033: '至冬', // 达达利亚
  10000047: '稻妻', // 枫原万叶
  10000116: '挪德卡莱', // 伊涅芙
  10000005: '其他', // 空
  10000007: '其他', // 荧
  20000000: '其他', // 旅行者
  10000062: '其他', // 埃洛伊
  10000114: '其他', // 丝柯克
  10000117: '其他', // 奇偶·男性
  10000118: '其他' // 奇偶·女性
}

// 补全 extra.js wifeCfg 中暂未收录的官方角色性别
const GENDER_FALLBACK = {
  10000099: 'female', // 艾梅莉埃
  10000117: 'male', // 奇偶·男性
  10000118: 'female', // 奇偶·女性
  10000123: 'male' // 杜林
}

const STAR_ALIASES = {
  五星: 5,
  '5星': 5,
  五: 5,
  5: 5,
  四星: 4,
  '4星': 4,
  四: 4,
  4: 4
}

const WEAPON_ALIASES = {
  单手剑: '单手剑',
  剑: '单手剑',
  sword: '单手剑',
  双手剑: '双手剑',
  大剑: '双手剑',
  claymore: '双手剑',
  长柄武器: '长柄武器',
  长柄: '长柄武器',
  长枪: '长柄武器',
  枪: '长柄武器',
  polearm: '长柄武器',
  弓: '弓',
  bow: '弓',
  法器: '法器',
  catalyst: '法器'
}

const ELEMENT_ALIASES = {
  风: 'anemo',
  风系: 'anemo',
  风元素: 'anemo',
  anemo: 'anemo',
  岩: 'geo',
  岩系: 'geo',
  岩元素: 'geo',
  geo: 'geo',
  雷: 'electro',
  雷系: 'electro',
  雷元素: 'electro',
  electro: 'electro',
  草: 'dendro',
  草系: 'dendro',
  草元素: 'dendro',
  dendro: 'dendro',
  水: 'hydro',
  水系: 'hydro',
  水元素: 'hydro',
  hydro: 'hydro',
  火: 'pyro',
  火系: 'pyro',
  火元素: 'pyro',
  pyro: 'pyro',
  冰: 'cryo',
  冰系: 'cryo',
  冰元素: 'cryo',
  cryo: 'cryo'
}

const ELEMENT_TITLES = {
  anemo: '风系',
  geo: '岩系',
  electro: '雷系',
  dendro: '草系',
  hydro: '水系',
  pyro: '火系',
  cryo: '冰系'
}

const GENDER_ALIASES = {
  女: 'female',
  女性: 'female',
  女生: 'female',
  female: 'female',
  男: 'male',
  男性: 'male',
  男生: 'male',
  male: 'male'
}

const GENDER_TITLES = {
  female: '女',
  male: '男'
}

const BODY_ALIASES = {
  萝莉: 'loli'
}

const BODY_TITLES = {
  loli: '萝莉'
}

const SURVIVAL_ALIASES = {
  治疗: 'heal',
  奶: 'heal',
  奶妈: 'heal',
  护盾: 'shield',
  盾: 'shield',
  盾辅: 'shield'
}

const SURVIVAL_TITLES = {
  heal: '治疗',
  shield: '护盾'
}

const DEBUFF_ALIASES = {
  减抗: 'resShred',
  减防: 'defShred'
}

const DEBUFF_TITLES = {
  resShred: '减抗',
  defShred: '减防'
}

const SYSTEM_ALIASES = {
  星体系: 'stellar',
  星烁: 'stellar',
  星耀: 'stellar',
  极星: 'stellar',
  stellar: 'stellar',
  月体系: 'lunar',
  月兆: 'lunar',
  月曜: 'lunar',
  lunar: 'lunar',
  魔导: 'hexenzirkel',
  魔导体系: 'hexenzirkel',
  魔导秘仪: 'hexenzirkel',
  hexenzirkel: 'hexenzirkel',
  夜魂: 'nightsoul',
  夜魂体系: 'nightsoul',
  nightsoul: 'nightsoul',
  芒荒: 'arkhe',
  芒荒体系: 'arkhe',
  始基力: 'arkhe',
  arkhe: 'arkhe',
  芒: 'pneuma',
  芒性: 'pneuma',
  pneuma: 'pneuma',
  荒: 'ousia',
  荒性: 'ousia',
  ousia: 'ousia'
}

const SYSTEM_TITLES = {
  stellar: '星体系',
  lunar: '月体系',
  hexenzirkel: '魔导',
  nightsoul: '夜魂',
  arkhe: '芒荒',
  pneuma: '芒性',
  ousia: '荒性'
}

const REGION_ALIASES = {
  其他: '其他',
  其它: '其他',
  异界: '其他'
}

const ARTI_SLOT_KEYS = {
  sands: ['hp', 'atk', 'def', 'mastery', 'recharge'],
  goblet: ['hp', 'atk', 'def', 'mastery', 'dmg', 'phy'],
  circlet: ['hp', 'atk', 'def', 'mastery', 'cpct', 'cdmg', 'heal']
}

const SANDS_ALIASES = {
  生命沙: 'hp',
  生命沙漏: 'hp',
  攻击沙: 'atk',
  攻击沙漏: 'atk',
  防御沙: 'def',
  防御沙漏: 'def',
  精通沙: 'mastery',
  精通沙漏: 'mastery',
  充能沙: 'recharge',
  充能沙漏: 'recharge'
}

const SANDS_TITLES = {
  hp: '生命沙',
  atk: '攻击沙',
  def: '防御沙',
  mastery: '精通沙',
  recharge: '充能沙'
}

const GOBLET_ALIASES = {
  生命杯: 'hp',
  生命杯子: 'hp',
  攻击杯: 'atk',
  攻击杯子: 'atk',
  防御杯: 'def',
  防御杯子: 'def',
  精通杯: 'mastery',
  精通杯子: 'mastery',
  属伤杯: 'dmg',
  元素杯: 'dmg',
  元素伤杯: 'dmg',
  增伤杯: 'dmg',
  伤杯: 'dmg',
  风伤杯: 'dmg:anemo',
  风杯: 'dmg:anemo',
  风元素杯: 'dmg:anemo',
  风元素伤杯: 'dmg:anemo',
  岩伤杯: 'dmg:geo',
  岩杯: 'dmg:geo',
  岩元素杯: 'dmg:geo',
  岩元素伤杯: 'dmg:geo',
  雷伤杯: 'dmg:electro',
  雷杯: 'dmg:electro',
  雷元素杯: 'dmg:electro',
  雷元素伤杯: 'dmg:electro',
  草伤杯: 'dmg:dendro',
  草杯: 'dmg:dendro',
  草元素杯: 'dmg:dendro',
  草元素伤杯: 'dmg:dendro',
  水伤杯: 'dmg:hydro',
  水杯: 'dmg:hydro',
  水元素杯: 'dmg:hydro',
  水元素伤杯: 'dmg:hydro',
  火伤杯: 'dmg:pyro',
  火杯: 'dmg:pyro',
  火元素杯: 'dmg:pyro',
  火元素伤杯: 'dmg:pyro',
  冰伤杯: 'dmg:cryo',
  冰杯: 'dmg:cryo',
  冰元素杯: 'dmg:cryo',
  冰元素伤杯: 'dmg:cryo',
  物伤杯: 'phy',
  物理杯: 'phy',
  物理伤杯: 'phy'
}

const GOBLET_TITLES = {
  hp: '生命杯',
  atk: '攻击杯',
  def: '防御杯',
  mastery: '精通杯',
  dmg: '属伤杯',
  'dmg:anemo': '风伤杯',
  'dmg:geo': '岩伤杯',
  'dmg:electro': '雷伤杯',
  'dmg:dendro': '草伤杯',
  'dmg:hydro': '水伤杯',
  'dmg:pyro': '火伤杯',
  'dmg:cryo': '冰伤杯',
  phy: '物伤杯'
}

const CIRCLET_ALIASES = {
  生命头: 'hp',
  生命头冠: 'hp',
  生命冠: 'hp',
  攻击头: 'atk',
  攻击头冠: 'atk',
  攻击冠: 'atk',
  防御头: 'def',
  防御头冠: 'def',
  防御冠: 'def',
  精通头: 'mastery',
  精通头冠: 'mastery',
  精通冠: 'mastery',
  治疗头: 'heal',
  治疗头冠: 'heal',
  治疗冠: 'heal',
  暴击头: 'cpct',
  暴击头冠: 'cpct',
  暴击冠: 'cpct',
  暴伤头: 'cdmg',
  爆伤头: 'cdmg',
  暴伤头冠: 'cdmg',
  爆伤头冠: 'cdmg',
  暴伤冠: 'cdmg',
  爆伤冠: 'cdmg',
  双暴头: 'crit',
  双爆头: 'crit'
}

const CIRCLET_TITLES = {
  hp: '生命头',
  atk: '攻击头',
  def: '防御头',
  mastery: '精通头',
  heal: '治疗头',
  cpct: '暴击头',
  cdmg: '暴伤头',
  crit: '双暴头'
}

const systemTagCache = new Map()
const capabilityCache = new Map()
const artiMainCache = new Map()
const characterRegionCache = new Map()
let regionNamesCache = null

function isTravelerId (id) {
  return TRAVELER_IDS.has(Number(id))
}

export function getCharacterKey (id, character) {
  if (character?.isTraveler || isTravelerId(id)) {
    return 'traveler'
  }
  const numId = Number(id)
  return Number.isNaN(numId) ? String(id) : String(numId)
}

function getAvatarElem (avatar, character) {
  return String(avatar?.elem || character?.elem || '').toLowerCase()
}

function stripHtml (str = '') {
  return String(str).replace(/<[^>]+>/g, '')
}

/**
 * 从 miao 角色 detail 中提取所属体系集合（带内存缓存）
 * @param {object} character miao Character 模型或 detail 对象
 * @returns {Set<string>}
 */
export function extractCharacterSystems (character) {
  if (!character) {
    return new Set()
  }
  const cacheKey = character.id
    ? `${character.id}:${character.isTraveler ? (character.elem || '') : ''}`
    : ''
  if (cacheKey && systemTagCache.has(cacheKey)) {
    return systemTagCache.get(cacheKey)
  }

  const detail = character.detail || character
  const passives = Array.isArray(detail?.passive) ? detail.passive : []
  const talents = detail?.talent && typeof detail.talent === 'object' ? Object.values(detail.talent) : []

  const passiveText = stripHtml(
    passives
      .flatMap(p => [p?.name || '', ...(Array.isArray(p?.desc) ? p.desc : [])])
      .join('\n')
  )
  const talentText = stripHtml(
    talents
      .flatMap(t => Array.isArray(t?.desc) ? t.desc : [])
      .join('\n')
  )
  const skillText = `${talentText}\n${passiveText}`

  const tags = new Set()
  if (/星耀祝礼|极星辉域|辉映·星/.test(passiveText)) {
    tags.add('stellar')
  }
  if (/月兆祝赐|月兆·满辉|队伍的月兆/.test(passiveText)) {
    tags.add('lunar')
  }
  if (/魔女的前夜礼|魔导·秘仪/.test(passiveText)) {
    tags.add('hexenzirkel')
  }
  if (/夜魂加持|夜魂值/.test(skillText)) {
    tags.add('nightsoul')
  }
  if (/始基力/.test(skillText)) {
    tags.add('arkhe')
    if (/芒性/.test(skillText)) {
      tags.add('pneuma')
    }
    if (/荒性/.test(skillText)) {
      tags.add('ousia')
    }
  }

  if (cacheKey) {
    systemTagCache.set(cacheKey, tags)
  }
  return tags
}

function splitSentences (str = '') {
  return stripHtml(str)
    .split(/[。；\n]+/)
    .map(s => s.trim())
    .filter(Boolean)
}

function escapeRegExp (str = '') {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function textHasPersistentShield (text, tables = []) {
  const cleaned = stripHtml(text)
  const isParrySkill = /护盾持续至元素战技施放完毕/.test(cleaned) ||
    (/举起(?:武器|盾牌)/.test(cleaned) && /松开技能/.test(cleaned))
  if (isParrySkill) {
    return false
  }
  const sentences = splitSentences(cleaned)
  for (const s of sentences) {
    if (/结晶反应产生的护盾|护盾庇护下/.test(s)) {
      continue
    }
    if (/(?:形成|生成|产生|提供|创造|赋予|展开|转化为)[^。；\n]{0,24}护盾/.test(s)) {
      return true
    }
  }
  return tables.some(tb => /护盾(?:基础|最大)?吸收量|护盾持续时间/.test(tb?.name || ''))
}

function textHasResShred (text, charName = '') {
  const selfReg = charName
    ? new RegExp(`(?:自身|${escapeRegExp(charName)})的?(?:所有)?(?:元素|物理)?抗性(?:与物理抗性)?[^，。；\\n提增]{0,6}降低`)
    : /自身的?(?:所有)?(?:元素|物理)?抗性(?:与物理抗性)?[^，。；\n提增]{0,6}降低/
  for (const s of splitSentences(text)) {
    if (selfReg.test(s)) {
      continue
    }
    if (/(?:敌人|目标)[^。；\n]{0,36}抗性[^，。；\n提增]{0,6}降低|降低[^。；\n]{0,24}(?:敌人|目标)[^。；\n]{0,20}抗性|(?:元素|物理|全元素)抗性[^，。；\n提增]{0,6}降低/.test(s)) {
      return true
    }
  }
  return false
}

function textHasDefShred (text, charName = '') {
  const selfReg = charName
    ? new RegExp(`(?:自身|${escapeRegExp(charName)})的?(?:所有)?防御力[^，。；\\n提增]{0,6}降低`)
    : /自身的?(?:所有)?防御力[^，。；\n提增]{0,6}降低/
  for (const s of splitSentences(text)) {
    if (selfReg.test(s)) {
      continue
    }
    if (/(?:防御力[^，。；\n提增]{0,6}降低\d+%|降低\d+%?防御力|(?:敌人|目标)[^。；\n]{0,24}防御力[^，。；\n提增]{0,6}降低|降低[^。；\n]{0,20}(?:敌人|目标)[^。；\n]{0,16}防御力)/.test(s)) {
      return true
    }
  }
  return false
}

function textHasConsTeamHeal (text) {
  for (const s of splitSentences(text)) {
    if (/(?:为队伍中|为附近|为当前场上|为当前角色|为领域内|为所有角色|为其他角色|使队伍中|使附近)[^。；\n]{0,28}(?:恢复|回复)生命值|(?:恢复|回复)队伍中[^。；\n]{0,20}生命值/.test(s)) {
      return true
    }
  }
  return false
}

/**
 * 从 miao 角色 detail 中提取护盾 / 减抗 / 减防 / 命座治疗的最早解锁命座（0 表示基础技能/固有天赋自带，Infinity 表示无）
 * @param {object} character miao Character 模型或 detail 对象
 * @returns {{shield: number, resShred: number, defShred: number, consHeal: number}}
 */
export function extractCharacterCapabilities (character) {
  const empty = { shield: Infinity, resShred: Infinity, defShred: Infinity, consHeal: Infinity }
  if (!character) {
    return empty
  }
  const cacheKey = character.id
    ? `${character.id}:${character.isTraveler ? (character.elem || '') : ''}`
    : ''
  if (cacheKey && capabilityCache.has(cacheKey)) {
    return capabilityCache.get(cacheKey)
  }

  const detail = character.detail || character
  const charName = character.name || detail?.name || ''
  const passives = Array.isArray(detail?.passive) ? detail.passive : []
  const talents = detail?.talent && typeof detail.talent === 'object' ? Object.values(detail.talent) : []
  const cons = detail?.cons || {}

  const result = { ...empty }

  for (const t of talents) {
    const text = Array.isArray(t?.desc) ? t.desc.join('\n') : ''
    const tables = Array.isArray(t?.tables) ? t.tables : []
    if (result.shield > 0 && textHasPersistentShield(text, tables)) result.shield = 0
    if (result.resShred > 0 && textHasResShred(text, charName)) result.resShred = 0
    if (result.defShred > 0 && textHasDefShred(text, charName)) result.defShred = 0
  }

  for (const p of passives) {
    const text = [p?.name || '', ...(Array.isArray(p?.desc) ? p.desc : [])].join('\n')
    if (result.shield > 0 && textHasPersistentShield(text)) result.shield = 0
    if (result.resShred > 0 && textHasResShred(text, charName)) result.resShred = 0
    if (result.defShred > 0 && textHasDefShred(text, charName)) result.defShred = 0
  }

  for (let c = 1; c <= 6; c++) {
    const item = cons[c] || cons[String(c)]
    if (!item) continue
    const text = [item.name || '', ...(Array.isArray(item.desc) ? item.desc : [])].join('\n')
    if (result.shield > c && textHasPersistentShield(text)) result.shield = c
    if (result.resShred > c && textHasResShred(text, charName)) result.resShred = c
    if (result.defShred > c && textHasDefShred(text, charName)) result.defShred = c
    if (result.consHeal > c && textHasConsTeamHeal(text)) result.consHeal = c
  }

  if (cacheKey) {
    capabilityCache.set(cacheKey, result)
  }
  return result
}

function getUnlockedCons (avatar) {
  return (!avatar?.isUnowned && typeof avatar?.cons === 'number') ? avatar.cons : 0
}

/**
 * 解析角色体型（当前复用 miao wifeData.daughter 识别萝莉）
 * @param {number|string} id
 * @param {object} [wifeData]
 * @returns {'loli'|''}
 */
export function resolveCharacterBody (id, wifeData) {
  const numId = Number(id)
  if (wifeData?.daughter?.[numId] || wifeData?.daughter?.[id]) {
    return 'loli'
  }
  return ''
}

/**
 * 提取角色在当前命座下具备的生存 / 削弱能力集合
 * 口径：已拥有角色 = 0 命基础 + 当前已解锁命座；未拥有角色 = 0 命基础
 * @param {object} avatar
 * @param {object} character
 * @param {object} [usefulAttr]
 * @returns {{survival: Set<string>, debuff: Set<string>}}
 */
export function resolveCharacterRoles (avatar, character, usefulAttr) {
  const survival = new Set()
  const debuff = new Set()
  if (!avatar && !character) {
    return { survival, debuff }
  }
  const unlockedCons = getUnlockedCons(avatar)
  const cap = extractCharacterCapabilities(character)
  const isTraveler = Boolean(character?.isTraveler || isTravelerId(character?.id ?? avatar?.id))
  const name = isTraveler ? '旅行者' : (character?.name || avatar?.name || '')

  if ((Number(usefulAttr?.[name]?.heal) > 0) || cap.consHeal <= unlockedCons) {
    survival.add('heal')
  }
  if (cap.shield <= unlockedCons) {
    survival.add('shield')
  }
  if (cap.resShred <= unlockedCons) {
    debuff.add('resShred')
  }
  if (cap.defShred <= unlockedCons) {
    debuff.add('defShred')
  }

  return { survival, debuff }
}

/**
 * 解析角色性别（优先读取 miao wifeData，再回退兜底表）
 * @param {number|string} id 角色 ID
 * @param {object} [wifeData] Meta.getMeta('gs', 'char')?.wifeData
 * @returns {'female'|'male'|''}
 */
export function resolveCharacterGender (id, wifeData) {
  const numId = Number(id)
  if (wifeData) {
    if (wifeData.girlfriend?.[numId] || wifeData.daughter?.[numId] || wifeData.girlfriend?.[id] || wifeData.daughter?.[id]) {
      return 'female'
    }
    if (wifeData.boyfriend?.[numId] || wifeData.son?.[numId] || wifeData.boyfriend?.[id] || wifeData.son?.[id]) {
      return 'male'
    }
  }
  return GENDER_FALLBACK[numId] || ''
}

/**
 * 从 miao Material 元数据获取支持的地区列表（带缓存）
 * @param {object} Material miao Material 模型
 * @returns {string[]}
 */
export function getRegionNames (Material) {
  if (!regionNamesCache?.length) {
    const names = new Set()
    if (typeof Material?.forEach === 'function') {
      Material.forEach('talent', (material) => {
        if (material.city) {
          names.add(material.city)
        }
      })
    }
    if (names.size > 0) {
      names.add('其他')
      regionNamesCache = [...names]
    } else {
      return ['其他']
    }
  }
  return regionNamesCache
}

/**
 * 解析角色所属地区（特例表优先，其次由天赋书所属地区自动推导并缓存）
 * @param {object} avatar
 * @param {object} character
 * @param {object} Material miao Material 模型
 * @returns {string}
 */
export function resolveCharacterRegion (avatar, character, Material) {
  const numId = Number(character?.id ?? avatar?.id)
  if (REGION_OVERRIDE[numId] !== undefined) {
    return REGION_OVERRIDE[numId]
  }
  if (character?.isTraveler || isTravelerId(numId)) {
    return '其他'
  }
  if (!Number.isNaN(numId) && characterRegionCache.has(numId)) {
    return characterRegionCache.get(numId)
  }
  const talent = character?.materials?.talent
  const city = talent && typeof Material?.get === 'function' ? (Material.get(talent, 'gs')?.city || '') : ''
  if (!Number.isNaN(numId) && city) {
    characterRegionCache.set(numId, city)
  }
  return city
}

/**
 * 基于 miao 通用圣遗物权重 usefulAttr，提取角色在沙/杯/头三个部位满权重的主词条集合
 * @param {object} avatar
 * @param {object} character
 * @param {object} [usefulAttr] Meta.getMeta('gs', 'arti')?.usefulAttr
 * @returns {{sands: Set<string>, goblet: Set<string>, circlet: Set<string>}}
 */
export function extractCharacterArtiMains (avatar, character, usefulAttr) {
  const empty = { sands: new Set(), goblet: new Set(), circlet: new Set() }
  if (!usefulAttr) {
    return empty
  }
  const isTraveler = Boolean(character?.isTraveler || isTravelerId(character?.id ?? avatar?.id))
  const name = isTraveler ? '旅行者' : (character?.name || avatar?.name || '')
  if (!name) {
    return empty
  }
  const weight = usefulAttr[name]
  if (!weight || typeof weight !== 'object') {
    return empty
  }

  const elem = getAvatarElem(avatar, character)
  const cacheKey = isTraveler ? `${name}:${elem}` : name

  let cached = artiMainCache.get(usefulAttr)
  if (!cached) {
    cached = new Map()
    artiMainCache.set(usefulAttr, cached)
  }
  if (cached.has(cacheKey)) {
    return cached.get(cacheKey)
  }

  const result = { sands: new Set(), goblet: new Set(), circlet: new Set() }
  for (const [slot, keys] of Object.entries(ARTI_SLOT_KEYS)) {
    let maxWeight = 0
    for (const key of keys) {
      const val = Number(weight[key]) || 0
      if (val > maxWeight) {
        maxWeight = val
      }
    }
    if (maxWeight <= 0) {
      continue
    }
    for (const key of keys) {
      if ((Number(weight[key]) || 0) >= maxWeight) {
        result[slot].add(key)
        if (slot === 'goblet' && key === 'dmg' && elem && elem !== 'multi') {
          result.goblet.add(`dmg:${elem}`)
        }
        if (slot === 'circlet' && (key === 'cpct' || key === 'cdmg')) {
          result.circlet.add('crit')
        }
      }
    }
  }

  cached.set(cacheKey, result)
  return result
}

function getCategoryMatchOrder (category, avatar, character, filters, context) {
  if (category === 'star') {
    const pos = filters.tokenOrder.star.get(Number(avatar.star))
    return pos === undefined ? Infinity : pos
  }
  if (category === 'weapon') {
    const pos = filters.tokenOrder.weapon.get(character?.weaponTypeName || '')
    return pos === undefined ? Infinity : pos
  }
  if (category === 'element') {
    const pos = filters.tokenOrder.element.get(getAvatarElem(avatar, character))
    return pos === undefined ? Infinity : pos
  }
  if (category === 'gender') {
    const gender = typeof context?.getGender === 'function'
      ? context.getGender(avatar, character)
      : resolveCharacterGender(avatar.id, context?.wifeData)
    const pos = filters.tokenOrder.gender.get(gender)
    return pos === undefined ? Infinity : pos
  }
  if (category === 'body') {
    const body = typeof context?.getBody === 'function'
      ? context.getBody(avatar, character)
      : resolveCharacterBody(avatar.id, context?.wifeData)
    const pos = filters.tokenOrder.body.get(body)
    return pos === undefined ? Infinity : pos
  }
  if (category === 'survival' || category === 'debuff') {
    const roles = typeof context?.getRoles === 'function'
      ? context.getRoles(avatar, character)
      : resolveCharacterRoles(avatar, character, context?.usefulAttr)
    const roleSet = roles?.[category]
    if (!roleSet || roleSet.size === 0) {
      return Infinity
    }
    let best = Infinity
    for (const tag of roleSet) {
      const pos = filters.tokenOrder[category].get(tag)
      if (pos !== undefined && pos < best) {
        best = pos
      }
    }
    return best
  }
  if (category === 'system') {
    const systems = typeof context?.getSystems === 'function'
      ? context.getSystems(avatar, character)
      : extractCharacterSystems(character)
    let best = Infinity
    for (const sys of systems) {
      const pos = filters.tokenOrder.system.get(sys)
      if (pos !== undefined && pos < best) {
        best = pos
      }
    }
    return best
  }
  if (category === 'region') {
    const region = typeof context?.getRegion === 'function'
      ? context.getRegion(avatar, character)
      : resolveCharacterRegion(avatar, character, context?.Material)
    const pos = filters.tokenOrder.region.get(region)
    return pos === undefined ? Infinity : pos
  }
  if (category === 'sands' || category === 'goblet' || category === 'circlet') {
    const artiMains = typeof context?.getArtiMains === 'function'
      ? context.getArtiMains(avatar, character)
      : extractCharacterArtiMains(avatar, character, context?.usefulAttr)
    const slotSet = artiMains?.[category]
    if (!slotSet || slotSet.size === 0) {
      return Infinity
    }
    let best = Infinity
    for (const stat of slotSet) {
      const pos = filters.tokenOrder[category].get(stat)
      if (pos !== undefined && pos < best) {
        best = pos
      }
    }
    return best
  }
  return Infinity
}

function getAttrSortKey (avatar, character, filters, context) {
  if (!avatar || !filters.hasAttrFilter) {
    return null
  }
  const key = []
  for (const category of filters.attrOrder) {
    const pos = getCategoryMatchOrder(category, avatar, character, filters, context)
    if (pos === Infinity) {
      return null
    }
    key.push(pos)
  }
  return key
}

function getCharMatchOrder (avatar, filters, character) {
  if (!avatar || !filters.hasCharFilter) {
    return Infinity
  }
  const key = getCharacterKey(avatar.id, character)
  const order = filters.tokenOrder.character.get(key)
  return order === undefined ? Infinity : order
}

function compareSortKeys (a, b) {
  const len = Math.min(a.sortKey.length, b.sortKey.length)
  for (let i = 0; i < len; i++) {
    if (a.sortKey[i] !== b.sortKey[i]) {
      return a.sortKey[i] - b.sortKey[i]
    }
  }
  if (a.sortKey.length !== b.sortKey.length) {
    return a.sortKey.length - b.sortKey.length
  }
  return a.origIdx - b.origIdx
}

/**
 * 解析筛选文本
 * @param {string} input 例如 "五星 雷系 女 魔导 钟离"
 * @param {{resolveCharacter?: (token: string) => any, regionNames?: string[]}} [options]
 */
export function parseFilters (input = '', options = {}) {
  const { resolveCharacter, regionNames = [] } = options
  const filters = {
    stars: new Set(),
    weapons: new Set(),
    elements: new Set(),
    genders: new Set(),
    bodies: new Set(),
    systems: new Set(),
    survivals: new Set(),
    debuffs: new Set(),
    regions: new Set(),
    sands: new Set(),
    goblets: new Set(),
    circlets: new Set(),
    characters: new Map(),
    attrOrder: [],
    tokenOrder: {
      star: new Map(),
      weapon: new Map(),
      element: new Map(),
      gender: new Map(),
      body: new Map(),
      system: new Map(),
      survival: new Map(),
      debuff: new Map(),
      region: new Map(),
      sands: new Map(),
      goblet: new Map(),
      circlet: new Map(),
      character: new Map()
    },
    isAll: false,
    uid: '',
    hasAttrFilter: false,
    hasArtiFilter: false,
    hasRoleFilter: false,
    hasCharFilter: false,
    hasFilter: false,
    unknown: [],
    summary: '全部',
    title: '角色：全部'
  }

  const rawTokens = String(input || '')
    .split(/[\s,，、/|+]+/)
    .map(t => t.trim())
    .filter(Boolean)

  let order = 0
  let firstAttrOrder = Infinity
  let firstCharOrder = Infinity

  const recordAttr = (category, set, value) => {
    set.add(value)
    if (!filters.attrOrder.includes(category)) {
      filters.attrOrder.push(category)
    }
    if (!filters.tokenOrder[category].has(value)) {
      if (firstAttrOrder === Infinity) {
        firstAttrOrder = order
      }
      filters.tokenOrder[category].set(value, order++)
    }
  }

  for (const token of rawTokens) {
    if (token === '全部' || token === '所有') {
      filters.isAll = true
      continue
    }
    if (UID_REG.test(token)) {
      if (!filters.uid) {
        filters.uid = token
      }
      continue
    }

    const lower = token.toLowerCase()
    if (STAR_ALIASES[token] !== undefined) {
      recordAttr('star', filters.stars, STAR_ALIASES[token])
      continue
    }
    if (WEAPON_ALIASES[token] !== undefined) {
      recordAttr('weapon', filters.weapons, WEAPON_ALIASES[token])
      continue
    }
    if (WEAPON_ALIASES[lower] !== undefined) {
      recordAttr('weapon', filters.weapons, WEAPON_ALIASES[lower])
      continue
    }
    if (ELEMENT_ALIASES[token] !== undefined) {
      recordAttr('element', filters.elements, ELEMENT_ALIASES[token])
      continue
    }
    if (ELEMENT_ALIASES[lower] !== undefined) {
      recordAttr('element', filters.elements, ELEMENT_ALIASES[lower])
      continue
    }
    if (GENDER_ALIASES[token] !== undefined) {
      recordAttr('gender', filters.genders, GENDER_ALIASES[token])
      continue
    }
    if (GENDER_ALIASES[lower] !== undefined) {
      recordAttr('gender', filters.genders, GENDER_ALIASES[lower])
      continue
    }
    if (BODY_ALIASES[token] !== undefined) {
      recordAttr('body', filters.bodies, BODY_ALIASES[token])
      continue
    }
    if (SURVIVAL_ALIASES[token] !== undefined) {
      recordAttr('survival', filters.survivals, SURVIVAL_ALIASES[token])
      continue
    }
    if (DEBUFF_ALIASES[token] !== undefined) {
      recordAttr('debuff', filters.debuffs, DEBUFF_ALIASES[token])
      continue
    }
    if (SYSTEM_ALIASES[token] !== undefined) {
      recordAttr('system', filters.systems, SYSTEM_ALIASES[token])
      continue
    }
    if (SYSTEM_ALIASES[lower] !== undefined) {
      recordAttr('system', filters.systems, SYSTEM_ALIASES[lower])
      continue
    }
    if (REGION_ALIASES[token] !== undefined) {
      recordAttr('region', filters.regions, REGION_ALIASES[token])
      continue
    }
    if (regionNames.includes(token)) {
      recordAttr('region', filters.regions, token)
      continue
    }
    if (SANDS_ALIASES[token] !== undefined) {
      recordAttr('sands', filters.sands, SANDS_ALIASES[token])
      continue
    }
    if (GOBLET_ALIASES[token] !== undefined) {
      recordAttr('goblet', filters.goblets, GOBLET_ALIASES[token])
      continue
    }
    if (CIRCLET_ALIASES[token] !== undefined) {
      recordAttr('circlet', filters.circlets, CIRCLET_ALIASES[token])
      continue
    }

    if (typeof resolveCharacter === 'function' && !/^\d{5,}$/.test(token)) {
      const char = resolveCharacter(token)
      if (char && char.id && (!char.game || char.game === 'gs')) {
        const key = getCharacterKey(char.id, char)
        if (!filters.characters.has(key)) {
          if (firstCharOrder === Infinity) {
            firstCharOrder = order
          }
          filters.characters.set(key, {
            key,
            id: char.id,
            name: char.name || token,
            isTraveler: key === 'traveler',
            order
          })
          filters.tokenOrder.character.set(key, order++)
        }
        continue
      }
    }

    filters.unknown.push(token)
  }

  filters.hasAttrFilter = filters.attrOrder.length > 0
  filters.hasArtiFilter = filters.sands.size > 0 || filters.goblets.size > 0 || filters.circlets.size > 0
  filters.hasRoleFilter = filters.survivals.size > 0 || filters.debuffs.size > 0
  filters.hasCharFilter = filters.characters.size > 0
  filters.hasFilter = filters.hasAttrFilter || filters.hasCharFilter

  const attrLabels = []
  for (const category of filters.attrOrder) {
    if (category === 'star') {
      attrLabels.push([...filters.stars].map(star => star === 5 ? '五星' : '四星').join('/'))
    } else if (category === 'weapon') {
      attrLabels.push([...filters.weapons].join('/'))
    } else if (category === 'element') {
      attrLabels.push([...filters.elements].map(elem => ELEMENT_TITLES[elem]).join('/'))
    } else if (category === 'gender') {
      attrLabels.push([...filters.genders].map(g => GENDER_TITLES[g]).join('/'))
    } else if (category === 'body') {
      attrLabels.push([...filters.bodies].map(b => BODY_TITLES[b]).join('/'))
    } else if (category === 'system') {
      attrLabels.push([...filters.systems].map(s => SYSTEM_TITLES[s]).join('/'))
    } else if (category === 'survival') {
      attrLabels.push([...filters.survivals].map(s => SURVIVAL_TITLES[s]).join('/'))
    } else if (category === 'debuff') {
      attrLabels.push([...filters.debuffs].map(d => DEBUFF_TITLES[d]).join('/'))
    } else if (category === 'region') {
      attrLabels.push([...filters.regions].join('/'))
    } else if (category === 'sands') {
      attrLabels.push([...filters.sands].map(s => SANDS_TITLES[s]).join('/'))
    } else if (category === 'goblet') {
      attrLabels.push([...filters.goblets].map(g => GOBLET_TITLES[g]).join('/'))
    } else if (category === 'circlet') {
      attrLabels.push([...filters.circlets].map(c => CIRCLET_TITLES[c]).join('/'))
    }
  }
  const attrSummary = attrLabels.join(' ')
  const charSummary = [...filters.characters.values()].map(c => c.name).join('/')

  if (attrSummary && charSummary) {
    filters.summary = firstAttrOrder <= firstCharOrder
      ? `${attrSummary} + ${charSummary}`
      : `${charSummary} + ${attrSummary}`
  } else {
    filters.summary = attrSummary || charSummary || '全部'
  }
  filters.title = `角色：${filters.summary}`

  return filters
}

/**
 * 判断单个角色是否满足筛选条件
 * @param {object} avatar miao 角色详情
 * @param {object} filters parseFilters 返回值
 * @param {object} character miao Character 模型
 * @param {object} [context] { wifeData, getGender, getSystems, getRegion }
 */
export function matchAvatar (avatar, filters, character, context) {
  if (!avatar) {
    return false
  }
  if (!filters.hasFilter) {
    return true
  }
  return getAttrSortKey(avatar, character, filters, context) !== null || getCharMatchOrder(avatar, filters, character) !== Infinity
}

/**
 * 执行筛选并按筛选条件顺序排序（同一条件组内保持原有顺序）
 * @param {object[]} avatars 角色列表（默认已按 miao 规则排序）
 * @param {object} filters parseFilters 返回值
 * @param {(avatar: object) => any} getCharacter 获取 miao Character 模型的方法
 * @param {object} [context] { wifeData, getGender, getSystems, getRegion }
 * @returns {object[]}
 */
export function filterAndSortAvatars (avatars, filters, getCharacter, context) {
  if (!Array.isArray(avatars) || !filters?.hasFilter) {
    return avatars
  }

  const matched = []
  for (let origIdx = 0; origIdx < avatars.length; origIdx++) {
    const avatar = avatars[origIdx]
    const character = typeof getCharacter === 'function' ? getCharacter(avatar) : null
    const attrKey = getAttrSortKey(avatar, character, filters, context)
    const charOrder = getCharMatchOrder(avatar, filters, character)
    if (attrKey === null && charOrder === Infinity) {
      continue
    }

    const sortKey = attrKey !== null
      ? (charOrder < attrKey[0] ? [charOrder] : attrKey)
      : [charOrder]

    matched.push({ avatar, origIdx, sortKey })
  }

  matched.sort(compareSortKeys)
  return matched.map(item => item.avatar)
}
