// «همزة الوصل»: how the parts of her life connect. Pure functions → testable.
// The app is organised in four circles, from the inside out (an Islamic order of rights):
// my Lord → myself → my family & home → what I give to the world.

/** Four worlds, in a fixed order (inside → out). Each part opens an existing screen (domain [+ sub]). */
export interface WorldPart { k: string; domain: string; sub?: string; icon: string }
export const WORLDS: { k: string; icon: string; parts: WorldPart[] }[] = [
  { k: 'me', icon: '🤍', parts: [
    { k: 'worship', domain: 'worship', icon: '🕌' }, { k: 'health', domain: 'health', icon: '🌿' },
    { k: 'heart', domain: 'hamasat', icon: '💗' }, { k: 'dreams', domain: 'paths', icon: '💭' },
    { k: 'achievements', domain: 'achievements', icon: '🏆' }, { k: 'pauses', domain: 'pauses', icon: '🌫️' }] },
  { k: 'bayti', icon: '🏡', parts: [
    { k: 'kids', domain: 'kids', icon: '🧒' }, { k: 'parents', domain: 'family', sub: 'parents', icon: '👵' },
    { k: 'relatives', domain: 'family', sub: 'relatives', icon: '👨‍👩‍👧' }, { k: 'friends', domain: 'family', sub: 'friends', icon: '🫶' },
    { k: 'house', domain: 'home', icon: '🏠' }] },
  { k: 'projects', icon: '🎯', parts: [
    { k: 'projects', domain: 'work', sub: 'projects', icon: '🎯' }, { k: 'pt_work', domain: 'work', sub: 'projects-work', icon: '💼' },
    { k: 'pt_learning', domain: 'work', sub: 'projects-learning', icon: '🎓' }, { k: 'pt_family', domain: 'work', sub: 'projects-family', icon: '👨‍👩‍👧' },
    { k: 'pt_personal', domain: 'work', sub: 'projects-personal', icon: '👤' }, { k: 'pt_faith', domain: 'work', sub: 'projects-faith', icon: '🕌' }] },
  { k: 'money', icon: '💰', parts: [{ k: 'money', domain: 'budget', icon: '💰' }] },
]
/** Which world a screen belongs to (for the header, the bottom bar and the "back" path). */
export function worldOf(domain?: string): string | null {
  if (!domain) return null
  if (WORLDS.some(w => w.k === domain)) return domain
  for (const w of WORLDS) if (w.parts.some(p => p.domain === domain)) return w.k
  return null
}
/** Kept for the cross-domain links (domains of each world). */
export const CIRCLES = WORLDS.map(w => ({ k: w.k, icon: w.icon, domains: [...new Set(w.parts.map(p => p.domain))] }))

export interface LinkInput {
  today: string
  isFriday: boolean
  excused: boolean
  periodInDays: number | null            // predicted next period (cycle mode only)
  kidsWithMe: string[]; kidsAway: string[]
  appointments: { title: string; inDays: number; time?: string | null; bringLeft: number }[]
  datesSoon: { title: string; person?: string; inDays: number }[]
  overdueContacts: string[]
  lowStock: number
  homework: number
  workDeadlines: { title: string; inDays: number }[]
  exams: { title: string; inDays: number }[]
  learnToday: { title: string; time?: string | null }[]
  billsSoon: { title: string; inDays: number }[]
}

/** One connection = something in one part of life that should change what she does in another. */
export interface LifeLink { id: string; from: string; to: string; icon: string; key: string; vars?: Record<string, string | number>; go: { domain: string; sub?: string }; weight: number }

