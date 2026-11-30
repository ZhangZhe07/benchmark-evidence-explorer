interface TaskDescription {
  input: string
  output: string
  success: string
  splits: { label: string; use: string; count?: number }[]
}

export const tasks = {
  simpleqa: {
    input: '一条简短的英文事实问题，通常只问一个人名、日期、地点或数字。',
    output: '直接给出短答案，也可以表示不知道。',
    success: '裁判将回答与参考事实核对，标记为答对、答错或未答。',
    splits: [{ label: '原版题库', use: '正式评测' }],
  },
  omniscience: {
    input: '一道跨行业事实问题，题目来自六大领域。',
    output: '给出答案，在知识不足时可以弃答。',
    success: '裁判对照参考答案，按答对 +1、答错 −1、部分正确或弃答 0 记分。',
    splits: [{ label: '公开子集', count: 300, use: '计分，可查题与答案' }, { label: '非公开子集', count: 2700, use: '计分，发布方保留' }],
  },
  'simpleqa-verified': {
    input: '从 SimpleQA 复核筛出的英文事实题。Epoch 的提示允许不确定时尝试作答。',
    output: '在单轮且无外部工具的设定下给出短答案。',
    success: '裁判确认回答与参考事实一致才记 1 分，错答和未答均记 0。',
    splits: [{ label: 'Verified 评测集', use: '正式评测，十类主题' }],
  },
  'mbpp-plus': {
    input: '自然语言编程要求，以及题目提供的示例或断言。',
    output: '提交能运行的 Python 函数实现。',
    success: '执行代码，所有适用的原始与扩展测试通过才算答对。',
    splits: [{ label: 'v0.2.0 测试题', use: '计分，同一题执行两套测试' }],
  },
  'humaneval-plus': {
    input: 'Python 函数签名和文档字符串。',
    output: '补全函数体，实现文档字符串描述的行为。',
    success: '函数通过原始测试和补充的边界测试。',
    splits: [{ label: '评测题', use: '计分，扩展的是测试用例' }],
  },
  'terminal-2': {
    input: '一项任务说明和已配置的终端环境。',
    output: '通过运行命令和编辑文件，交付环境中要求的最终状态或产物。',
    success: '任务验证器检查环境和交付物，记录本次是否解决。',
    splits: [{ label: '2.0 任务集', use: '正式评测，运行配置随结果记录' }],
  },
  'terminal-4': {
    input: '详细的复杂任务要求和为该题配置的终端环境。',
    output: '操作环境，产出可由验证器检查的文件或最终状态。',
    success: '单次运行全部测试通过才得分。此处收录的两家机构每题各跑三次。',
    splits: [{ label: '4.0 任务集', use: '正式评测，重复运行不增加任务数' }],
  },
  ifeval: {
    input: '一条英文提示，附一到三项可程序核验的限制。',
    output: '完成写作或回答，同时满足字数、关键词、格式等要求。',
    success: '程序逐条检查。提示级通过率要求同一条提示的全部约束达标。',
    splits: [{ label: '1 项约束', count: 305, use: '计分' }, { label: '2 项约束', count: 179, use: '计分' }, { label: '3 项约束', count: 57, use: '计分' }],
  },
  followbench: {
    input: '一条开放式指令和逐级叠加的内容、格式、风格等约束。',
    output: '针对当前级别生成回复，覆盖该级别的全部要求。',
    success: '规则或模型裁判逐条判断约束，再计算整体、逐约束和持续满足程度。',
    splits: [{ label: '单类约束组', count: 842, use: '计分，五类' }, { label: '混合约束组', count: 102, use: '计分' }],
  },
  ceval: {
    input: '一道中文学科题及 A 到 D 四个选项。',
    output: '选出一个答案。是否需要推理文字取决于提示设置。',
    success: '选项与参考答案匹配才记 1 分。各科先分别算正确率。',
    splits: [{ label: '示例集', count: 260, use: '每科 5 道，用于提示' }, { label: '验证集', count: 1346, use: '调试与验证' }, { label: '测试集', use: '正式计分，52 科' }],
  },
  cmmlu: {
    input: '一道中文多学科选择题，有四个候选答案。',
    output: '选出正确选项。运行方式可能是生成字母，也可能比较选项概率。',
    success: '按参考选项判对错，再将各科的正确率等权平均。',
    splits: [{ label: '示例集', count: 335, use: '每科 5 道，用于提示' }, { label: '测试集', use: '正式计分，67 科' }],
  },
  gsm8k: {
    input: '一个英文生活场景与一道多步算术问题。',
    output: '求出最终数值，例如需要多少件物品，或一共花了多少钱。',
    success: '按约定提取并标准化最终数值，再与参考数值比对。',
    splits: [{ label: '训练集', count: 7473, use: '训练、开发或示例' }, { label: '测试集', use: '正式计分' }],
  },
  svamp: {
    input: '英文数学题的情境描述和问题。问法或结构可能经过改变。',
    output: '根据实际问法选择运算并给出数值。',
    success: '最终数值与参考答案匹配。仅套用原题算式可能得到错误答案。',
    splits: [{ label: 'SVAMP 挑战集', use: '正式计分，含不同类型的改写' }],
  },
  ruler: {
    input: '指定长度的文本与检索、变量追踪、汇总或问答指令。',
    output: '按题型返回目标词、值或答案。',
    success: '按任务规则核对目标内容的命中情况，分别报告各输入长度的成绩。',
    splits: [{ label: '六个长度档', use: '13 种任务 × 6 档长度 × 500 条' }],
  },
  'longbench-v2': {
    input: '一段或多段真实长上下文，以及四个候选答案。',
    output: '根据文档、对话、代码库或结构化材料选择一项。',
    success: '提取出的选项与参考答案一致。按长度、难度或题型报告成绩。',
    splits: [{ label: '论文评测集', use: '正式计分，六类任务' }],
  },
  docvqa: {
    input: '一张单页文档图像和一个问题。',
    output: '从页内提取短文本，例如表单字段值或日期。',
    success: '按预测文字与参考文本的归一化编辑相似度计分。',
    splits: [{ label: '训练集', count: 39463, use: '训练或开发' }, { label: '验证集', count: 5349, use: '检查效果或误差' }, { label: '测试集', use: '官方挑战计分' }],
  },
  infographicvqa: {
    input: '一张信息图图像和一个问题，可能需要读图、查找标签或计算。',
    output: '给出文字、列表或数值答案。',
    success: '按 ANLS 与参考答案比对，无序列表的排列可以不同。',
    splits: [{ label: '训练集', count: 23946, use: '训练或开发' }, { label: '验证集', count: 2801, use: '检查效果或误差' }, { label: '测试集', use: '官方挑战计分' }],
  },
} satisfies Record<string, TaskDescription>
