import { usefulAttr } from "../../artifact/artis-mark.js"

export default function ({ weapon, def }) {
  let title = []
  let particularAttr = { ...usefulAttr['安娜丝塔夏'] }
  if (weapon.name === '银昼') {
    title.push('专武')
    particularAttr.recharge = 40
  }
  if (title.length > 0) {
    return def(particularAttr, title)
  }
  return def(usefulAttr['安娜丝塔夏'])
}
