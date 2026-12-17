import { Common, Meta, Cfg } from '#miao'
import { MysApi, Player, Character, Material } from '#miao.models'
import { FILTER_HINT, filterAndSortAvatars, parseFilters, getCharacterKey } from './CharacterFilter.js'

const CMD_PARSE = /^#((?:原神|喵喵)?角色)\s+([\s\S]+)$/
const WEAPON_TYPES = ['sword', 'claymore', 'polearm', 'bow', 'catalyst']
const MANEKIN_IDS = new Set([10000117, 10000118])

// 天赋书地区与实际归属不一致的角色修正（其余角色自动由天赋书所属地区推导）
const REGION_OVERRIDE = {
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

// 不计入金卡数量的免费获取角色/武器；后续新增可直接在对应数组追加
// 角色按名称精确匹配，或按“名称·后缀”前缀匹配（如“奇偶”）；“旅行者”匹配所有旅行者形态
const FREE_GOLD = {
  characters: ['旅行者', '埃洛伊', '奇偶'],
  weapons: ['星锋剑']
}

// 常驻池五星内容，不计入限定金；后续官方常驻池调整后可直接在对应数组追加
const STANDARD_GOLD = {
  characters: ['迪卢克', '琴', '七七', '莫娜', '刻晴', '提纳里', '迪希雅', '梦见月瑞希'],
  weapons: ['天空之翼', '阿莫斯之弓', '天空之刃', '风鹰剑', '天空之傲', '狼的末路', '天空之脊', '和璞鸢', '天空之卷', '四风原典']
}

function matchCharacterNames (list, avatar, character) {
  if (!list?.length) {
    return false
  }
  if (character?.isTraveler && list.includes('旅行者')) {
    return true
  }
  const names = [character?.name, character?.displayName, character?.abbr, avatar?.name].filter(Boolean)
  return list.some(item => {
    if (item === '旅行者') {
      return false
    }
    return names.some(name => name === item || name.startsWith(`${item}·`))
  })
}

function matchWeaponNames (list, weapon) {
  if (!weapon || !list?.length) {
    return false
  }
  return list.includes(weapon.name) || list.includes(weapon.abbr)
}

function isFreeCharacter (avatar, character) {
  return matchCharacterNames(FREE_GOLD.characters, avatar, character)
}

function isFreeWeapon (weapon) {
  return matchWeaponNames(FREE_GOLD.weapons, weapon)
}

function isStandardCharacter (avatar, character) {
  return matchCharacterNames(STANDARD_GOLD.characters, avatar, character)
}

function isStandardWeapon (weapon) {
  return matchWeaponNames(STANDARD_GOLD.weapons, weapon)
}

function calcGoldStats (avatars) {
  let goldCount = 0
  let limitedGoldCount = 0
  for (const avatar of avatars) {
    if (!avatar) {
      continue
    }
    const character = Character.get(avatar.id, 'gs')
    if (Number(avatar.star) === 5 && !isFreeCharacter(avatar, character)) {
      const count = (Number(avatar.cons) || 0) + 1
      goldCount += count
      if (!isStandardCharacter(avatar, character)) {
        limitedGoldCount += count
      }
    }
    const weapon = avatar.weapon
    if (weapon && Number(weapon.star) === 5 && !isFreeWeapon(weapon)) {
      const count = Math.max(Number(weapon.affix) || 1, 1)
      goldCount += count
      if (!isStandardWeapon(weapon)) {
        limitedGoldCount += count
      }
    }
  }
  return { goldCount, limitedGoldCount }
}

let regionNamesCache = null
const characterRegionCache = new Map()

function getRegionNames () {
  if (!regionNamesCache?.length) {
    const names = new Set()
    Material.forEach('talent', (material) => {
      if (material.city) {
        names.add(material.city)
      }
    })
    if (names.size > 0) {
      names.add('其他')
      regionNamesCache = [...names]
    } else {
      return ['其他']
    }
  }
  return regionNamesCache
}

function getCharacterRegion (avatar, character) {
  const numId = Number(character?.id ?? avatar?.id)
  if (REGION_OVERRIDE[numId] !== undefined) {
    return REGION_OVERRIDE[numId]
  }
  if (character?.isTraveler) {
    return '其他'
  }
  if (!Number.isNaN(numId) && characterRegionCache.has(numId)) {
    return characterRegionCache.get(numId)
  }
  const talent = character?.materials?.talent
  const city = talent ? (Material.get(talent, 'gs')?.city || '') : ''
  if (!Number.isNaN(numId) && city) {
    characterRegionCache.set(numId, city)
  }
  return city
}

function getUnownedDedupKey (char) {
  const numId = Number(char.id)
  if (MANEKIN_IDS.has(numId)) {
    return 'manekin'
  }
  return getCharacterKey(char.id, char)
}

function toUnownedAvatar (char) {
  const weaponType = String(char.weaponType || '').toLowerCase()
  const elem = char.elem === 'multi' ? 'anemo' : char.elem
  return {
    id: char.id,
    name: char.name,
    abbr: char.abbr || char.displayName || char.name,
    star: char.star,
    elem,
    face: char.face,
    qFace: char.qFace,
    side: char.side,
    gacha: char.gacha,
    level: 1,
    cons: 0,
    talent: {
      a: { level: 1, original: 1 },
      e: { level: 1, original: 1 },
      q: { level: 1, original: 1 }
    },
    equipmentUnknown: true,
    weaponType: WEAPON_TYPES.includes(weaponType) ? weaponType : '',
    isUnowned: true
  }
}

const CharacterList = {
  async render (e) {
    const rawMsg = (e.original_msg || e.msg || '').trim()
    if (e.isSr || /星铁/.test(rawMsg) || rawMsg.startsWith('*')) {
      return false
    }

    const cmdMatch = CMD_PARSE.exec(rawMsg)
    if (!cmdMatch) {
      return false
    }

    const pageTitle = `#${cmdMatch[1] || '角色'}`
    const filterText = (cmdMatch[2] || '').trim()
    const filters = parseFilters(filterText, {
      resolveCharacter: token => Character.get(token, 'gs'),
      regionNames: getRegionNames()
    })

    // 纯数字（如 #角色 123456789）或完全无法识别的非筛选词，交给原有 avatarList 或其他插件处理
    if (!filters.hasFilter && !filters.isAll) {
      return false
    }

    if (filters.unknown.length) {
      e.reply(`无法识别的筛选条件：${filters.unknown.join('、')}\n${FILTER_HINT}`)
      return true
    }

    e.isSr = false
    e.game = 'gs'

    const mys = await MysApi.init(e)
    if (!mys || !mys.uid) {
      return false
    }
    const uid = mys.uid
    const player = Player.create(e, 'gs')

    let avatars = await player.refreshAndGetAvatarData({
      index: 2,
      detail: 1,
      talent: 1,
      rank: true,
      materials: false,
      retType: 'array',
      sort: true
    })

    if (!avatars || avatars.length === 0) {
      e._isReplyed || e.reply(`查询失败，暂未获得#${uid}角色数据，请绑定CK或 #更新面板`)
      return true
    }

    const wifeData = Meta.getMeta('gs', 'char')?.wifeData
    const ownedKeys = new Set(avatars.map(avatar => getCharacterKey(avatar.id, avatar)))

    if (filters.hasFilter) {
      avatars = filterAndSortAvatars(
        avatars,
        filters,
        avatar => Character.get({ id: avatar.id, elem: avatar.elem }, 'gs') || Character.get(avatar.id, 'gs'),
        { wifeData, getRegion: getCharacterRegion }
      )
    }

    // 顶部数量与金数只统计当前筛选出的已拥有角色；未拥有角色不计入其中
    const ownedCount = avatars.length
    const { goldCount, limitedGoldCount } = calcGoldStats(avatars)
    const hasManekin = ownedKeys.has('10000117') || ownedKeys.has('10000118')

    const unowned = []
    Character.forEach((char) => {
      const charKey = getCharacterKey(char.id, char)
      if (ownedKeys.has(charKey)) {
        return
      }
      if (hasManekin && MANEKIN_IDS.has(Number(char.id))) {
        return
      }
      unowned.push(char)
    }, Cfg.get('notReleasedData') ? 'official' : 'release', 'gs')

    // 未拥有角色基础顺序：五星在前、四星在后；有筛选时再按与已拥有区一致的筛选条件排序，最后对同组角色去重
    unowned.sort((a, b) => (Number(b.star) || 0) - (Number(a.star) || 0))
    const filteredUnowned = filters.hasFilter
      ? filterAndSortAvatars(unowned, filters, char => char, { wifeData, getRegion: getCharacterRegion })
      : unowned

    const seenUnowned = new Set()
    const matchedUnowned = []
    for (const char of filteredUnowned) {
      const dedupKey = getUnownedDedupKey(char)
      if (seenUnowned.has(dedupKey)) {
        continue
      }
      seenUnowned.add(dedupKey)
      matchedUnowned.push(char)
    }

    avatars = [
      ...avatars,
      ...matchedUnowned.map(toUnownedAvatar)
    ]

    if (avatars.length === 0) {
      e.reply(`没有找到符合筛选条件的角色：${filters.summary}`)
      return true
    }

    const updateTime = player.getUpdateTime() || {}
    const updateText = [
      updateTime.mys ? `米游社 ${updateTime.mys}` : '',
      updateTime.profile ? `#更新面板 ${updateTime.profile}` : ''
    ].filter(Boolean).join(' · ') || '暂无'

    const imgBase64 = await Common.render('character/character-list', {
      save_id: uid,
      uid,
      avatars,
      ownedCount,
      goldCount,
      limitedGoldCount,
      totalCount: avatars.length,
      pageTitle,
      filterTitle: filters.title,
      filterHint: FILTER_HINT,
      updateText
    }, { e, scale: 1.2, retType: 'base64' })

    if (!imgBase64) {
      e.reply('角色列表图片生成失败，请稍后重试')
      return true
    }

    await e.reply(imgBase64)
    return true
  }
}

export default CharacterList
