import { MysApi } from '#miao.models'
import Base from '../Base.js'
import fetch from 'node-fetch'
import { bindingState, profileGuide, replyProfileError } from './ProfileGuide.js'

export default class ProfileReq extends Base {
  constructor (e, game = 'gs') {
    super()
    this.e = e
    this.game = e.game || game
    this.uid = e.uid
  }

  static create (e, game = 'gs') {
    if (!e || !e.uid) {
      return false
    }
    // 预设面板不更新数据
    if (e.uid * 1 < 100000006) {
      return false
    }
    return new ProfileReq(e, e.game || game)
  }

  async setCd (seconds = 60) {
    let ext = new Date() * 1 + seconds * 1000
    await redis.set(`miao:profile-cd:${this.uid}`, ext + '', { EX: seconds })
  }

  async inCd () {
    let ext = await redis.get(`miao:profile-cd:${this.uid}`)
    if (!ext || isNaN(ext)) {
      return false
    }
    let cd = (new Date() * 1) - ext
    if (cd < 0 && Math.abs(cd) < 100 * 60 * 1000) {
      return Math.ceil(0 - cd / 1000)
    }
    return false
  }

  get fromMys () {
    return ['mysPanel', 'mysPanelHSR'].includes(this.serv?._cfg.id)
  }

  err (reason = '', cd = 0) {
    if (!this.e._isReplyed) {
      replyProfileError(this.e, profileGuide(this.e, this.uid, this.game, reason, this.fromMys, this.serv?.name))
    }
    if (cd) this.setCd(cd)
    return false
  }

  async requestMys () {
    const e = this.e
    const state = bindingState(e, this.uid, this.game)
    if (state === 'unbound' || state === 'mismatch') return this.err(state)

    // 初始化时由面板层提供引导，后续验证、限额等错误仍由米游社接口处理。
    const { noTips, mysSelfUid, uid } = e
    let mys
    try {
      e.noTips = true
      e.mysSelfUid = true
      mys = await MysApi.init(e, 'cookie')
    } finally {
      Object.assign(e, { noTips, mysSelfUid, uid })
    }
    if (!mys?.ckInfo?.ck) return this.err('auth')
    if (String(mys.uid) !== String(this.uid)) return this.err('mismatch')
    // 复用已校验的自身 Cookie，避免角色列表查询重新选择公共 Cookie。
    if (!await mys.getMysApi(e, 'cookie', { log: false })) return this.err('auth')
    if (this.game === 'sr') return await mys.getData('avatarInfo')

    const character = await mys.getCharacter()
    if (e._isReplyed || !Array.isArray(character?.list)) return this.err('error')
    if (!character.list.length) return this.err('empty')
    return await mys.getCharacterDetail(character.list.map(c => c.id))
  }

  log (msg) {
    logger.mark(`【面板】${this.uid} ：${msg}`)
  }

  async requestProfile (player, serv) {
    this.serv = serv
    let uid = this.uid
    let reqParam = await serv.getReqParam(uid, player.game)
    if (!this.fromMys && !reqParam.url) {
      const cmd = player.game === 'sr' ? '#喵喵设置星铁自定义地址' : '#喵喵设置自定义地址'
      return this.err(`已选择${serv.name}，但尚未配置自定义面板地址，请前往锅巴后台或使用 ${cmd} <URL> 填写`)
    }
    let cdTime = await this.inCd()
    if (cdTime && !process.argv.includes('web-debug')) {
      // return this.err(`请求过快，请${cdTime}秒后重试..`)
    }
    await this.setCd(20)
    // MysApi 会临时包装 e.reply 并标记已回复，进度提示不能占用最终回复。
    const sendProgress = this.e.reply.bind(this.e)
    const progress = setTimeout(() => {
      if (!this.e._isReplyed) sendProgress(`开始获取uid:${uid}的数据，可能会需要一定时间~`)
    }, 2000)
    // 发起请求
    this.log(`${logger.yellow('开始请求数据')}，面板服务：${serv.name}...`)
    const startTime = new Date() * 1
    let data = {}
    try {
      let params = reqParam.params || {}
      params.timeout = params.timeout || 1000 * 20
      if (this.fromMys) {
        data = await this.requestMys()
        if (this.e._isReplyed) return false
        if (!data) return this.err('error')
      } else {
        const req = await fetch(reqParam.url, params)
        data = await req.text()
      }
      const reqTime = new Date() * 1 - startTime
      this.log(`${logger.green(`请求结束，请求用时${reqTime}ms`)}，面板服务：${serv.name}...`)
      if (!this.fromMys && data[0] === '<') {
        let titleRet = /<title>(.+)<\/title>/.exec(data)
        if (titleRet && titleRet[1]) {
          data = { error: titleRet[1] }
        } else {
          return this.err('error', 60)
        }
      } else if (!this.fromMys) {
        data = JSON.parse(data)
      }
    } catch (e) {
      logger.error('面板请求错误', e)
      return this.err('error', 60)
    } finally {
      clearTimeout(progress)
    }
    data = await serv.response(data, this, player.game)
    // 设置CD
    cdTime = serv.getCdTime(data)
    if (cdTime) {
      await this.setCd(cdTime)
    }
    if (data === false) {
      return false
    }
    serv.updatePlayer(player, data)
    cdTime = serv.getCdTime(data)
    if (cdTime) {
      await this.setCd(cdTime)
    }
    return player
  }
}
