import type { Benchmark, Capability } from './catalog'

export interface Recommendation {
  benchmark: Benchmark['id']
  role: '主评测候选' | '补充评测'
  reason: string
}

interface Purpose {
  id: string
  label: string
  capability: Capability
  recommendations: Recommendation[]
  missing: string
}

export const purposes: Purpose[] = [
  {
    id: 'factual-risk', label: '错答代价高', capability: 'factual',
    recommendations: [
      { benchmark: 'omniscience', role: '主评测候选', reason: '把答对、答错和未答区分开。已有扣分敏感性复算。' },
      { benchmark: 'simpleqa-verified', role: '补充评测', reason: '单独看答对比例，适合估计无工具的事实回忆。' },
    ],
    missing: '待用来源独立的新题验证两套评测的选型结论。',
  },
  {
    id: 'factual-recall', label: '无工具问答', capability: 'factual',
    recommendations: [
      { benchmark: 'simpleqa-verified', role: '主评测候选', reason: '无工具问答，以正确率衡量长尾事实回忆，题库和抽查结果可查。' },
      { benchmark: 'omniscience', role: '补充评测', reason: '从分项查看正确率，结合净分观察答错与未答的取舍。' },
    ],
    missing: '待用独立作答核对裁判误判，并用新题检查模型间分差。',
  },
  {
    id: 'format', label: '核对输出格式', capability: 'instructions',
    recommendations: [
      { benchmark: 'ifeval', role: '主评测候选', reason: '字数、关键词和格式由程序核验，可同时看整条提示和单条约束的通过率。' },
      { benchmark: 'followbench', role: '补充评测', reason: '用更复杂的组合约束检查格式要求是否仍能满足。' },
    ],
    missing: '待抽查规则判分会如何处理合法变体和接近边界的答案。',
  },
  {
    id: 'constraints', label: '同时满足多条要求', capability: 'instructions',
    recommendations: [
      { benchmark: 'followbench', role: '主评测候选', reason: '逐步叠加内容、风格等要求，能定位从哪个级别开始失败。' },
      { benchmark: 'ifeval', role: '补充评测', reason: '提供可以用规则核查的对照结果。' },
    ],
    missing: '待用独立复核测量开放式约束上的裁判一致性。',
  },
  {
    id: 'chinese-academic', label: '按考试层级选题', capability: 'chinese',
    recommendations: [
      { benchmark: 'ceval', role: '主评测候选', reason: '按中学、大学和职业等考试层级组织科目，方便定位目标范围。' },
      { benchmark: 'cmmlu', role: '补充评测', reason: '补充中国语境科目，并提供等权的科目正确率。' },
    ],
    missing: '待对齐相同科目和作答设置，核查两套题的重叠程度及选型一致性。',
  },
  {
    id: 'coding', label: '检查函数是否正确', capability: 'coding',
    recommendations: [
      { benchmark: 'humaneval-plus', role: '主评测候选', reason: '按签名与说明完成函数，扩展用例适合检查边界行为。' },
      { benchmark: 'mbpp-plus', role: '补充评测', reason: '从自然语言题意实现短函数，补充更广的基础编程题。' },
    ],
    missing: '待在新写的独立函数题上比较两项评测的区分能力。',
  },
  {
    id: 'terminal', label: '固定智能体配置', capability: 'terminal',
    recommendations: [
      { benchmark: 'terminal-4', role: '主评测候选', reason: '已有同框架的机构结果和多模型复跑材料，能核查部分运行波动。' },
      { benchmark: 'terminal-2', role: '补充评测', reason: '用于追查 2.0 的历史结果，保留版本与运行配置。' },
    ],
    missing: '待对齐机构间的逐题记录与预算，并在独立任务上复核结论。',
  },
  {
    id: 'math', label: '多步算术', capability: 'math',
    recommendations: [
      { benchmark: 'gsm8k', role: '主评测候选', reason: '固定测试集提供参考解法和最终数值，适合测多步算术。' },
      { benchmark: 'svamp', role: '补充评测', reason: '用问法和题目结构的变化检查模型是否理解了题意。' },
    ],
    missing: '待用较新的题评估曝光影响，并对齐最终答案提取规则。',
  },
  {
    id: 'context', label: '理解真实长文档', capability: 'context',
    recommendations: [
      { benchmark: 'longbench-v2', role: '主评测候选', reason: '题目来自真实的长文、对话及结构化材料。' },
      { benchmark: 'ruler', role: '补充评测', reason: '用固定任务与可控长度定位性能从哪一档开始下降。' },
    ],
    missing: '待在相同输入长度及检索配置下复算，并检查对新文档的泛化。',
  },
  {
    id: 'vision', label: '提取扫描件信息', capability: 'vision',
    recommendations: [
      { benchmark: 'docvqa', role: '主评测候选', reason: '直接从单页扫描文档提取文字和字段值。' },
      { benchmark: 'infographicvqa', role: '补充评测', reason: '增加图文、布局和简单运算要求。' },
    ],
    missing: '待按相同 OCR 和图片处理流程测试，并按文档类型抽查判分。',
  },
]
