import { useState, type ReactNode } from 'react'
import data from './evidence.generated.json'

const { qa, terminal, sources } = data
const institutions = { aa: 'Artificial Analysis', vals: 'Vals AI' }
const gemini = 'Gemini 4 Carbon'
const claude = 'Claude Sonnet 5.5'
const number = new Intl.NumberFormat('zh-CN')
const decimals = new Intl.NumberFormat('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const [thresholdNumerator, thresholdDenominator = 1] = qa.threshold.split('/').map(Number)

export function Choice<T extends string>({ label, name, value, options, onChange }: {
  label: string; name: string; value: T
  options: readonly { value: T; label: string }[]
  onChange: (value: T) => void
}) {
  return (
    <fieldset className="choice">
      <legend>{label}</legend>
      <div className="options">
        {options.map(option => (
          <label key={option.value}>
            <input type="radio" name={name} value={option.value} checked={value === option.value}
              onChange={() => onChange(option.value)} />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export function Source({ href, children }: { href: string; children: ReactNode }) {
  return <a href={href} target="_blank" rel="noopener noreferrer">{children}<span className="sr">（在新标签页打开）</span></a>
}

export function Calibration() {
  const { calibration } = data
  const strategies = [
    { label: '基础测试', result: calibration.results.base },
    { label: '扩展测试', result: calibration.results.enhanced },
    { label: '固定等权', result: calibration.results.equal },
    { label: '训练后权重', result: calibration.results.learned },
  ]
  const learned = calibration.results.learned.correct
  const equal = calibration.results.equal.correct
  return <details className="analysis calibration">
    <summary><strong>权重校准实验</strong><span>训练后 {learned} / {calibration.pairs} · 等权 {equal} / {calibration.pairs}</span></summary>
    <p>取 {calibration.models} 个历史模型配置。每轮留出一家发布方，用其他发布方的模型拟合两种测试的混合权重，再看留出组内的预测能否复现 MBPP+ 的先后顺序。</p>
    <div className="table-scroll" tabIndex={0} role="region" aria-label="权重校准结果">
      <table>
        <thead><tr><th scope="col">策略</th><th scope="col">判断正确</th><th scope="col">判断错误</th><th scope="col">预测平局</th></tr></thead>
        <tbody>{strategies.map(({ label, result }) => <tr key={label}>
          <th scope="row">{label}</th><td>{result.correct}</td><td>{result.wrong}</td><td>{result.tie}</td>
        </tr>)}</tbody>
      </table>
    </div>
    <p>拟合时遍历扩展测试权重 0% 到 100%，每隔 10 个百分点试一次。同分时取最接近等权的方案。MBPP+ 上平局的 {calibration.targetTies} 对不进入分母，策略预测的平局单列。</p>
    <div className="table-scroll" tabIndex={0} role="region" aria-label="分发布方验证">
      <table>
        <thead><tr><th scope="col">留出发布方</th><th scope="col">模型</th><th scope="col">扩展测试权重</th><th scope="col">正确 / 可比对</th></tr></thead>
        <tbody>{calibration.folds.map(fold => <tr key={fold.publisher}>
          <th scope="row">{fold.publisher}</th><td>{fold.models}</td><td>{100 * fold.weight}%</td><td>{fold.correct} / {fold.pairs}</td>
        </tr>)}</tbody>
      </table>
    </div>
    <p>{learned === equal ? '这批公开结果中，拟合权重与等权的命中数相同。' : '命中数反映各留出组在这一批数据里的表现。'} MBPP+ 是历史参考题库，实际选型仍需用新任务验证。 <Source href={calibration.source}>EvalPlus 固定成绩快照</Source></p>
  </details>
}

function PenaltyChart({ selected }: { selected: number }) {
  const weight = qa.weights[selected]
  const max = Math.max(...qa.weights.map(w => w.reversals), 1)
  return (
    <div className="proof">
      <div className="proof-label">改动扣分规则后换位的模型对</div>
      <div className="display-number"><strong>{weight.reversals}</strong><span>/ {qa.case.pairs} 对</span></div>
      <div className="chart" role="img" aria-label={qa.weights.map(w => `扣 ${w.penalty} 分时有 ${w.reversals} 对换位`).join('，')}>
        {qa.weights.map((w, index) => (
          <div className={index === selected ? 'column active' : 'column'} key={w.penalty}>
            <div className="bar-track"><div className="bar" style={{ height: `${w.reversals / max * 77}%` }}><span>{w.reversals}</span></div></div>
            <span className="tick">{w.penalty}</span>
          </div>
        ))}
      </div>
      <div className="chart-caption">每答错一题扣分 · 与不扣分时的排序比较</div>
    </div>
  )
}

function terminalComparison(site: keyof typeof institutions) {
  const key = site === 'aa' ? 'aa_pct' : 'vals_pct'
  const geminiScore = terminal.example['gemini-4-carbon'][key]
  const claudeScore = terminal.example['claude-sonnet-5-5'][key]
  const diff = geminiScore - claudeScore
  const lead = diff === 0 ? '两者持平' : `${diff > 0 ? gemini : claude} 领先约 ${decimals.format(Math.abs(diff))} 个百分点`
  return { geminiScore, claudeScore, lead }
}

function TerminalChart({ site }: { site: keyof typeof institutions }) {
  const { geminiScore, claudeScore, lead } = terminalComparison(site)
  return (
    <div className="proof terminal-proof">
      <div className="proof-label">{institutions[site]} · 任务通过率</div>
      {[{ name: gemini, score: geminiScore }, { name: claude, score: claudeScore }].map(({ name, score }) => (
        <div className="score-row" key={name}>
          <div className="score-title"><span>{name}</span><strong>{decimals.format(score)}%</strong></div>
          <meter aria-label={name} min={0} max={100} value={score}>{decimals.format(score)}%</meter>
        </div>
      ))}
      <p className="chart-caption">{lead}</p>
    </div>
  )
}

function TrialTable() {
  const { repeats } = terminal
  const [model, setModel] = useState(repeats.defaultModel)
  const [filter, setFilter] = useState<'changed' | 'all'>('changed')
  const record = repeats.models.find(entry => entry.id === model)!
  const rows = filter === 'changed'
    ? record.rows.filter(({ scores }) => scores.every(s => s !== null) && scores.includes(true) && scores.includes(false))
    : record.rows
  return (
    <details className="runs">
      <summary>
        <strong>同题重复运行</strong>
        <span className="run-stat">Vals AI · {repeats.models.length} 个可比较模型</span>
      </summary>
      <div className="runs-body">
        <p>公开记录有 {repeats.sourceModels} 个模型标识、{repeats.sourceRuns} 次运行。可比较型号包含三次运行并有共同判定。</p>
        <label className="field-label">选择模型
          <select value={model} onChange={event => setModel(event.target.value)}>
            {repeats.models.map(entry => (
              <option key={entry.id} value={entry.id}>
                {entry.id === repeats.defaultModel ? claude : entry.id} · {entry.common} 道共同题
              </option>
            ))}
          </select>
        </label>
        <div className="trial-result" aria-live="polite">
          <strong>{record.inconsistent} / {record.common} 题结果变化</strong>
          <p>三次分别有 {record.coverage.join('、')} 道有效判定。共 {repeats.taskCount} 项任务，只有三次判定齐全的任务进入变化率的分母。共同题越少，结果越依赖这几道题。</p>
        </div>
        <Choice label="显示题目" name="task-filter" value={filter} onChange={setFilter}
          options={[{ value: 'changed', label: '结果变化' }, { value: 'all', label: '全部记录' }]} />
        <div className="table-scroll" tabIndex={0} role="region" aria-label="逐题判定表">
          <table>
            <caption className="sr">{record.id} 三次运行的逐题判定</caption>
            <thead><tr><th scope="col">题目</th>{repeats.labels.map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead>
            <tbody>{rows.map(({ task, scores }) => (
              <tr key={task}><th scope="row">{task}</th>{scores.map((score, i) => (
                <td key={repeats.labels[i]}><span className={score === true ? 'pass' : score === false ? 'fail' : 'unknown'}>
                  {score === true ? '通过' : score === false ? '未通过' : '未知'}
                </span></td>
              ))}</tr>
            ))}</tbody>
          </table>
        </div>
        <p className="meta">{rows.length ? `显示 ${rows.length} 道题。` : '共同题中未观察到判定变化。'}「未知」表示该次运行缺少公开判定。</p>
      </div>
    </details>
  )
}

export function Analysis({ kind }: { kind: 'qa' | 'verified' | 'terminal' }) {
  const [penalty, setPenalty] = useState('1')
  const [site, setSite] = useState<keyof typeof institutions>('aa')
  if (kind === 'verified') return (
    <section className="analysis">
      <h3>判分审查</h3>
      <p>Epoch 抽查的 {qa.audit.sample} 道题中有 {qa.audit.flagged} 道发现会影响判分的问题，首轮复核追查了第 1149 题的参考答案。当前证据支持标记题目缺陷，实际影响到的模型和作答仍待核对。</p>
    </section>
  )
  if (kind === 'qa') {
    const selected = qa.weights.findIndex(w => String(w.penalty) === penalty)
    return (
      <section className="analysis">
        <h3>扣分规则敏感性</h3>
        <p>固定 {qa.case.models} 个模型配置的作答，只调整错答扣分。</p>
        <Choice label="每答错一题扣分" name="penalty" value={penalty} onChange={setPenalty}
          options={qa.weights.map(w => ({ value: String(w.penalty), label: `${w.penalty} 分` }))} />
        <PenaltyChart selected={selected} />
        <p>在示例中，GPT-6.2 Astra 答对 {number.format(qa.pair['gpt-6-2-astra'].correct)} 题，Gemini 4 Carbon 答对 {number.format(qa.pair['gemini-4-carbon'].correct)} 题。错答扣分超过 {(thresholdNumerator / thresholdDenominator).toFixed(4)} 分时，两者换位。</p>
      </section>
    )
  }
  return (
    <section className="analysis">
      <h3>同一 Benchmark 的机构间复跑</h3>
      <Choice label="运行机构" name="institution" value={site} onChange={setSite}
        options={[{ value: 'aa', label: institutions.aa }, { value: 'vals', label: institutions.vals }]} />
      <TerminalChart site={site} />
      <p>两家机构共同展示 {terminal.case.models} 个型号，{terminal.case.outcomes.reverse} / {terminal.case.pairs} 对发生换位。换位原因的证据目前不足。</p>
      <TrialTable />
      <p><Source href={sources.trials}>Vals AI 公开轨迹</Source></p>
    </section>
  )
}

