import type { Benchmark } from './catalog'
import { checksPerDimension, dimensions, validWeights, type CheckId, type CheckStatus, type Weights } from './protocol'
import evidence from './quality-evidence.json'

export { checksPerDimension, defaultWeights, dimensions, validWeights, type Weights } from './protocol'

type Fact = { status: CheckStatus; note: string; source?: string; experiment?: string }
export const catalogChecks = ['defined', 'split', 'metric'] as const
export interface EvidenceRegistry {
  schemaVersion: number
  entries: { id: string; version: string; checks: Partial<Record<string, Omit<Fact, 'status'> & { status: string }>> }[]
}
type EvidenceIndex = ReadonlyMap<string, EvidenceRegistry['entries'][number]>
export const evidenceIndex: EvidenceIndex = new Map(evidence.entries.map(row => [row.id, row]))

export function assess(entry: Benchmark, weights: Weights, registry = evidenceIndex) {
  if (!validWeights(weights)) throw new RangeError('因子权重必须为整数，合计 100')
  const record = registry.get(entry.id)
  if (!record || record.version !== entry.version) throw new Error('证据版本未对齐 ' + entry.id)
  const known: Record<(typeof catalogChecks)[number], Fact> = {
    defined: { status: 'confirmed', note: '任务说明列出了输入、预期交付和判断条件。' },
    split: { status: 'confirmed', note: entry.partition },
    metric: { status: 'confirmed', note: entry.weighting },
  }
  const indexed: Partial<Record<CheckId, Fact>> = { ...record.checks as Partial<Record<CheckId, Fact>>, ...known }
  const groups = dimensions.map(({ id, name, checks }) => {
    const evaluated = checks.map(([checkId, label]) => {
      const fact = indexed[checkId]
      const sources = fact?.source ? [{ url: fact.source, label: '来源' }] : entry.sources
      return { id: checkId, label, status: fact?.status ?? 'pending', note: fact?.note, experiment: fact?.experiment, sources: fact ? sources : [] }
    })
    return { id, name, weight: weights[id], confirmed: evaluated.filter(check => check.status === 'confirmed').length, checks: evaluated }
  })
  const points = groups.reduce((sum, group) => sum + group.confirmed * group.weight, 0)
  return { groups, points, score: points / checksPerDimension }
}

export type SortKey = 'score' | 'size' | 'open'

export function rankBenchmarks(entries: readonly Benchmark[], weights: Weights, sort: SortKey = 'score', registry = evidenceIndex) {
  const ordered = entries.map(entry => {
    const result = assess(entry, weights, registry)
    return { entry, result, value: sort === 'score' ? result.points : entry[sort] ?? -1 }
  }).sort((a, b) => b.value - a.value || a.entry.name.localeCompare(b.entry.name, 'en'))
  let rank = 0
  return ordered.map((row, index) => {
    if (index === 0 || row.value !== ordered[index - 1].value) rank = index + 1
    return { ...row, rank }
  })
}

export function weightSensitivity(entries: readonly Benchmark[], weights: Weights) {
  const scored = rankBenchmarks(entries, weights)
  const best = scored[0]?.result.points
  const leaders = scored.filter(({ result }) => result.points === best).map(({ entry }) => entry)
  const pairs = scored.length * (scored.length - 1) / 2
  const scenarios = dimensions.map((dimension, index) => {
    const weight = weights[dimension.id]
    // Renormalizing all remaining weights by the same factor leaves pairwise order unchanged.
    if (weight === 100) return { name: dimension.name, weight }
    const adjusted = scored.map(({ result }) => result.points - result.groups[index].confirmed * weight)
    const bestAdjusted = Math.max(...adjusted)
    const leadersChanged = scored.some(({ result }, i) => (result.points === best) !== (adjusted[i] === bestAdjusted))
    let reversed = 0
    let ties = 0
    scored.forEach(({ result }, i) => {
      for (let j = i + 1; j < scored.length; j++) {
        const oldOrder = Math.sign(result.points - scored[j].result.points)
        const newOrder = Math.sign(adjusted[i] - adjusted[j])
        if (oldOrder * newOrder < 0) reversed++
        if ((oldOrder === 0) !== (newOrder === 0)) ties++
      }
    })
    return { name: dimension.name, weight, leadersChanged, reversed, ties }
  })
  return { leaders, pairs, scenarios }
}

export const scoreFormat = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 1 })
