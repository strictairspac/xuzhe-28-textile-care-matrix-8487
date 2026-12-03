import type { Field, Scenario } from '../core/types'

export const controls: Field[] = [
  { key: 'load', label: '本班每桶干重上限', type: 'number', unit: 'kg', min: 0.5, max: 20, step: 0.05 },
  { key: 'dryer', label: '本班可用干燥方式', type: 'select', options: ['晾晒与低温烘干', '仅低温滚筒', '仅自然晾晒'] },
  { key: 'machine', label: '本班可用机洗档', type: 'select', options: ['全部档位', '标准与柔和', '仅标准'] },
]

export const scenarios: Scenario[] = [
  { name: '正常轮值', description: '晾杆、平摊架和低温滚筒均可用，每桶不超过 2.50 公斤。', values: { load: 2.5, dryer: '晾晒与低温烘干', machine: '全部档位' } },
  { name: '晾架检修', description: '晾杆和平摊架暂停使用，合批需要取得共同的低温滚筒条件。', values: { load: 2.5, dryer: '仅低温滚筒', machine: '全部档位' } },
  { name: '小桶补班', description: '只用 1.45 公斤小桶和自然晾位，机台没有很柔档。', values: { load: 1.45, dryer: '仅自然晾晒', machine: '标准与柔和' } },
]
