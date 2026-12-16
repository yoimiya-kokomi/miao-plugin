export const details = [
  {
    title: 'Q后点E苍星圣冕星超导总伤害',
    params: { cons_2_1: true, cons_6_1: true },
    dmg: ({ talent }, dmg) => dmg(talent.e['苍星圣冕星超导/星扩散伤害'][0] + talent.q['苍星圣冕额外星超导/星扩散伤害'][0], 'stellar', 'stellarConduct')
  },
  {
    title: '长E后普攻五段星超导总伤害',
    params: { skills_1: true, cons_2_2: true, cons_6_2: true },
    dmg: ({ talent }, dmg) => dmg(talent.e['一段星超导/星扩散伤害'][0] +
      talent.e['二段星超导/星扩散伤害'][0] +
      talent.e['三段星超导/星扩散伤害'][0] +
      talent.e['四段星超导/星扩散伤害'][0] +
      talent.e['五段星超导/星扩散伤害'][0], 'stellar', 'stellarConduct')
  },
  {
    title: '封存结束后E凯旋星超导伤害',
    params: { cons_2_1: true, cons_6_1: true },
    dmg: ({ talent }, dmg) => dmg(talent.q['凯旋星超导/星扩散伤害'][0], 'stellar', 'stellarConduct')
  },
  {
    title: 'Q永夜将明星超导伤害',
    params: { skills_1: true, cons_2_2: true, cons_6_2: true },
    dmg: ({ talent }, dmg) => dmg(talent.q['永夜将明星超导/星扩散伤害'][0], 'stellar', 'stellarConduct')
  },
  {
    title: '封存结束后Q裁灭三段总伤害',
    params: { skills_1: true, cons_2_2: true, cons_6_2: true },
    dmg: ({ talent }, dmg) => {
      let dmg1 = dmg(talent.q['裁灭一段冰元素伤害'], 'q')
      let dmg2 = dmg(talent.q['裁灭一段星超导/星扩散伤害'][0], 'stellar', 'stellarConduct')
      let dmg3 = dmg(talent.q['裁灭二段星超导/星扩散伤害'][0], 'stellar', 'stellarConduct')
      let dmg4 = dmg(talent.q['裁灭三段星超导/星扩散伤害'][0], 'stellar', 'stellarConduct')
      return {
        dmg: dmg1.dmg + dmg2.dmg + dmg3.dmg + dmg4.dmg,
        avg: dmg1.avg + dmg2.avg + dmg3.avg + dmg4.avg
      }
    }
  },
]

export const defDmgIdx = 4
export const mainAttr = 'atk,cpct,cdmg,mastery'

export const buffs = [
  {
    title: '双冰共鸣：攻击冰元素附着或冻结状态下的敌人时，暴击率提高[cpct]%',
    data: {
      cpct: 15
    }
  },
  {
    check: ({ params }) => params.skills_1 === true,
    title: '安娜丝塔夏天赋：施放元素战技极星圣裁后，获得「荣勋」：暴击伤害提升[cdmg]%，攻击力提升[atkPct]%，元素精通提升[mastery]',
    data: {
      cdmg: ({ cons }) => 3 * (cons >= 4 ? 12 * 1.3 : 12),
      atkPct: ({ cons }) => 3 * (cons >= 1 ? (cons >= 4 ? 15 * 1.3 : 15) : 0),
      mastery: ({ cons }) => 3 * (cons >= 1 ? (cons >= 4 ? 60 * 1.3 : 60) : 0),
    }
  },
  {
    title: '安娜丝塔夏天赋：基于安娜斯塔夏的攻击力，对队伍中角色造成的星超导/星扩散反应提升[fypct]%的基础伤害',
    sort: 9,
    data: {
      fypct: ({ attr, calc }) => Math.min(calc(attr.atk) / 100 * 0.7, 14)
    }
  },
  {
    cons: 2,
    check: ({ params }) => params.cons_2_1 === true,
    title: '安娜丝塔夏2命：「慈爱」加护时，队伍中附近的所有角色造成的星烁反应伤害的暴击伤害提升[cdmg]%',
    data: {
      cdmg: 50
    }
  },
  {
    cons: 2,
    check: ({ params }) => params.cons_2_2 === true,
    title: '安娜丝塔夏2命：「荣耀」加护时，普通攻击、元素爆发永夜将明、解封元素战技苍星圣敕·裁灭会造成原本[_multi]%的伤害',
    data: {
      _multi: 130,
      multi: 30
    }
  },
  {
    cons: 2,
    title: '安娜丝塔夏2命：队伍中附近的所有角色造成的星烁反应伤害擢升[elevated]%',
    data: {
      elevated: 5
    }
  },
  {
    cons: 6,
    check: ({ params }) => params.cons_6_1 === true,
    title: '安娜丝塔夏6命：「慈爱」加护时，队伍中附近所有角色造成的星烁反应伤害擢升[elevated]%',
    data: {
      elevated: 10
    }
  },
  {
    cons: 6,
    check: ({ params }) => params.cons_6_2 === true,
    title: '安娜丝塔夏6命：「荣耀」加护时，安娜丝塔夏造成的星烁反应伤害擢升[elevated]%',
    data: {
      elevated: 20
    }
  }
]

export const createdBy = '冰翼'
