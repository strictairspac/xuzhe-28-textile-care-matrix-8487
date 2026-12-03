type LockManagerLike = { request: <T>(name: string, task: () => T) => Promise<T> }

function lockManager(): LockManagerLike | undefined {
  if (typeof navigator === 'undefined') return undefined
  return (navigator as Navigator & { locks?: LockManagerLike }).locks
}

/**
 * 跨页面互斥：两个标签页同时提交签发/撤单/完工时串行执行，
 * 每次都在锁内重读浏览器存储，保证冲突时“只成一单”。
 */
export async function locked<T>(task: () => T): Promise<T> {
  const manager = lockManager()
  if (!manager) return task()
  return manager.request('xuzhe-28-workspace', task)
}
