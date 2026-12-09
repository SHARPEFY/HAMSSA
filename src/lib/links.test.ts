import { describe, expect, it } from 'vitest'
import { lifeLinks, type LinkInput } from './links'
const base: LinkInput = { today: '2026-12-09', isFriday: false, excused: false, periodInDays: null, kidsWithMe: [], kidsAway: [], appointments: [], datesSoon: [], overdueContacts: [], lowStock: 0, homework: 0, workDeadlines: [], exams: [], learnToday: [], billsSoon: [] }
describe('lifeLinks', () => {
  it('calm day → nothing', () => expect(lifeLinks(base)).toEqual([]))
  it('excused replaces the period warning and Kahf', () => {
    const ids = lifeLinks({ ...base, excused: true, periodInDays: 1, isFriday: true }).map(l => l.id)
    expect(ids).toContain('excused'); expect(ids).not.toContain('period'); expect(ids).not.toContain('kahf')
  })
  it('appointment with kids at home → childcare link; kids away → no childcare', () => {
    const appt = [{ title: 'Dr', inDays: 0, bringLeft: 2 }]
    expect(lifeLinks({ ...base, appointments: appt, kidsWithMe: ['Maryam'] }).map(l => l.id)).toEqual(expect.arrayContaining(['appt-Dr', 'bring-Dr', 'kidcare-Dr']))
    expect(lifeLinks({ ...base, appointments: appt, kidsAway: ['Maryam'] }).map(l => l.id)).not.toContain('kidcare-Dr')
  })
  it('homework only when the kids are with her', () => {
    expect(lifeLinks({ ...base, homework: 2, kidsAway: ['A'] }).map(l => l.id)).not.toContain('homework')
    expect(lifeLinks({ ...base, homework: 2, kidsWithMe: ['A'] }).map(l => l.id)).toContain('homework')
  })
  it('two heavy things → the "three things only" rule comes first', () => {
    const l = lifeLinks({ ...base, exams: [{ title: 'Math', inDays: 1 }], workDeadlines: [{ title: 'Site', inDays: 1 }] })
    expect(l[0].id).toBe('heavy')
  })
  it('far dates are ignored', () => expect(lifeLinks({ ...base, datesSoon: [{ title: 'B', inDays: 20 }], exams: [{ title: 'X', inDays: 9 }] })).toEqual([]))
})
