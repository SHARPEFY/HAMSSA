// Weekly / monthly review — a summary computed ON THE DEVICE from the same records as the tracker.
// Every number comes from a record the user made; nothing is estimated. Insights are simple, explainable rules.
import { completionRate, firesOn, latestEvents, sumStats, trackerStats } from './agenda'
import type { Row } from './tables'

const FARD = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']
const HEAVY = new Set(['anxious', 'sad', 'overwhelmed', 'lonely', 'angry', 'confused'])
const LIGHT = new Set(['calm', 'happy', 'grateful', 'hopeful', 'loved', 'proud', 'motivated', 'peaceful'])

export interface ReviewData { items: Row[]; events: Row[]; moods: Row[]; journal: Row[]; progress: Row[]; prayers: Row[]; dhikr: Row[]; duas: Row[] }

export interface Review {
  days: number                       // days counted (only days up to today)
  tasks: { done: number; rate: number | null; postponed: number }
  habits: { rate: number | null; best?: { title: string; icon?: string; done: number; planned: number }; hardest?: { title: string; icon?: string; done: number; planned: number } }
  prayers: { done: number; possible: number }
  fasts: number
  quran: { ayat: number; days: number }
  dhikr: number
  gratitude: { count: number; highlights: string[] }
  moods: { logged: number; top: { k: string; n: number }[]; light: number; heavy: number; energy: number | null }
  duas: { added: number; answered: string[] }
  bestDay: string | null
}

const live = (r: Row) => !r.deleted_at
const inDays = (set: Set<string>) => (d?: string | null) => !!d && set.has(d.slice(0, 10))

export function periodReview(allDays: string[], today: string, d: ReviewData): Review {
  const days = allDays.filter(x => x <= today)
  const set = new Set(days), has = inDays(set)
  const all = sumStats(trackerStats(days, d.items, d.events))
  const habitsOnly = sumStats(trackerStats(days, d.items, d.events, i => !!i.recurrence))

  // per-habit: done vs planned (latest event per occurrence)
  const latest = latestEvents(d.events.filter(live))
  const perHabit = d.items.filter(i => live(i) && i.recurrence).map(h => {
    const planned = days.filter(x => firesOn(h.recurrence, h.original_date || h.current_date_, x)).length
    const done = days.filter(x => latest.get(`${h.id}|${x}`)?.event === 'done').length
    return { title: h.title as string, icon: h.icon as string | undefined, done, planned }
  }).filter(h => h.planned >= 2)
  const byRate = [...perHabit].sort((a, b) => b.done / b.planned - a.done / a.planned || b.planned - a.planned)
  const best = byRate[0] && byRate[0].done > 0 ? byRate[0] : undefined
  const last = byRate[byRate.length - 1]
  const hardest = last && last !== best && last.done / last.planned < 0.5 ? last : undefined

  const pr = d.prayers.filter(p => live(p) && has(p.log_date))
  const prayersDone = pr.filter(p => FARD.includes(p.prayer_key) && p.status === 'done').length
  const excused = pr.filter(p => FARD.includes(p.prayer_key) && p.status === 'excused').length
  const fasts = pr.filter(p => p.prayer_key === 'fast' && p.status === 'done').length

  const prog = d.progress.filter(p => live(p) && has(p.log_date))
  const ayat = prog.reduce((s, p) => s + Math.max(0, (p.to_index ?? 0) - (p.from_index ?? 0)), 0)
  const dhikr = d.dhikr.filter(c => live(c) && has(c.log_date)).reduce((s, c) => s + (Number(c.count) || 0), 0)

  const grat = d.journal.filter(j => live(j) && j.kind === 'gratitude' && (j.body || '').trim() && has(j.day || j.entry_at))
  const highlights = grat.flatMap(g => String(g.body).split('\n').map(s => s.trim()).filter(Boolean)).slice(0, 3).map(s => s.slice(0, 90))

  const md = d.moods.filter(m => live(m) && has(m.log_date))
  const count: Record<string, number> = {}
  let light = 0, heavy = 0
  for (const m of md) {
    const f: string[] = m.feelings || []
    for (const k of f) count[k] = (count[k] || 0) + 1
    if (f.some(k => HEAVY.has(k))) heavy++
    else if (f.some(k => LIGHT.has(k))) light++
  }
  const top = Object.entries(count).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => ({ k, n }))
  const en = md.map(m => Number(m.energy)).filter(n => n > 0)

  const duasAdded = d.duas.filter(x => live(x) && has(x.added_on || x.created_at || x.created_at_local)).length
  const answered = d.duas.filter(x => live(x) && has(x.answered_at)).map(x => String(x.text_ar).slice(0, 80))

  // best day: most "done" records + fard prayers done
  const score = (x: string) => d.events.filter(e => live(e) && e.at_date === x && e.event === 'done').length + pr.filter(p => p.log_date === x && FARD.includes(p.prayer_key) && p.status === 'done').length
  let bestDay: string | null = null, bestScore = 0
  for (const x of days) { const s = score(x); if (s > bestScore) { bestScore = s; bestDay = x } }

  return {
    days: days.length,
    tasks: { done: all.done, rate: completionRate(all), postponed: all.postponed },
    habits: { rate: completionRate(habitsOnly), best, hardest },
    prayers: { done: prayersDone, possible: Math.max(0, days.length * 5 - excused) },
    fasts,
    quran: { ayat, days: new Set(prog.map(p => p.log_date)).size },
    dhikr,
    gratitude: { count: grat.length, highlights },
    moods: { logged: md.length, top, light, heavy, energy: en.length ? Math.round((en.reduce((a, b) => a + b, 0) / en.length) * 10) / 10 : null },
    duas: { added: duasAdded, answered },
    bestDay: bestScore > 0 ? bestDay : null,
  }
}

/** Is there anything at all to show? */
export const isEmptyReview = (r: Review) => !(r.tasks.done || r.prayers.done || r.quran.ayat || r.dhikr || r.gratitude.count || r.moods.logged || r.fasts || r.duas.answered.length)

/** Gentle, rule-based suggestions (keys + vars) for the next period. */
export function reviewInsights(r: Review): { k: string; v?: Record<string, any> }[] {
  const out: { k: string; v?: Record<string, any> }[] = []
  if (r.habits.best) out.push({ k: 'ins_best_habit', v: { h: r.habits.best.title } })
  if (r.habits.hardest) out.push({ k: 'ins_hard_habit', v: { h: r.habits.hardest.title } })
  if (r.tasks.postponed >= 5) out.push({ k: 'ins_postponed', v: { n: r.tasks.postponed } })
  if (r.moods.heavy >= 3 && r.moods.heavy > r.moods.light) out.push({ k: 'ins_heavy' })
  if (r.moods.energy !== null && r.moods.energy <= 2.5) out.push({ k: 'ins_low_energy' })
  if (r.quran.days > 0 && r.quran.days < Math.ceil(r.days / 2)) out.push({ k: 'ins_quran_small' })
  if (r.gratitude.count === 0) out.push({ k: 'ins_gratitude' })
  return out.slice(0, 3)
}
