import type { Item } from '../core/types'

export type Condition = {
  minWater: number
  maxWater: number
  maxIntensity: number
  dries: number
  color: string
  weight: number
}
export type CareItem = { item: Item; condition: Condition }
export type Batch = { members: CareItem[]; condition: Condition }

const tolerance = 0.000001

export function compatibility(a: Condition, b: Condition, capacity: number): Condition | undefined {
  const minWater = Math.max(a.minWater, b.minWater)
  const maxWater = Math.min(a.maxWater, b.maxWater)
  const weight = a.weight + b.weight
  const dries = a.dries & b.dries
  if (minWater > maxWater || weight > capacity + tolerance || !dries || a.color !== b.color || a.color === '易掉色单洗') return
  return { minWater, maxWater, weight, dries, color: a.color, maxIntensity: Math.min(a.maxIntensity, b.maxIntensity) }
}

export function formBatches(clothes: CareItem[], capacity: number): Batch[] {
  if (clothes.length > 12) {
    const groups: Batch[] = []
    for (const cloth of [...clothes].sort((a, b) => b.condition.weight - a.condition.weight)) {
      const placements = groups.map(group => ({ group, condition: compatibility(group.condition, cloth.condition, capacity) }))
      const best = placements
        .filter((placement): placement is { group: Batch; condition: Condition } => Boolean(placement.condition))
        .sort((a, b) => b.condition.weight - a.condition.weight)[0]
      if (best) {
        best.group.members.push(cloth)
        best.group.condition = best.condition
      } else {
        groups.push({ members: [cloth], condition: cloth.condition })
      }
    }
    return groups
  }

  const ceiling = 1 << clothes.length
  const candidates = new Map<number, Condition>()
  for (let subset = 1; subset < ceiling; subset += 1) {
    const bit = subset & -subset
    const cloth = clothes[31 - Math.clz32(bit)]
    const previous = subset ^ bit
    const base = candidates.get(previous)
    if (!previous) candidates.set(subset, cloth.condition)
    else if (base) {
      const combined = compatibility(base, cloth.condition, capacity)
      if (combined) candidates.set(subset, combined)
    }
  }

  const choice = new Int32Array(ceiling)
  const cost = new Float64Array(ceiling).fill(Infinity)
  cost[0] = 0
  for (let subset = 1; subset < ceiling; subset += 1) {
    const required = subset & -subset
    for (let group = subset; group; group = (group - 1) & subset) {
      if (!(group & required) || !candidates.has(group)) continue
      const count = 1 + cost[subset ^ group]
      if (count >= cost[subset]) continue
      cost[subset] = count
      choice[subset] = group
    }
  }

  const groups: Batch[] = []
  for (let remaining = ceiling - 1; remaining;) {
    const current = choice[remaining]
    const condition = candidates.get(current)!
    groups.push({ members: clothes.filter((_, index) => Boolean(current & (1 << index))), condition })
    remaining ^= current
  }
  return groups
}
