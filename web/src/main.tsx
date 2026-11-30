import { StrictMode, useEffect, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { Analysis, Calibration, Choice, Source } from './analysis'
import { benchmarkLabel, capabilities, catalog, catalogChecked, evidenceLabel, type Benchmark, type Capability } from './catalog'
import { examples } from './example-cases'
import { Flow } from './flow'
import { MetaFlow } from './meta-flow'
import { pipelineNotes } from './pipeline-notes'
import { purposes } from './purposes'
import { assess, defaultWeights, rankBenchmarks, scoreFormat, type SortKey, type Weights } from './quality'
import { ScoreDetail, WeightControl } from './ranking'
import { tasks } from './tasks'
import data from './evidence.generated.json'
import release from './release.generated.json'
import reportUrl from './report.generated.md?inline&url'
import './styles.css'

const amount = new Intl.NumberFormat('zh-CN')
const capabilityOptions = [{ value: 'all', label: '全部能力' }, ...Object.entries(capabilities).map(
  ([value, label]) => ({ value: value as Capability, label }),
)] as const
const compareRows = [
  ['答案与判分材料', 'reference'],
  ['运行口径', 'setup'],
  ['评分权重', 'weighting'],
  ['使用条件', 'scope'],
] as const

function publicCount(entry: Benchmark) {
  if (entry.open === null) return entry.availability ?? '未知'
  return amount.format(entry.open)
}

function TaskGuide({ entry }: { entry: Benchmark }) {
  const { input, output, success } = tasks[entry.id]
  return <dl className="task-guide">
    <div><dt>输入</dt><dd>{input}</dd></div>
    <div><dt>交付</dt><dd>{output}</dd></div>
    <div><dt>判定</dt><dd>{success}</dd></div>
  </dl>
}

function SplitGuide({ entry }: { entry: Benchmark }) {
  return <>
    <ul className="split-guide">{tasks[entry.id].splits.map(split => (
      <li key={split.label}>
        <strong>{split.label}</strong>
        <span className="split-count">{amount.format(('count' in split ? split.count : undefined) ?? entry.size)} {entry.unit}</span>
        <small>{split.use}</small>
      </li>
    ))}</ul>
    <p className="split-note">{entry.partition}</p>
  </>
}

function ExampleField({ label, children }: { label: string; children: ReactNode }) {
  return <div><dt>{label}</dt><dd>{children}</dd></div>
}

function BenchmarkFlow({ entry }: { entry: Benchmark }) {
  const notes = pipelineNotes[entry.id]
  const example = examples[entry.id]
  const [answer, setAnswer] = useState<'pass' | 'fail'>('pass')
  const selection = example[answer]
  const output = <ExampleField label="模型输出"><pre>{selection.output}</pre></ExampleField>
  const verdict = <div className={'example-verdict ' + answer} aria-live="polite">{selection.result}</div>
  const answerChoice = <Choice label="样例作答" name="example-answer" value={answer}
    options={[{ value: 'pass', label: '通过' }, { value: 'fail', label: '失败' }]} onChange={setAnswer} />

  function sample(fields: ReactNode, interactive = false) {
    return <section className="example-pane" aria-label="自编示例">
      <div className="example-title"><strong>自编示例</strong>{interactive && answerChoice}</div>
      <dl className="example-fields">{fields}</dl>
    </section>
  }

  return <section className="benchmark-flow detail-section" aria-labelledby="benchmark-flow-title">
    <div className="workflow-heading">
      <h3 id="benchmark-flow-title">评测链路</h3>
      <span>{entry.metric}</span>
    </div>
    <Flow label={entry.name + '评测链路'} stages={[
      { name: '数据', content: <>
        <TaskGuide entry={entry} />
        <h4>数据拆分</h4>
        <SplitGuide entry={entry} />
        {entry.availability && <p>题目获取 · {entry.availability}</p>}
        {sample(<ExampleField label="题目"><pre>{example.input}</pre></ExampleField>)}
      </> },
      { name: 'Adapter', content: <>
        <p>{notes.adapter}</p>
        {sample(<>
          <ExampleField label="模型输入"><pre>{example.input}</pre></ExampleField>
          <ExampleField label="验证条件">{example.reference}</ExampleField>
        </>)}
      </> },
      { name: 'Runner', content: <>
        <p>{entry.setup}</p>
        {sample(output, true)}
      </> },
      { name: 'Grader', content: <>
        <p>{notes.grader}</p>
        <p className="material-note">{entry.reference}</p>
        {sample(<>
          {output}
          <ExampleField label="验证条件">{example.reference}</ExampleField>
          <ExampleField label="判定">{verdict}</ExampleField>
        </>, true)}
      </> },
      { name: '汇总', content: <>
        <p>{entry.weighting}</p>
        {entry.subjects && <SubjectWeights subjects={entry.subjects} />}
        {sample(<ExampleField label="本题得分">{verdict}</ExampleField>, true)}
      </> },
    ]} />
  </section>
}

function SourceList({ entry }: { entry: Benchmark }) {
  return <ul className="sources">{entry.sources.map(source => (
    <li key={source.url}><Source href={source.url}>{source.label}</Source></li>
  ))}</ul>
}

function SubjectWeights({ subjects }: { subjects: NonNullable<Benchmark['subjects']> }) {
  const total = subjects.reduce((sum, subject) => sum + subject.count, 0)
  return <ul className="subject-weights" aria-label="各科目组占总体成绩的权重">
    {subjects.map(subject => <li key={subject.label}>
      {subject.label} {subject.count} 科 · {(100 * subject.count / total).toFixed(1)}%
    </li>)}
  </ul>
}

function Modal({ title, subtitle, children, onClose, wide = false }: {
  title: string; subtitle?: string; children: ReactNode; onClose: () => void; wide?: boolean
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const element = dialog.current
    if (!element) return
    element.showModal()
    closeButton.current?.focus()
    return () => { if (element.open) element.close() }
  }, [])

  return (
    <dialog ref={dialog} className={wide ? 'dialog wide' : 'dialog'} aria-labelledby="dialog-title"
      onCancel={event => { event.preventDefault(); onClose() }}>
      <div className="dialog-head">
        <div>{subtitle && <p className="dialog-kicker">{subtitle}</p>}<h2 id="dialog-title">{title}</h2></div>
        <button ref={closeButton} className="icon-button" type="button" aria-label="关闭" onClick={onClose}>×</button>
      </div>
      <div className="dialog-body">{children}</div>
    </dialog>
  )
}

