/*
* 胡桃数据库的统计
*
* */
import { ConsStat, AbyssPct } from './stat/AbyssStat.js'
import { AbyssTeam } from './stat/AbyssTeam.js'
import { AbyssSummary } from './stat/AbyssSummary.js'
import { RoleCombatSummary } from './stat/RoleCombatSummary.js'
import { RoleCard, RoleCardExchange } from './stat/RoleCard.js'
import { HardChallengeSummary } from './stat/HardChallengeSummary.js'
import { App } from '#miao'

let app = App.init({
  id: 'stat',
  name: '深渊统计'
})

app.reg({
  consStat: {
    rule: /^#(喵喵)?角色(持有|持有率|命座|命之座|.命)(分布|统计|持有|持有率)?$/,
    fn: ConsStat,
    desc: '【#统计】 #角色持有率 #角色5命统计'
  },
  abyssPct: {
    rule: /^#(喵喵)?(深渊|幽境|危战|幽境危战)(第?.{1,2}层)?(角色)?(出场|使用)(率|统计)*$/,
    fn: AbyssPct,
    desc: '【#统计】 #深渊出场率 #深渊12层出场率'
  },
  abyssTeam: {
    rule: /^#深渊(组队|配队|配对)$/,
    fn: AbyssTeam,
    describe: '【#角色】 #深渊组队'
  },
  abyssSummary: {
    rule: /^#*(喵喵|上传|本期)*(深渊|深境|深境螺旋)[ |0-9]*(数据)?$/,
    fn: AbyssSummary,
    desc: '上传深渊'
  },
  RoleCombatSummary: {
    rule: /^#*(喵喵)*(本期|上期)?(幻想|幻境|剧诗|幻想真境剧诗)[ |0-9]*(数据)?$/,
    fn: RoleCombatSummary,
    desc: '幻想真境剧诗'
  },
  RoleCard: {
    rule: /^#*(喵喵)*(月谕|月喻|越狱|幻想|幻境|剧诗|幻想真境剧诗)(圣牌|卡片|卡牌|塔罗牌|card|tarot)(收藏|收集)?[ |0-9]*(数据)?$/,
    fn: RoleCard,
    desc: '「月谕圣牌」收藏'
  },
  RoleCardExchange: {
    rule: /^#*(喵喵)*(月谕|月喻|越狱|幻想|幻境|剧诗|幻想真境剧诗)(圣牌|卡片|卡牌|塔罗牌|card|tarot)(交换|互换|换牌)(\s*.+)?$/,
    fn: RoleCardExchange,
    desc: '「月谕圣牌」交换匹配（可带卡名查询）'
  },
  HardChallengeSummary: {
    rule: /^#*(喵喵)*(本期|上期)?(幽境|危战|幽境危战)(单人|单挑|组队|多人|合作|最佳)?[ |0-9]*(数据)?$/,
    fn: HardChallengeSummary,
    desc: '幽境危战'
  }
})
export default app
