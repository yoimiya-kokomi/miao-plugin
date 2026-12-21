import { usefulAttr } from "../../artifact/artis-mark.js"

export default function ({ cons, attr, def }) {
  let title = []
  let particularAttr = { ...usefulAttr['达妮卡'] }
  let recharge = particularAttr.recharge
  if (cons > 0) {
    recharge -= 50
  }
  if (recharge != particularAttr.recharge) {
    title.push('高配')
    particularAttr.recharge = recharge
  }
  if (attr.cpct * 2 + attr.cdmg >= 240) {
    title.push('战斗')
    particularAttr.atk = 75
    particularAttr.cpct = 100
    particularAttr.cdmg = 100
    particularAttr.mastery = 75
  }
  if (title.length > 0) {
    return def(particularAttr, title)
  }
  return def(usefulAttr['达妮卡'])
}