function Detail({ entry, result, onClose, onCompare, selected, canCompare }: {
  entry: Benchmark; result: ReturnType<typeof assess>; onClose: () => void
  onCompare: () => void; selected: boolean; canCompare: boolean
}) {
  return (
    <Modal title={entry.name} subtitle={capabilities[entry.capability] + ' / ' + entry.version} onClose={onClose} wide>
      <p className="detail-intro">{entry.summary}</p>
      <BenchmarkFlow entry={entry} />
      <ScoreDetail result={result} />
      {entry.versionNote && <aside className="finding"><strong>版本核验</strong><p>{entry.versionNote}</p></aside>}
      <div className="detail-actions">
        <button type="button" className="primary" onClick={onCompare} disabled={!canCompare}>
          {selected ? '移出对比' : '加入对比'}
        </button>
        {!canCompare && <span>清空当前选择后可对比其他能力。</span>}
      </div>
      <h3 className="source-title">资料来源 <small>核验于 <time dateTime={catalogChecked}>{catalogChecked}</time></small></h3>
      <SourceList entry={entry} />
      <p className="detail-evidence">证据类型 · {evidenceLabel(entry)}</p>
      {entry.evidence && <Analysis kind={entry.evidence} />}
    </Modal>
  )
}

function Comparison({ entries, weights, onClose }: { entries: Benchmark[]; weights: Weights; onClose: () => void }) {
  const ids = entries.map(entry => entry.id)
  const cross = data.qa.crossBenchmark
  const factualEvidence = ids.includes('omniscience') && ids.includes('simpleqa-verified')
  const relatedQa = ids.includes('simpleqa') && ids.includes('simpleqa-verified')
  const terminalVersions = ids.includes('terminal-2') && ids.includes('terminal-4')
  const instructions = ids.includes('ifeval') && ids.includes('followbench')
  const chinese = ids.includes('ceval') && ids.includes('cmmlu')

  return (
    <Modal title="Benchmark 对比" subtitle={capabilities[entries[0].capability] + ' / ' + entries.length + ' 项评测'} onClose={onClose} wide>
      <div className="compare-scroll" tabIndex={0} role="region" aria-label="Benchmark 对比表">
        <table className={entries.length === 2 ? 'compare-table two' : 'compare-table'}>
          <thead><tr><th scope="col">对比项</th>{entries.map(entry => (
            <th scope="col" key={entry.id}>{entry.name}<small>{entry.version}</small></th>
          ))}</tr></thead>
          <tbody>
            <tr><th scope="row">加权得分</th>{entries.map(entry => {
              const result = assess(entry, weights)
              return <td key={entry.id}><ScoreDetail result={result} /></td>
            })}</tr>
            <tr><th scope="row">任务说明</th>{entries.map(entry => <td key={entry.id}><TaskGuide entry={entry} /></td>)}</tr>
            <tr><th scope="row">计分规模</th>{entries.map(entry => <td key={entry.id}><strong>{amount.format(entry.size)} {entry.unit}</strong> · {entry.open === null ? publicCount(entry) : '公开 ' + publicCount(entry)}</td>)}</tr>
            <tr><th scope="row">数据拆分</th>{entries.map(entry => <td key={entry.id}><SplitGuide entry={entry} /></td>)}</tr>
            <tr><th scope="row">主指标</th>{entries.map(entry => <td key={entry.id}>{entry.metric}</td>)}</tr>
            {compareRows.map(([label, field]) => <tr key={field}><th scope="row">{label}</th>{entries.map(entry => <td key={entry.id}>{entry[field]}</td>)}</tr>)}
            {chinese && <tr><th scope="row">科目组权重</th>{entries.map(entry => (
              <td key={entry.id}>{entry.subjects && <SubjectWeights subjects={entry.subjects} />}</td>
            ))}</tr>}
            <tr><th scope="row">证据类型</th>{entries.map(entry => <td key={entry.id}>{evidenceLabel(entry)}</td>)}</tr>
            <tr><th scope="row">来源</th>{entries.map(entry => <td key={entry.id}><SourceList entry={entry} /></td>)}</tr>
          </tbody>
        </table>
      </div>
      {factualEvidence && <aside className="finding">
        <strong>共同模型复算</strong>
        <p>匹配 {cross.models} 个模型配置后，{cross.pairs} 对中有 {cross.outcomes.reverse} 对在两项评测中先后不同。两项评测的题库、作答提示和评分方式都有差异。</p>
      </aside>}
      {relatedQa && <aside className="finding"><strong>题库关系</strong><p>SimpleQA Verified 从原版 SimpleQA 筛选题目，两套题源重叠，合并结果时应考虑重复计入。</p></aside>}
      {terminalVersions && <aside className="finding"><strong>版本差异</strong><p>4.0 调整了任务、资源和验证器。比较版本影响时应让同一模型与同一智能体配置重跑，再核对共同任务。</p></aside>}
      {instructions && <aside className="finding"><strong>对比口径</strong><p>先对齐相同约束类型，再区分整条提示和单条约束的通过率。FollowBench 多个级别可能来自同一条基础指令，分析时应保留这些关联。</p></aside>}
      {chinese && <aside className="finding"><strong>对比口径</strong><p>科目组权重按各发布方分组和科目数计算。同名组的科目构成有差异。比较具体用途时，先对齐科目、样例数和答案提取规则，再单列目标科目的正确率。</p></aside>}
      {entries[0].capability === 'coding' && <Calibration />}
    </Modal>
  )
}

