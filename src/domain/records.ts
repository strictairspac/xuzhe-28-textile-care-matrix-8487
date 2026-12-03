import type { Field, Item } from '../core/types'

export const fields: Field[] = [
  { key: 'wash', label: '洗标允许的最强洗法', type: 'select', options: ['标准机洗', '柔和机洗', '很柔机洗', '仅手洗', '交专业养护', '标签待查'] },
  { key: 'maxWater', label: '洗标水温上限', type: 'number', unit: '°C', min: 0, max: 95, step: 1 },
  { key: 'minWater', label: '本批最低水温', type: 'number', unit: '°C', min: 0, max: 95, step: 1 },
  { key: 'dry', label: '允许干燥方式', type: 'select', options: ['悬挂或低温滚筒', '仅悬挂', '仅平摊', '仅低温滚筒', '待查'] },
  { key: 'color', label: '混洗色阶', type: 'select', options: ['白浅色', '深色', '易掉色单洗'] },
  { key: 'weight', label: '干重', type: 'number', unit: 'kg', min: 0.05, max: 20, step: 0.05 },
]

export const seedRecords: Item[] = [
  { id: 'T10', name: '米白棉桌布', group: '茶会织物', values: { wash: '标准机洗', maxWater: 60, minWater: 40, dry: '悬挂或低温滚筒', color: '白浅色', weight: 1.1 }, note: '茶会用布，本次去污流程要求至少 40°C。' },
  { id: 'T11', name: '燕麦色靠椅罩', group: '茶会织物', values: { wash: '标准机洗', maxWater: 40, minWater: 30, dry: '悬挂或低温滚筒', color: '白浅色', weight: 0.8 }, note: '拆出角垫后称干重，拉链已闭合。' },
  { id: 'T12', name: '月白网眼纱帘', group: '窗边陈设', values: { wash: '很柔机洗', maxWater: 30, minWater: 20, dry: '仅平摊', color: '白浅色', weight: 0.45 }, note: '薄纱变形后留痕，洗标要求铺平干燥。' },
  { id: 'T13', name: '栗褐麻桌条', group: '窗边陈设', values: { wash: '柔和机洗', maxWater: 40, minWater: 30, dry: '仅悬挂', color: '深色', weight: 1.25 }, note: '原织纹未做压平处理，沿长边悬挂。' },
  { id: 'T14', name: '石板灰棉罩', group: '社区小剧场', values: { wash: '标准机洗', maxWater: 40, minWater: 20, dry: '悬挂或低温滚筒', color: '深色', weight: 0.85 }, note: '布面霜白线属于原织纹。' },
  { id: 'T15', name: '靛布点位旗', group: '社区小剧场', values: { wash: '柔和机洗', maxWater: 30, minWater: 20, dry: '仅悬挂', color: '易掉色单洗', weight: 0.6 }, note: '毛巾试擦显色，本批单独一桶。' },
  { id: 'T16', name: '灰石羊毛披巾', group: '共享衣橱', values: { wash: '仅手洗', maxWater: 30, minWater: 20, dry: '仅平摊', color: '深色', weight: 0.55 }, note: '旧护理标签明确要求手洗。' },
  { id: 'T17', name: '薄膜舞台兜布', group: '社区小剧场', values: { wash: '交专业养护', maxWater: 0, minWater: 0, dry: '待查', color: '深色', weight: 0.7 }, note: '面料夹层有涂膜，原签要求联系专做此类材质的养护点。' },
]
