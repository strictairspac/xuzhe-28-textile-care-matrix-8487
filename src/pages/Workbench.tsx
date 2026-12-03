import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { meta } from '../core/workspace'
import type { ShiftSlots } from '../core/types'
import { controls, scenarios } from '../domain/controls'
import { remainingSlots, slotKinds, slotNames, slotSummary, usedSlots } from '../domain/slots'
import { useWorkspace, workspace } from '../store'
import { Button, StatusPill } from '../library'
import FieldInput from '../components/FieldInput'
import ResultPanel from '../components/ResultPanel'
import ScenarioPicker from '../components/ScenarioPicker'
import SectionHead from '../components/SectionHead'

export default function Workbench() {
  const { items, role, runs, slots, orders } = useWorkspace()
  const [scenarioIndex, setScenario] = useState(0)
  const [values, setValues] = useState({ ...scenarios[0].values })
  const [excluded, setExcluded] = useState<string[]>([])
  const [error, setError] = useState('')
  const [draft, setDraft] = useState<ShiftSlots>({ ...slots })
  const [slotError, setSlotError] = useState('')
  useEffect(() => setDraft({ ...slots }), [slots])
  const run = runs[0]
  const used = usedSlots(orders)
  const remaining = remainingSlots(slots, orders)
  function choose(index: number) {
    setScenario(index)
    setValues({ ...scenarios[index].values })
    setError('')
  }
  function toggle(id: string) {
    setExcluded(excluded.includes(id) ? excluded.filter(value => value !== id) : [...excluded, id])
  }
  return <main>
    <SectionHead title={meta.modules[2]} hint="登记当班干燥位，选择方案与输入记录，生成可以复核的结果。" />
    <div className="work-grid">
      <div className="result-stack">
        <section className="panel">
          <div className="actions"><h2>当班干燥位</h2><StatusPill tone="neutral">每批占一位</StatusPill></div>
          <div className="form-grid compact slot-grid">
            {slotKinds.map(kind => <label className="field" key={kind}>
              <span>{slotNames[kind]}</span>
              <input type="number" min={0} max={99} step={1} disabled={role !== 'operator'} value={draft[kind]}
                onChange={event => setDraft({ ...draft, [kind]: Number(event.target.value) })} />
            </label>)}
          </div>
          <p className="slot-usage">已占用 {slotSummary(used)}<br />剩余空位 {slotSummary(remaining)}</p>
          {role === 'operator' && <div className="actions"><Button onClick={() => setSlotError(workspace.registerSlots(draft))}>登记当班位数</Button></div>}
          {slotError && <p className="feedback" role="alert">{slotError}</p>}
          <p><small>试算不占位，签发分批单后才占干燥位；撤单退回织物与空位，完工只腾位。</small></p>
        </section>
        <form className="panel" noValidate onSubmit={event => {
          event.preventDefault()
          setError(workspace.run(values, scenarios[scenarioIndex].name, items.filter(item => !excluded.includes(item.id)).map(item => item.id)))
        }}>
          <h2>演算方案</h2><ScenarioPicker active={scenarioIndex} onChoose={choose} />
          <div className="form-grid compact">
            {controls.map(field => <FieldInput key={field.key} field={field} value={values[field.key] ?? ''}
              onValue={value => setValues({ ...values, [field.key]: value })} />)}
          </div>
          <fieldset className="checklist"><legend>输入记录</legend>
            {items.map(item => <label key={item.id}><input type="checkbox" checked={!excluded.includes(item.id)} onChange={() => toggle(item.id)} />{item.name}</label>)}
          </fieldset>
          <div className="actions"><Button primary type="submit" disabled={role === 'reader'}>{meta.action}</Button>
            {run && <Link className="app-link" to="/handoff">转到{meta.modules[3]}</Link>}
          </div>
          {error && <p className="feedback" role="alert">{error}</p>}
        </form>
      </div>
      {run ? <ResultPanel result={run.result} /> : <section className="panel"><h2>等待演算</h2><p>{meta.method}</p></section>}
    </div>
  </main>
}
