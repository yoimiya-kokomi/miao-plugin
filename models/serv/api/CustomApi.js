import lodash from 'lodash'
import enkaApi from './EnkaApi.js'
import miaoApi from './MiaoApi.js'
import avocadoApi from './AvocadoApi.js'
import enkaHSRApi from './EnkaHSRApi.js'
import { Cfg } from '#miao'

let HttpsProxyAgent = ''

async function buildReqParams (serv, api) {
  const extraHeaders = serv.getCfg('headers')
  const params = {
    headers: {
      'User-Agent': serv.getCfg('userAgent') || 'Miao-Plugin/3.1',
      ...(lodash.isPlainObject(extraHeaders) ? extraHeaders : {})
    }
  }
  const proxy = serv.getCfg('proxyAgent')
  if (proxy) {
    if (HttpsProxyAgent === '') {
      const mod = await import('https-proxy-agent').catch((err) => {
        logger.error(err)
      })
      HttpsProxyAgent = mod?.HttpsProxyAgent || mod?.default || null
    }
    if (HttpsProxyAgent) {
      params.agent = new HttpsProxyAgent(proxy)
    }
  }
  return { api, params }
}

function setUpdatedSource (player, beforeLen, source) {
  for (const id of player._update.slice(beforeLen)) {
    const avatar = player.getAvatar(id)
    if (avatar) {
      avatar._source = source
    }
  }
}

export const customGsApi = {
  id: 'customGs',
  cfgKey: 'customGsApi',

  getName () {
    return String(Cfg.get('profileServerName', '') || '').trim() || '自定义服务'
  },

  getUrl () {
    return String(Cfg.get('profileServerUrl', '') || '').trim() || this.getCfg('url')
  },

  async request (api) {
    return await buildReqParams(this, api)
  },

  async response (data, req) {
    if (typeof data?.status === 'number') {
      const ret = await miaoApi.response.call(this, data, req, 'gs')
      if (ret === false || !ret) return false
      ret._customFormat = 'miao'
      return ret
    }
    const ret = await enkaApi.response.call(this, data, req, 'gs')
    if (ret === false || !ret) return false
    ret._customFormat = 'enka'
    return ret
  },

  updatePlayer (player, data) {
    if (data?._customFormat === 'miao') {
      const beforeLen = player._update.length
      miaoApi.updatePlayer.call(this, player, data)
      setUpdatedSource(player, beforeLen, 'customGs')
      return
    }
    enkaApi.updatePlayer.call(this, player, data, 'customGs')
  },

  cdTime (data = {}) {
    if (data?._customFormat === 'miao') return miaoApi.cdTime(data)
    return data?.ttl || 60
  }
}

export const customSrApi = {
  id: 'customSr',
  cfgKey: 'customSrApi',

  getName () {
    return String(Cfg.get('srProfileServerName', '') || '').trim() || '自定义服务'
  },

  getUrl () {
    return String(Cfg.get('srProfileServerUrl', '') || '').trim() || this.getCfg('url')
  },

  async request (api) {
    return await buildReqParams(this, api)
  },

  async response (data, req) {
    if (typeof data?.status === 'number') {
      const ret = await miaoApi.response.call(this, data, req, 'sr')
      if (ret === false || !ret) return false
      ret._customFormat = 'miao'
      return ret
    }
    if (data?.playerDetailInfo) {
      const ret = await avocadoApi.response.call(this, data, req, 'sr')
      if (ret === false || !ret) return false
      ret._customFormat = 'avocado'
      return ret
    }
    if (data?.detailInfo) {
      const ds = data.detailInfo
      const avatars = {}
      const addAvatar = (item) => {
        if (!item || lodash.isEmpty(item)) return
        const id = item.avatarId || item.AvatarID
        if (!id) return
        avatars[id] = item.avatarId ? item : { ...item, avatarId: id }
      }
      lodash.forEach(ds.assistAvatarList, addAvatar)
      if (Array.isArray(ds.assistAvatarDetail)) {
        lodash.forEach(ds.assistAvatarDetail, addAvatar)
      } else {
        addAvatar(ds.assistAvatarDetail)
      }
      lodash.forEach(ds.avatarDetailList, addAvatar)
      if (lodash.isEmpty(avatars)) {
        return req.err('empty', 5 * 60)
      }
      ds.avatars = avatars
      if (data.ttl && !ds.ttl) ds.ttl = data.ttl
      ds._customFormat = 'enkaHSR'
      return ds
    }
    if (data?.error) {
      logger.error(`CustomSr ReqErr: ${data.error}`)
    }
    return req.err('error', 60)
  },

  updatePlayer (player, data) {
    const beforeLen = player._update.length
    if (data?._customFormat === 'miao') {
      miaoApi.updatePlayer.call(this, player, data)
    } else if (data?._customFormat === 'avocado') {
      avocadoApi.updatePlayer.call(this, player, data)
    } else {
      enkaHSRApi.updatePlayer.call(this, player, data)
    }
    setUpdatedSource(player, beforeLen, 'customSr')
  },

  cdTime (data = {}) {
    if (data?._customFormat === 'miao') return miaoApi.cdTime(data)
    return data?.ttl || 60
  }
}
