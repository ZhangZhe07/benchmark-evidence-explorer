import type { Benchmark } from './catalog'

export const pipelineNotes: Record<Benchmark['id'], { adapter: string; grader: string }> = {
  simpleqa: {
    adapter: '问答模型收到题干。裁判收到模型回答和参考答案。',
    grader: '参考答案比对，由模型裁判给出 Correct、Incorrect 或 Not Attempted。',
  },
  omniscience: {
    adapter: '模型收到事实问题。参考答案用于判定，公开与非公开题各自汇总。',
    grader: '模型裁判根据参考答案给四类判定。判定之后再应用错答扣分。',
  },
  'simpleqa-verified': {
    adapter: 'Epoch 从 CSV 读取题干，在提示末尾加上「尽量猜测」的指令。裁判另收参考答案。',
    grader: '模型裁判按参考答案判定正误。此处的正确率使用 Epoch 的运行版本。',
  },
  'mbpp-plus': {
    adapter: '输入包括题意、函数要求和示例。模型返回的 Python 代码交给测试器。',
    grader: '执行生成代码，分别检查原始测试与补充测试。两套测试均通过才记为增强版通过。',
  },
  'humaneval-plus': {
    adapter: '模型收到函数签名和文档字符串，测试器按题号读取函数实现。',
    grader: '用原始和增强测试执行函数。扩展测试增加边界输入，同一题仍只贡献一次通过判定。',
  },
  'terminal-2': {
    adapter: '每道题从任务包加载指令、终端环境和验证器。',
    grader: '执行任务包提供的验证器，根据环境及产物判断该次运行是否解决任务。',
  },
  'terminal-4': {
    adapter: '每道题提供一段指令和独立的终端环境。验证脚本检查最终产物。',
    grader: '任务自带验证器，检查输出文件或最终状态。单次须通过全部测试。',
  },
  ifeval: {
    adapter: '模型收到 prompt。判分器读取约束 ID 和参数，逐条检查回复。',
    grader: '用公开规则检查约束。分别报告严格与宽松判定，提示级要求全部约束通过。',
  },
  followbench: {
    adapter: '模型收到某一级别的指令。判分器读取该级别的约束。',
    grader: '可程序检查的约束使用规则。其余约束由模型裁判判断，按约束和级别汇总。',
  },
  ceval: {
    adapter: '模型收到题干和四个选项。五样例模式在正式题前加入同科的五道例题。',
    grader: '按参考选项判对错。运行结果须注明答案提取和提示方式。',
  },
  cmmlu: {
    adapter: '题干和四个选项组成提示，五样例模式加入同科示例。',
    grader: '将提取的选项或按概率选出的选项与答案比对，按科目计算正确率。',
  },
  gsm8k: {
    adapter: '模型收到应用题文本。测试题的最终数值只用于判分。',
    grader: '按所声明的规则提取并标准化最终数值，再和参考数值匹配。',
  },
  svamp: {
    adapter: '合并情境和改写后的问题。判分器使用该变体的参考答案。',
    grader: '核对最终数值。题目可能改变问法或结构，原题的答案不能直接沿用。',
  },
  ruler: {
    adapter: '按任务和长度生成材料。模型收到材料和查询，判分器拿到目标答案。',
    grader: '用任务定义的规则检查目标词、值或答案命中情况，按上下文长度分别统计。',
  },
  'longbench-v2': {
    adapter: '问题和四个选项随原文或检索片段提供，取决于运行设置。',
    grader: '提取选项，按参考答案计对错，同时保留任务类型、长度和难度标签。',
  },
  docvqa: {
    adapter: '输入为单页图像和问题，使用 OCR 的配置另加识别文本。',
    grader: '将短文本与参考答案按 ANLS 比较，正式测试由挑战平台评分。',
  },
  infographicvqa: {
    adapter: '按图像标识配对信息图与问题。一张图可以对应多道题。',
    grader: '使用 ANLS。论文定义了无序多段答案等情况的匹配规则。',
  },
}
