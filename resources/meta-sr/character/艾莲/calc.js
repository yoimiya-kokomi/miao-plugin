const biteOn = params => params.bite !== false

const buffCount = params => {
  const num = Math.trunc(Number(params.buffCount))
  if (!Number.isFinite(num)) return 2
  return Math.max(0, Math.min(2, num))
}

export const defParams = {
  bite: true, // 敌方目标处于【咬痕】状态
  buffCount: 2, // 为艾莲提供增益效果的我方目标数，最多计入2名
  a2: false // 本次伤害是否为【冰海潜游式】
}

export const details = [{
  title: '普攻伤害',
  dmg: ({ talent }, dmg) => dmg(talent.a['技能伤害'], 'a')
}, {
  title: '战技伤害',
  dmg: ({ talent }, dmg) => dmg(talent.e['技能伤害'], 'e')
}, {
  title: '战技相邻目标伤害',
  dmg: ({ talent }, dmg) => dmg(talent.e['相邻目标伤害'], 'e')
}, {
  title: '终结技伤害',
  dmg: ({ talent }, dmg) => dmg(talent.q['技能伤害'], 'q')
}, {
  title: '终结技·咬痕额外伤害',
  check: ({ params }) => biteOn(params),
  dmg: ({ talent }, dmg) => dmg(talent.q['咬痕额外伤害'], 'q')
}, {
  title: '强化普攻·冰海潜游式',
  params: { a2: true },
  dmg: ({ talent }, dmg) => dmg(talent.a2['技能伤害'], 'a2')
}, {
  title: '强化普攻·相邻目标伤害',
  params: { a2: true },
  dmg: ({ talent }, dmg) => dmg(talent.a2['相邻目标伤害'], 'a2')
}, {
  title: '强化普攻·额外伤害(每点额外咬合力)',
  params: { a2: true },
  dmg: ({ talent }, dmg) => dmg(talent.a2['额外伤害'], 'a2')
}, {
  title: '天赋·鲨牙布追加攻击',
  dmg: ({ talent }, dmg) => dmg(talent.t['追加攻击伤害'], 't')
}]

export const mainAttr = 'atk,cpct,cdmg'
export const defDmgIdx = 5
export const createdBy = '欧阳青瓜'

export const buffs = [{
  title: '战技·咬痕：目标受到的普攻伤害提高[aEnemydmg]%',
  check: ({ params }) => biteOn(params),
  data: {
    aEnemydmg: ({ talent }) => talent.e['咬痕易伤'] * 100,
    a2Enemydmg: ({ talent }) => talent.e['咬痕易伤'] * 100,
    a3Enemydmg: ({ talent }) => talent.e['咬痕易伤'] * 100
  }
}, {
  title: '行迹-漫游模式：暴击伤害提高[cdmg]%，计入2名我方目标时造成的伤害额外提高[dmg]%',
  tree: 1,
  data: {
    cdmg: ({ params }) => 64 * buffCount(params),
    dmg: ({ params }) => buffCount(params) >= 2 ? 48 : 0
  }
}, {
  title: '1魂：冰海潜游式冰属性抗性穿透提高[kx]%',
  cons: 1,
  check: ({ params }) => params.a2 === true,
  data: { kx: 20 }
}, {
  title: '2魂：下一次冰海潜游式暴击伤害提高[a2Cdmg]%',
  cons: 2,
  data: { a2Cdmg: 40 }
}, {
  title: '4魂：冰海潜游式无视[a2Ignore]%防御力',
  cons: 4,
  data: { a2Ignore: 24 }
}, {
  title: '6魂：冰海潜游式冰属性抗性穿透提高[kx]%',
  cons: 6,
  check: ({ params }) => params.a2 === true,
  data: { kx: 20 }
}]
