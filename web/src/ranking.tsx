import { useState } from 'react'
import { Source } from './analysis'
import { experimentRecords } from './experiments'
import { assess, checksPerDimension, defaultWeights, dimensions, scoreFormat, validWeights, type Weights } from './quality'

export function WeightControl({ weights, onApply }: { weights: Weights; onApply: (next: Weights) => void }) {
  const [draft, setDraft] = useState<Partial<Record<keyof Weights, string>>>({})
  const values = dimensions.map(({ id }) => ({ id, text: draft[id] ?? String(weights[id]) }))
  const total = values.reduce((sum, item) => sum + Number(item.text), 0)
  const proposed = Object.fromEntries(values.map(({ id, text }) => [id, Number(text)])) as Weights
  const valid = values.every(({ text }) => /^\d{1,3}$/.test(text)) && validWeights(proposed)

  return <details className="weight-panel">
    <summary>
      <strong>权重与评分规则</strong>
      <span>{dimensions.map(dimension => `${dimension.name} ${weights[dimension.id]}%`).join(' · ')}</span>
    </summary>
    <div className="weight-body">
      <p>每个维度有三个核验项。确认几项，就拿到该维度权重的几分之三。各维得分相加得到满分 100 的证据得分。待核和未满足的项得 0 分。</p>
      <form onSubmit={event => {
        event.preventDefault()
        if (!valid) return
        onApply(proposed)
        setDraft({})
      }}>
        <div className="weight-inputs">
          {dimensions.map(({ id, name }) => <label key={id}>{name} %
            <input type="number" min="0" max="100" step="1" required
              value={draft[id] ?? weights[id]}
              onChange={event => setDraft(previous => ({ ...previous, [id]: event.target.value }))} />
          </label>)}
        </div>
        <div className="weight-actions">
          <button className="primary" type="submit" disabled={!valid}>应用权重</button>
          <button className="text-button" type="button" onClick={() => { setDraft({}); onApply(defaultWeights) }}>恢复等权</button>
          <span role="status">合计 {total}%{!valid && '，请填写整数，合计须为 100%'}</span>
        </div>
      </form>
      <p>默认权重为五维各 20%。同分并列。此版排序依据当前可核对的证据，实际选型效果仍需独立新任务验证。</p>
      <ul className="rubric-short">{dimensions.map(({ id, name, checks }) =>
        <li key={id}><strong>{name}</strong><span>{checks.map(([, label]) => label).join(' · ')}</span></li>
      )}</ul>
      <p><Source href="https://arxiv.org/abs/2411.12990">评分维度参考 BetterBench</Source></p>
    </div>
  </details>
}

export function ScoreDetail({ result }: { result: ReturnType<typeof assess> }) {
  return <details className="score-detail">
    <summary><strong>加权证据得分</strong><span>{scoreFormat.format(result.score)} / 100</span></summary>
    <ul className="score-breakdown">
      {result.groups.map(group => <li key={group.id}>
        <div><strong>{group.name}</strong><span>确认 {group.confirmed}/{checksPerDimension} 项 · {scoreFormat.format(group.confirmed * group.weight / checksPerDimension)} / {group.weight} 分</span></div>
        <ul>{group.checks.map(check => <li key={check.label}>
          <span className={check.status === 'confirmed' ? 'check-confirmed' : 'check-pending'}>
            {{ confirmed: '已确认', unavailable: '未满足', pending: '待核' }[check.status]}
          </span>
          <span><strong>{check.label}</strong>{check.note && <small>{check.note}{check.sources.map(source => (
            <span key={source.url}> · <Source href={source.url}>{source.label}</Source></span>
          ))}{check.experiment && <span> · {experimentRecords.find(record => record.id === check.experiment)?.label}</span>}</small>}</span>
        </li>)}</ul>
      </li>)}
    </ul>
  </details>
}
