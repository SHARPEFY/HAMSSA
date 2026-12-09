// Gathers family/kids data for the push planner (pure inputs; the planner seals everything on the device).
import { lastContactOf, tracksContact, warmth, type YearlyDate } from '../lib/life'
import type { Row } from '../lib/tables'

export interface LifePush { dates: (YearlyDate & { personName?: string })[]; overdue: string[]; homework: Row[] }
export function lifeForPush(store: any, today: string): LifePush {
  const notes: Row[] = store.all('items').filter((i: Row) => i.kind === 'note')
  const people: Row[] = store.all('people')
  const contacts = notes.filter(n => n.rec === 'contact')
  const dates = notes.filter(n => n.rec === 'ydate').map(r => ({ id: r.id, person_id: r.person_id, title: r.title, cal: r.cal || 'g', month: Number(r.month), day: Number(r.day), year: r.year ? Number(r.year) : undefined, personName: people.find(p => p.id === r.person_id)?.name }))
  const overdue = people.filter(p => tracksContact(p) && Number(p.rhythm) > 0 && warmth(lastContactOf(p.id, contacts), Number(p.rhythm), today).overdue > 0).map(p => p.name)
  const homework = store.all('items').filter((i: Row) => i.domain === 'kids' && i.kind === 'task' && i.status !== 'done')
  return { dates, overdue, homework }
}
