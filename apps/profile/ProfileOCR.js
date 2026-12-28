/**
 * 圣遗物 OCR 识别服务接入
 *
 * 从配置读取 OCR 服务地址，识别消息图片中的圣遗物并写入面板变换结果。
 * 默认不启用：ocrApi.url 为空时不做任何处理。
 */
import lodash from 'lodash'
import { Data, Meta } from '#miao'
import { Artifact } from '#miao.models'

let { sysCfg, diyCfg } = await Data.importCfg('profile')

const OCR_TIMEOUT = 15000
const OCR_MAX_IMAGES = 4
const MAX_ARTIS = { gs: 5, sr: 6 }
const MAX_LEVEL = { gs: 20, sr: 15 }

/**
 * 校验并归一化原神圣遗物数据
 * @param {object} data OCR 返回的圣遗物数据
 * @param {number} idx 圣遗物位置（1-5）
 * @returns {object|null} 归一化后的数据，非法返回 null
 */
function normalizeGsData (data, idx) {
  let name = typeof data.name === 'string' ? data.name.trim() : ''
  if (!name) return null
  let arti = Artifact.get(name, 'gs')
  if (!arti || Number(arti.idx) !== idx) return null
  let level = data.level === undefined ? 0 : Number(data.level)
  if (!Number.isInteger(level) || level < 0 || level > MAX_LEVEL.gs) return null
  let star = data.star === undefined ? 5 : Number(data.star)
  if (!Number.isInteger(star) || star < 1 || star > 5) return null
  let mainId = Number(data.mainId)
  let { mainIdMap, attrIdMap } = Meta.getMeta('gs', 'arti')
  if (!mainIdMap?.[mainId]) return null
  if (!Array.isArray(data.attrIds) || data.attrIds.length < 1 || data.attrIds.length > 4) return null
  let attrIds = []
  for (let id of data.attrIds) {
    id = Number(id)
    if (!Number.isInteger(id) || !attrIdMap?.[id]) return null
    attrIds.push(id)
  }
  return { name, level, star, mainId, attrIds }
}

/**
 * 校验并归一化星铁遗器数据
 * @param {object} data OCR 返回的遗器数据
 * @param {number} idx 遗器位置（1-6）
 * @returns {object|null} 归一化后的数据，非法返回 null
 */
function normalizeSrData (data, idx) {
  if (data.id === undefined || data.id === null) return null
  let id = String(data.id).trim()
  if (!id) return null
  let arti = Artifact.get(id, 'sr')
  if (!arti || Number(arti.idx) !== idx) return null
  let star = arti.getStarById(id)
  if (!star) return null
  let level = data.level === undefined ? 0 : Number(data.level)
  if (!Number.isInteger(level) || level < 0 || level > MAX_LEVEL.sr) return null
  let { metaData } = Meta.getMeta('sr', 'arti')
  let mainId = Number(data.mainId)
  let mainKey = metaData?.mainIdx?.[idx]?.[mainId]
  let starCfg = metaData?.starData?.[star]
  if (!mainKey || !starCfg?.main?.[mainKey]) return null
  if (!Array.isArray(data.attrIds) || data.attrIds.length < 1 || data.attrIds.length > 4) return null
  let attrIds = []
  for (let attr of data.attrIds) {
    let parts
    if (typeof attr === 'string') {
      parts = attr.split(',')
      if (parts.length !== 3) return null
    } else if (attr && typeof attr === 'object') {
      parts = [attr.id, attr.count ?? 1, attr.step ?? 0]
    } else {
      return null
    }
    let [subId, count, step] = parts.map((v) => String(v ?? '').trim())
    if (!subId || !starCfg.sub?.[subId]) return null
    count = Number(count)
    step = Number(step)
    if (!Number.isInteger(count) || count < 0 || !Number.isInteger(step) || step < 0) return null
    attrIds.push(`${subId},${count},${step}`)
  }
  return { id, level, mainId, attrIds }
}

