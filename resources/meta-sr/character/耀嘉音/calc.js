const cutnote = (params, talent) => {
  const max = Number(talent.t['切分音上限']) || 10
  const num = Math.trunc(Number(params.cutnote))
  if (!Number.isFinite(num)) return max
  return Math.max(0, Math.min(max, num))
}

const atkBuff = ({ talent, attr, calc }) => talent.e['攻击力提高百分比'] * calc(attr.atk) + talent.e['攻击力提高固定值']

const atkBuff2 = ({ attr, calc }) => 0.12 * calc(attr.atk)

export const defParams = {
  q: true, // 终结技【星夜的安可曲】结界持续期间
  cutnote: 10 // 【切分音】层数，上限由天赋决定
}

export const details = [{
  title: '普攻伤害',
  dmg: ({ talent }, dmg) => dmg(talent.a['技能伤害'], 'a')
}, {
  title: '强化普攻·高歌，倾落华彩',
  dmg: ({ talent }, dmg) => dmg(talent.a2['技能伤害'], 'a2')
}, {
  title: '终结技伤害',
  dmg: ({ talent }, dmg) => dmg(talent.q['技能伤害'], 'q')
}, {
  title: '终结技·附加伤害',
  dmg: ({ talent }, dmg) => dmg(talent.q['附加伤害'], 'q')
}, {
  title: '战技提升我方全体攻击力',
  dmg: ({ talent, attr, calc, cons }) => {
    const pct = talent.e['攻击力提高百分比']
    const flat = talent.e['攻击力提高固定值']
    const extra = cons >= 2 ? 0.12 : 0
    // 详情面板的 attr.atk 已含本战技(及2魂)的加攻，需按公式倒推加攻前的攻击力
    const atk = (calc(attr.atk) - flat * (1 + extra)) / ((1 + pct) * (1 + extra))
    const buff = pct * atk + flat
    return { avg: buff + extra * (atk + buff) }
  }
}]

export const mainAttr = 'atk,cpct,cdmg'
export const defDmgIdx = 2
export const createdBy = '欧阳青瓜'

export const buffs = [{
  title: '战技：我方全体攻击力提高[atkPlus]',
  data: {
    atkPlus: atkBuff
  }
}, {
  title: '终结技结界：敌方全体受到的伤害提高[enemydmg]%',
  check: ({ params }) => params.q !== false,
  data: {
    enemydmg: ({ talent }) => talent.q['易伤'] * 100
  }
}, {
  title: '天赋·切分音：我方全体普攻伤害提高[aDmg]%',
  data: {
    aDmg: ({ talent, params }) => talent.t['普攻伤害提高'] * 100 * cutnote(params, talent),
    a2Dmg: ({ talent, params }) => talent.t['普攻伤害提高'] * 100 * cutnote(params, talent)
  }
}, {
  title: '行迹-幻想音阶：暴击率提高[cpct]%，攻击力超出2000的部分每200点提高[cdmg]%暴击伤害',
  tree: 1,
  data: {
    cpct: 50,
    cdmg: ({ attr, calc }) => Math.min(200, Math.floor(Math.max(0, calc(attr.atk) - 2000) / 200) * 20)
  }
}, {
  title: '行迹-不夜巡演：拥有切分音时我方全体造成的伤害提高[dmg]%',
  tree: 3,
  check: ({ talent, params }) => cutnote(params, talent) > 0,
  data: { dmg: 40 }
}, {
  title: '2魂：我方全体攻击力额外提高[atkPlus]',
  cons: 2,
  data: {
    atkPlus: atkBuff2
  }
}, {
  title: '2魂：每个切分音使我方全体暴击伤害提高[cdmg]%，最多提高40%',
  cons: 2,
  data: {
    cdmg: ({ talent, params }) => Math.min(40, cutnote(params, talent) * 4)
  }
}, {
  title: '4魂：高歌，倾落华彩伤害倍率提高[a2Pct]%，终结技伤害倍率提高[qPct]%',
  cons: 4,
  data: { a2Pct: 60, qPct: 100 }
}, {
  title: '6魂：结界持续期间我方全体全属性抗性穿透提高[kx]%',
  cons: 6,
  check: ({ params }) => params.q !== false,
  data: { kx: 20 }
}]
