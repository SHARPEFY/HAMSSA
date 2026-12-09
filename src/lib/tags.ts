// The web: @person · #project/dream/topic · ~habit · amounts — written anywhere, linked everywhere. Pure → testable.
import type { Row } from './tables'

export type Sym = '@' | '#' | '~'
export interface Tag { sym: Sym; name: string }
const TOKEN = /([@#~])([\p{L}\p{N}_]+)/gu
const CUR = '(€|EUR|eur|DA|DZD|دج|د\\.ج|\\$|USD|£|MAD|درهم|TND)'
const AMOUNT = new RegExp(`(?:(\\d+(?:[.,]\\d+)?)\\s?${CUR})|(?:${CUR}\\s?(\\d+(?:[.,]\\d+)?))`, 'u')

export const norm = (s: string) => String(s || '').trim().toLowerCase().replace(/\s+/g, '_').replace(/[ًٌٍَُِّْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة\b/g, 'ه').replace(/ى\b/g, 'ي')
export const tagKey = (t: Tag) => t.sym + norm(t.name)
/** The name as it should be written after the symbol (spaces → underscores). */
export const asToken = (name: string) => String(name || '').trim().replace(/\s+/g, '_')

export function parseTags(text: string): Tag[] {
  const out: Tag[] = []; const seen = new Set<string>()
  for (const m of String(text || '').matchAll(TOKEN)) { const t = { sym: m[1] as Sym, name: m[2] }; const k = tagKey(t); if (!seen.has(k)) { seen.add(k); out.push(t) } }
  return out
}
export function parseAmount(text: string): { value: number; currency: string } | null {
  const m = String(text || '').match(AMOUNT); if (!m) return null
  const raw = m[1] ?? m[4]; const cur = m[2] ?? m[3]
  const currency = /€|eur/i.test(cur) ? 'EUR' : /DA|DZD|دج|د\.ج/.test(cur) ? 'DZD' : /\$|USD/.test(cur) ? 'USD' : cur === '£' ? 'GBP' : /MAD|درهم/.test(cur) ? 'MAD' : 'TND'
  return { value: Number(String(raw).replace(',', '.')), currency }
}
/** The token being typed at the end of a text (for suggestions). */
export function typingToken(text: string): { sym: Sym; q: string; start: number } | null {
  const m = String(text || '').match(/(^|\s)([@#~])([\p{L}\p{N}_]*)$/u); if (!m) return null
  return { sym: m[2] as Sym, q: m[3], start: text.length - m[3].length - 1 }
}
export const textOf = (r: Row) => [r.title, r.notes, r.body, r.note, r.text, r.description, r.reason, r.goal].filter(Boolean).join(' ')

export interface Entity { sym: Sym; key: string; name: string; icon: string; kind: string; id?: string; domain?: string; sub?: string }
/** Everything that can be named: people, projects, learning, dreams, spaces, habits — plus free tags already used. */
export function entities(d: { people: Row[]; items: Row[]; paths: Row[] }): Entity[] {
  const out: Entity[] = []
  for (const p of d.people) if (!p.deleted_at && p.name) out.push({ sym: '@', key: '@' + norm(p.name), name: p.name, icon: p.icon || '👤', kind: 'person', id: p.id, domain: p.relation === 'son' || p.relation === 'daughter' ? 'kids' : 'family' })
  for (const r of d.items) if (!r.deleted_at && r.title) {
    if (r.kind === 'note' && r.rec === 'project') out.push({ sym: '#', key: '#' + norm(r.title), name: r.title, icon: r.icon || '🎯', kind: 'project', id: r.id, domain: 'work', sub: 'projects' })
    else if (r.kind === 'note' && r.rec === 'subject') out.push({ sym: '#', key: '#' + norm(r.title), name: r.title, icon: r.icon || '🎓', kind: 'learning', id: r.id, domain: 'learning', sub: 'study' })
    else if (r.kind === 'note' && r.rec === 'space') out.push({ sym: '#', key: '#' + norm(r.title), name: r.title, icon: r.icon || '🏢', kind: 'space', id: r.id, domain: 'work' })
    else if (r.kind === 'habit' || (r.recurrence && r.kind !== 'note' && r.kind !== 'appointment')) out.push({ sym: '~', key: '~' + norm(r.title), name: r.title, icon: r.icon || '🔁', kind: 'habit', id: r.id, domain: r.domain })
  }
  for (const p of d.paths) if (!p.deleted_at && p.title) out.push({ sym: '#', key: '#' + norm(p.title), name: p.title, icon: p.icon || '💭', kind: 'dream', id: p.id, domain: 'paths' })
  const uniq = new Map<string, Entity>(); for (const e of out) if (!uniq.has(e.key)) uniq.set(e.key, e)
  return [...uniq.values()]
}
export function suggest(all: Entity[], sym: Sym, q: string, n = 6): Entity[] {
  const nq = norm(q)
  return all.filter(e => e.sym === sym && (!nq || norm(e.name).includes(nq))).sort((a, b) => Number(norm(b.name).startsWith(nq)) - Number(norm(a.name).startsWith(nq))).slice(0, n)
}

export interface Hit { table: string; row: Row; date: string | null; why: 'tag' | 'link' }
const dateOf = (r: Row) => (r.current_date_ || r.log_date || r.tx_date || r.at_date || r.captured_on || String(r.entry_at || r.done_at || r.created_at_local || '').slice(0, 10) || null) as string | null

/** Everything connected to one name: records that mention it, and records linked to it by id (person_id, parent_id, project_id…). */
export function hitsFor(key: string, entity: Entity | undefined, tables: Record<string, Row[]>): Hit[] {
  const out: Hit[] = []
  for (const [table, rows] of Object.entries(tables)) for (const r of rows) {
    if (r.deleted_at) continue
    if (entity?.id && r.id === entity.id) continue
    const tagged = parseTags(textOf(r)).some(t => tagKey(t) === key)
    const linked = !!entity?.id && [r.person_id, r.parent_id, r.project_id, r.track_id, r.path_id, r.space_id, r.item_id, r.doctor_id].includes(entity.id)
    if (tagged || linked) out.push({ table, row: r, date: dateOf(r), why: tagged ? 'tag' : 'link' })
  }
  return out.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))
}
/** The spider web: which other names appear together with this one (strength = how often). */
export function neighbours(key: string, hits: Hit[], n = 10): { key: string; tag: Tag; count: number }[] {
  const c = new Map<string, { tag: Tag; count: number }>()
  for (const h of hits) for (const t of parseTags(textOf(h.row))) { const k = tagKey(t); if (k === key) continue; const x = c.get(k) || { tag: t, count: 0 }; x.count++; c.set(k, x) }
  return [...c.entries()].map(([key, v]) => ({ key, ...v })).sort((a, b) => b.count - a.count).slice(0, n)
}
