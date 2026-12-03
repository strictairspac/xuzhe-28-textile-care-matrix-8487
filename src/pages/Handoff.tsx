import { useState } from 'react'
import { Link } from 'react-router-dom'
import { exportHandoff } from '../core/exports'
import type { SlotChange } from '../core/types'
import { meta, rowTime } from '../core/workspace'
import { slotNames } from '../domain/slots'
import { useWorkspace, workspace } from '../store'
import { Button, StatusPill } from '../library'
import ResultPanel from '../components/ResultPanel'
import SectionHead from '../components/SectionHead'

const statusText = { active: '在洗', cancelled: '已撤单', completed: '已完工' } as const
const statusTone = { active: 'good', cancelled: 'neutral', completed: 'neutral' } as const

export default function Handoff() {
  const { runs, role, orders } = useWorkspace()
  const [selected, setSelected] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState<SlotChange[]>()
  const [orderError, setOrderError] = useState('')
  const run = runs.find(row => row.id === selected) ?? runs[0]
  const signed = orders.find(order => order.runId === run?.id && order.status !== 'cancelled')

  async function attemptSign(accept?: SlotChange[]) {
    if (!run) return
    const outcome = await workspace.sign(run.id, note, accept)
    if (outcome.status === 'error') {
      setError(outcome.message)
      setPending(undefined)
    } else if (outcome.status === 'confirm') {
      setPending(outcome.changes)
      setError('')
    } else {
      setPending(undefined)
      setError('')
      setNote('')
    }
  }

  return <main>
    <SectionHead title={meta.modules[3]} hint="检查输入快照和演算结论，签发分批单并跟踪处理状态。" />
    {run ? <>
      <div className="work-grid">
        <div className="result-stack">
          <section className="panel"><h2>演算历史</h2><div className="run-list">{runs.map(row => <button key={row.id}
            className="run-choice" aria-pressed={run.id === row.id} onClick={() => { setSelected(row.id); setNote(''); setError(''); setPending(undefined) }}>
            <strong>{row.scenario}</strong><small>{rowTime(row.at)} · {row.inputs.length} 条输入</small>
          </button>)}</div></section>
          <section className="panel">
            <div className="actions"><h2>交接凭证</h2><StatusPill tone={signed ? 'good' : 'neutral'}>{signed ? '已签发' : '待签发'}</StatusPill></div>
            {signed ? <p className="signed-note">{signed.note}<br /><small>{rowTime(signed.at)} 签发</small></p> : pending ? <div className="move-review">
              <p><strong>空位已变化，保留原分组换位：</strong></p>
              <ul>{pending.map(change => <li key={change.batch}>{change.batch}：{change.from ? slotNames[change.from] : '无空位'} → {slotNames[change.to]}</li>)}</ul>
              <p><small>请复核员看过新安排再确认。</small></p>
              <div className="actions">
                <Button primary onClick={() => attemptSign(pending)}>确认换位签发</Button>
                <Button onClick={() => setPending(undefined)}>取消</Button>
              </div>
            </div> : <>
              <label className="field"><span>交接说明</span><textarea rows={3} disabled={role !== 'reviewer'} value={note} onChange={event => setNote(event.target.value)} /></label>
              <div className="actions action-row">
                <Button primary disabled={role !== 'reviewer'} onClick={() => attemptSign()}>{meta.handoff}</Button>
              </div>
            </>}
            {signed && <div className="actions action-row"><Button onClick={() => exportHandoff(run, signed)} disabled={role === 'reader'}>导出凭证</Button></div>}
            {error && <p className="feedback" role="alert">{error}</p>}
            {!signed && !pending && role !== 'reviewer' && <p>请切换到复核员签发。</p>}
          </section>
        </div>
        <ResultPanel result={run.result} />
      </div>
      <section className="panel orders-panel">
        <h2>分批单与处理状态</h2>
        {orders.length ? <ul className="order-list">{orders.map(order => <li key={order.id}>
          <div className="order-head">
            <strong>分批单 {order.id.slice(0, 8)}</strong>
            <StatusPill tone={statusTone[order.status]}>{statusText[order.status]}</StatusPill>
          </div>
          <p>{order.note} · {rowTime(order.at)} 签发{order.doneAt ? ` · ${rowTime(order.doneAt)} ${statusText[order.status]}` : ''}</p>
          <ul className="batch-list">{order.batches.map((batch, index) => <li key={index}>
            <strong>{batch.title}</strong>：{batch.members.join('、')} — {batch.minWater}°C {batch.program}，{slotNames[batch.slot]}，{batch.weight.toFixed(2)} kg
          </li>)}</ul>
          {order.status === 'active' && role === 'reviewer' && <div className="actions">
            <Button onClick={async () => setOrderError(await workspace.cancelOrder(order.id))}>撤单退回</Button>
            <Button onClick={async () => setOrderError(await workspace.completeOrder(order.id))}>登记完工</Button>
          </div>}
        </li>)}</ul> : <p>尚无分批单。签发后可在此查看原分批和处理状态。</p>}
        {orderError && <p className="feedback" role="alert">{orderError}</p>}
      </section>
    </> : <section className="empty">暂无结果。<Link className="app-link" to="/workbench">前往{meta.modules[2]}</Link></section>}
  </main>
}
