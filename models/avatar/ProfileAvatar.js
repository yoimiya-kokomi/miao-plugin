import AvatarUtil from './AvatarUtil.js'
import lodash from 'lodash'
import CharImg from '../character/CharImg.js'

import Serv from '../serv/Serv.js'
import { Cfg } from '#miao'

const ProfileAvatar = {

  /**
   * 更新面板数据
   * @param player
   * @param force
   * @returns {Promise<boolean|number>}
   */
  async refreshProfile (player, force = 2, fromMys = false) {
    if (!AvatarUtil.needRefresh(player._profile, force, { 0: 24, 1: 2, 2: 0 })) {
      return false
    }
    let { uid, e } = player
    if (![9, 10].includes(uid.toString().length) || !e) {
      return false
    }
    let ret = await Serv.req(e, player, fromMys)
    if (ret) {
      player._profile = new Date() * 1
      player.save()
      return player._update.length
    }
  },

  isProfile (avatar) {
    if (avatar.isSr) {
      return true
    }
    // 检查数据源
    if (!avatar._source || !['enka', 'change', 'miao', 'mgg', 'hutao', 'homo', 'mysPanel', 'customize', 'share', 'customGs'].includes(avatar._source)) {
      return false
    }
    // 检查武器及天赋
    if (avatar.isGs && (!avatar.weapon || lodash.isUndefined(avatar.weapon.promote) || !avatar.talent)) {
      return false
    }
    // 检查圣遗物词条是否完备
    if (!avatar.artis || !avatar.artis.hasAttr) {
      return false
    }
    // 检查旅行者
    if (['空', '荧'].includes(avatar.name)) {
      return !!avatar.elem
    }
    return true
  },

  getCostumeSplash (profile, game = 'gs') {
    let { char, id, name } = profile
    if (!Cfg.get('costumeSplash', true)) {
      return char.getImgs(profile._costume).splash
    }

    let costume = profile._costume
    costume = profile.char.checkCostume(costume) ? '2' : ''
    if (!Cfg.get('costumeSplash', true)) {
      return this.char.getImgs(profile._costume).splash
    }

    let nPath = `meta-${game}/character/${name}`
    let isSuper = false
    let talent = profile.talent ? lodash.map(profile.talent, (ds) => ds.original).join('') : ''
    let isGs = game === 'gs'
    if (isGs && (
      profile.cons === 6 ||
      ['ACE', 'MAX'].includes(profile.artis?.markClass) ||
      talent === '101010'
    )) {
      isSuper = true
    }

    let treeSet = ['101', '102', '103', '201', '202', '203', '204', '205', '206', '207', '208', '209', '210','301','302']
    let treeSuper = false
    if (!isGs && profile.trees) {
      treeSuper = true
      lodash.forEach(profile.trees, (tree, idx) => {
        if (!String(tree.pointId).includes(treeSet[idx])) treeSuper = false
      })
    }
    if (!isGs && (
      profile.cons === 6 ||
      ['ACE', 'MAX'].includes(profile.artis?.markClass) ||
      (talent === '6101010' && treeSuper)
    )) {
      isSuper = true
    }
    // 特殊处理开拓者的情况
    if (char.isTrailblazer) {
      // 一劳永逸
      // name = id % 2 === 0 ? '星' : '穹'
      switch (id) {
        case 8001:
        case 8003:
        case 8005:
        case 8007:
        case 8009:
        case 8011:
        case 8013:
        case 8015:
        case 8017:
          name = '穹'
          break
        case 8002:
        case 8004:
        case 8006:
        case 8008:
        case 8010:
        case 8012:
        case 8014:
        case 8016:
        case 8018:
          name = '星'
          break
      }
    }
    let defImgs = [`${nPath}/imgs/splash${costume}.webp`, `/${nPath}/imgs/splash.webp`]
    if (isSuper) {
      defImgs.unshift(`${nPath}/imgs/splash0.webp`)
    }
    // 加强版本（Pro）与原角色共用自定义面板图库
    let nameList = [name]
    let displayName = profile.char?.displayName
    if (displayName && displayName !== name) {
      nameList.push(displayName)
    }
    // 自定义面板图：彩蛋立绘（super）优先于普通立绘，同层级合并所有图库源
    for (let tier of isSuper ? ['super', 'normal'] : ['normal']) {
      for (let imgName of nameList) {
        let imgs = CharImg.getProfileImgPool(imgName, tier === 'super')
        if (imgs.length > 0) {
          return lodash.sample(imgs)
        }
      }
    }
    return CharImg.getRandomImg([], defImgs)
  },

  getServ (uid, game = 'gs') {
    return Serv.getServ(uid, game)
  }
}

export default ProfileAvatar
