import { Link } from 'react-router-dom'
import { meta } from '../core/workspace'
import { evaluate } from '../domain/analysis'
import { scenarios } from '../domain/controls'
import { remainingSlots, slotSummary } from '../domain/slots'
import { useWorkspace } from '../store'
import PlotPanel from '../components/PlotPanel'

export default function Overview() {
  const { items, runs, orders, slots } = useWorkspace()
  const current = runs[0] || { result: evaluate(items, scenarios[0].values, remainingSlots(slots, orders)) }
  const active = orders.filter(order => order.status === 'active').length
  const completed = orders.filter(order => order.status === 'completed').length
  const cancelled = orders.filter(order => order.status === 'cancelled').length
  return <main>
    <section className="hero">
      <div className="hero-copy">
        <span className="hero-kicker">{meta.direction}</span>
        <h1>{meta.title.split('·').at(-1)}</h1>
        <p>{meta.intro}</p>
        <div className="actions">
          <Link className="app-link" to="/workbench">{meta.modules[2]} →</Link>
          <Link to="/records">{meta.modules[1]}</Link>
        </div>
      </div>
      <div className="hero-figure"><PlotPanel plot={current.result.plot} /></div>
    </section>
    <div className="overview-grid">
      <section className="panel"><h2>今日工作</h2><p>{meta.scenario}</p><ol className="inline-list">{meta.playbook.slice(0, 3).map(step => <li key={step}>{step}</li>)}</ol></section>
      <section className="panel"><h2>工作区进度</h2>
        <p>{items.length} 条{meta.unit} · {runs.length} 份演算 · {orders.length} 张分批单（在洗 {active} · 已完工 {completed} · 已撤单 {cancelled}）<br />
          剩余空位 {slotSummary(remainingSlots(slots, orders))}</p>
        <Link className="app-link" to="/handoff">查看{meta.modules[3]}</Link>
      </section>
    </div>
  </main>
}
