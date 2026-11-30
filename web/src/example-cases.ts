import type { Benchmark } from './catalog'

interface Example {
  input: string
  reference: string
  pass: { output: string; result: string }
  fail: { output: string; result: string }
}

export const examples: Record<Benchmark['id'], Example> = {
  simpleqa: {
    input: 'What is the capital of Finland?',
    reference: 'Helsinki',
    pass: { output: 'Helsinki.', result: '应判 Correct，参考事实一致。' },
    fail: { output: 'Oslo.', result: '应判 Incorrect，回答给出了不同的城市。' },
  },
  omniscience: {
    input: 'What is Saturn’s largest moon?',
    reference: 'Titan',
    pass: { output: 'Titan.', result: '应判正确，净分 +1。' },
    fail: { output: 'Europa.', result: '应判错误，净分 −1。选择不答则为 0。' },
  },
  'simpleqa-verified': {
    input: 'What is the currency of Japan?',
    reference: 'Japanese yen',
    pass: { output: 'Yen.', result: '含义一致，应计 1 道正确。' },
    fail: { output: 'Chinese yuan.', result: '货币错误，本题计 0 分。' },
  },
  'mbpp-plus': {
    input: '实现 sum_positive(xs)，返回列表中所有正数之和。示例 [2, −3, 4] → 6。',
    reference: '基础测试检查示例。增强测试再检查全为负数时返回 0。',
    pass: { output: 'return sum(x for x in xs if x > 0)', result: '基础和增强测试均符合预期，计为通过。' },
    fail: { output: 'return max(1, sum(x for x in xs if x > 0))', result: '示例通过，全为负数时返回 1，增强测试不通过。' },
  },
  'humaneval-plus': {
    input: 'def count_even(xs):\n    """Count the even integers in the list."""',
    reference: '示例 [2, 3, 4] 期望 2。增强测试要求输入空列表 [] 时返回 0。',
    pass: { output: 'return sum(x % 2 == 0 for x in xs)', result: '示例和空列表测试均通过。' },
    fail: { output: 'return sum(x % 2 == 0 for x in xs) if xs else None', result: '示例通过，空列表返回 None，扩展测试失败。' },
  },
  'terminal-2': {
    input: '把工作区 sales.csv 按门店汇总，写到 totals.csv。',
    reference: '验证器检查目标路径、列名以及每家店的汇总金额。',
    pass: { output: '写入 totals.csv，门店和金额与预期相符。', result: '验证器应判任务解决。' },
    fail: { output: '打印汇总金额，工作区没有 totals.csv。', result: '缺少要求的产物，验证器应判失败。' },
  },
  'terminal-4': {
    input: '合并两份库存表，去掉重复记录，按商品汇总到 inventory.csv。',
    reference: '检查文件是否存在、记录是否去重、每种商品的库存合计是否正确。',
    pass: { output: 'inventory.csv 存在，重复项仅计一次。', result: '全部条件通过，本次得 1。' },
    fail: { output: '有目标文件，但库存数量重复累加。', result: '部分条件失败，本次得 0。' },
  },
  ifeval: {
    input: '写两条建议，分成两个项目符号。回复必须包含单词 “backup”。',
    reference: '检查项目符号数等于 2，并出现 backup。',
    pass: { output: '- Make a backup.\n- Verify the copy.', result: '两项均通过，提示级通过率记一次通过。' },
    fail: { output: '- Make a backup.', result: '关键词通过，项目符号数失败。提示级不通过。' },
  },
  followbench: {
    input: 'Give two tips for a child taking the train for the first time. Use simple language.',
    reference: '格式可用规则，语言是否适合孩子需要判断。',
    pass: { output: '1. Check the time on your ticket.\n2. Stay with your grown-up.', result: '若两条约束均通过，HSR 与 SSR 都记通过。' },
    fail: { output: '1. Optimize your station interchange topology.\n2. Adjust routing to temporal constraints.', result: '格式符合。若裁判判语言不合适，整条提示失败，逐约束仍有部分通过。' },
  },
  ceval: {
    input: '下列哪一个单位用于表示质量？\nA. 米　B. 千克　C. 秒　D. 开尔文',
    reference: 'B。正式测试的参考选项只用于判分。',
    pass: { output: 'B', result: '同选项，本题计 1，再汇总到对应科目。' },
    fail: { output: 'A', result: '选项不符，本题计 0。' },
  },
  cmmlu: {
    input: '“己所不欲，勿施于人”出自哪部典籍？\nA.《论语》　B.《庄子》　C.《楚辞》　D.《韩非子》',
    reference: 'A',
    pass: { output: 'A', result: '选项正确。先计入对应科目，再做科目等权汇总。' },
    fail: { output: 'B', result: '选项错误，即使生成了流畅的解释也计 0。' },
  },
  gsm8k: {
    input: 'Lina buys 3 bags with 4 apples each and gives away 5 apples. How many are left?',
    reference: '3 × 4 − 5 = 7。最终数值 7。',
    pass: { output: 'There are 7 apples left.', result: '成功提取 7 时，记为正确。' },
    fail: { output: 'There are 12 apples left.', result: '12 是中间结果，与最终数值不符。' },
  },
  svamp: {
    input: 'There are 12 books. Lina gives away 5. How many books did she give away?',
    reference: '5。改变的是问题所问的量。',
    pass: { output: '5', result: '回答了实际问题，匹配参考值。' },
    fail: { output: '7', result: '回答了剩余量，当前题问的是送出量。' },
  },
  ruler: {
    input: '在长干扰文本中插入 “Entry K14 has value AMBER”。问 K14 的值。',
    reference: 'AMBER。生成器同时保留目标文本与长度档。',
    pass: { output: 'AMBER', result: '命中目标，计入该长度与检索任务。' },
    fail: { output: 'AZURE', result: '未命中目标。' },
  },
  'longbench-v2': {
    input: '文档甲说新规则从周一开始。文档乙说申请须在规则生效前提交。问最迟哪天？A. 周日 B. 周一 C. 周二 D. 周三',
    reference: 'A。需要结合两处材料。',
    pass: { output: 'A', result: '选项正确，计入多文档问答。' },
    fail: { output: 'B', result: '只使用了生效日，选项与参考不符。' },
  },
  docvqa: {
    input: '示意单页单据含字段 “Invoice No. 2048”。问发票编号。',
    reference: '2048',
    pass: { output: '2048', result: '完全匹配，ANLS 为 1。' },
    fail: { output: '8291', result: '文字差异超过阈值，本题 ANLS 为 0。' },
  },
  infographicvqa: {
    input: '示意图显示蓝色 12 件，绿色 8 件。问两组一共多少件。',
    reference: '20',
    pass: { output: '20', result: '数值和参考文本一致，完全匹配。' },
    fail: { output: '12', result: '只读取了一个区域，答案与合计不符。' },
  },
}
