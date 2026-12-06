// Tasbeeh counter rules (pure).
//  - "done" closes the counter. With a target, done means the target is completed.
//  - reaching the target auto-closes.
//  - no increments after close; reopening is an explicit action.
//  - an open-ended dhikr gets NO assumed count when pressing done.
export interface Counter { count: number; target?: number | null; closed: boolean }

export function increment(c: Counter, by = 1): Counter {
  if (c.closed) return c
  const count = c.count + by
  if (c.target && count >= c.target) return { ...c, count: c.target, closed: true }
  return { ...c, count }
}
export function markDone(c: Counter): Counter {
  if (c.closed) return c
  return { ...c, count: c.target ? c.target : c.count, closed: true }
}
export function reopen(c: Counter): Counter { return { ...c, closed: false } }
export function setCount(c: Counter, n: number): Counter {
  if (c.closed) return c
  const count = Math.max(0, Math.floor(n))
  if (c.target && count >= c.target) return { ...c, count: c.target, closed: true }
  return { ...c, count }
}
