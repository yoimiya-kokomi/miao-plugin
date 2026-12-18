import { Common, Meta, Cfg } from '#miao'
import { MysApi, Player, Character, Material } from '#miao.models'
import { FILTER_HINT, filterAndSortAvatars, parseFilters, getCharacterKey, getRegionNames } from './CharacterFilter.js'

const CMD_PARSE = /^#((?:原神|喵喵)?角色)\s+([\s\S]+)$/
const WEAPON_TYPES = ['sword', 'claymore', 'polearm', 'bow', 'catalyst']
const MANEKIN_IDS = new Set([10000117, 10000118])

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
  async help (e) {
    const regions = getRegionNames(Material)
      .map(r => r === '其他' ? '其他（异界）' : r)
      .join(' / ')

    const entries = [
      {
        cmd: '#角色 <筛选条件>',
        desc: '展示符合筛选条件（含未拥有）的角色。（亦可用#喵喵角色）'
      },
      {
        cmd: '#角色 全部',
        desc: '展示全部自机角色（单独发 #角色 是旧版总览页）'
      },
      {
        cmd: '#练度统计 <筛选条件>',
        desc: '为原 #练度统计 增加更多可选的筛选维度（亦可用#角色列表）'
      },
      {
        cmd: '附带 UID 查询',
        desc: '筛选指令中可指定UID，如 #角色 123456789 火 水 钟离'
      }
    ]

    const dimensions = [
      { name: '星级', values: '五星 / 5星 / 五 / 5、四星 / 4星 / 四 / 4' },
      { name: '武器类型', values: '单手剑（剑）、双手剑（大剑）、长柄武器（长柄 / 长枪 / 枪）、弓、法器' },
      { name: '元素类型', values: '风 / 岩 / 雷 / 草 / 水 / 火 / 冰（可加“系”或“元素”）' },
      { name: '地区归属', values: regions },
      { name: '性别 / 体型', values: '男（男性 / 男生）、女（女性 / 女生）；萝莉' },
      { name: '机制体系', values: '星体系（星烁 / 星耀 / 极星）、月体系（月兆 / 月曜）、魔导（魔导体系）、夜魂（夜魂体系）、芒荒（始基力）、芒性（芒）、荒性（荒）' },
      { name: '生存能力', values: '治疗（奶 / 奶妈）、护盾（盾 / 盾辅）' },
      { name: '削弱能力', values: '减抗、减防' },
      { name: '圣遗物 · 沙漏', values: '生命沙、攻击沙、防御沙、精通沙、充能沙（可加“漏”）' },
      { name: '圣遗物 · 杯子', values: '生命杯、攻击杯、防御杯、精通杯、属伤杯（元素杯 / 增伤杯）、物伤杯、七元素伤杯（如 冰伤杯 / 冰杯、火伤杯 / 火杯…）' },
      { name: '圣遗物 · 头冠', values: '生命头、攻击头、防御头、精通头、治疗头、暴击头、暴伤头（爆伤头）、双暴头（双爆头）（可加“冠”）' },
      { name: '指定角色名', values: '任意原神角色官名或喵喵别名（如 雷神、万叶、草神、旅行者、草主）；与上述条件取并集额外加入' }
    ]

    const examples = [
      { cmd: '#角色 冰 水 火 钟离 万叶', desc: '用来查看剧诗元素 + 特邀角色' },
      { cmd: '#角色 生命头  /  #角色 冰伤杯', desc: '刷出胚子时，查看适配角色' },
      { cmd: '#角色 生命沙 生命杯 生命头', desc: '跨部位取交集，筛选「生生生」全生命配装角色' },
      { cmd: '#角色 奶 减抗  /  #角色 盾 减抗', desc: '筛选兼具生存与减抗能力的辅助（含当前账号已解锁命座）' },
      { cmd: '#角色 奶 盾  /  #角色 减抗 减防', desc: '同类别取并集，有奶或者有盾的角色' },
      { cmd: '#练度统计 女 星体系', desc: '采用明细表格对比符合条件角色的练度、好感与圣遗物评分' }
    ]

    const imgBase64 = await Common.render('character/character-filter-help', {
      save_id: 'character-filter-help',
      entries,
      dimensions,
      examples
    }, { e, scale: 1.4, retType: 'base64' })

    if (!imgBase64) {
      e.reply('角色筛选帮助图片生成失败，请稍后重试')
      return true
    }

    await e.reply(imgBase64)
    return true
  },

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
      regionNames: getRegionNames(Material)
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
    const usefulAttr = Meta.getMeta('gs', 'arti')?.usefulAttr
    const filterContext = { wifeData, usefulAttr, Material }
    const ownedKeys = new Set(avatars.map(avatar => getCharacterKey(avatar.id, avatar)))

    if (filters.hasFilter) {
      avatars = filterAndSortAvatars(
        avatars,
        filters,
        avatar => Character.get({ id: avatar.id, elem: avatar.elem }, 'gs') || Character.get(avatar.id, 'gs'),
        filterContext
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
      ? filterAndSortAvatars(unowned, filters, char => char, filterContext)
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
      hasArtiFilter: filters.hasArtiFilter,
      hasRoleFilter: filters.hasRoleFilter,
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
