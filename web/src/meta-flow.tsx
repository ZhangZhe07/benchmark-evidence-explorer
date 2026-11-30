import { useState, type ReactNode } from 'react'
import { Flow } from './flow'
import { GraderAudit } from './grader-audit'
import { Choice, Source } from './analysis'
import { capabilities, type Benchmark, type Capability } from './catalog'
import { subskills } from './capability-design'
import { experimentRecords } from './experiments'
import { weightSensitivity, type Weights } from './quality'
import release from './release.generated.json'

const questions: [string, string][] = [
  ['任务设计', '按子能力拆题、计数，抽查题目是否测到了目标能力。'],
  ['判分可核验', '固定作答，对照独立复核，统计错拒和错放。'],
  ['可复现性', '核对题库、验证器、运行配置与逐题记录，锁定版本复算。'],
  ['稳定性证据', '逐次改变扣分、裁判或运行轮次，查看分差和换位。'],
  ['独立验证', '用新任务核验选型，记录选错次数和平均损失。'],
]

function Sheet({ title, rows, action }: { title: string; rows: [string, ReactNode][]; action?: ReactNode }) {
  return <section className="meta-sheet" aria-label={title}>
    <div className="meta-sheet-head"><h4>{title}</h4>{action}</div>
    <dl className="meta-fields">{rows.map(([label, value]) => (
      <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
    ))}</dl>
  </section>
}

function AbilityBreakdown({ initial }: { initial: Capability }) {
  const [capability, setCapability] = useState(initial)
  return <>
    <Sheet title="子能力" rows={subskills[capability]} action={
      <select aria-label="选择能力" value={capability} onChange={event => setCapability(event.target.value as Capability)}>
        {Object.entries(capabilities).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
      </select>
    } />
    <Sheet title="元评测因子" rows={questions} />
  </>
}

type ExperimentId = (typeof experimentRecords)[number]['id']

function ExperimentCases() {
  const [id, setId] = useState<ExperimentId>(experimentRecords[0].id)
  const record = experimentRecords.find(item => item.id === id) ?? experimentRecords[0]
  return <>
    <Choice label="实验案例" name="meta-experiment" value={id} onChange={setId}
      options={experimentRecords.map(({ id, label }) => ({ value: id, label }))} />
    <Sheet title={record.title} rows={[
      ['对齐', record.fixed],
      ['对照', record.comparison],
      ...record.outcomes.map(({ label, count, total, unit }): [string, ReactNode] =>
        [label, <strong>{count} / {total} {unit}</strong>]),
      ['结论范围', <>{record.limit} <Source href={record.source}>来源</Source></>],
    ]} />
  </>
}

function WeightSensitivity({ entries, weights }: { entries: Benchmark[]; weights: Weights }) {
  const { leaders, pairs, scenarios } = weightSensitivity(entries, weights)
  return <div className="factor-sensitivity">
    <h4>权重敏感性</h4>
    <p>{entries.length} 项评测 · 当前榜首 {leaders.map(entry => entry.name + ' ' + entry.version).join('、')}</p>
    <div className="table-scroll" tabIndex={0} role="region" aria-label="因子权重敏感性">
      <table>
        <thead><tr><th scope="col">移除因子</th><th scope="col">原权重</th><th scope="col">换位</th><th scope="col">平局变化</th><th scope="col">榜首变化</th></tr></thead>
        <tbody>{scenarios.map(({ name, weight, reversed, ties, leadersChanged }) => (
          <tr key={name}><th scope="row">{name}</th><td>{weight}%</td>{weight === 100
            ? <td colSpan={3}>其余权重均为 0</td>
            : <><td>{reversed} / {pairs}</td><td>{ties}</td><td>{leadersChanged ? '有' : '无'}</td></>}
          </tr>
        ))}</tbody>
      </table>
    </div>
    <p>逐项归零，其余权重同比放大。换位只计先后反转。</p>
  </div>
}

const snapshotName = 'benchmark-' + release.id.slice(0, 12) + '.json'
const snapshotUrl = 'data:application/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(release, null, 2))

export function MetaFlow({ entries, weights }: { entries: Benchmark[]; weights: Weights }) {
  const firstCapability = entries[0]?.capability ?? 'factual'
  const initial = entries.every(entry => entry.capability === firstCapability) ? firstCapability : 'factual'
  return <div className="meta-flow"><Flow label="元评测链路" stages={[
    { name: '拆解', content: <AbilityBreakdown initial={initial} /> },
    { name: '数据', content: <Sheet title="输入与对齐" action={<a href={snapshotUrl} download={snapshotName}>下载榜单快照</a>} rows={[
      ['快照', 'v' + release.protocolVersion + ' · ' + release.id.slice(0, 12) + ' · 等权全榜'],
      ['核验日期', release.evidenceDate],
      ['来源', 'AIHOT 用于发现评测。版本、计分和运行设置以发布方资料为准。'],
      ['输入', '评测版本、题集拆分、作答或逐题判定、运行配置。'],
      ['对齐', '匹配题号、模型版本和推理设置。无法匹配的记录标为缺失。'],
      ['复跑分母', 'Terminal-Bench 只统计三轮都有判定的共同题。'],
      ['扣分复算', 'AA-Omniscience 可用全量分项统计改算扣分，公开题是其中一个子集。'],
    ]} /> },
    { name: '实验', content: <ExperimentCases /> },
    { name: 'Grader', content: <>
      <GraderAudit />
      <Sheet title="计分与复核" rows={[
        ['元评测计分', '每因子三项。每确认一项得该因子权重的三分之一。待核与未满足得 0 分。'],
        ['发布方 Grader', '固定题目和作答，双人盲审。统计正确答案被错拒、错误答案被放过的比例。'],
        ['元评测 Grader', '两人按同一版核验项复核同一批材料，统计一致率及争议项。全榜一致率待测。'],
      ]} />
    </> },
    { name: '权重', content: <>
      <p>因子分乘权重后相加，同分并列。</p>
      <WeightSensitivity entries={entries} weights={weights} />
    </> },
    { name: '验证', content: <Sheet title="选型验证" rows={[
      ['状态', <strong>{release.selectionValidation.label}</strong>],
      ['材料', '预先冻结用途、权重和选型结果。用独立来源的去重新题测试同一批模型。'],
      ['基线', '先比等权和按题量选评测。拟合权重用后续独立样本验证。'],
      ['指标', '选型损失 = 最佳模型实际得分 − 所选模型实际得分。另记正确、错误和不确定的次数。'],
      ['历史试验', '见实验页的 EvalPlus 历史校准。'],
    ]} /> },
  ]} /></div>
}
