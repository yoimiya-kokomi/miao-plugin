// 角色筛选与排序：星级 / 武器 / 元素 / 地区 / 性别 / 体系 / 指定角色名，可任意组合

export const FILTER_HINT = '支持星级、武器、元素、地区、性别、体系（星/月/魔导/夜魂/芒荒/芒性/荒性）与角色名组合，如：#角色 五星 璃月 女 钟离'

const TRAVELER_IDS = new Set([10000005, 10000007, 20000000])
const UID_REG = /^(?:18|[1-9])\d{8}$/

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

const systemTagCache = new Map()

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
      : ''
    const pos = filters.tokenOrder.region.get(region)
    return pos === undefined ? Infinity : pos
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
    systems: new Set(),
    regions: new Set(),
    characters: new Map(),
    attrOrder: [],
    tokenOrder: {
      star: new Map(),
      weapon: new Map(),
      element: new Map(),
      gender: new Map(),
      system: new Map(),
      region: new Map(),
      character: new Map()
    },
    isAll: false,
    uid: '',
    hasAttrFilter: false,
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
    } else if (category === 'system') {
      attrLabels.push([...filters.systems].map(s => SYSTEM_TITLES[s]).join('/'))
    } else if (category === 'region') {
      attrLabels.push([...filters.regions].join('/'))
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