function App() {
  const [filter, setFilter] = useState<Capability | 'all'>('all')
  const [query, setQuery] = useState('')
  const [useCase, setUseCase] = useState('')
  const [showPurposes, setShowPurposes] = useState(false)
  const [sort, setSort] = useState<SortKey>('score')
  const [weights, setWeights] = useState<Weights>(defaultWeights)
  const [selection, setSelection] = useState<Benchmark[]>([])
  const [detail, setDetail] = useState<Benchmark | null>(null)
  const [comparing, setComparing] = useState(false)
  const [showMethod, setShowMethod] = useState(false)
  const resultsStatus = useRef<HTMLParagraphElement>(null)
  const selectedCapability = selection[0]?.capability
  const purpose = purposes.find(item => item.id === useCase)
  const purposeOptions = purposes.filter(item => item.capability === filter)
  const search = query.trim().toLowerCase()
  const sortLabels = { score: '加权证据得分', size: '计分规模', open: '公开题量' }
  const scopedCatalog = catalog.filter(entry => filter === 'all' || entry.capability === filter)
  const rows = rankBenchmarks(scopedCatalog, weights, sort).filter(({ entry }) =>
    (!purpose || purpose.recommendations.some(item => item.benchmark === entry.id)) &&
    [entry.name, entry.publisher, entry.version, capabilities[entry.capability]].join(' ').toLowerCase().includes(search),
  )
  const recommendations = purpose?.recommendations.flatMap(item => {
    const row = rows.find(({ entry }) => entry.id === item.benchmark)
    return row ? [{ ...item, entry: row.entry }] : []
  }) ?? []
  const selected = (entry: Benchmark) => selection.some(item => item.id === entry.id)
  const canCompare = (entry: Benchmark) => !selectedCapability || selectedCapability === entry.capability

  function choosePurpose(id: string) {
    const next = purposes.find(item => item.id === id)
    setUseCase(id)
    if (next && filter === 'all') {
      setFilter(next.capability)
      setShowPurposes(false)
      resultsStatus.current?.focus({ preventScroll: true })
    }
  }

  function chooseCapability(value: Capability | 'all') {
    setFilter(value)
    setUseCase('')
    setShowPurposes(false)
  }

  function toggle(entry: Benchmark) {
    setSelection(items => {
      if (items.some(item => item.id === entry.id)) return items.filter(item => item.id !== entry.id)
      return items[0] && items[0].capability !== entry.capability ? items : [...items, entry]
    })
  }

  return (
    <>
      <a className="skip" href="#main">跳到榜单</a>
      <header className="top">
        <div className="shell header-inner">
          <div className="brand"><span className="mark" aria-hidden="true"><i /><i /><i /></span><strong>Benchmark 指南</strong></div>
          <span className="snapshot">资料核验 <time dateTime={catalogChecked}>{catalogChecked}</time></span>
        </div>
      </header>
      <main className="shell" id="main">
        <div className="intro">
          <div><h1>Benchmark 榜单</h1><p>查看评测的加权得分、名次与证据。</p></div>
          <div className="intro-actions">
            <div className="hero-stat"><strong>{catalog.length}</strong><span>项评测</span><i aria-hidden="true" /><strong>{Object.keys(capabilities).length}</strong><span>类能力</span></div>
            <button className="method-button" type="button" onClick={() => setShowMethod(true)}>查看元评测链路</button>
          </div>
        </div>
        <section className="board" aria-label="Benchmark 榜单">
          <div className="board-top">
            <Choice label="按测评能力筛选" name="capability" value={filter} options={capabilityOptions}
              onChange={chooseCapability} />
            <div className="board-filters">
              <label className="search"><span className="sr">搜索评测</span><input type="search" placeholder="搜索评测或发布方" value={query} onChange={event => setQuery(event.target.value)} /></label>
              {filter === 'all' ? <button className="purpose-trigger" type="button" aria-expanded={showPurposes}
                aria-controls="purpose-options" onClick={() => setShowPurposes(open => !open)}>按用途筛选</button> :
                <div className="purpose-picker">
                  <span aria-hidden="true">用途</span>
                  <Choice label="按用途筛选" name="purpose" value={useCase} onChange={choosePurpose}
                    options={[{ value: '', label: '不限' }, ...purposeOptions.map(item => ({ value: item.id, label: item.label }))]} />
                </div>}
            </div>
            {filter === 'all' && <div className="purpose-groups" id="purpose-options" hidden={!showPurposes}>
              {Object.entries(capabilities).map(([id, label]) => <section key={id} className="purpose-group" aria-label={label}>
                <h2>{label}</h2>
                {purposes.filter(item => item.capability === id).map(item => (
                  <button key={item.id} type="button" onClick={() => choosePurpose(item.id)}>{item.label}</button>
                ))}
              </section>)}
            </div>}
          </div>
          {purpose && recommendations.length > 0 && <section className="purpose-panel" aria-label="用途建议">
            <ul className="purpose-cards">{recommendations.map(({ entry, role, reason }) => (
              <li key={entry.id}>
                <span className="purpose-role">{role}</span>
                <button className="benchmark-name" type="button" onClick={() => setDetail(entry)}>{entry.name}</button>
                <p>{reason}</p>
              </li>
            ))}</ul>
            <p className="purpose-note"><strong>证据待补</strong> {purpose.missing}</p>
          </section>}
          <WeightControl weights={weights} onApply={next => { setWeights(next); setSort('score') }} />
          <div className="board-meta">
            <p role="status" ref={resultsStatus} tabIndex={-1}>{rows.length} 项评测<span className="divider" aria-hidden="true">·</span>按{sortLabels[sort]}排序</p>
            <label className="sort">排序<select value={sort} onChange={event => setSort(event.target.value as typeof sort)}>
              <option value="score">加权证据得分</option><option value="size">计分规模</option><option value="open">公开题量</option>
            </select></label>
          </div>
          <div className="board-scroll">
            <table className={'rank-table by-' + sort}>
              <thead><tr>
                <th scope="col" className="check-col"><span className="sr">加入对比</span></th>
                <th scope="col" className="rank-col">名次</th>
                <th scope="col">Benchmark</th>
                <th scope="col" className="cap-col">能力</th>
                <th scope="col" className="num-col score-col" aria-sort={sort === 'score' ? 'descending' : undefined}>得分 <small>/ 100</small></th>
                <th scope="col" className="num-col size-col" aria-sort={sort === 'size' ? 'descending' : undefined}>计分规模</th>
                <th scope="col" className="num-col open-col" aria-sort={sort === 'open' ? 'descending' : undefined}>公开题量</th>
                <th scope="col" className="metric-col">主指标</th>
                <th scope="col" className="action-col"><span className="sr">详情</span></th>
              </tr></thead>
              <tbody>
                {rows.map(({ entry, result, rank: position }) => (
                  <tr key={entry.id} className={selected(entry) ? 'selected' : undefined}>
                    <td className="check-col">
                      <input type="checkbox" checked={selected(entry)} disabled={!canCompare(entry)}
                        aria-label={'对比 ' + benchmarkLabel(entry)} onChange={() => toggle(entry)} />
                    </td>
                    <td className="rank-col">{position}</td>
                    <th scope="row">
                      <button className="benchmark-name" type="button" onClick={() => setDetail(entry)}>{entry.name}<span>{entry.version}</span></button>
                      <small>{entry.publisher}<span className={entry.evidence ? 'evidence-label' : undefined}> · {evidenceLabel(entry)}</span></small>
                      <small className="mobile-capability">{capabilities[entry.capability]}</small>
                    </th>
                    <td className="cap-col"><span className={'capability ' + entry.capability}>{capabilities[entry.capability]}</span></td>
                    <td className="num-col score-col"><button type="button" className="score-link" onClick={() => setDetail(entry)}
                      aria-label={'查看 ' + benchmarkLabel(entry) + ' 得分'}>{scoreFormat.format(result.score)}</button></td>
                    <td className="num-col size-col">{amount.format(entry.size)} <span className="count-unit">{entry.unit}</span></td>
                    <td className="num-col open-col">{publicCount(entry)}</td>
                    <td className="metric-col">{entry.metric}</td>
                    <td className="action-col"><button type="button" className="text-button" onClick={() => setDetail(entry)} aria-label={'查看 ' + benchmarkLabel(entry) + ' 详情'}>详情</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {rows.length === 0 && <div className="empty"><strong>没有匹配的评测</strong>
              <button type="button" className="text-button" onClick={() => {
                chooseCapability('all')
                setQuery('')
                resultsStatus.current?.focus({ preventScroll: true })
              }}>清除筛选</button>
            </div>}
          </div>
        </section>
        <div className={selection.length ? 'compare-bar has-selection' : 'compare-bar'}>
          <div>
            <strong>{selectedCapability ? capabilities[selectedCapability] + '对比' : '同类评测对比'}</strong>
            <p role="status">{selection.length ? selection.map(benchmarkLabel).join('、') : '勾选至少两项测试同一能力的 Benchmark。'}</p>
          </div>
          <div className="compare-actions">
            {selection.length > 0 && <button className="text-button" type="button" onClick={() => setSelection([])}>清空</button>}
            <button className="primary" type="button" disabled={selection.length < 2} onClick={() => setComparing(true)}>对比{selection.length ? '（' + selection.length + '）' : ''}</button>
          </div>
        </div>
      </main>
      <footer className="shell"><a href={reportUrl} download="首轮实证报告.md">复算方法与证据说明</a><span>规则 v{release.protocolVersion} · 快照 {release.id.slice(0, 12)}</span></footer>
      {showMethod && <Modal title="元评测链路" onClose={() => setShowMethod(false)} wide>
        <MetaFlow entries={scopedCatalog} weights={weights} />
      </Modal>}
      {detail && <Detail entry={detail} result={assess(detail, weights)} onClose={() => setDetail(null)} onCompare={() => toggle(detail)} selected={selected(detail)} canCompare={canCompare(detail)} />}
      {comparing && <Comparison entries={selection} weights={weights} onClose={() => setComparing(false)} />}
    </>
  )
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
