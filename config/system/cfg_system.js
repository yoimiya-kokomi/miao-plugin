import { normalizeCustomUrl } from '../../models/serv/api/CustomUrl.js'

export const cfgSchema = {
  apps: {
    title: 'Yunzai功能（开启使用喵喵版功能）',
    cfg: {
      avatarList: {
        title: '#角色 #UID',
        key: '角色列表',
        def: false,
        miao: true
      },
      avatarCard: {
        title: '#刻晴 #老婆',
        key: '角色卡片',
        def: true,
        miao: true
      },
      uploadAbyssData: {
        title: '#深渊',
        key: '深渊',
        def: false,
        miao: true
      },
      roleCombat: {
        title: '#幻想',
        key: '幻想真境剧诗',
        def: false,
        miao: true
      },
      roleCard: {
        title: '#月谕圣牌',
        key: '月谕圣牌收藏',
        def: false,
        miao: true
      },
      hardChallenge: {
        title: '#幽境',
        key: '幽境危战',
        def: false,
        miao: true
      },
      profileStat: {
        title: '#练度统计',
        key: '练度统计',
        def: false,
        miao: true
      },
      help: {
        title: '#帮助 #菜单',
        key: '帮助',
        def: false,
        miao: true
      },
      gachaStat: {
        title: '#抽卡分析 #抽卡统计',
        key: '抽卡',
        def: false,
        miao: true
      },
      avatarPoke: {
        title: '戳一戳展示角色卡片',
        key: '戳一戳',
        def: true
      }
    }
  },
  profile: {
    title: '角色面板相关设置',
    cfg: {
      avatarProfile: {
        title: '面板查询',
        key: '面板查询',
        def: true
      },
      profileChange: {
        title: '面板替换',
        key: '面板替换',
        def: true
      },
      artifactSnapshot: {
        title: '装备快照',
        key: '装备快照',
        def: true,
        desc: '原神 #装备快照 系列功能（保存/列表/对比/历史面板），关闭后将禁用全部快照指令与自动快照'
      },
      autoSnapshot: {
        title: '自动留存快照',
        key: '自动快照',
        def: true,
        desc: '执行 #米游社更新面板 且检测到配装变动时，自动留存更新前配装到自动快照（上限5份）'
      },
      groupRank: {
        title: '群面板排名',
        key: '排名',
        def: false,
        desc: '群内的面板伤害及圣遗物排名与查看功能，默认关闭。请根据群友心理素质自行决定是否开启'
      },
      groupRankLimit: {
        title: '排名限制',
        key: '限制',
        def: 1,
        type: 'num',
        desc: '参与排名的限制条件：1:无限制 2:有CK 3:有16个角色或有CK 4:有御三家(安柏&凯亚&丽莎)或有CK 5:有16个角色+御三家或有CK。 若改变设置请根据情况决定是否需要【#重置排名】'
      },
      rankNumber: {
        title: '排行人数',
        key: '排行人数',
        type: 'num',
        def: 15,
        input: (n) => Math.min(30, Math.max(5, (n * 1 || 15))),
        desc: '可选值5~30，建议15。设置高排名人数会提高图片的长度，图片较大可能会影响渲染与发送速度'
      },
      profileServer: {
        title: '面板服务',
        key: '面板服务',
        def: '0',
        type: 'str',
        input: (n) => {
          const val = String(n ?? '').trim()
          return /^[0-5]{1,3}$/.test(val) ? val : '0'
        },
        desc: '面板服务选择：0:自动，1:喵Api(需具备Token)，2:Enka-API，3:MiniGG-Api，4:Hutao-Enka代理，5:自定义服务(需配置自定义地址)。如设置三位数字则为分服务器设置，按顺序分别为 国服/B服/外服，例如552代表国服B服自定义,国外Enka'
      },
      profileServerName: {
        title: '原神自定义服务名称',
        key: '自定义服务名',
        def: '自定义服务',
        type: 'str',
        input: (val) => {
          const name = String(val ?? '').trim()
          return !name || name === '默认' ? '自定义服务' : name
        },
        desc: '原神自定义面板服务(编号5)的显示名称，留空或输入“默认”则显示“自定义服务”'
      },
      profileServerUrl: {
        title: '原神自定义面板地址',
        key: '自定义地址',
        def: '',
        type: 'str',
        input: normalizeCustomUrl,
        desc: '原神自定义面板服务(编号5)的请求地址，填写 UID 前面的 URL（如 https://enka.network/api/uid/ 或带 {uid} 占位符），留空或输入“清除”表示清空'
      },
      srProfileServer: {
        title: '星铁面板服务',
        key: '星铁面板服务',
        def: '0',
        type: 'str',
        input: (n) => {
          const val = String(n ?? '').trim()
          return /^[0-5]{1,3}$/.test(val) ? val : '0'
        },
        desc: '星铁面板服务选择：0:自动，1:喵Api(需具备Token)，2:Mihomo，3:Avocado(鳄梨)，4:EnkaHSR，5:自定义服务(需配置星铁自定义地址)。如设置三位数字则为分服务器设置，按顺序分别为 国服/B服/外服，例如554代表国服B服自定义,国外EnkaHSR'
      },
      srProfileServerName: {
        title: '星铁自定义服务名称',
        key: '星铁自定义服务名',
        def: '自定义服务',
        type: 'str',
        input: (val) => {
          const name = String(val ?? '').trim()
          return !name || name === '默认' ? '自定义服务' : name
        },
        desc: '星铁自定义面板服务(编号5)的显示名称，留空或输入“默认”则显示“自定义服务”'
      },
      srProfileServerUrl: {
        title: '星铁自定义面板地址',
        key: '星铁自定义地址',
        def: '',
        type: 'str',
        input: normalizeCustomUrl,
        desc: '星铁自定义面板服务(编号5)的请求地址，填写 UID 前面的 URL（如 https://api.mihomo.me/sr_info/ 或带 {uid} 占位符），留空或输入“清除”表示清空，自动兼容 Mihomo/EnkaHSR/Avocado/喵Api 格式'
      },
      costumeSplash: {
        title: '使用自定义面板插图',
        key: '面板图',
        def: true,
        desc: '开启彩蛋图（三皇冠/ACE/满命）及自定义面板图，关闭使用官方立绘'
      },
      proShareProfileImg: {
        title: '加强角色共用面板图',
        key: '共用面板图',
        def: false,
        desc: '开启后，加强版角色（如花火Pro）在没有单独面板图时，会与原角色（花火）共用面板图；若加强版有单独面板图则优先使用。关闭则各用各的。'
      },
      teamCalc: {
        title: '组队加成伤害',
        key: '组队',
        def: false,
        desc: '伤害计算包含组队Buff。目前为测试阶段，数据可能不准确，请慎重开启。数据为固定Buff而非真实面板数据，最终计算数值可能有偏差。开启后请重启喵喵'
      },
      artisNumber: {
        title: '圣遗物列表数量',
        key: '圣遗物数量',
        type: 'num',
        def: 28,
        input: (n) => Math.min(100, Math.max(4, (n * 1 || 28))),
        desc: '可选值4~100，建议28，最终圣遗物数量取决于面板内圣遗物数量。设置高圣遗物数量会提高图片的长度，图片较大可能会影响渲染与发送速度'
      }
    }
  },
  wiki: {
    title: '角色资料与信息查询',
    cfg: {
      charWiki: {
        title: '角色图鉴-图鉴',
        key: '图鉴',
        def: true,
        showDesc: false,
        desc: '#刻晴图鉴 的图鉴信息'
      },
      charWikiTalent: {
        title: '角色图鉴-天赋',
        key: '天赋',
        def: true,
        showDesc: false,
        desc: '#刻晴天赋/#刻晴命座 的天赋信息'
      },
      roleCharInfoSource: {
        title: '角色图鉴-幻想真境剧诗角色数据库',
        key: '幻想数据库',
        type: 'num',
        def: 4,
        input: (n) => Math.min(4, Math.max(1, (n * 1 || 1))),
        desc: '#202407幻想角色列表 所采用的数据库源。1:HomDGCat数据库（已阵亡），2:BWiki数据库（不建议使用），3:hakush.in数据库（已阵亡），4:nanoka.cc数据库'
      },
      notReleasedData: {
        title: '未实装角色数据',
        key: '未实装',
        def: false,
        showDesc: true,
        desc: '开启时才能查看未实装角色信息。数据仅供参考，请以游戏正式实装内容为准'
      },
      charPic: {
        title: '角色图片',
        key: '图片',
        def: true
      },
      qFace: {
        title: 'Q版角色头像',
        key: '卡通头像',
        def: true
      },
      charPicSe: {
        title: '小清新角色图',
        key: '小清新',
        def: false,
        desc: '启用后会启用角色图及增量包中的小清新图像，勇士啊，你准备好了吗'
      }
    }
  },
  sys: {
    title: '系统设置',
    cfg: {
      renderScale: {
        title: '渲染精度',
        key: '渲染',
        type: 'num',
        def: 100,
        input: (n) => Math.min(200, Math.max(50, (n * 1 || 100))),
        desc: '可选值50~200，建议100。设置高精度会提高图片的精细度，但因图片较大可能会影响渲染与发送速度'
      },
      originalPic: {
        title: '原图',
        key: '原图',
        type: 'num',
        def: 3,
        input: (n) => Math.min(4, Math.max(n * 1 || 0, 0)),
        desc: '允许获取原图，0:不允许, 1:仅允许角色图, 2:仅允许面板图, 3:开启, 4:仅不允许获取面板图列表'
      },
      commaGroup: {
        title: '数字逗号分组',
        key: '逗号',
        def: 3,
        type: 'num',
        desc: '根据语言习惯设置数字分组，如千位组设为3，万位组设为4'
      }
    }
  }

}
