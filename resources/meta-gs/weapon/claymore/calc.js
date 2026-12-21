export default function (step, staticStep) {
  return {
    沐浴龙血的剑: {
      check: ({ element }) => ['火', '雷'].includes(element),
      title: '对处于火元素或雷元素影响下的敌人，造成的伤害提高[dmg]%',
      refine: {
        dmg: step(12),
        phy: step(12)
      }
    },
    铁影阔剑: {
      title: '生命值低于70%时，提高[a2Dmg]%重击伤害',
      refine: {
        a2Dmg: step(30, 5)
      }
    },
    飞天大御剑: {
      title: '满层提高攻击力[atkPct]%',
      buffCount: 4,
      refine: {
        atkPct: step(6, 1)
      }
    },
    黑岩斩刀: {
      title: '击败敌人满Buff下攻击力提升[atkPct]%',
      buffCount: 3,
      refine: {
        atkPct: step(12)
      }
    },
    千岩古剑: {
      title: '四璃月角色提升攻击力[atkPct]%及暴击率[cpct]%',
      buffCount: 4,
      refine: {
        atkPct: step(3, 1),
        cpct: step(3, 1)
      }
    },
    雨裁: {
      check: ({ element }) => ['水', '雷'].includes(element),
      title: '对处于水元素或雷元素影响下的敌人，造成的伤害提高[dmg]%',
      refine: {
        dmg: step(20, 4),
        phy: step(20, 4)
      }
    },
    宗室大剑: {
      title: '3层Buff提高暴击率[cpct]%',
      buffCount: 3,
      refine: {
        cpct: step(8)
      }
    },
    螭骨剑: {
      title: '满Buff提高伤害[dmg]%',
      buffCount: 5,
      refine: {
        dmg: step(6, 1),
        phy: step(6, 1)
      }
    },
    钟剑: {
      title: '角色处于护盾庇护下时，造成的伤害提升[dmg]%',
      refine: {
        dmg: step(12),
        phy: step(12)
      }
    },
    白影剑: {
      title: '满Buff提升攻击力及防御力[atkPct]%',
      buffCount: 4,
      refine: {
        atkPct: step(6),
        defPct: step(6)
      }
    },
    桂木斩长正: {
      title: '元素战技造成的伤害提升[eDmg]%',
      refine: {
        eDmg: step(6)
      }
    },
    衔珠海皇: {
      title: '元素爆发造成的伤害提升[qDmg]%',
      refine: {
        qDmg: step(12)
      }
    },
    恶王丸: {
      title: '满层元素爆发造成的伤害提升[qDmg]%',
      refine: {
        qDmg: step(40)
      }
    },
    天空之傲: {
      title: '造成伤害提高[dmg]%',
      refine: {
        dmg: step(8),
        phy: step(8)
      }
    },
    狼的末路: [staticStep('atkPct', 20)],
    无工之剑: [staticStep('shield', 20), {
      title: '满Buff护盾下攻击力提高[atkPct]%',
      buffCount: 10,
      refine: {
        atkPct: step(4)
      }
    }],
    松籁响起之时: [staticStep('atkPct', 16), {
      title: 'Buff状态下提高攻击力[atkPct]%',
      refine: {
        atkPct: step(20)
      }
    }],
    赤角石溃杵: [staticStep('defPct', 28), {
      title: '普通攻击与重击造成的伤害值提高[aPlus]',
      sort: 9,
      data: {
        aPlus: ({ attr, calc, refine }) => calc(attr.def) * step(40)[refine] / 100,
        a2Plus: ({ attr, calc, refine }) => calc(attr.def) * step(40)[refine] / 100
      }
    }],
    森林王器: {
      title: '拾取种识之叶的角色元素精通提升[mastery]',
      refine: {
        mastery: step(60)
      }
    },
    玛海菈的水色: {
      title: '基于元素精通提升攻击力[atkPlus]',
      sort: 6,
      data: {
        atkPlus: ({ attr, calc, refine }) => step(24)[refine] * calc(attr.mastery) / 100
      }
    },
    饰铁之花: {
      title: '元素战技或触发元素反应提高[atkPct]%攻击力，[mastery]点元素精通',
      refine: {
        atkPct: step(12),
        mastery: step(48)
      }
    },
    苇海信标: [{
      title: '元素战技命中敌人并受伤害后提升攻击力[atkPct]%',
      refine: {
        atkPct: step(40)
      }
    }, {
      title: '不处于护盾情况下提升生命值[hpPct]%',
      refine: {
        hpPct: step(32)
      }
    }],
    浪影阔剑: {
      title: '受到治疗时，攻击力提升[atkPct]%',
      refine: {
        atkPct: step(24)
      }
    },
    聊聊棒: [{
      title: '承受火元素附着，攻击力提升[atkPct]%',
      refine: {
        atkPct: step(16)
      }
    }, {
      title: '承受水元素、冰元素或雷元素，元素伤害加成提升[dmg]%',
      refine: {
        dmg: step(12)
      }
    }],
    便携动力锯: [{
      title: '满层时，元素精通提升[mastery]点',
      refine: {
        mastery: step(40 * 3)
      }
    }],
    裁断: [staticStep('atkPct', 20), {
      title: '满层时，元素战技造成的伤害提升[eDmg]%',
      refine: {
        eDmg: step(18 * 2)
      }
    }],
    '「究极霸王超级魔剑」': [staticStep('atkPct', 12), {
      title: '攻击力进一步提升[atkPct]%',
      refine: {
        atkPct: step(12)
      }
    }],
    山王长牙: [{
      title: '满层时，元素战技与元素爆发伤害提升[eDmg]%',
      refine: {
        eDmg: step(10 * 6),
        qDmg: step(10 * 6)
      }
    }],
    撼地者: {
      check: ({ element }) => [ '火' ].includes(element),
      title: '触发火元素相关反应，元素战技造成的伤害提升[eDmg]%',
      refine: {
        eDmg: step(16)
      }
    },
    硕果钩: {
      title: '下落攻击的暴击率提升[a3Cpct]%普通攻击、重击、下落攻击造成的伤害提升[aDmg]%',
      refine: {
        a3Cpct: step(16),
        aDmg: step(16),
        a2Dmg: step(16),
        a3Dmg: step(16)
      }
    },
    焚曜千阳: {
      title: '施放元素战技或元素爆发时，暴击伤害提高[cdmg]%，攻击力提升[atkPct]%',
      data: {
        cdmg: ({ params, refine }) => params.Nightsoul === true ? (step(20)[refine] * 1.75) : step(20)[refine],
        atkPct: ({ params, refine }) => params.Nightsoul === true ? (step(28)[refine] * 1.75) : step(28)[refine]
      }
    },
    拾慧铸熔: {
      check: ({ element }) => ['风', '水', '雷', '草'].includes(element),
      title: '触发感电、月感电或绽放反应时，元素精通提升[mastery]',
      refine: {
        mastery: step(60)
      }
    },
    万能钥匙: {
      title: '触发元素反应后元素精通提升[mastery]',
      data: {
        mastery: ({ params, refine }) => step(60)[refine] * ((params.Moonsign || 0) >= 2 ? 2 : 1)
      }
    },
    狼的武功歌: {
      title: '满层「四风诗系」造成的伤害提升[dmg]%。队伍拥有「魔导·秘仪」效果时，暴击伤害提高[cdmg]%',
      data: {
        dmg: ({ refine }) => step(7.5, 2)[refine] * 4,
        cdmg: ({ params, refine }) => (params.Hexenzirkel ? step(7.5, 2)[refine] * 4 : 0)
      }
    },
    超越之匙: [staticStep('atkPct', 28), {
      title: '装备者的重击每次命中敌人后，都会短暂达成「超越」。该效果至多叠加3层满层时，使装备者的星超导反应伤害提升[stellarConduct]%',
      refine: {
        stellarConduct: step(16 * 3)
      }
    }],
    金律铸影: [{
      title: '「谐律乐章」之一————元素精通提高[mastery]点',
      refine: {
        mastery: step(120)
      }
    }, {
      check: ({ element }) => ['雷', '风', '冰'].includes(element),
      title: '触发星烁反应后，元素精通提高[mastery]点',
      refine: {
        mastery: step(120)
      }
    }],
    救赎之斩: [{
      title: '触发元素反应后，元素精通提高[mastery]点',
      refine: {
        mastery: step(64)
      }
    }, {
      check: ({ element }) => ['雷', '风', '冰'].includes(element),
      title: '触发星烁反应后，攻击力提高[atkPct]%',
      refine: {
        atkPct: step(16)
      }
    }],
    炎烈狮牙: {
      title: '装备者处于队伍后台至少5秒后，攻击力提高[atkPct]%',
      refine: {
        atkPct: step(20)
      }
    },
    春潮: [staticStep('atkPct', 16), {
      check: ({ element }) => ['雷'].includes(element),
      title: '满buff时，攻击力额外提高[atkPct]%，星超导反应伤害提升[stellarConduct]%',
      refine: {
        atkPct: step(16),
        stellarConduct: step(40)
      }
    }]
  }
}
