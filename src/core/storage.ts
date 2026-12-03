import { normalizeSlots } from '../domain/slots'
import { meta } from './workspace'
import type { State } from './types'

const key = meta.slug + ':workspace:v2'

export function readState(): State | undefined {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (!data || !Array.isArray(data.items) || !Array.isArray(data.runs) || !Array.isArray(data.orders)) return
    if (!['operator', 'reviewer', 'reader'].includes(data.role)) return
    return { ...data, slots: normalizeSlots(data.slots) }
  } catch {
    return undefined
  }
}

export function writeState(state: State) {
  try {
    localStorage.setItem(key, JSON.stringify(state))
    return ''
  } catch {
    return '浏览器无法保存本次更改，请释放存储空间后重试，或先导出交接凭证。'
  }
}

/** 另一个标签页写入同站点存储时通知本页刷新，保证两页看到同一份分批单。 */
export function subscribeExternal(listener: () => void) {
  window.addEventListener('storage', event => {
    if (event.key === key) listener()
  })
}
