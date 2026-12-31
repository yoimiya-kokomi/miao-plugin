/**
 * 最强面板伤害搜索
 *
 * 在给定套装约束、候选池和评估回调的前提下：
 *   1. 枚举「位置 → 套装」配置；
 *   2. 对每个配置的多个起点做初始评估（保证每个配置都被覆盖）；
 *   3. 按起始伤害排序执行坐标上升；
 *   4. 预算有剩余时，对当前最优组合尝试有限的双位联动，再做单点收尾。
 * 评估回调由调用方注入（复用 ProfileChange.getProfile + calcDmg），
 * 本模块不依赖 apps 层；预算按评估次数计数，结果确定可复现。
 */
import { satisfiesConstraint } from './ArtisSearch.js'

export const DMG_SEARCH_DEFAULTS = {
  MAX_EVAL: 8000,
  MAX_ROUNDS: 10,
  PAIR_TOP_K: 8,
  PAIR_SWEEPS: 2
}

const SIG_CACHE = new WeakMap()

function artifactSig (arti, pos) {
  if (!arti) return 'null'
  let sig = SIG_CACHE.get(arti)
  if (sig) return sig
  let raw = arti._raw || {}
  let attrIds = raw.attrIds ?? arti.attrIds
  let mainId = raw.mainId ?? arti.mainId
  let name = raw.name ?? arti.name ?? ''
  let artiId = raw.artiId ?? arti.id ?? ''
  sig = [pos, name, arti.level || 0, arti.star || 5, mainId ?? '', JSON.stringify(attrIds || []), arti.set || '', artiId].join('|')
  SIG_CACHE.set(arti, sig)
  return sig
}

function comboKey (combo) {
  return combo.map((arti, idx) => artifactSig(arti, idx + 1)).join('||')
}

function setCounts (combo) {
  let counts = {}
  for (let arti of combo) {
    if (arti?.set) counts[arti.set] = (counts[arti.set] || 0) + 1
  }
  return counts
}

/** 生成 C(n,k) 组合 */
export function genCombinations (arr, k) {
  if (k === 0) return [[]]
  if (k > arr.length) return []
  let result = []
  function combine (start, chosen) {
    if (chosen.length === k) { result.push([...chosen]); return }
    for (let i = start; i < arr.length; i++) {
      chosen.push(arr[i]); combine(i + 1, chosen); chosen.pop()
    }
  }
  combine(0, [])
  return result
}

/** 枚举所有合法的「位置→套装」分配方案 */
export function enumerateConfigs (constraints, posCount) {
  let allPos = []
  for (let p = 1; p <= posCount; p++) allPos.push(p)

  let configs = []
  function assign (ci, remaining, assigned) {
    if (ci >= constraints.length) {
      configs.push({ free: remaining, required: { ...assigned } })
      return
    }
    let c = constraints[ci]
    let combos = genCombinations(remaining, c.count)
    for (let chosen of combos) {
      let nextRemaining = remaining.filter(p => !chosen.includes(p))
      let nextAssigned = { ...assigned }
      for (let p of chosen) nextAssigned[p] = c.set
      assign(ci + 1, nextRemaining, nextAssigned)
    }
  }
  assign(0, allPos, {})
  return configs
}

function buildPosFilter (cfg, artsByPos, posCount) {
  let posFilter = {}
  for (let pos = 1; pos <= posCount; pos++) {
    if (cfg.required[pos]) {
      if (!artsByPos[pos].some(a => a.set === cfg.required[pos])) return null
      posFilter[pos] = new Set([cfg.required[pos]])
    } else {
      posFilter[pos] = null
    }
  }
  return posFilter
}

/** 从基准组合构造配置的起点（强制配置要求的套装位置） */
export function buildStartCombo (cfg, baseCombo, artsByPos, posCount) {
  let combo = [...baseCombo]
  for (let pos = 1; pos <= posCount; pos++) {
    let requiredSet = cfg.required[pos]
    if (!requiredSet) continue
    if (combo[pos - 1]?.set === requiredSet) continue
    let replacement = artsByPos[pos].find(a => a.set === requiredSet)
    if (replacement) combo[pos - 1] = replacement
  }
  return combo
}

class SearchContext {
  constructor ({ evalCombo, maxEval }) {
    this.evalCombo = evalCombo
    this.maxEval = maxEval
    this.used = 0
    this.hits = 0
    this.failed = 0
    this.budgetHit = false
    this.cache = new Map()
  }

