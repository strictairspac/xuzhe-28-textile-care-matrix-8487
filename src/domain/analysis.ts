import type { Finding, Item, Parameters, Result } from '../core/types'
import { formBatches, type CareItem } from './batching'

const air = 1
const flat = 2
const tumble = 4
const intensity = ['很柔机洗', '柔和机洗', '标准机洗']
const drying = new Map([['仅悬挂', air], ['仅平摊', flat], ['仅低温滚筒', tumble], ['悬挂或低温滚筒', air | tumble]])
const stationDrying = new Map([['晾晒与低温烘干', air | flat | tumble], ['仅自然晾晒', air | flat], ['仅低温滚筒', tumble]])
const dryName = (dry: number) => dry & air ? '悬挂晾干' : dry & flat ? '平摊晾干' : '低温滚筒'
const kg = (weight: number) => weight.toFixed(2) + ' kg'

export function evaluate(items: Item[], parameters: Parameters): Result {
  const available = stationDrying.get(String(parameters.dryer)) ?? (air | flat | tumble)
  const program = parameters.machine === '仅标准' ? 2 : parameters.machine === '标准与柔和' ? 1 : 0
  const enteredCapacity = Number(parameters.load)
  const capacity = Number.isFinite(enteredCapacity) ? Math.max(0.5, Math.min(20, enteredCapacity)) : 2.5
  const ready: CareItem[] = []
  const hold: Finding[] = []
  for (const item of items) {
    const mode = String(item.values.wash)
    const maxIntensity = intensity.indexOf(mode)
    const weight = Number(item.values.weight)
    const minWater = Number(item.values.minWater)
    const maxWater = Number(item.values.maxWater)
    const dries = (drying.get(String(item.values.dry)) ?? 0) & available
    const color = String(item.values.color)
    const reasons: string[] = []
    if (maxIntensity === -1) reasons.push(mode === '交专业养护' || mode === '仅手洗' ? mode : '补查洗标')
    else if (maxIntensity < program) reasons.push('本班没有足够柔和的机洗档')
    if (!Number.isFinite(minWater) || !Number.isFinite(maxWater) || minWater < 0 || maxWater > 95 || minWater > maxWater) reasons.push('最低水温与洗标上限不相容')
    if (!dries && maxIntensity >= 0) reasons.push('本班无可用干燥方式')
    if (!Number.isFinite(weight) || weight <= 0 || weight > capacity + 0.000001) reasons.push('超出本班净重范围')
    if (!['白浅色', '深色', '易掉色单洗'].includes(color)) reasons.push('补查混洗色阶')
    if (reasons.length) {
      hold.push({ id: item.id, title: item.name, detail: reasons.join('，'), tone: 'warn', value: '转人工' })
    } else {
      ready.push({ item, condition: { minWater, maxWater, maxIntensity, dries, color, weight } })
    }
  }

  const batches = formBatches(ready, capacity)
  const planned: Finding[] = batches.map(({ condition, members }, index) => ({
    id: `bath-${index + 1}`,
    title: `第 ${index + 1} 批 · ${condition.color}`,
    detail: `${members.map(member => member.item.name).join('、')}。用 ${condition.minWater}°C 的${intensity[program]}，洗后${dryName(condition.dries)}。`,
    value: kg(condition.weight),
    tone: 'good',
  }))
  return {
    headline: items.length ? `计划 ${batches.length} 批机洗，${hold.length} 件另行处理` : '登记织物洗标后开始合批',
    summary: ready.length > 12 ? '本次队列较长，按重量从大到小填入兼容批次。逐批按指定洗档和干燥方式交接。' : '本班设备与洗标允许的共同条件已列在各批次。手洗、送养护及场地不足的织物单独登记。',
    metrics: [
      { label: '可机洗织物', value: `${ready.length} / ${items.length} 件`, detail: '同时具备共同水温、洗档及干燥条件' },
      { label: '本班机洗净重', value: kg(ready.reduce((sum, cloth) => sum + cloth.condition.weight, 0)), detail: '仅累计已排批的干重' },
      { label: '每桶重量上限', value: kg(capacity), detail: '本班设备备料口径' },
    ],
    findings: [...planned, ...hold],
    plot: {
      title: '逐批洗涤载重',
      unit: 'kg',
      variant: 'stack',
      marks: batches.map((batch, index) => ({ label: `第 ${index + 1} 批 · ${batch.condition.color}`, value: Number(batch.condition.weight.toFixed(2)), limit: capacity, group: dryName(batch.condition.dries) })),
    },
  }
}
