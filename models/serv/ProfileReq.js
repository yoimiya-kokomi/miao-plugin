import { MysApi } from '#miao.models'
import Base from '../Base.js'
import { fetchShowcase, requestError } from './ShowcaseRequest.js'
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

  async requestProfile (player, serv, fallback) {
    this.serv = serv
    const { uid } = this
    const { url, params = {} } = await serv.getReqParam(uid, player.game)
    if (!this.fromMys && !url) {
      const cmd = player.game === 'sr' ? '#喵喵设置星铁自定义地址' : '#喵喵设置自定义地址'
      return this.err(`已选择${serv.name}，但尚未配置自定义面板地址，请前往锅巴后台或使用 ${cmd} <URL> 填写`)
    }
    await this.setCd(20)
    // MysApi 会临时包装 e.reply 并标记已回复，进度提示不能占用最终回复。
    const sendProgress = this.e.reply.bind(this.e)
    const progress = setTimeout(() => {
      if (!this.e._isReplyed) sendProgress(`开始获取uid:${uid}的数据，可能会需要一定时间~`)
    }, 2000)
    this.log(`开始请求数据，面板服务：${serv.name}...`)
    const startTime = Date.now()
    let data
    try {
      if (this.fromMys) {
        data = await this.requestMys()
        if (this.e._isReplyed) return false
        if (!data) return this.err('error')
      } else {
        const timeout = serv.getCfg('timeoutMs') || params.timeout || 20000
        let result = await fetchShowcase({ url, params }, serv.getCfg('proxyAgent'), false, timeout)
        // 只在传输失败时重试，展柜为空、限流及其他业务结果交给原服务处理。
        if (result.retry && fallback) {
          const backup = fallback.serv
          this.log(`${serv.name} ${result.code}，切换至 ${backup.name}${fallback.directIPv4 ? ' IPv4 直连' : ''}`)
          const request = await backup.getReqParam(uid, player.game)
          result = await fetchShowcase(request, backup.getCfg('proxyAgent'), fallback.directIPv4,
            serv.getCfg('fallbackTimeoutMs') || timeout)
          serv = this.serv = backup
        }
        if (result.reason) {
          this.log(`${serv.name} 请求失败：${result.code}`)
          return this.err(result.reason, 60)
        }
        data = result.data
      }
    } catch (err) {
      const { code, reason } = requestError(err)
      logger.error(`【面板】${uid} ${serv.name} 请求失败：${code}`)
      return this.err(reason, 60)
    } finally {
      clearTimeout(progress)
    }
    this.log(`请求结束，请求用时${Date.now() - startTime}ms，面板服务：${serv.name}`)
    data = await serv.response(data, this, player.game)
    if (!data) return false
    serv.updatePlayer(player, data)
    const cdTime = serv.getCdTime(data)
    if (cdTime) await this.setCd(cdTime)
    return player
  }
}
