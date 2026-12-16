import { Common, Meta } from '#miao'
import { MysApi, Player, Character } from '#miao.models'
import { FILTER_HINT, filterAndSortAvatars, parseFilters } from './CharacterFilter.js'

const CMD_PARSE = /^#((?:原神|喵喵)?角色)\s+([\s\S]+)$/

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
      resolveCharacter: token => Character.get(token, 'gs')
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

    if (filters.hasFilter) {
      const wifeData = Meta.getMeta('gs', 'char')?.wifeData
      avatars = filterAndSortAvatars(
        avatars,
        filters,
        avatar => Character.get({ id: avatar.id, elem: avatar.elem }, 'gs') || Character.get(avatar.id, 'gs'),
        { wifeData }
      )
      if (avatars.length === 0) {
        e.reply(`没有找到符合筛选条件的角色：${filters.summary}`)
        return true
      }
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
