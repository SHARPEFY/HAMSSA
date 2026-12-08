// Journal intelligence — pure functions, run on the device over decrypted entries. Nothing leaves the phone.
import { addDays, diffDays } from './dates'
import { firesOn, latestEvents } from './agenda'
import { toHijri } from './hijri'
import type { Row } from './tables'

export const TEMPLATES = ['free', 'intention', 'muhasaba', 'unsent', 'capsule', 'dream'] as const
export type Template = typeof TEMPLATES[number]

const HEAVY = new Set(['anxious', 'sad', 'overwhelmed', 'lonely', 'angry', 'confused', 'tired'])
const LIGHT = new Set(['calm', 'happy', 'grateful', 'hopeful', 'loved', 'proud', 'motivated', 'peaceful'])
export const entryDay = (e: Row) => String(e.day || e.entry_at || '').slice(0, 10)

/** #topics written inside the text (any script), lower-cased, unique. */
export function extractTags(body: string): string[] {
  const out = new Set<string>()
  for (const m of String(body || '').matchAll(/#([\p{L}\p{N}_]{2,40})/gu)) out.add(m[1].toLowerCase())
  return [...out]
}
/** People mentioned as @Name (names come from the Family list; longest names first so "Umm Ali" beats "Umm"). */
export function extractMentions(body: string, people: Row[]): string[] {
  const text = String(body || '')
  const ids: string[] = []
  for (const p of [...people].filter(p => p.name && !p.deleted_at).sort((a, b) => b.name.length - a.name.length)) {
    if (text.includes('@' + p.name)) ids.push(p.id)
  }
  return ids
}

/** Snapshot of the day an entry belongs to — so that reading it years later shows the day as it was. */
export function daySnapshot(day: string, d: { moods: Row[]; prayers: Row[]; events: Row[]; cycle?: Row[]; health?: Row[]; hijriOffset?: number }) {
  const live = (r: Row) => !r.deleted_at
  const m = d.moods.find(x => live(x) && x.log_date === day)
  const fard = d.prayers.filter(p => live(p) && p.log_date === day && ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].includes(p.prayer_key) && p.status === 'done').length
  const fast = d.prayers.some(p => live(p) && p.log_date === day && p.prayer_key === 'fast' && p.status === 'done')
  const done = d.events.filter(e => live(e) && e.at_date === day && e.event === 'done').length
  const cyc = d.cycle?.find(c => live(c) && c.log_date === day && c.flow === 'period')
  const sleep = d.health?.find(h => live(h) && h.log_date === day && h.kind === 'sleep')?.value
  const h = toHijri(day, d.hijriOffset || 0)
  return { feelings: (m?.feelings || []).slice(0, 3), energy: m?.energy ?? null, prayers: fard, fast, done, period: !!cyc, sleep: sleep ?? null, hijri: h ? { y: h.y, m: h.m, d: h.d } : null }
}

/** −1 heavy, 0 mixed/unknown, +1 light — from the entry's own tone first, else the day's mood. */
export function valence(e: Row, moodsByDay: Map<string, Row>): number | null {
  if (typeof e.tone === 'number') return e.tone
  const f: string[] = e.snapshot?.feelings?.length ? e.snapshot.feelings : (moodsByDay.get(entryDay(e))?.feelings || [])
  if (!f.length) return null
  if (f.some(k => HEAVY.has(k))) return -1
  if (f.some(k => LIGHT.has(k))) return 1
  return 0
}

/** "On this day": same Gregorian day in past years, and same Hijri day in past Hijri years. */
export function onThisDay(entries: Row[], today: string, hijriOffset = 0) {
  const md = today.slice(5), th = toHijri(today, hijriOffset)
  const greg: Row[] = [], hijri: Row[] = []
  for (const e of entries) {
    const d = entryDay(e); if (!d || d >= today || isSealed(e, today)) continue
    if (d.slice(5) === md && d.slice(0, 4) !== today.slice(0, 4)) greg.push(e)
    const h = toHijri(d, hijriOffset)
    if (th && h && h.m === th.m && h.d === th.d && h.y !== th.y) hijri.push(e)
  }
  const sort = (a: Row, b: Row) => entryDay(b).localeCompare(entryDay(a))
  return { greg: greg.sort(sort), hijri: hijri.sort(sort).filter(e => !greg.includes(e)) }
}

export const isSealed = (e: Row, today: string) => e.template === 'capsule' && !!e.unlock_on && today < e.unlock_on

/** Threads: every person and #topic with the entries that mention them, newest first. */
export function threads(entries: Row[], people: Row[]) {
  const byTag = new Map<string, Row[]>(), byPerson = new Map<string, Row[]>()
  for (const e of entries) {
    for (const tg of new Set([...(e.tags || []), ...extractTags(e.body)].map((x: string) => x.toLowerCase()))) (byTag.get(tg) || byTag.set(tg, []).get(tg)!).push(e)
    for (const id of new Set([...(e.mentions || []), ...extractMentions(e.body, people)])) (byPerson.get(id) || byPerson.set(id, []).get(id)!).push(e)
  }
  return { byTag, byPerson }
}

export interface MirrorLine { kind: 'tag' | 'person' | 'habit'; key: string; n: number; delta: number; dir: 'lighter' | 'heavier' }
/**
 * Mirror: gentle observations from her own data — topics/people she writes about on lighter vs heavier days,
 * and habits whose done-days tend to feel lighter. Correlation only (shown as such), min. sample sizes.
 */
export function mirror(entries: Row[], people: Row[], moods: Row[], items: Row[], events: Row[], today: string): MirrorLine[] {
  const moodsByDay = new Map(moods.filter(m => !m.deleted_at).map(m => [m.log_date, m]))
  const scored = entries.map(e => ({ e, v: valence(e, moodsByDay) })).filter(x => x.v !== null) as { e: Row; v: number }[]
  const out: MirrorLine[] = []
  if (scored.length >= 6) {
    const avg = scored.reduce((s, x) => s + x.v, 0) / scored.length
    const { byTag, byPerson } = threads(scored.map(x => x.e), people)
    const vOf = new Map(scored.map(x => [x.e, x.v]))
    const consider = (kind: 'tag' | 'person', key: string, list: Row[]) => {
      const vs = list.map(e => vOf.get(e)!).filter(v => v !== undefined)
      if (vs.length < 3) return
      const delta = vs.reduce((a, b) => a + b, 0) / vs.length - avg
      if (Math.abs(delta) >= 0.35) out.push({ kind, key, n: vs.length, delta, dir: delta > 0 ? 'lighter' : 'heavier' })
    }
    byTag.forEach((l, k) => consider('tag', k, l)); byPerson.forEach((l, k) => consider('person', k, l))
  }
  // habits × mood of the day (last 60 days)
  const latest = latestEvents(events)
  const dayV = (d: string) => { const f: string[] = moodsByDay.get(d)?.feelings || []; return !f.length ? null : f.some(k => HEAVY.has(k)) ? -1 : f.some(k => LIGHT.has(k)) ? 1 : 0 }
  for (const h of items.filter(i => !i.deleted_at && i.recurrence)) {
    const on: number[] = [], off: number[] = []
    for (let i = 1; i <= 60; i++) {
      const d = addDays(today, -i); if (!firesOn(h.recurrence, h.original_date || h.current_date_, d)) continue
      const v = dayV(d); if (v === null) continue
      ;(latest.get(`${h.id}|${d}`)?.event === 'done' ? on : off).push(v)
    }
    if (on.length >= 5 && off.length >= 5) {
      const delta = on.reduce((a, b) => a + b, 0) / on.length - off.reduce((a, b) => a + b, 0) / off.length
      if (Math.abs(delta) >= 0.4) out.push({ kind: 'habit', key: h.id, n: on.length + off.length, delta, dir: delta > 0 ? 'lighter' : 'heavier' })
    }
  }
  return out.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta)).slice(0, 6)
}

/** Writing streak in days (ending today or yesterday) — shown softly, never as pressure. */
export function writingDays(entries: Row[], today: string) {
  const set = new Set(entries.map(entryDay))
  let n = 0, d = set.has(today) ? today : addDays(today, -1)
  while (set.has(d)) { n++; d = addDays(d, -1) }
  return { streak: n, total: set.size, since: entries.length ? diffDays([...set].sort()[0], today) : 0 }
}
