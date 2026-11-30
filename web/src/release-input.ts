import { reviewAudit } from './audit'
import { subskills } from './capability-design'
import { capabilities, catalog, catalogChecked } from './catalog'
import data from './evidence.generated.json'
import { experimentRecords, selectionValidation } from './experiments'
import auditCases from './grader-audit.json'
import { checksPerDimension, defaultWeights, dimensions, protocolVersion, validWeights } from './protocol'
import evidence from './quality-evidence.json'
import { catalogChecks, rankBenchmarks, type EvidenceRegistry } from './quality'
import { tasks } from './tasks'

function requireCondition(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

function isHttps(value: string) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.username && !url.password
  } catch {
    return false
  }
}

export function createSnapshot(registry: EvidenceRegistry = evidence, samples = auditCases) {
  const ids = dimensions.flatMap(dimension => dimension.checks.map(([id]) => id))
  const checkIds = new Set<string>(ids)
  const statuses = new Set(['confirmed', 'pending', 'unavailable'])
  const derived = new Set<string>(catalogChecks)
  const byExperiment = new Map<string, (typeof experimentRecords)[number]>(experimentRecords.map(record => [record.id, record]))
  requireCondition(byExperiment.size === experimentRecords.length, '实验记录 ID 重复')
  requireCondition(validWeights(defaultWeights), '默认权重无效')
  requireCondition(checkIds.size === ids.length && dimensions.every(group => group.checks.length === checksPerDimension),
    '评分规则有重复核验项或因子核验项数量不一致')
  requireCondition(Object.values(subskills).every(items => items.length > 0), '能力拆分为空')
  for (const record of experimentRecords) {
    requireCondition(record.targets.every(target => catalog.some(entry => entry.id === target.id && entry.version === target.version)),
      '实验记录的评测版本未对齐 ' + record.id)
    requireCondition(isHttps(record.source) && record.outcomes.length > 0 && record.outcomes.every(({ count, total }) =>
      Number.isInteger(count) && Number.isInteger(total) && count >= 0 && total > 0 && count <= total),
    '实验记录分母或来源无效 ' + record.id)
  }

  requireCondition(registry.schemaVersion === 1, '不支持的证据格式版本')
  const index = new Map(registry.entries.map(row => [row.id, row]))
  requireCondition(index.size === registry.entries.length && index.size === catalog.length,
    '证据登记有重复或条目数与目录不符')
  requireCondition(new Set(catalog.map(entry => entry.id)).size === catalog.length, '评测目录 ID 重复')

  for (const entry of catalog) {
    const label = entry.id + '/' + entry.version
    const task = tasks[entry.id]
    requireCondition(entry.version.trim() && entry.partition.trim() && entry.weighting.trim() &&
      task && task.input.trim() && task.output.trim() && task.success.trim() && task.splits.length > 0,
    '缺任务、版本、拆分或计分说明 ' + label)
    requireCondition(entry.sources.length && entry.sources.every(source => isHttps(source.url) && source.label.trim()),
      '目录来源无效 ' + label)
    const record = index.get(entry.id)
    requireCondition(record && record.version === entry.version, '证据版本未对齐 ' + label)
    for (const [checkId, fact] of Object.entries(record.checks)) {
      requireCondition(fact && checkIds.has(checkId) && !derived.has(checkId) && statuses.has(fact.status) && fact.note.trim(),
        '核验项、状态或证据说明无效 ' + label + '/' + checkId)
      requireCondition(fact.source === undefined || isHttps(fact.source), '证据链接无效 ' + label + '/' + checkId)
      requireCondition(fact.experiment === undefined || byExperiment.get(fact.experiment)?.targets.some(target =>
        target.id === entry.id && target.version === entry.version), '找不到同版本的关联实验 ' + label + '/' + checkId)
    }
  }

  requireCondition(samples.every(sample => isHttps(sample.url)), 'Grader 抽查来源无效')
  const grader = reviewAudit(samples, index)
  return {
    schemaVersion: 1,
    protocolVersion,
    catalogChecked,
    evidenceDate: data.snapshotDate,
    grading: { type: 'directed-regression', before: grader.baseline, after: grader.corrected, sampleCount: grader.reviewed.length, samples: grader.reviewed },
    selectionValidation,
    weights: defaultWeights,
    rules: dimensions.map(({ id, name, checks }) => ({ id, name, checks })),
    capabilities: Object.entries(capabilities).map(([id, name]) => ({ id, name, subskills: subskills[id as keyof typeof subskills] })),
    experiments: experimentRecords,
    rankings: rankBenchmarks(catalog, defaultWeights, 'score', index).map(({ entry, result, rank }) => ({
      id: entry.id, version: entry.version, name: entry.name, capability: entry.capability,
      rank, score: result.score, numerator: result.points, divisor: checksPerDimension,
      sources: entry.sources,
      factors: result.groups.map(({ id, confirmed, checks }) => ({
        id, confirmed,
        checks: checks.map(check => ({
          id: check.id, status: check.status, note: check.note, experiment: check.experiment,
          source: check.sources !== entry.sources ? check.sources[0]?.url : undefined,
        })),
      })),
    })),
  }
}