const ProfileOCR = {
  /**
   * 读取 OCR 服务地址（diyCfg 优先，sysCfg 兜底）
   * @returns {string} 去掉尾部斜杠的服务根地址，未配置返回空串
   */
  getOcrUrl () {
    let url = diyCfg?.ocrApi?.url || sysCfg?.ocrApi?.url || ''
    return url.trim().replace(/\/+$/, '')
  },

  /**
   * 从当前消息及引用消息中提取图片 URL
   * @param {object} e 消息事件
   * @returns {Promise<string[]>} 去重后的图片 URL，最多 4 张
   */
  async getImageUrls (e) {
    let urls = []
    let push = (message) => {
      lodash.forEach(message, (item) => {
        if (item?.type === 'image' && item.url) {
          urls.push(item.url)
        }
      })
    }
    try {
      if (e.getReply) {
        let source = await e.getReply()
        push(source?.message)
      } else if (e.source) {
        let source
        if (e.group?.getChatHistory) {
          source = (await e.group.getChatHistory(e.source?.seq, 1)).pop()
        } else if (e.friend?.getChatHistory) {
          source = (await e.friend.getChatHistory((e.source?.time + 1), 1)).pop()
        }
        push(source?.message)
      }
    } catch (err) {
      // 取不到引用消息不影响当前消息的图片
    }
    push(e.message)
    return [...new Set(urls)].slice(0, OCR_MAX_IMAGES)
  },

  /**
   * 请求 OCR 服务识别单张图片
   * @param {string} url OCR 服务根地址
   * @param {string} game 游戏（gs/sr）
   * @param {string} imageUrl 图片 URL
   * @returns {Promise<object|null>} 响应 JSON，失败返回 null
   */
  async requestOcr (url, game, imageUrl) {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), OCR_TIMEOUT)
    try {
      const response = await fetch(`${url}/ocr/profilechange/${game}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: imageUrl }),
        signal: controller.signal
      })
      if (!response.ok) {
        logger?.warn?.(`OCR 服务请求失败: HTTP ${response.status}`)
        return null
      }
      return await response.json()
    } catch (err) {
      logger?.warn?.(`OCR 服务请求失败: ${err?.message || err}`)
      return null
    } finally {
      clearTimeout(timeout)
    }
  },

  /**
   * 校验 OCR 响应并归一化为可直接写入面板变换结果的条目
   * @param {object} res OCR 响应（data 可为数组或单个对象）
   * @param {string} game 游戏（gs/sr）
   * @returns {Array<{type: string, data: object}>} 合法条目
   */
  normalizeResult (res, game = 'gs') {
    let items = []
    if (res && res.data) {
      items = Array.isArray(res.data) ? res.data : [res.data]
    }
    let ret = []
    let maxIdx = MAX_ARTIS[game] || MAX_ARTIS.gs
    for (let item of items) {
      if (!item || !item.type || !item.data) continue
      let m = /^arti([1-9]\d*)$/.exec(String(item.type))
      if (!m) continue
      let idx = Number(m[1])
      if (idx < 1 || idx > maxIdx) continue
      let data = game === 'sr' ? normalizeSrData(item.data, idx) : normalizeGsData(item.data, idx)
      if (!data) {
        logger?.warn?.(`OCR 识别结果校验失败: ${item.type}`)
        continue
      }
      ret.push({ type: `arti${idx}`, data })
    }
    return ret
  },

  /**
   * 识别消息图片中的圣遗物并合并到面板变换结果
   * 文字指令已指定的位置优先；未配置时直接返回
   * @param {object} pc ProfileChange.matchMsg 的返回值
   * @param {object} e 消息事件
   * @returns {Promise<number>} 写入的圣遗物条目数
   */
  async applyOCR (pc, e) {
    try {
      let url = this.getOcrUrl()
      if (!url) return 0
      if (!pc || !pc.char) return 0
      let game = pc.game || (e.isSr ? 'sr' : 'gs')
      let imgUrls = await this.getImageUrls(e)
      if (!imgUrls.length) return 0
      let applied = 0
      for (let imageUrl of imgUrls) {
        let res = await this.requestOcr(url, game, imageUrl)
        let items = this.normalizeResult(res, game)
        for (let item of items) {
          if (pc.change?.[item.type]) continue
          if (!pc.change || pc.change === false) pc.change = {}
          pc.change[item.type] = { ...item.data, mode: 'raw' }
          applied++
        }
      }
      return applied
    } catch (err) {
      logger?.warn?.(`OCR 识别失败: ${err?.message || err}`)
      return 0
    }
  }
}

export default ProfileOCR
