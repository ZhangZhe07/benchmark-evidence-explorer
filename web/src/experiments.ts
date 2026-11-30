import data from './evidence.generated.json'

const qa = data.qa.case
const broad = data.terminal.case
const strict = data.terminal.matchedSettings
const audit = data.qa.audit
const calibration = data.calibration
const repeats = data.terminal.repeats

export const experimentRecords = [
  {
    id: 'qa-penalty', label: '错答扣分', title: 'AA-Omniscience · 受控复算', design: 'controlled',
    targets: [{ id: 'omniscience', version: 'v1.1' }],
    fixed: '同一题库、' + qa.models + ' 个模型配置及作答判定。',
    comparison: '错答从不扣分改为每题扣 1 分。',
    outcomes: [{ label: '模型对换位', count: qa.outcomes.reverse, total: qa.pairs, unit: '对' }],
    limit: '仅估计该批固定作答在两种扣分规则下的排序变化。',
    source: data.sources.qa,
  },
  {
    id: 'terminal-institutions', label: '机构对照', title: 'Terminal-Bench · 机构对照', design: 'observational',
    targets: [{ id: 'terminal-4', version: '4.0' }],
    fixed: '同版 Terminal-Bench 4.0，匹配模型。子组另对齐推理设置并剔除有回退标记的记录。',
    comparison: 'Artificial Analysis 与 Vals AI 公开成绩。',
    outcomes: [
      { label: '全组换位', count: broad.outcomes.reverse, total: broad.pairs, unit: '对' },
      { label: '子组换位', count: strict.outcomes.reverse, total: strict.pairs, unit: '对' },
    ],
    limit: '子组成员也有变化，逐题条件和预算待核，换位原因待查。',
    source: data.sources.vals,
  },
  {
    id: 'simpleqa-review', label: '答案审查', title: 'SimpleQA Verified · 题目审查', design: 'independent-review',
    targets: [{ id: 'simpleqa-verified', version: 'Epoch 运行口径' }],
    fixed: 'Epoch 按主题分层抽查该版题目。',
    comparison: '核查参考答案与评分要求。',
    outcomes: [{ label: '发现影响判分的问题', count: audit.flagged, total: audit.sample, unit: '道' }],
    limit: '测 Grader 误判率需对同一批模型作答独立复判。',
    source: 'https://epoch.ai/benchmarks/simple-qa-verified/review',
  },
  {
    id: 'terminal-repeats', label: '同题复跑', title: 'Terminal-Bench · 运行稳定性', design: 'observational',
    targets: [{ id: 'terminal-4', version: '4.0' }],
    fixed: '匹配同一模型在三轮中的共同题目。',
    comparison: '检查同一题在三轮的判定是否一致。',
    outcomes: [{ label: '有共同题可复算的型号', count: repeats.models.length, total: repeats.sourceModels, unit: '个' }],
    limit: '分母仅涵盖已收录的公开型号。缺跑或缺判定的题记为缺失。',
    source: data.sources.trials,
  },
  {
    id: 'evalplus-weights', label: '历史校准', title: 'EvalPlus · 历史权重校准', design: 'retrospective',
    targets: [],
    fixed: '按模型发布方留出，使用同一批可比模型对。',
    comparison: '等权与拟合权重均以 MBPP+ 为参照。',
    outcomes: [
      { label: '等权命中', count: calibration.results.equal.correct, total: calibration.pairs, unit: '对' },
      { label: '拟合命中', count: calibration.results.learned.correct, total: calibration.pairs, unit: '对' },
    ],
    limit: '历史题库上的复算。榜单权重的实际选型效果待独立新任务验证。',
    source: calibration.source,
  },
] as const

export const selectionValidation = {
  status: 'pending',
  label: '待独立验证',
} as const
