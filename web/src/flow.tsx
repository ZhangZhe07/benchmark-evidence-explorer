import { useId, useState, type ReactNode } from 'react'

export interface FlowStage {
  name: string
  content: ReactNode
}

export function Flow({ label, stages }: { label: string; stages: FlowStage[] }) {
  const [selected, setSelected] = useState(0)
  const panelId = useId()
  const stage = stages[selected]
  return <div className="process-flow">
    <ol className="flow-steps" aria-label={label}>
      {stages.map(({ name }, index) => <li key={name}>
        <button type="button" className="flow-step" aria-pressed={selected === index} aria-controls={panelId}
          onClick={() => setSelected(index)}>
          <strong>{name}</strong>
        </button>
      </li>)}
    </ol>
    <section className="flow-panel" id={panelId} aria-label={stage.name + '详情'}>
      {stage.content}
    </section>
  </div>
}
