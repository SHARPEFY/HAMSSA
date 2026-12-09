import { describe, it, expect } from 'vitest'
import { projectHealth } from '../src/lib/learn'

describe('project health', () => {
  const p = { id: 'p', status: 'active', start: '2026-12-01', deadline: '2026-12-31' }
  const tasks = (done: number, total: number) => Array.from({ length: total }, (_, i) => ({ id: String(i), status: i < done ? 'done' : 'open' }))
  it('on track when progress keeps up with time', () => { expect(projectHealth(p, tasks(5, 10), '2026-12-16').h).toBe('on_track') })
  it('at risk when far behind the time elapsed', () => { const r = projectHealth(p, tasks(1, 10), '2026-12-20'); expect(r.h).toBe('at_risk'); expect(r.expected).toBeCloseTo(19 / 30) })
  it('late after the deadline, no_plan without tasks, done stays done', () => {
    expect(projectHealth(p, tasks(9, 10), '2027-01-02').h).toBe('late')
    expect(projectHealth(p, [], '2026-12-05').h).toBe('no_plan')
    expect(projectHealth({ ...p, status: 'done' }, tasks(2, 10), '2027-02-01').h).toBe('done')
  })
  it('idle when nothing happened for 2 weeks', () => { expect(projectHealth({ id: 'q', status: 'active', start: '2026-11-01' }, tasks(1, 3), '2026-12-30', '2026-12-01').h).toBe('idle') })
})
import { it as it4, expect as expect4 } from 'vitest'
it4('a project created today is never idle', () => { expect4(projectHealth({ id: 'n', status: 'active', start: '2026-12-09' }, [], '2026-12-09', '2026-01-01').h).toBe('on_track') })
