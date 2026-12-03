import type { ShiftSlots, SlotKind } from '../core/types'

export const air = 1
export const flat = 2
export const tumble = 4

export const slotKinds: SlotKind[] = ['air', 'flat', 'tumble']
export const slotNames: Record<SlotKind, string> = { air: '悬挂晾位', flat: '平摊晾位', tumble: '低温滚筒位' }
export const slotMask: Record<SlotKind, number> = { air, flat, tumble }

export function emptySlots(): ShiftSlots {
  return { air: 0, flat: 0, tumble: 0 }
}

export function normalizeSlots(value: unknown): ShiftSlots {
  const source = (value ?? {}) as Partial<Record<SlotKind, unknown>>
  const slots = emptySlots()
  for (const kind of slotKinds) {
    const count = Number(source[kind])
    slots[kind] = Number.isFinite(count) ? Math.max(0, Math.min(99, Math.floor(count))) : 0
  }
  return slots
}

export function usedSlots(orders: { status: string; slots: ShiftSlots }[]): ShiftSlots {
  const used = emptySlots()
  for (const order of orders) {
    if (order.status !== 'active') continue
    for (const kind of slotKinds) used[kind] += order.slots[kind] || 0
  }
  return used
}

export function remainingSlots(registered: ShiftSlots, orders: { status: string; slots: ShiftSlots }[]): ShiftSlots {
  const used = usedSlots(orders)
  const remaining = emptySlots()
  for (const kind of slotKinds) remaining[kind] = Math.max(0, (registered[kind] || 0) - used[kind])
  return remaining
}

export function countSlots(slots: (SlotKind | undefined)[]): ShiftSlots {
  const counted = emptySlots()
  for (const slot of slots) if (slot) counted[slot] += 1
  return counted
}

const preference: SlotKind[] = ['air', 'flat', 'tumble']

function allowedKinds(dries: number): SlotKind[] {
  return preference.filter(kind => Boolean(dries & slotMask[kind]))
}

/** 保留原分组，仅按当前空位为每批指派一种干燥位；空位不足时返回 undefined。 */
export function assignSlots(driesList: number[], remaining: ShiftSlots): SlotKind[] | undefined {
  const left = { ...remaining }
  const placed: (SlotKind | undefined)[] = new Array(driesList.length)
  const order = driesList.map((_, index) => index).sort((a, b) => allowedKinds(driesList[a]).length - allowedKinds(driesList[b]).length)
  function search(position: number): boolean {
    if (position >= order.length) return true
    const batch = order[position]
    for (const kind of allowedKinds(driesList[batch])) {
      if (left[kind] <= 0) continue
      left[kind] -= 1
      placed[batch] = kind
      if (search(position + 1)) return true
      left[kind] += 1
      placed[batch] = undefined
    }
    return false
  }
  return search(0) ? placed as SlotKind[] : undefined
}

/** 试算展示用：尽力把每批放进偏好空位，放不下的批返回 undefined。 */
export function planSlots(driesList: number[], remaining: ShiftSlots): (SlotKind | undefined)[] {
  const exact = assignSlots(driesList, remaining)
  if (exact) return exact
  const left = { ...remaining }
  return driesList.map(dries => {
    const kind = allowedKinds(dries).find(candidate => left[candidate] > 0)
    if (kind) left[kind] -= 1
    return kind
  })
}

export function slotSummary(slots: ShiftSlots): string {
  return slotKinds.map(kind => slotNames[kind].slice(0, 2) + ' ' + slots[kind]).join(' · ')
}