export function lifeLinks(x: LinkInput): LifeLink[] {
  const out: LifeLink[] = []
  const add = (l: LifeLink) => out.push(l)
  // body ↔ worship ↔ load
  if (x.excused) add({ id: 'excused', from: 'health', to: 'worship', icon: '🌙', key: 'lk_excused', go: { domain: 'worship', sub: 'adhkar' }, weight: 9 })
  else if (x.periodInDays !== null && x.periodInDays >= 0 && x.periodInDays <= 2) add({ id: 'period', from: 'health', to: 'agenda', icon: '🌸', key: 'lk_period_soon', vars: { n: x.periodInDays }, go: { domain: 'health', sub: 'cycle' }, weight: 6 })
  // appointments ↔ kids ↔ what to bring
  for (const a of x.appointments.filter(a => a.inDays <= 1)) {
    add({ id: 'appt-' + a.title, from: 'health', to: 'health', icon: '🩺', key: a.inDays === 0 ? 'lk_appt_today' : 'lk_appt_tomorrow', vars: { t: a.title, time: a.time || '' }, go: { domain: 'health', sub: 'appointments' }, weight: 9 })
    if (a.bringLeft > 0) add({ id: 'bring-' + a.title, from: 'health', to: 'health', icon: '🎒', key: 'lk_bring', vars: { n: a.bringLeft }, go: { domain: 'health', sub: 'appointments' }, weight: 7 })
    if (x.kidsWithMe.length) add({ id: 'kidcare-' + a.title, from: 'health', to: 'kids', icon: '🧒', key: 'lk_appt_kids', vars: { k: x.kidsWithMe.join('، ') }, go: { domain: 'family' }, weight: 7 })
  }
  // kids at home today
  if (x.kidsAway.length && !x.kidsWithMe.length) add({ id: 'kids-away', from: 'family', to: 'agenda', icon: '🕊️', key: 'lk_kids_away', vars: { k: x.kidsAway.join('، ') }, go: { domain: 'kids' }, weight: 3 })
  if (x.homework > 0 && x.kidsWithMe.length) add({ id: 'homework', from: 'kids', to: 'kids', icon: '📒', key: 'lk_homework', vars: { n: x.homework }, go: { domain: 'kids', sub: 'homework' }, weight: 5 })
  // family dates ↔ budget
  for (const d of x.datesSoon.filter(d => d.inDays <= 7)) {
    add({ id: 'date-' + d.title + d.person, from: 'family', to: 'budget', icon: '🎁', key: d.inDays === 0 ? 'lk_date_today' : 'lk_date_soon', vars: { t: d.title, p: d.person || '', n: d.inDays }, go: { domain: 'family' }, weight: d.inDays <= 1 ? 8 : 4 })
  }
  if (x.overdueContacts.length) add({ id: 'silah', from: 'family', to: 'worship', icon: '📞', key: 'lk_silah', vars: { p: x.overdueContacts.slice(0, 2).join('، '), n: x.overdueContacts.length }, go: { domain: 'family' }, weight: x.isFriday ? 6 : 4 })
  // exams / deadlines ↔ home load
  const exam = x.exams.filter(e => e.inDays <= 3).sort((a, b) => a.inDays - b.inDays)[0]
  if (exam) add({ id: 'exam', from: 'learning', to: 'home', icon: '📝', key: 'lk_exam', vars: { t: exam.title, n: exam.inDays }, go: { domain: 'learning' }, weight: 8 })
  const dl = x.workDeadlines.filter(d => d.inDays <= 2).sort((a, b) => a.inDays - b.inDays)[0]
  if (dl) add({ id: 'deadline', from: 'work', to: 'home', icon: '⏳', key: 'lk_deadline', vars: { t: dl.title, n: dl.inDays }, go: { domain: 'work', sub: 'projects' }, weight: 8 })
  for (const l of x.learnToday) add({ id: 'learn-' + l.title, from: 'learning', to: 'agenda', icon: '📚', key: 'lk_learn_today', vars: { t: l.title, time: l.time || '' }, go: { domain: 'learning' }, weight: 4 })
  // home ↔ budget
  if (x.lowStock > 0) add({ id: 'stock', from: 'home', to: 'budget', icon: '🛒', key: 'lk_low_stock', vars: { n: x.lowStock }, go: { domain: 'home', sub: 'pantry' }, weight: 3 })
  for (const b of x.billsSoon.filter(b => b.inDays <= 3)) add({ id: 'bill-' + b.title, from: 'budget', to: 'budget', icon: '💳', key: 'lk_bill', vars: { t: b.title, n: b.inDays }, go: { domain: 'budget' }, weight: b.inDays === 0 ? 8 : 5 })
  if (x.isFriday && !x.excused) add({ id: 'kahf', from: 'worship', to: 'worship', icon: '📖', key: 'lk_kahf', go: { domain: 'worship', sub: 'quran' }, weight: 5 })
  // heavy day → a gentle rule of the method: fewer things, done well
  const heavy = out.filter(l => l.weight >= 8).length
  if (heavy >= 2) add({ id: 'heavy', from: 'agenda', to: 'agenda', icon: '🌿', key: 'lk_heavy', go: { domain: '' }, weight: 10 })
  return out.sort((a, b) => b.weight - a.weight)
}
