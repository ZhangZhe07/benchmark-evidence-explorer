export const dimensions = [
  { id: 'task', name: '任务设计', checks: [
    ['defined', '明确任务输入、交付和判定'],
    ['split', '可定位实际计分的数据范围'],
    ['breakdown', '可按题型、领域或难度查看覆盖'],
  ] },
  { id: 'scoring', name: '判分可核验', checks: [
    ['metric', '公开计分与汇总规则'],
    ['verify', '可获取全量测试判分所需的答案、规则或验证器'],
    ['audit', '公布答案或验证器的抽查、修正或一致性实测'],
  ] },
  { id: 'repro', name: '可复现性', checks: [
    ['inputs', '可获取或生成全量评测输入'],
    ['setup', '公开可用的运行配置或复现代码'],
    ['records', '可获取且能对齐当前题集版本的逐题作答或判定'],
  ] },
  { id: 'stability', name: '稳定性证据', checks: [
    ['sensitivity', '有计分、题目内容或运行条件变化的对照实测'],
    ['repeated', '有同型号复跑或分数不确定性的实测'],
    ['replicated', '有不同机构运行同版评测的可核对结果'],
  ] },
  { id: 'validation', name: '独立验证', checks: [
    ['independent', '有独立机构审查题目或评分质量'],
    ['transfer', '有独立题库上验证该评测选型判断的实测'],
    ['practice', '有预先留出的实际场景验证选型效果'],
  ] },
] as const

export type Weights = Record<(typeof dimensions)[number]['id'], number>
export const defaultWeights: Weights = { task: 20, scoring: 20, repro: 20, stability: 20, validation: 20 }

export const protocolVersion = '0.2.0'
export const checksPerDimension = 3
export type CheckId = (typeof dimensions)[number]['checks'][number][0]
export type CheckStatus = 'confirmed' | 'unavailable' | 'pending'

export function validWeights(weights: Record<string, number>): boolean {
  const values = dimensions.map(({ id }) => weights[id])
  return Object.keys(weights).length === dimensions.length &&
    values.every(weight => Number.isInteger(weight) && weight >= 0 && weight <= 100) &&
    values.reduce((sum, weight) => sum + weight, 0) === 100
}