  /** 返回数值；预算耗尽且未命中缓存时返回 null */
  async eval (combo) {
    let key = comboKey(combo)
    if (this.cache.has(key)) {
      this.hits++
      return this.cache.get(key)
    }
    if (this.used >= this.maxEval) {
      this.budgetHit = true
      return null
    }
    this.used++
    let val
    try {
      val = await this.evalCombo(combo)
    } catch (_) {
      val = -Infinity
    }
    if (typeof val !== 'number' || Number.isNaN(val)) val = -Infinity
    if (val === -Infinity) this.failed++
    this.cache.set(key, val)
    return val
  }
}

async function runCoordinateAscent (ctx, combo, posFilter, constraints, artsByPos, posCount, maxRounds) {
  let dmg = await ctx.eval(combo)
  if (dmg === null) return { combo, dmg: -Infinity, rounds: 0, improved: false }
  let rounds = 0
  let improvedAny = false

  for (let round = 0; round < maxRounds; round++) {
    if (ctx.used >= ctx.maxEval) break
    let improved = false
    for (let pos = 1; pos <= posCount; pos++) {
      if (ctx.used >= ctx.maxEval) break
      let all = artsByPos[pos]
      if (!all || all.length <= 1) continue
      let pool = posFilter[pos] ? all.filter(a => posFilter[pos].has(a.set)) : all
      if (!pool.length) continue
      let currentSig = artifactSig(combo[pos - 1], pos)
      for (let arti of pool) {
        if (ctx.used >= ctx.maxEval) break
        if (artifactSig(arti, pos) === currentSig) continue
        let candidate = combo.slice()
        candidate[pos - 1] = arti
        if (!satisfiesConstraint(setCounts(candidate), constraints)) continue
        let candDmg = await ctx.eval(candidate)
        if (candDmg === null) break
        if (candDmg > dmg) {
          combo = candidate
          dmg = candDmg
          improved = true
          improvedAny = true
          currentSig = artifactSig(arti, pos)
        }
      }
    }
    rounds++
    if (!improved) break
  }
  return { combo, dmg, rounds, improved: improvedAny }
}

async function runPairMoves (ctx, combo, posFilter, constraints, artsByPos, posCount, topK, maxSweeps) {
  let dmg = await ctx.eval(combo)
  if (dmg === null) return { combo, dmg: -Infinity, sweeps: 0, improved: false }
  let sweeps = 0
  let improvedAny = false

  for (let sweep = 0; sweep < maxSweeps; sweep++) {
    if (ctx.used >= ctx.maxEval) break
    let lists = {}
    for (let pos = 1; pos <= posCount; pos++) {
      let pool = posFilter[pos] ? artsByPos[pos].filter(a => posFilter[pos].has(a.set)) : artsByPos[pos]
      lists[pos] = pool.slice(0, topK)
    }
    let improved = false
    for (let i = 1; i <= posCount; i++) {
      for (let j = i + 1; j <= posCount; j++) {
        if (ctx.used >= ctx.maxEval) break
        let li = lists[i]
        let lj = lists[j]
        if (!li?.length || !lj?.length) continue
        let ci = combo[i - 1]
        let cj = combo[j - 1]
        let sigCi = artifactSig(ci, i)
        let sigCj = artifactSig(cj, j)
        for (let ai of li) {
          if (ctx.used >= ctx.maxEval) break
          let sigAi = artifactSig(ai, i)
          for (let aj of lj) {
            if (ctx.used >= ctx.maxEval) break
            let sigAj = artifactSig(aj, j)
            if (sigAi === sigCi && sigAj === sigCj) continue
            let candidate = combo.slice()
            candidate[i - 1] = ai
            candidate[j - 1] = aj
            if (!satisfiesConstraint(setCounts(candidate), constraints)) continue
            let candDmg = await ctx.eval(candidate)
            if (candDmg === null) break
            if (candDmg > dmg) {
              combo = candidate
              dmg = candDmg
              improved = true
              improvedAny = true
              ci = ai
              cj = aj
              sigCi = sigAi
              sigCj = sigAj
            }
          }
        }
      }
    }
    sweeps++
    if (!improved) break
  }
  return { combo, dmg, sweeps, improved: improvedAny }
}

/**
 * 搜索最大伤害的圣遗物组合
 * @param {Object} options
 * @param {Object} options.artsByPos      每位置候选（1..posCount）
 * @param {Array}  options.setConstraints 套装约束
 * @param {number} options.posCount       位置数
 * @param {Function} options.evalCombo    评估回调 async (combo) => number
 * @param {Array}  options.baseCombos     基准起点（如 userCombo、mark 最优 combo）
 * @returns {Promise<{bestCombo: Array|null, bestDmg: number, stats: Object}>}
 */
