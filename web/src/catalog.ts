import type { tasks } from './tasks'

export const capabilities = {
  factual: '事实问答',
  coding: '函数编程',
  terminal: '终端任务',
  instructions: '指令遵循',
  chinese: '中文学科知识',
  math: '数学应用题',
  context: '长文本理解',
  vision: '文档视觉理解',
} as const

export type Capability = keyof typeof capabilities

export interface Benchmark {
  id: keyof typeof tasks
  name: string
  version: string
  publisher: string
  capability: Capability
  size: number
  open: number | null
  availability?: '按配置生成' | '经挑战平台获取'
  unit: '题' | '任务' | '条提示' | '条样本'
  reference: string
  setup: string
  metric: string
  summary: string
  partition: string
  weighting: string
  scope: string
  versionNote?: string
  subjects?: { label: string; count: number }[]
  evidence?: 'qa' | 'verified' | 'terminal'
  sources: { label: string; url: string }[]
}

export const catalogChecked = '2026-11-22'

export const catalog: Benchmark[] = [
  {
    id: 'simpleqa', name: 'SimpleQA', version: '原版', publisher: 'OpenAI',
    capability: 'factual', size: 4326, open: 4326, metric: '正确率',
    unit: '题',
    reference: '公开题库附参考答案。',
    setup: '原作者以无网页浏览的设置比较模型，用 ChatGPT 将回答与参考答案对照。',
    summary: '短文本事实问答。每题要求给出一项可查证的事实。',
    partition: '4,326 道公开评测题，按主题标记。作者另抽样核查了 1,000 题的参考答案。',
    weighting: '每题等权。模型裁判标记答对、答错或未答，可分别报告三类占比。',
    scope: '适合观察简短事实的回忆能力。历史题库已公开，使用时应考虑训练暴露。',
    sources: [{ label: 'OpenAI 发布说明与数据', url: 'https://openai.com/index/introducing-simpleqa/' }],
  },
  {
    id: 'omniscience', name: 'AA-Omniscience', version: 'v1.1', publisher: 'Artificial Analysis',
    capability: 'factual', size: 3000, open: 300, metric: '净分',
    unit: '题',
    reference: '公开的 300 题附参考答案。其余 2,700 题的题目与答案未公开。',
    setup: 'Artificial Analysis 运行评测，模型裁判依据参考答案分成正确、错误、部分正确和未答。',
    summary: '跨六个领域的事实问答，衡量准确作答和避免猜错的能力。',
    partition: '300 道公开题，2,700 道非公开题。公开子集经过挑选，以接近全量表现。',
    weighting: '每题等权。答对 +1，答错 −1，部分正确或未答 0。得分总和除以 3,000，再乘 100。',
    scope: '适合错答有业务代价的用途。若只关心答对量，可同时查看正确率。',
    evidence: 'qa',
    sources: [
      { label: 'Artificial Analysis 计分方法', url: 'https://artificialanalysis.ai/evaluations/omniscience' },
      { label: '公开子集固定版本', url: 'https://huggingface.co/datasets/ArtificialAnalysis/AA-Omniscience-Public-v1.1/tree/1f9cbcec472000b28f9782205f1ef9498b45bd21' },
    ],
  },
  {
    id: 'gsm8k', name: 'GSM8K', version: 'main 测试集', publisher: 'OpenAI',
    capability: 'math', size: 1319, open: 1319, unit: '题', metric: '数值正确率',
    summary: '英文小学多步数学应用题。',
    partition: '固定题库。训练集用于示例、训练或开发，测试集用于最终计分。',
    reference: '公开参考解法包含推导及最终数值。',
    setup: '复现时记录提示、示例数、计算器使用和最终答案提取规则。',
    weighting: '逐题比较提取后的最终数值并等权平均。',
    scope: '适合测多步算术。公开测试题宜搭配更新或改写的样本。',
    sources: [{ label: 'OpenAI 原始数据与说明', url: 'https://github.com/openai/grade-school-math' }, { label: 'OpenAI 数据拆分', url: 'https://huggingface.co/datasets/openai/gsm8k' }],
  },
  {
    id: 'svamp', name: 'SVAMP', version: '挑战测试集', publisher: 'SVAMP 作者',
    capability: 'math', size: 1000, open: 1000, unit: '题', metric: '数值正确率',
    summary: '用变化后的英文应用题检验模型是否读懂题意。',
    partition: '主挑战口径使用 1,000 道 SVAMP 题。作者另报告训练于其他题库及交叉验证的设置。',
    reference: '公开数据包含题干、问题、答案及参考算式。',
    setup: '作者用 MAWPS 和 ASDiv-A 训练基线，使用独立 SVAMP 集做挑战测试。',
    weighting: '以预测答案是否正确为准，每题等权。',
    scope: '适合作为数学应用题的迁移压力测试，检查问题改写及结构变动。',
    sources: [{ label: '作者的公开数据及实验协议', url: 'https://github.com/arkilpatel/SVAMP' }],
  },
  {
    id: 'ruler', name: 'RULER', version: '论文配置', publisher: 'NVIDIA',
    capability: 'context', size: 39000, open: null, availability: '按配置生成', unit: '条样本', metric: '按长度报告命中率',
    summary: '在受控长文本里检索、追踪、汇总和问答，观察长度增加带来的变化。',
    partition: '论文设置有 13 种任务与 6 档文本长度。每组合生成 500 样本，全规格合计 39,000 条。',
    reference: '公开生成脚本和评分代码，可按配置生成输入与目标答案。',
    setup: '论文使用 4K、8K、16K、32K、64K、128K token 六档。记录模型实际覆盖的长度。',
    weighting: '按任务规则检查目标内容命中。每个长度内把 13 项任务的正确率等权平均。',
    scope: '适合定位在哪个长度、哪类任务开始退化。与真实长文任务搭配使用。',
    sources: [{ label: 'NVIDIA 生成与评分代码', url: 'https://github.com/NVIDIA/RULER' }, { label: '论文的长度和抽样配置', url: 'https://arxiv.org/html/2404.06654' }],
  },
  {
    id: 'longbench-v2', name: 'LongBench', version: 'v2', publisher: 'LongBench 团队',
    capability: 'context', size: 503, open: 503, unit: '题', metric: '四选一正确率',
    summary: '在真实长文档、对话、代码库或结构化资料中理解信息并推理。',
    partition: '503 道选择题，可按六类任务、长度和难度查看。数据托管页的 train 标签是文件拆分名，这 503 题用于论文评测。',
    reference: '公开数据提供上下文、四个选项、答案及题型标签。',
    setup: '有直接回答、思维链或检索等设定。对比时固定上下文和作答条件。',
    weighting: '每道题的选项正误计 1 或 0，整体按题平均并报告子组。',
    scope: '适合观察跨段、跨文档理解。比较长文本能力时注明上下文截断与检索设置。',
    sources: [{ label: '项目页、任务分类和排行榜', url: 'https://longbench2.github.io/' }, { label: '作者发布的题库', url: 'https://huggingface.co/datasets/zai-org/LongBench-v2' }],
  },
  {
    id: 'docvqa', name: 'DocVQA', version: '单页 · 官方测试', publisher: 'DocVQA 团队',
    capability: 'vision', size: 5188, open: null, availability: '经挑战平台获取', unit: '题', metric: 'ANLS',
    summary: '阅读单页扫描文档，从页面内容中提取与问题对应的短答案。',
    partition: '按文档图像划分，避免同一图像的题跨拆分。官方测试计入 5,188 道题。',
    reference: '训练、验证集有参考答案。正式测试通过挑战平台评判。',
    setup: '输入单页图片与问题。复现时记录是否使用外部 OCR。',
    weighting: '按参考答案计算归一化编辑相似度，低于相似度阈值的响应为 0，最后按题平均。',
    scope: '适合测票据、表单等扫描文档的文字定位与提取。',
    sources: [{ label: '发布方的任务和获取方式', url: 'https://www.docvqa.org/datasets/docvqa' }, { label: '论文中的拆分与计分', url: 'https://arxiv.org/html/2007.00398' }],
  },
  {
    id: 'infographicvqa', name: 'InfographicVQA', version: '官方测试', publisher: 'DocVQA 团队',
    capability: 'vision', size: 3288, open: null, availability: '经挑战平台获取', unit: '题', metric: 'ANLS',
    summary: '阅读信息图，结合文字、图形和布局，部分问题需要计算或汇总。',
    partition: '按图像分为训练、验证、测试。官方测试计入 3,288 道题，来自 579 张图片。',
    reference: '训练、验证集有参考答案。正式测试通过挑战平台评判。',
    setup: '输入信息图和问题。含连续文字、多段文字或数值答案。',
    weighting: '用 ANLS 比较预测与参考答案。无序多段答案允许不同顺序，最后按题平均。',
    scope: '适合评估信息图上的图文结合与信息提取。对照 DocVQA 时记录 OCR 设定。',
    sources: [{ label: '发布方的任务和获取方式', url: 'https://www.docvqa.org/datasets/infographicvqa' }, { label: '论文中的拆分与 ANLS', url: 'https://arxiv.org/html/2104.12756' }],
  },
  {
    id: 'simpleqa-verified', name: 'SimpleQA Verified', version: 'Epoch 运行口径', publisher: 'Google · Epoch AI',
    capability: 'factual', size: 1000, open: 1000, metric: '正确率',
    unit: '题',
    reference: '公开题库附参考答案及支持链接。',
    setup: 'Epoch 单轮无工具运行，用官方判分提示配合模型裁判，并提示模型在不确定时尝试作答。',
    summary: '从 SimpleQA 筛选并核对的事实题。Epoch 运行采用无工具、单轮问答。',
    partition: '1,000 道公开评测题，覆盖 10 类主题。当前没有非公开留出集。',
    weighting: '每题等权。答对记 1，答错和未答记 0。Epoch 提示模型在不确定时尽量猜测。',
    scope: '可用于观察长尾事实回忆。复核时保留题库公开带来的训练暴露风险。',
    evidence: 'verified',
    sources: [
      { label: 'Google 固定版本题库', url: 'https://huggingface.co/datasets/google/simpleqa-verified/tree/0dc97e0d28d8233463e005cdc4475cc2a13ba2dc' },
      { label: 'Epoch 运行方法与审查', url: 'https://epoch.ai/benchmarks/simple-qa-verified/review' },
    ],
  },
  {
    id: 'mbpp-plus', name: 'MBPP+', version: 'v0.2.0', publisher: 'EvalPlus',
    capability: 'coding', size: 378, open: 378, metric: 'pass@1',
    unit: '题',
    reference: '公开题库附参考实现和测试。',
    setup: 'EvalPlus 榜单使用贪心解码，聊天与代码补全使用各自的提示形式。',
    summary: '基于自然语言题意实现 Python 函数，覆盖基础编程任务。',
    partition: '378 道公开测试题。原始测试与扩展测试在同一题上运行。',
    weighting: '每题等权。单次生成必须满足该题的测试要求。发布方榜单用贪心解码计算 pass@1。',
    scope: '适合评估短函数实现的正确性。保留数据版本，旧版题量不同。',
    versionNote: '旧版为 399 题，且榜单页仍保留 399 的说明。此处采用维护者发布的 v0.2.0 题库，共 378 题。',
    sources: [
      { label: 'EvalPlus 题库', url: 'https://huggingface.co/datasets/evalplus/mbppplus' },
      { label: 'EvalPlus 榜单口径', url: 'https://evalplus.github.io/leaderboard.html' },
      { label: '维护者的版本说明', url: 'https://github.com/evalplus/evalplus/releases' },
    ],
  },
  {
    id: 'humaneval-plus', name: 'HumanEval+', version: 'v0.1.10', publisher: 'EvalPlus',
    capability: 'coding', size: 164, open: 164, metric: 'pass@1',
    unit: '题',
    reference: '公开题库附参考实现和测试。',
    setup: 'EvalPlus 榜单使用贪心解码，聊天与代码补全使用各自的提示形式。',
    summary: '按函数签名和说明完成 Python 函数，扩展测试用于检查边界情况。',
    partition: '164 道公开测试题。在原有 HumanEval 题目上增补测试用例。',
    weighting: '每题等权。原测试和扩展测试均通过才记为成功。发布方榜单用贪心解码计算 pass@1。',
    scope: '适合评估函数补全及边界处理。引用时注明采用基础测试或扩展测试。',
    sources: [
      { label: 'EvalPlus 题库', url: 'https://huggingface.co/datasets/evalplus/humanevalplus' },
      { label: 'EvalPlus 榜单口径', url: 'https://evalplus.github.io/leaderboard.html' },
    ],
  },
  {
    id: 'terminal-2', name: 'Terminal-Bench', version: '2.0', publisher: 'Terminal-Bench 团队',
    capability: 'terminal', size: 89, open: 89, metric: '任务解决率',
    unit: '任务',
    reference: '公开任务包提供环境与验证器，可按提交配置检查通过条件。',
    setup: '官方榜单收录多种智能体配置。比较两组成绩时应核对所用配置。',
    summary: '在终端环境中完成软件工程、运维和科学计算等任务。',
    partition: '89 项公开任务，各自配有环境与验证器。',
    weighting: '任务验证器判定是否完成。按任务汇总解决率，具体复跑条件取决于提交配置。',
    scope: '适合复现基于 2.0 的既有结果。比较成绩时核对智能体框架、预算与发布版本。',
    sources: [
      { label: 'Terminal-Bench 2.0 发布说明', url: 'https://www.tbench.ai/news/announcement-2-0' },
      { label: 'Harbor 公开任务集', url: 'https://hub.harborframework.com/datasets/terminal-bench/terminal-bench-2/latest?tab=tasks' },
    ],
  },
  {
    id: 'terminal-4', name: 'Terminal-Bench', version: '4.0', publisher: 'Terminal-Bench 团队',
    capability: 'terminal', size: 66, open: 66, metric: '平均 pass@1',
    unit: '任务',
    reference: '公开任务包提供验证器。Vals AI 另公开部分运行轨迹与逐题判定。',
    setup: '此处的机构对照采用 Artificial Analysis 与 Vals AI 的 mini-swe-agent 运行。',
    summary: '一批高难度终端任务，覆盖软件、科学、运维、硬件等领域。',
    partition: '66 项任务。该版本重新校准了资源，修订验证器并移除部分饱和任务。',
    weighting: '单次运行须通过该题全部测试。Artificial Analysis 与 Vals AI 均对各题重复三次并汇总通过率。',
    scope: '适合比较固定条件下的任务完成率。引用接近成绩时同时给出运行机构及分差。',
    evidence: 'terminal',
    sources: [
      { label: 'Terminal-Bench 4.0 发布说明', url: 'https://www.tbench.ai/news/terminal-bench-4-0' },
      { label: 'Artificial Analysis 运行口径', url: 'https://artificialanalysis.ai/evaluations/terminalbench-4-0' },
      { label: 'Vals AI 运行口径', url: 'https://www.vals.ai/benchmarks/terminal-bench-4' },
    ],
  },
  {
    id: 'ifeval', name: 'IFEval', version: '原版', publisher: 'Google Research',
    capability: 'instructions', size: 541, open: 541, metric: '严格 / 宽松通过率',
    unit: '条提示',
    summary: '用可程序检查的英文指令测格式、字数、关键词等要求。',
    partition: '541 条公开评测提示，覆盖 25 种约束。305 条含 1 个约束，179 条含 2 个，57 条含 3 个。',
    reference: '公开提示附约束标识和判分参数，可用规则验证回答。',
    setup: '作者发布规则判分器。严格与宽松口径分别报告。',
    weighting: '按提示计分时，全部约束通过才给该提示 1 分。按约束计分时，每条约束分别计分。',
    scope: '适合检查可明确验证的指令。语气、受众和语义要求可配合其他评测。',
    sources: [
      { label: 'Google 固定版题库', url: 'https://huggingface.co/datasets/google/IFEval/tree/966cd89545d6b6acfd7638bc708b98261ca58e84' },
      { label: '论文与四项通过率定义', url: 'https://arxiv.org/html/2311.07911#S2.SS2' },
    ],
  },
  {
    id: 'followbench', name: 'FollowBench', version: '英文公开版', publisher: 'FollowBench 作者',
    capability: 'instructions', size: 944, open: 944, metric: 'HSR / SSR / CSL',
    unit: '条提示',
    summary: '测模型在格式、风格、内容、情境和示例等多重约束下的表现。',
    partition: '英文目录共 944 条提示，包含 842 条单类约束组提示及 102 条混合约束组提示。同一基础指令可能出现在多个约束级别。',
    reference: '公开提示附目标约束。部分题提供参考答案，开放式题采用模型裁判。',
    setup: '根据约束类型使用规则或模型裁判，论文记录了所用的裁判版本与流程。',
    weighting: 'HSR 按提示计算全部约束通过的比例。SSR 按同一级别的约束逐条计分。CSL 衡量从第一级起连续满足的级别。',
    scope: '适合分析叠加约束后从哪一级开始失误。复核开放式题时需要考虑裁判一致性。',
    versionNote: '论文描述的题量为 820 条。此处按固定提交的英文数据目录计数，含 102 条混合约束提示。',
    sources: [
      { label: '固定版英文数据', url: 'https://github.com/YJiangcm/FollowBench/tree/6278f4c1377b4eafab737267b8b21acd52ea0e52/data' },
      { label: '作者论文与判分协议', url: 'https://arxiv.org/html/2310.20410' },
    ],
  },
  {
    id: 'ceval', name: 'C-Eval', version: '正式测试集', publisher: 'C-Eval 团队',
    capability: 'chinese', size: 12342, open: 12342, metric: '科目平均正确率',
    unit: '题',
    summary: '覆盖 52 个科目的中文四选一题，按中学、大学和职业等考试层级组织。',
    partition: '12,342 道测试题。另有 260 道示例题和 1,346 道验证题，整套共 13,948 道。',
    reference: '维护者于 2025-07-27 公布完整测试集，固定版文件提供测试答案。',
    setup: '原论文分别报告零样例和五样例等用法。对照 CMMLU 时需要对齐提示和答案提取方式。',
    weighting: '题目按选项正误记分，先算各科正确率再等权平均。C-Eval Hard 是 8 科子集。',
    subjects: [{ label: '理工', count: 20 }, { label: '人文', count: 11 }, { label: '社科', count: 10 }, { label: '其他', count: 11 }],
    scope: '适合按考试层级与科目检查中文学科知识。目标科目的结果可单列。',
    versionNote: '旧版说明保留了测试答案未公开的表述。本条以维护者更新后的固定数据版本为准。',
    sources: [
      { label: '固定版数据与答案开放说明', url: 'https://huggingface.co/datasets/ceval/ceval-exam/tree/617524a00b307ff6f9933702f724131fe12ca7ce' },
      { label: '论文的数据拆分与评测口径', url: 'https://arxiv.org/html/2305.08322' },
    ],
  },
  {
    id: 'cmmlu', name: 'CMMLU', version: '正式测试集', publisher: 'CMMLU 团队',
    capability: 'chinese', size: 11582, open: 11582, metric: '科目平均正确率',
    unit: '题',
    summary: '覆盖 67 个科目的中文四选一题，另外报告具有中国文化或地域特点的科目。',
    partition: '11,582 道测试题。另有 335 道示例题，每科 5 道。整套共 11,917 道。',
    reference: '固定版 CSV 为 11,582 道测试题提供答案选项。',
    setup: '作者报告零样例和五样例结果。直接生成选项与按选项概率选择属于不同设置。',
    weighting: '先算各科正确率，整体成绩按科目等权平均。中国主题子组另报平均正确率。',
    subjects: [{ label: '理工', count: 17 }, { label: '人文', count: 13 }, { label: '社科', count: 22 }, { label: '其他', count: 15 }],
    scope: '适合检查中文学科覆盖，尤其是具有中国语境的内容。开放式中文能力需另行测量。',
    sources: [
      { label: '固定版题库和答案', url: 'https://github.com/haonan-li/CMMLU/tree/d6e7b716d8ac694f38969a6c0407437d1fded799/data' },
      { label: '论文与按科目汇总方法', url: 'https://arxiv.org/html/2306.09212' },
    ],
  },
]

export function evidenceLabel(entry: Benchmark) {
  if (entry.evidence === 'verified') return '独立审查'
  return entry.evidence ? '已复算' : '官方资料'
}

export function benchmarkLabel(benchmark: Benchmark) {
  return `${benchmark.name} ${benchmark.version}`
}
