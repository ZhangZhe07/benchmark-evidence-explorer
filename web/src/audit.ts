import { benchmarkLabel, catalog } from './catalog'
import { assess, defaultWeights, evidenceIndex } from './quality'
import cases from './grader-audit.json'

export function reviewAudit(samples = cases, registry = evidenceIndex) {
  const seen = new Set<string>()
  const reviewed = samples.map(sample => {
    const key = sample.benchmark + '/' + sample.criterion
    const entry = catalog.find(benchmark => benchmark.id === sample.benchmark && benchmark.version === sample.version)
    if (!entry || seen.has(key) || typeof sample.before !== 'boolean' || !sample.note.trim() || !sample.url.startsWith('https://')) {
      throw new Error('Grader 抽查记录无效 ' + key)
    }
    seen.add(key)
    const check = assess(entry, defaultWeights, registry).groups.flatMap(group => group.checks).find(item => item.id === sample.criterion)
    if (!check || check.status !== sample.expected) {
      throw new Error('Grader 抽查判定与参考不一致 ' + key)
    }
    return { ...sample, name: benchmarkLabel(entry), label: check.label, after: check.status,
      hadError: sample.before !== (sample.expected === 'confirmed') }
  })
  if (!reviewed.length) throw new Error('Grader 抽查记录为空')
  return { reviewed, baseline: reviewed.filter(sample => !sample.hadError).length, corrected: reviewed.length }
}
