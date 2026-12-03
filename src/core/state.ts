import { fields, seedRecords } from '../domain/records'
import { controls } from '../domain/controls'
import { locked } from './lock'
import { readState, subscribeExternal, writeState } from './storage'
import { evaluate } from '../domain/analysis'
import { assignSlots, countSlots, normalizeSlots, remainingSlots, slotSummary } from '../domain/slots'
import { validateFields } from './validation'
import type { Item, Order, Parameters, Role, ShiftSlots, SignOutcome, SlotChange, Snapshot, State } from './types'

const seedSlots: ShiftSlots = { air: 3, flat: 2, tumble: 1 }

function seedState(): State {
  return { items: structuredClone(seedRecords), runs: [], orders: [], slots: { ...seedSlots }, role: 'operator' }
}

type MutationResult<T> = { error?: string; value?: T; next?: State }
type Mutation<T> = (state: State) => MutationResult<T>

export function createWorkspace() {
  let current: State = readState() ?? seedState()
  const observers = new Set<() => void>()
  const notify = () => { for (const refresh of observers) refresh() }

  subscribeExternal(() => {
    const fresh = readState()
    if (fresh) {
      current = fresh
      notify()
    }
  })

  /** 基于浏览器存储里的最新状态修改，避免覆盖另一标签页刚写入的分批单。 */
  function transact<T>(mutate: Mutation<T>): { error: string; value?: T } {
    const fresh = readState() ?? current
    const { error = '', value, next } = mutate(fresh)
    if (error || !next) return { error, value }
    const writeError = writeState(next)
    if (writeError) return { error: writeError, value }
    current = next
    notify()
    return { error: '', value }
  }

  function update(producer: (state: State) => State | string): string {
    return transact(state => {
      const outcome = producer(state)
      return typeof outcome === 'string' ? { error: outcome } : { next: outcome }
    }).error
  }

  function planSign(state: State, runId: string, note: string, accept?: SlotChange[]): MutationResult<SignOutcome> {
    const fail = (message: string) => ({ value: { status: 'error', message } as SignOutcome })
    if (state.role !== 'reviewer') return fail('请切换到复核员后签发。')
    if (!note.trim()) return fail('请填写交接说明。')
    const run = state.runs.find(row => row.id === runId)
    if (!run) return fail('这份演算记录已经不存在。')
    if (state.orders.some(order => order.runId === runId && order.status !== 'cancelled')) {
      return fail('这份记录已签发。')
    }
    for (const snapshot of run.items) {
      const item = state.items.find(row => row.id === snapshot.id)
      if (!item) return fail(`「${snapshot.name}」的记录已删除，请退回工作台重新演算。`)
      const changed = Object.keys(snapshot.values).some(key => String(item.values[key]) !== String(snapshot.values[key]))
      if (changed) return fail(`「${snapshot.name}」的洗标已变更，请退回工作台重新演算。`)
    }
    const batches = run.result.batches ?? []
    if (!batches.length) return fail('这份演算没有可签发的批次，请重新演算。')
    const lockedIds = new Set(state.orders.filter(order => order.status !== 'cancelled').flatMap(order => order.itemIds))
    const itemIds = batches.flatMap(batch => batch.members.map(member => member.id))
    const taken = [...new Set(batches.flatMap(batch => batch.members.filter(member => lockedIds.has(member.id)).map(member => member.name)))]
    if (taken.length) return fail(`「${taken.join('、')}」已在另一张分批单中，本次签发未成行。`)
    const remaining = remainingSlots(state.slots, state.orders)
    const assignment = assignSlots(batches.map(batch => batch.dries), remaining)
    if (!assignment) return fail(`干燥空位不足（余 ${slotSummary(remaining)}），本次签发未成行。`)
    const changes: SlotChange[] = batches.flatMap((batch, index) => batch.slot === assignment[index]
      ? [] : [{ batch: batch.title, from: batch.slot, to: assignment[index] }])
    if (changes.length && JSON.stringify(accept) !== JSON.stringify(changes)) {
      return { value: { status: 'confirm', changes } }
    }
    const order: Order = {
      id: crypto.randomUUID(),
      runId,
      at: new Date().toISOString(),
      note: note.trim(),
      status: 'active',
      batches: batches.map((batch, index) => ({
        title: batch.title,
        members: batch.members.map(member => member.name),
        weight: batch.weight,
        slot: assignment[index],
        program: batch.program,
        minWater: batch.minWater,
      })),
      slots: countSlots(assignment),
      itemIds,
      released: false,
    }
    return { next: { ...state, orders: [order, ...state.orders] }, value: { status: 'signed' } }
  }

  function closeOrder(state: State, id: string, action: 'cancelled' | 'completed'): State | string {
    const order = state.orders.find(row => row.id === id)
    if (!order) return '这张分批单已不存在。'
    if (order.status === 'cancelled') return action === 'cancelled' ? '这张分批单已撤单，织物和干燥位未重复退回。' : '分批单已撤单，不能完工。'
    if (order.status === 'completed') return action === 'completed' ? '这张分批单已完工，干燥位未重复腾出。' : '分批单已完工，不能再撤单。'
    const done: Order = { ...order, status: action, released: true, doneAt: new Date().toISOString() }
    return { ...state, orders: state.orders.map(row => row.id === id ? done : row) }
  }

  return {
    state: () => current,
    subscribe(refresh: () => void) {
      observers.add(refresh)
      return () => { observers.delete(refresh) }
    },
    role(role: Role) { return update(state => ({ ...state, role })) },
    registerSlots(slots: ShiftSlots) {
      if (current.role !== 'operator') return '当前身份仅可查看当班干燥位。'
      const normalized = normalizeSlots(slots)
      return update(state => ({ ...state, slots: normalized }))
    },
    save(source: Item) {
      if (current.role !== 'operator') return '当前身份仅可查看原始记录。'
      const item = { ...source, name: source.name.trim(), group: source.group.trim(), values: { ...source.values } }
      if (!item.name || !item.group) return '请填写记录名称和分组。'
      const error = validateFields(fields, item.values)
      if (error) return error
      return update(state => !item.id
        ? { ...state, items: [...state.items, { ...item, id: crypto.randomUUID() }] }
        : { ...state, items: state.items.map(existing => existing.id === item.id ? item : existing) })
    },
    remove(id: string) {
      if (current.role !== 'operator') return '当前身份仅可查看原始记录。'
      return update(state => ({ ...state, items: state.items.filter(item => item.id !== id) }))
    },
    run(parameters: Parameters, scenario: string, selected: string[]) {
      if (current.role === 'reader') return '访客仅可查看已有结论。'
      const error = validateFields(controls, parameters)
      if (error) return error
      return update(state => {
        const items = state.items.filter(item => selected.includes(item.id))
        if (!items.length) return '请至少选择一条记录。'
        try {
          const run: Snapshot = {
            id: crypto.randomUUID(),
            at: new Date().toISOString(),
            scenario,
            parameters: { ...parameters },
            inputs: items.map(item => item.name + ' · ' + item.id),
            items: items.map(item => ({ id: item.id, name: item.name, values: { ...item.values } })),
            result: evaluate(items, parameters, remainingSlots(state.slots, state.orders)),
          }
          return { ...state, runs: [run, ...state.runs] }
        } catch {
          return '演算未完成，请检查当前输入和参数。'
        }
      })
    },
    async sign(runId: string, note: string, accept?: SlotChange[]): Promise<SignOutcome> {
      return locked(() => {
        const { error, value } = transact(state => planSign(state, runId, note, accept))
        if (error) return { status: 'error', message: error } as SignOutcome
        return value ?? { status: 'error', message: '签发未完成，请重试。' }
      })
    },
    async cancelOrder(id: string): Promise<string> {
      return locked(() => update(state => closeOrder(state, id, 'cancelled')))
    },
    async completeOrder(id: string): Promise<string> {
      return locked(() => update(state => closeOrder(state, id, 'completed')))
    },
  }
}

export const workspace = createWorkspace()
