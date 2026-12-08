// ⚖️ Balance of days (load vs capacity) + one-tap gentle rebalance + 🗓️ Year view (Hijri seasons + her own year).
import { useMemo, useState } from 'react'
import { occurrencesOn, type Occurrence } from '../lib/agenda'
import { balance, capacityContext, proposeRebalance, type CapacityCtx, type DayBalance, type Move } from '../lib/capacity'
import { addDays, monthDays, weekday } from '../lib/dates'
import { hijriLabel, toHijri } from '../lib/hijri'
import { ramadanInfo } from '../lib/ramadan'
import { Btn, Card, Field, Modal, fmtDate, useApp, useRows } from './core'
import { setStatus } from './items'
import { enabledDomains } from './onboarding'

export function useCapacity(from: string, to: string): CapacityCtx {
  const { profile, today } = useApp()
  const moods = useRows('moods'), cycle = useRows('cycle_days'), prayers = useRows('prayer_logs', r => r.prayer_key === 'fast'), health = useRows('health_logs', r => r.kind === 'sleep')
  const useCycle = enabledDomains(profile).includes('health')
  return useMemo(() => capacityContext({ profile, moods, cycle, prayers, health, from, to, today, useCycle }),
    [from, to, today, profile.daily_capacity_min, profile.hijri_offset, useCycle, moods, cycle, prayers, health])
}

const hrs = (m: number, lang: string) => { const h = m / 60; return (Math.round(h * 2) / 2).toLocaleString(lang === 'ar' ? 'ar' : 'fr') }

export function BalanceBar({ b }: { b: DayBalance }) {
  const { lang, t } = useApp()
  return <div className={`bal bal-${b.level}`} title={b.reasons.map(r => t(r.k, r.v)).join(' · ')}>
    <div className="bal-track"><i style={{ width: `${Math.min(100, Math.round(b.ratio * 100))}%` }} /></div>
    <small dir="auto">{t('bal_hours', { a: hrs(b.load, lang), b: hrs(b.cap, lang) })}</small>
  </div>
}

/** Week card: each day's balance, the reasons, and a gentle rebalance proposal. */
export function WeekBalance({ days, items, events }: { days: string[]; items: any[]; events: any[] }) {
  const { t, lang, today, store, profile, setProfile, toast } = useApp()
  const ctx = useCapacity(days[0], days[days.length - 1])
  const occByDay = useMemo(() => Object.fromEntries(days.map(d => [d, occurrencesOn(d, items, events, today, false)])) as Record<string, Occurrence[]>, [days.join(), items, events, today])
  const [moves, setMoves] = useState<Move[] | null>(null)
  const [pick, setPick] = useState<Set<number>>(new Set())
  const [editCap, setEditCap] = useState(false)
  const bals = days.map(d => ({ d, b: balance(occByDay[d], d, ctx) }))
  const anyOver = bals.some(x => x.d >= today && x.b.level === 'over')
  const propose = () => { const m = proposeRebalance(days, occByDay, ctx, today); setMoves(m); setPick(new Set(m.map((_, i) => i))) }
  const apply = async () => {
    for (const [i, m] of moves!.entries()) if (pick.has(i)) await setStatus(store, m.item, m.item.original_date || m.from, 'postponed', m.from, { to_date: m.to, reason: 'rebalance' })
    toast(t('bal_applied', { n: pick.size })); setMoves(null)
  }
  return <Card title={t('bal_title')} icon="⚖️" action={<Btn kind="ghost" onClick={() => setEditCap(!editCap)} aria-label={t('bal_capacity')}>⚙️</Btn>}>
    {editCap && <Field label={t('bal_capacity')}><input type="number" min={1} max={14} step={0.5} className="num" value={Number(profile.daily_capacity_min || 240) / 60}
      onChange={e => setProfile({ daily_capacity_min: Math.round(Math.max(1, Math.min(14, Number(e.target.value) || 4)) * 60) })} /></Field>}
    <ul className="bal-list">{bals.map(({ d, b }) => <li key={d} className={d === today ? 'today' : ''}>
      <span className="bal-day">{fmtDate(d, lang, { weekday: 'short', day: 'numeric' })}</span>
      <BalanceBar b={b} />
      {b.reasons.length > 0 && <small className="bal-why">{b.reasons.map(r => t(r.k, r.v)).join(' · ')}</small>}
    </li>)}</ul>
    <p className="muted small">{t('bal_explain')}</p>
    {anyOver && <Btn kind="primary" onClick={propose}>✨ {t('bal_rebalance')}</Btn>}
    {moves && <Modal title={'⚖️ ' + t('bal_rebalance')} onClose={() => setMoves(null)}>
      {moves.length ? <>
        <p className="muted small">{t('bal_proposal_hint')}</p>
        <ul className="simple">{moves.map((m, i) => <li key={i}><label className="check"><input type="checkbox" checked={pick.has(i)} onChange={() => { const n = new Set(pick); n.has(i) ? n.delete(i) : n.add(i); setPick(n) }} />
          {m.item.icon} <b>{m.item.title}</b> — {fmtDate(m.from, lang, { weekday: 'long' })} ← {fmtDate(m.to, lang, { weekday: 'long', day: 'numeric' })}</label></li>)}</ul>
        <div className="row end"><Btn onClick={() => setMoves(null)}>{t('cancel')}</Btn><Btn kind="primary" disabled={!pick.size} onClick={apply}>{t('bal_apply', { n: pick.size })}</Btn></div>
      </> : <p>{t('bal_nothing_movable')}</p>}
    </Modal>}
  </Card>
}

