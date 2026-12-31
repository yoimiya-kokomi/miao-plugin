/**
 * 面板变换：属性数值加减
 *
 * 在换装指令中追加 + / - 属性调整，如：#胡桃换+30暴击 -10%大攻击
 * 属性调整与换装、换武器等可同时使用。
 */

/** 中文属性别名 → 内部属性 key */
const ATTR_ALIAS = {
  暴击: 'cpct',
  暴击率: 'cpct',
  爆伤: 'cdmg',
  暴伤: 'cdmg',
  暴击伤害: 'cdmg',
  攻击: 'atk',
  大攻击: 'atk',
  攻击力: 'atk',
  攻击力百分比: 'atk',
  百分比攻击力: 'atk',
  攻击百分比: 'atk',
  生命: 'hp',
  大生命: 'hp',
  生命值: 'hp',
  生命值百分比: 'hp',
  百分比生命值: 'hp',
  生命百分比: 'hp',
  防御: 'def',
  大防御: 'def',
  防御力: 'def',
  防御力百分比: 'def',
  百分比防御力: 'def',
  防御百分比: 'def',
  精通: 'mastery',
  元素精通: 'mastery',
  充能: 'recharge',
  充能效率: 'recharge',
  元素充能: 'recharge',
  元素充能效率: 'recharge',
  能量恢复: 'recharge',
  能量恢复效率: 'recharge',
  治疗: 'heal',
  治疗加成: 'heal',
  治疗量: 'heal',
  治疗量加成: 'heal',
  物伤: 'phy',
  元素伤害: 'dmg',
  元素伤害加成: 'dmg',
  属性伤害: 'dmg',
  属性伤害加成: 'dmg',
  属性伤害提高: 'dmg',
  伤害加成: 'dmg',
  伤害提高: 'dmg',
  速度: 'speed',
  击破: 'stance',
  击破特攻: 'stance',
  命中: 'effPct',
  效果命中: 'effPct',
  抵抗: 'effDef',
  效果抵抗: 'effDef',
  欢愉: 'joy',
  欢愉度: 'joy'
}

/** 元素伤害别名：各元素统一映射到 dmg，星铁物理伤害在应用时并入 dmg */
const ELEM_ALIAS = {
  冰: 'dmg',
  火: 'dmg',
  雷: 'dmg',
  水: 'dmg',
  风: 'dmg',
  岩: 'dmg',
  草: 'dmg',
  量子: 'dmg',
  虚数: 'dmg',
  物理: 'phy'
}
const ELEM_SUFFIX = ['', '伤', '伤害', '元素', '元素伤害', '元素伤害加成', '属性伤害', '属性伤害加成', '属性伤害提高', '伤害加成', '伤害提高']
for (let [name, key] of Object.entries(ELEM_ALIAS)) {
  for (let suffix of ELEM_SUFFIX) {
    ATTR_ALIAS[name + suffix] = key
  }
}

/** 单个属性调整 token：[+-] 数字 [%] 中文属性名 [%] */
const TOKEN_REG = /[+-]\s*\d+(?:\.\d+)?\s*%?\s*[\u4e00-\u9fa5]+%?/g

/** 按 base 值折算百分比的属性 */
const BASE_PCT_KEYS = ['atk', 'hp', 'def']

const ProfileStatMod = {
  /**
   * 解析单个属性调整 token
   * @param {string} token 如 +30暴击、-10%大攻击、+15.5暴击
   * @returns {{op: string, key: string, value: number, isPct: boolean}|null}
   */
  parse (token) {
    let m = /^([+-])\s*(\d+(?:\.\d+)?)\s*(%?)\s*([\u4e00-\u9fa5]+?)(%?)$/.exec((token || '').trim())
    if (!m) return null
    let key = ATTR_ALIAS[m[4]]
    if (!key) return null
    let value = Number(m[2])
    if (!Number.isFinite(value)) return null
    let isPct = m[3] === '%' || m[5] === '%' || /百分比/.test(m[4]) || /^大/.test(m[4])
    return { op: m[1], key, value, isPct }
  },

  /**
   * 从文本中提取属性调整 token
   * 无法解析的片段会原样保留，不影响其余换装解析
   * @param {string} text 换装指令片段
   * @returns {{rest: string, statMods: object[]}}
   */
  extract (text) {
    let statMods = []
    if (!text) return { rest: '', statMods }
    let rest = String(text).replace(TOKEN_REG, (token) => {
      let st = ProfileStatMod.parse(token)
      if (!st) return token
      statMods.push(st)
      return ' '
    })
    return { rest: rest.trim(), statMods }
  },

  /**
   * 将属性调整应用到 calcAttr 之后的面板
   * isPct 仅对 atk/hp/def 按 base 值折算；星铁没有 phy 属性，物理伤害并入 dmg
   * @param {object} avatar Avatar 实例
   * @param {object[]} statMods 属性调整列表
   */
  apply (avatar, statMods) {
    if (!avatar || !avatar.attr || !Array.isArray(statMods)) return
    let base = avatar.base || {}
    let isSr = avatar.isSr ?? avatar.game === 'sr'
    for (let st of statMods) {
      let key = st.key
      if (isSr && key === 'phy') key = 'dmg'
      let current = avatar.attr[key]
      if (current === undefined) continue
      let addVal = st.value
      if (st.isPct && BASE_PCT_KEYS.includes(key) && base[key]) {
        addVal = base[key] * st.value / 100
      }
      avatar.attr[key] = st.op === '+' ? current + addVal : current - addVal
    }
  }
}

export default ProfileStatMod
