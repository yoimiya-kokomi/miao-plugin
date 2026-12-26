export const details = [
  {
    title: 'E护持之志星超导伤害',
    params: { protect_1: true, protect_2: true, cons_2_1: true },
    dmg: ({ talent }, dmg) => dmg(talent.e['护持之志星超导伤害'], 'stellar', 'stellarConduct')
  },
  {
    title: 'Q后E荡除之志星超导伤害',
    params: { purge: true, cons_2_2: true, cons_6: true },
    dmg: ({ talent }, dmg) => dmg(talent.e['荡除之志星超导伤害'], 'stellar', 'stellarConduct')
  },
  {
    title: '后台E准雷定锚协同攻击伤害',
    params: { protect_1: true, protect_2: true },
    dmg: ({ talent }, dmg) => dmg(talent.e['准雷定锚协同攻击伤害'], 'e')
  },
  {
    title: 'E护盾吸收量',
    params: { protect_1: true, protect_2: true },
    dmg: ({ attr, calc, talent }, { shield }) => shield(talent.e['护盾吸收量2'][0] * calc(attr.atk) / 100 + talent.e['护盾吸收量2'][1])
  },
  {
    title: 'E准雷定锚普通攻击尾段雷元素伤害',
    dmg: ({ talent }, dmg) => dmg(talent.e['准雷定锚普通攻击四段雷元素伤害'], 'a')
  },
  {
    title: '【辉映·星超导】Q总伤害',
    params: { protect_1: true },
    dmg: ({ talent }, dmg) => {
      let dmg1 = dmg(talent.q['一段雷元素伤害/星超导伤害2'][0] + talent.q['二段/三段/四段雷元素伤害'] * 3 + talent.q['五段雷元素伤害/星超导伤害2'][0], 'q')
      let dmg2 = dmg(talent.q['一段雷元素伤害/星超导伤害2'][1] + talent.q['五段雷元素伤害/星超导伤害2'][1], 'stellar', 'stellarConduct')
      return {
        dmg: dmg1.dmg + dmg2.dmg,
        avg: dmg1.avg + dmg2.avg
      }
    }
  },
  {
    title: '御前护卫形态攻击力提升',
    params: { protect_2: true },
    dmg: ({ attr, calc, cons, talent }) => {
      return {
        avg: Math.min((calc(attr.atk) * talent.q['攻击力加成比例'] / 100) * (cons >= 1 ? 2 : 1), talent.q['攻击力加成上限'] * (cons >= 1 ? 2 : 1))
      }
    }
  }
]

export const defDmgIdx = 3
export const mainAttr = 'atk,cpct,cdmg,mastery'

export const buffs = [
  {
    check: ({ params }) => params.protect_1 === true,
    sort: 9,
    title: '达妮卡元素爆发：女仆·御前护卫形态下，队伍中所有角色的攻击力提升[atkPlus]',
    data: {
      atkPlus: ({ attr, calc, cons, talent }) => Math.min((calc(attr.atk) * talent.q['攻击力加成比例'] / 100) * (cons >= 1 ? 2 : 1), talent.q['攻击力加成上限'])
    }
  },
  {
    check: ({ params }) => params.purge === true,
    title: '达妮卡元素爆发：女仆·清扫者形态下，特殊元素战技荡除之志伤害提升[stellarConduct]%',
    data: {
      stellarConduct: ({ cons, talent }) => talent.q['荡除之志伤害提升'] * (cons >= 1 ? 2.2 : 1)
    }
  },
  {
    title: '达妮卡天赋：【辉映·星超导】准雷定锚附近敌人的雷元素抗性总共降低[kx]%',
    data: {
      kx: 15 + 15
    }
  },
  {
    check: ({ params }) => params.protect_2 === true,
    title: '达妮卡天赋：施放护持之志后，达妮卡的攻击力提升[atkPct]%',
    data: {
      atkPct: 20
    }
  },
  {
    title: '达妮卡天赋：基于攻击力，对队伍中角色造成的星超导反应提升[fypct]%的基础伤害',
    sort: 9,
    data: {
      fypct: ({ attr, calc }) => Math.min(calc(attr.atk) / 100 * 0.7, 14)
    }
  },
  {
    cons: 2,
    check: ({ params }) => params.cons_2_1 === true,
    title: '达妮卡2命：消耗祝歌，提升造成的星超导反应伤害，提升值相当于达妮卡攻击力的80%',
    sort: 9,
    data: {
      fyplus: ({ attr, calc }) => calc(attr.atk) * 80 / 100
    }
  },
  {
    cons: 2,
    check: ({ params }) => params.cons_2_2 === true,
    title: '达妮卡2命：女仆·清扫者形态下消耗祝歌，提升造成的星超导反应伤害，提升值相当于达妮卡攻击力的500%',
    sort: 9,
    data: {
      fyplus: ({ attr, calc }) => calc(attr.atk) * 500 / 100
    }
  },
  {
    cons: 6,
    title: '达妮卡6命：准雷定锚存在期间，队伍中附近的角色造成的星超导反应伤害擢升[elevated]%',
    data: {
      elevated: 15
    }
  },
  {
    cons: 6,
    check: ({ params }) => params.cons_6 === true,
    title: '达妮卡6命：基于达妮卡的攻击力，使达妮卡的特殊元素战技荡除之志暴击率提高[cpct]%，暴击伤害提高[cdmg]%',
    sort: 9,
    data: {
      cpct: ({ attr, calc }) => Math.min(calc(attr.atk) / 500 * 2.5, 10),
      cdmg: ({ attr, calc }) => Math.min(calc(attr.atk) / 500 * 25, 100),
    }
  }
]

export const createdBy = '冰翼'