export async function searchBestDamage ({
  artsByPos,
  setConstraints,
  posCount,
  evalCombo,
  baseCombos = [],
  maxEval = DMG_SEARCH_DEFAULTS.MAX_EVAL,
  maxRounds = DMG_SEARCH_DEFAULTS.MAX_ROUNDS,
  pairTopK = DMG_SEARCH_DEFAULTS.PAIR_TOP_K,
  pairSweeps = DMG_SEARCH_DEFAULTS.PAIR_SWEEPS
}) {
  let ctx = new SearchContext({ evalCombo, maxEval })
  let configs = enumerateConfigs(setConstraints, posCount)
  let jobs = []
  let seenJobKeys = new Set()
  let feasibleConfigs = 0

  for (let ci = 0; ci < configs.length; ci++) {
    let cfg = configs[ci]
    let posFilter = buildPosFilter(cfg, artsByPos, posCount)
    if (!posFilter) continue
    feasibleConfigs++
    for (let base of baseCombos) {
      if (!Array.isArray(base) || base.length !== posCount || base.some(a => !a)) continue
      let start = buildStartCombo(cfg, base, artsByPos, posCount)
      if (!satisfiesConstraint(setCounts(start), setConstraints)) continue
      let ok = true
      for (let pos = 1; pos <= posCount; pos++) {
        if (cfg.required[pos] && start[pos - 1]?.set !== cfg.required[pos]) {
          ok = false
          break
        }
      }
      if (!ok) continue
      let jobKey = `${ci}|${comboKey(start)}`
      if (seenJobKeys.has(jobKey)) continue
      seenJobKeys.add(jobKey)
      jobs.push({ cfgIndex: ci, cfg, posFilter, start, startDmg: null, result: null })
    }
  }

  let best = null
  let bestJob = null

  // 初始扫描：每个配置的每个起点至少评估一次
  for (let job of jobs) {
    if (ctx.used >= ctx.maxEval) break
    let v = await ctx.eval(job.start)
    job.startDmg = v === null ? -Infinity : v
    if (v !== null && (best === null || v > best.avg)) {
      best = { avg: v, combo: job.start.slice() }
      bestJob = job
    }
  }

  jobs.sort((a, b) => (b.startDmg - a.startDmg) || (a.cfgIndex - b.cfgIndex))

  let completedJobs = 0
  for (let job of jobs) {
    if (ctx.used >= ctx.maxEval) break
    let res = await runCoordinateAscent(ctx, job.start, job.posFilter, setConstraints, artsByPos, posCount, maxRounds)
    job.result = res
    completedJobs++
    if (res.dmg > (best ? best.avg : -Infinity)) {
      best = { avg: res.dmg, combo: res.combo.slice() }
      bestJob = job
    }
  }

  // 有限双位联动：只在预算仍有剩余时对当前最优组合尝试
  let pairResult = null
  let pairUsed = 0
  if (best && bestJob && ctx.used < ctx.maxEval) {
    let before = ctx.used
    pairResult = await runPairMoves(ctx, best.combo, bestJob.posFilter, setConstraints, artsByPos, posCount, pairTopK, pairSweeps)
    pairUsed = ctx.used - before
    if (pairResult.improved) {
      let polished = await runCoordinateAscent(ctx, pairResult.combo, bestJob.posFilter, setConstraints, artsByPos, posCount, 2)
      if (polished.dmg > pairResult.dmg) {
        pairResult = { ...pairResult, ...polished, sweeps: pairResult.sweeps, improved: true }
      }
    }
    if (pairResult.dmg > best.avg) {
      best = { avg: pairResult.dmg, combo: pairResult.combo.slice() }
    }
  }

  return {
    bestCombo: best?.combo || null,
    bestDmg: best ? best.avg : -Infinity,
    stats: {
      evaluated: ctx.used,
      maxEval,
      cacheHits: ctx.hits,
      failed: ctx.failed,
      budgetHit: ctx.budgetHit || ctx.used >= ctx.maxEval,
      configs: configs.length,
      feasibleConfigs,
      jobs: jobs.length,
      completedJobs,
      pairEvaluated: pairUsed,
      pairImproved: !!(pairResult?.improved),
      pairSweeps: pairResult?.sweeps || 0
    }
  }
}
