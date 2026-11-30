import { Source } from './analysis'
import release from './release.generated.json'

export function GraderAudit() {
  const { samples: reviewed, before: baseline, after: corrected } = release.grading
  const titles: Record<string, string> = { confirmed: '已确认', unavailable: '未满足', pending: '待核' }
  return <section className="audit-result" aria-labelledby="audit-title">
    <h4 id="audit-title">证据抽查</h4>
    <div className="audit-totals">
      <div><span>修正前 · 给分一致</span><strong>{baseline} / {reviewed.length}</strong></div>
      <div><span>修正后 · 给分一致</span><strong>{corrected} / {reviewed.length}</strong></div>
    </div>
    <p>同一批版本与运行证据复测。全榜准确率和双人复核一致率待测。</p>
    <details>
      <summary>抽查明细</summary>
      <div className="table-scroll" tabIndex={0} role="region" aria-label="Grader 抽查明细">
        <table>
          <thead><tr><th scope="col">核验项</th><th scope="col">修正前</th><th scope="col">参考与修正后</th></tr></thead>
          <tbody>{[...reviewed].sort((a, b) => Number(b.hadError) - Number(a.hadError)).map(sample => (
            <tr key={sample.benchmark + ':' + sample.criterion}>
              <th scope="row">{sample.name}<small>{sample.label}</small></th>
              <td>{sample.before ? '给分' : '未给分'}{sample.hadError && <small className="audit-error">证据未对齐</small>}</td>
              <td><strong>{titles[sample.after]}</strong><small>{sample.note} <Source href={sample.url}>来源</Source></small></td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </details>
  </section>
}