// ───────────── Year view ─────────────
const OCCASIONS: { m: number; d: number; k: string }[] = [
  { m: 1, d: 1, k: 'oc_new_year' }, { m: 1, d: 10, k: 'oc_ashura' }, { m: 3, d: 12, k: 'oc_mawlid' }, { m: 9, d: 1, k: 'oc_ramadan' },
  { m: 10, d: 1, k: 'oc_eid_fitr' }, { m: 12, d: 1, k: 'oc_dhul_hijja' }, { m: 12, d: 9, k: 'oc_arafah' }, { m: 12, d: 10, k: 'oc_eid_adha' },
]
export function YearView() {
  const { t, lang, nav, go, today, profile } = useApp()
  const hoff = Number(profile.hijri_offset || 0)
  const year = Number(nav.date.slice(0, 4))
  const events = useRows('item_events', e => e.event === 'done' && (e.at_date || '').startsWith(String(year)))
  const journal = useRows('journal_entries', j => j.kind === 'journal' && (j.entry_at || '').startsWith(String(year)))
  const moods = useRows('moods', m => (m.log_date || '').startsWith(String(year)))
  const done = useMemo(() => { const c: Record<string, number> = {}; for (const e of events) c[e.at_date] = (c[e.at_date] || 0) + 1; return c }, [events])
  const wrote = useMemo(() => new Set(journal.map(j => (j.day || j.entry_at || '').slice(0, 10))), [journal])
  const tone = useMemo(() => { const c: Record<string, string> = {}; for (const m of moods) { const f: string[] = m.feelings || []; c[m.log_date] = f.some(x => HEAVY.has(x)) ? 'heavy' : f.length ? 'light' : '' } return c }, [moods])
  const [layer, setLayer] = useState<'done' | 'mood' | 'journal'>('done')
  const occ = useMemo(() => {
    const out: { date: string; k: string }[] = []
    for (let d = `${year}-01-01`; d <= `${year}-12-31`; d = addDays(d, 1)) { const h = toHijri(d, hoff); if (h) for (const o of OCCASIONS) if (o.m === h.m && o.d === h.d) out.push({ date: d, k: o.k }) }
    return out
  }, [year, hoff])
  const ri = ramadanInfo(`${year}-06-30`, hoff)
  const ramadanSet = new Set(ri?.days || [])
  const cell = (d: string) => {
    if (layer === 'done') { const n = done[d] || 0; return n ? `lv${Math.min(4, Math.ceil(n / 2))}` : '' }
    if (layer === 'mood') return tone[d] ? 'm-' + tone[d] : ''
    return wrote.has(d) ? 'lv3' : ''
  }
  return <div className="period">
    <div className="period-nav">
      <Btn kind="ghost" onClick={() => go({ date: `${year - 1}-06-15` })}>‹</Btn>
      <h2>{year}<br /><small className="hijri">{hijriLabel(toHijri(`${year}-01-01`, hoff), lang)} — {hijriLabel(toHijri(`${year}-12-31`, hoff), lang)}</small></h2>
      <Btn kind="ghost" onClick={() => go({ date: `${year + 1}-06-15` })}>›</Btn>
    </div>
    <div className="chips center">{(['done', 'mood', 'journal'] as const).map(l => <button key={l} className={`chip ${layer === l ? 'on' : ''}`} onClick={() => setLayer(l)}>{t('yl_' + l)}</button>)}</div>
    <div className="year-grid">{Array.from({ length: 12 }, (_, i) => {
      const mk = `${year}-${String(i + 1).padStart(2, '0')}`; const days = monthDays(mk); const lead = (weekday(days[0]) - 6 + 7) % 7
      return <Card key={mk} className="ym" onClick={() => go({ view: 'month', date: mk + '-01' })}>
        <h5>{fmtDate(mk + '-01', lang, { month: 'long' })}</h5>
        <div className="ym-grid">{Array.from({ length: lead }).map((_, j) => <i key={'b' + j} />)}{days.map(d => {
          const oc = occ.some(o => o.date === d)
          return <i key={d} className={`${cell(d)} ${d === today ? 'today' : ''} ${ramadanSet.has(d) ? 'ram' : ''} ${oc ? 'oc' : ''}`} />
        })}</div>
      </Card>
    })}</div>
    <Card title={t('year_occasions')} icon="🌙">
      <ul className="simple">{occ.map(o => <li key={o.date + o.k} className={o.date < today ? 'muted' : ''} onClick={() => go({ view: 'day', date: o.date })}><b>{t(o.k)}</b> — {fmtDate(o.date, lang, { weekday: 'short', day: 'numeric', month: 'long' })}</li>)}</ul>
      <p className="muted small">{t('rm_date_note')}</p>
    </Card>
  </div>
}
const HEAVY = new Set(['anxious', 'sad', 'overwhelmed', 'lonely', 'angry', 'confused', 'tired'])
