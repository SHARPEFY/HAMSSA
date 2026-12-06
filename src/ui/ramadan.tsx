// 🌙 Ramadan mode: appears by itself from mid-Sha'ban (preparation), through Ramadan, until Eid.
// Linked to the rest of the app: fasting records (qada), Quran progress, adhkar counts, sadaqat, budget, duas, review.
import { useEffect, useMemo, useState } from 'react'
import { nowTimeIn, toMin } from '../lib/dates'
import { qadaBalance } from '../lib/hijri'
import { timesForProfile } from '../lib/prayer'
import { DEEDS, EXCUSED_DEEDS, dayScore, khatmaTarget, moonPath, oddNights, pagesPerPrayer, ramadanInfo, type RamadanInfo } from '../lib/ramadan'
import { AutoText, Btn, Card, Chips, Empty, Field, Ring, fmtDate, fmtMoney, keyId, useApp, useRows } from './core'
import { ReviewSummary } from './review'
import { useExcused } from './worship'

const AYAT = 6236, AYAT_PER_PAGE = 6236 / 604

export function useRamadanInfo(date: string): RamadanInfo | null {
  const { profile } = useApp()
  const off = Number(profile.hijri_offset || 0)
  return useMemo(() => ramadanInfo(date, off), [date, off])
}

function useYearNote(hYear: number) {
  const { store } = useApp()
  const id = keyId('period', 'month', 'R' + hYear)
  const note = useRows('period_notes', r => r.id === id, [id])[0]
  const save = (patch: Record<string, any>) => store.save('period_notes', { period_type: 'month', period_key: 'R' + hYear, ...(note || {}), ...patch, id })
  return { note: note || {}, save }
}

/** Deeds of one day: manual ones in the day note, automatic ones read from the records they belong to. */
function useDeeds(date: string) {
  const { store } = useApp()
  const noteId = keyId('period', 'day', date)
  const note = useRows('period_notes', r => r.id === noteId, [date])[0]
  const fast = useRows('prayer_logs', r => r.id === keyId('prayer', date, 'fast'), [date])[0]
  const quran = useRows('quran_progress', r => r.log_date === date, [date]).length > 0
  const adhkar = useRows('dhikr_counts', r => r.log_date === date && Number(r.count) > 0, [date]).length > 0
  const sadaqaRows = useRows('sadaqat', r => r.log_date === date, [date])
  const manual: Record<string, boolean> = note?.ramadan || {}
  const done: Record<string, boolean> = { ...manual, fast: fast?.status === 'done', quran: quran || !!manual.quran, adhkar: adhkar || !!manual.adhkar, sadaqa: sadaqaRows.length > 0 }
  const toggle = (k: string) => {
    const on = !done[k]
    if (k === 'fast') {
      const id = keyId('prayer', date, 'fast')
      return on ? store.save('prayer_logs', { id, log_date: date, prayer_key: 'fast', status: 'done', fast_type: 'ramadan', deleted_at: null }) : store.remove('prayer_logs', id)
    }
    if (k === 'sadaqa') {
      const id = keyId('sadaqa', 'ramadan', date)
      return on ? store.save('sadaqat', { id, log_date: date, note: '🌙', deleted_at: null }) : sadaqaRows.forEach(r => store.remove('sadaqat', r.id))
    }
    store.save('period_notes', { period_type: 'day', period_key: date, ...(note || {}), ramadan: { ...manual, [k]: on }, id: noteId })
  }
  return { done, toggle }
}

// ───────────── live countdown (iftar / suhoor) ─────────────
function useNow(ms = 1000) { const [n, setN] = useState(() => new Date()); useEffect(() => { const h = setInterval(() => setN(new Date()), ms); return () => clearInterval(h) }, [ms]); return n }
const clock = (sec: number) => { const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60; return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` }

export function FastClock({ date, live }: { date: string; live: boolean }) {
  const { t, profile } = useApp()
  const now = useNow()
  const pt = timesForProfile(profile, date)
  if (!pt) return <p className="info-box small">📍 {t('rm_need_location')}</p>
  const fajr = toMin(pt.fajr)!, mag = toMin(pt.maghrib)!
  if (!live) return <div className="fast-times"><span>🌌 {t('rm_imsak')} <b>{pt.fajr}</b></span><span>🌅 {t('rm_iftar')} <b>{pt.maghrib}</b></span></div>
  const tz = profile.prayer_location?.tz || profile.timezone || 'Africa/Algiers'
  const nowSec = toMin(nowTimeIn(tz, now))! * 60 + now.getSeconds()
  let label: string, left: number | null = null, prog: number | null = null
  if (nowSec < fajr * 60) { label = t('rm_suhoor_ends'); left = fajr * 60 - nowSec }
  else if (nowSec < mag * 60) { label = t('rm_iftar_in'); left = mag * 60 - nowSec; prog = (nowSec - fajr * 60) / ((mag - fajr) * 60) }
  else label = t('rm_fast_accepted')
  return <div className="fast-clock">
    <p className="fc-label">{label}</p>
    {left !== null && <p className="fc-time" dir="ltr">{clock(left)}</p>}
    {prog !== null && <div className="fc-bar"><i style={{ width: `${Math.round(prog * 100)}%` }} /></div>}
    <div className="fast-times"><span>🌌 {t('rm_imsak')} <b>{pt.fajr}</b></span><span>🌅 {t('rm_iftar')} <b>{pt.maghrib}</b></span></div>
  </div>
}

function Moon({ f, size = 26, label, active, onClick }: { f: number; size?: number; label?: string; active?: boolean; onClick?: () => void }) {
  const r = 12
  return <button className={`moon ${active ? 'active' : ''}`} onClick={onClick} title={label} aria-label={label}>
    <svg width={size} height={size} viewBox="-1 -1 26 26"><circle cx={r} cy={r} r={r} className="moon-dark" /><path d={moonPath(f, r)} className="moon-lit" /></svg>
    {label && <small>{label}</small>}
  </button>
}

// ───────────── Day view card ─────────────
export function RamadanDayCard({ date }: { date: string }) {
  const { t, go, today, lang } = useApp()
  const ri = useRamadanInfo(date)
  if (!ri || ri.phase === 'before' || ri.phase === 'after') return null
  const open = () => go({ domain: 'worship', sub: 'ramadan' })
  if (ri.phase === 'prep') return <Card title={t('rm_prep_title')} icon="🌙" className="ramadan-card" onClick={open}>
    <p className="rm-big">{t('rm_days_left', { n: ri.daysLeft })}</p>
    <p className="muted small">{t('rm_starts_on')} {fmtDate(ri.days[0], lang, { weekday: 'long', day: 'numeric', month: 'long' })} · {t('rm_prep_hint')}</p>
  </Card>
  if (ri.phase === 'eid') return <Card title={t('rm_eid_title')} icon="🎉" className="ramadan-card eid" onClick={open}><p>{t('rm_eid_card')}</p></Card>
  return <Card title={`${t('w_ramadan')} ${ri.hYear} — ${t('rm_day_n', { n: ri.day, of: ri.days.length })}`} icon="🌙" className="ramadan-card" action={<Btn kind="ghost" onClick={open}>›</Btn>}>
    <FastClock date={date} live={date === today} />
    <DeedsList date={date} compact />
  </Card>
}

function DeedsList({ date, compact }: { date: string; compact?: boolean }) {
  const { t } = useApp()
  const excused = useExcused(date)
  const { done, toggle } = useDeeds(date)
  const list: readonly string[] = excused ? EXCUSED_DEEDS : DEEDS
  return <div>
    {excused && <p className="info-box small">🌸 {t('rm_excused_note')}</p>}
    <div className={`deeds ${compact ? 'compact' : ''}`}>{list.map(k => {
      return <button key={k} className={`deed ${done[k] ? 'on' : ''}`} onClick={() => toggle(k)}>
        <span>{done[k] ? '✓' : '○'}</span> {t('rd_' + k)}
      </button>
    })}</div>
  </div>
}

// ───────────── Full screen (Worship → Ramadan) ─────────────
export function RamadanScreen() {
  const { t, lang, today, profile, setProfile } = useApp()
  const real = useRamadanInfo(today)
  const [preview, setPreview] = useState<number | null>(null)
  if (!real) return <Empty>—</Empty>
  // preview lets the user try the Ramadan screens before Ramadan arrives
  const date = preview ? real.days[Math.min(preview, real.days.length) - 1] : today
  const ri: RamadanInfo = preview ? { ...real, phase: 'ramadan', day: preview, daysLeft: real.days.length - preview } : real
  return <div className="ramadan">
    {(real.phase === 'before' || real.phase === 'prep') && <Card className="ramadan-hero" icon="🌙" title={`${t('w_ramadan')} ${real.hYear}`}>
      <p className="rm-big">{t('rm_days_left', { n: real.daysLeft })}</p>
      <p className="muted">{t('rm_starts_on')} {fmtDate(real.days[0], lang, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} <small>({t('rm_date_note')})</small></p>
      <div className="row wrap">{!preview ? <Btn onClick={() => setPreview(Math.min(12, real.days.length))}>👀 {t('rm_preview')}</Btn> : <Btn kind="primary" onClick={() => setPreview(null)}>✕ {t('rm_preview_end')}</Btn>}</div>
      {preview && <p className="info-box small">👀 {t('rm_preview_note')}</p>}
    </Card>}
    {ri.phase === 'eid' && <EidCard ri={ri} />}
    <div className="grid2">
      {ri.phase === 'ramadan' && <Card className="ramadan-hero" icon="🌙" title={`${t('w_ramadan')} ${ri.hYear} — ${t('rm_day_n', { n: ri.day, of: ri.days.length })}`}>
        <FastClock date={date} live={!preview && date === today} />
        <IntentionLine hYear={ri.hYear} day={ri.day || 1} />
      </Card>}
      {ri.phase === 'ramadan' ? <MoonMonth ri={ri} today={date} /> : <PrepCard ri={real} />}
      <KhatmaCard ri={ri} today={date} />
      <LastTen ri={ri} today={date} />
      <IntentionsCard hYear={ri.hYear} />
      <LetterCard ri={ri} today={today} />
      <ZakatCard ri={ri} />
      <Card title={t('rm_notifications')} icon="🔔">
        <label className="check"><input type="checkbox" checked={profile.notify_suhoor === true} onChange={e => setProfile({ notify_suhoor: e.target.checked })} />🌌 {t('rm_notify_suhoor')}</label>
        {profile.notify_suhoor === true && <Field label={t('rm_suhoor_before')}><input type="number" min={10} max={120} className="num" value={profile.suhoor_before ?? 40} onChange={e => setProfile({ suhoor_before: Math.max(10, Math.min(120, Number(e.target.value) || 40)) })} /></Field>}
        <label className="check"><input type="checkbox" checked={profile.notify_qadr !== false} onChange={e => setProfile({ notify_qadr: e.target.checked })} />✨ {t('rm_notify_qadr')}</label>
        <label className="check"><input type="checkbox" checked={profile.notify_zakat !== false} onChange={e => setProfile({ notify_zakat: e.target.checked })} />🌾 {t('rm_notify_zakat')}</label>
        <p className="muted small">{t('rm_notify_note')}</p>
      </Card>
    </div>
  </div>
}

function MoonMonth({ ri, today }: { ri: RamadanInfo; today: string }) {
  const { t, lang } = useApp()
  const [sel, setSel] = useState(today)
  const notes = useRows('period_notes', r => r.period_type === 'day' && ri.days.includes(r.period_key))
  const fasts = useRows('prayer_logs', r => r.prayer_key === 'fast' && ri.days.includes(r.log_date))
  const prog = useRows('quran_progress', r => ri.days.includes(r.log_date))
  const dhikr = useRows('dhikr_counts', r => ri.days.includes(r.log_date) && Number(r.count) > 0)
  const sad = useRows('sadaqat', r => ri.days.includes(r.log_date))
  const score = (d: string) => {
    const m = notes.find(n => n.period_key === d)?.ramadan || {}
    return dayScore({ ...m, fast: fasts.some(f => f.log_date === d && f.status === 'done'), quran: m.quran || prog.some(p => p.log_date === d), adhkar: m.adhkar || dhikr.some(c => c.log_date === d), sadaqa: sad.some(s => s.log_date === d) }, false)
  }
  return <Card title={t('rm_moons')} icon="🌕" className="moon-card">
    <div className="moons">{ri.days.map((d, i) => <Moon key={d} f={d <= today ? score(d) : 0} label={String(i + 1)} active={d === sel} onClick={() => d <= today && setSel(d)} />)}</div>
    <p className="muted small">{t('rm_moons_hint')}</p>
    <h4>{fmtDate(sel, lang, { weekday: 'long', day: 'numeric', month: 'short' })}</h4>
    <DeedsList date={sel} />
  </Card>
}

function PrepCard({ ri }: { ri: RamadanInfo }) {
  const { t, go, profile } = useApp()
  const logs = useRows('prayer_logs', r => r.prayer_key === 'fast')
  const q = qadaBalance(logs as any, Number(profile.hijri_offset || 0), Number(profile.qada_carry || 0))
  const { note } = useYearNote(ri.hYear)
  const letter = useRows('journal_entries', r => r.id === keyId('ramadan-letter', String(ri.hYear)))[0]
  const items = [
    { ok: q.remaining === 0, text: q.remaining ? t('rm_prep_qada', { n: q.remaining }) : t('rm_prep_qada_ok'), go: () => go({ sub: 'fasting' }) },
    { ok: (note.intentions || []).some((x: string) => x?.trim()), text: t('rm_prep_intentions') },
    { ok: !!note.khatmas, text: t('rm_prep_khatma') },
    { ok: !!letter?.body?.trim(), text: t('rm_prep_letter') },
    { ok: profile.push_enabled === true, text: t('rm_prep_push') },
  ]
  return <Card title={t('rm_prep_list')} icon="🧺">
    <ul className="checklist">{items.map((it, i) => <li key={i} className={it.ok ? 'done' : ''} onClick={it.go}>{it.ok ? '✓' : '○'} {it.text}</li>)}</ul>
  </Card>
}

function KhatmaCard({ ri, today }: { ri: RamadanInfo; today: string }) {
  const { t, go } = useApp()
  const { note, save } = useYearNote(ri.hYear)
  const k = Number(note.khatmas || 0)
  const prog = useRows('quran_progress', r => ri.days.includes(r.log_date) && r.log_date <= today)
  const read = prog.reduce((s, p) => s + Math.max(0, (p.to_index ?? 0) - (p.from_index ?? 0)), 0)
  const dayN = ri.phase === 'ramadan' ? (ri.day || 0) : 0
  const target = k ? khatmaTarget(AYAT, k, ri.days.length, dayN) : 0
  const diffPages = Math.round((read - target) / AYAT_PER_PAGE)
  return <Card title={t('rm_khatma')} icon="📗">
    <Chips options={['1', '2', '3'] as const} value={String(k || '') as any} onChange={v => save({ khatmas: Number(v) })} render={o => t('rm_khatma_n', { n: o })} />
    {k > 0 ? <>
      <p>📖 {t('rm_pages_per_prayer', { n: pagesPerPrayer(k, ri.days.length) })}</p>
      {dayN > 0 && <div className="row around">
        <Ring value={Math.min(1, read / (AYAT * k))} label={t('rm_of_goal')} />
        <p className={diffPages >= 0 ? 'pos' : 'warn'}>{diffPages >= 0 ? t('rm_ahead', { n: diffPages }) : t('rm_behind', { n: -diffPages })}</p>
      </div>}
      <Btn kind="ghost" onClick={() => go({ sub: 'quran' })}>📗 {t('rm_open_wird')}</Btn>
    </> : <p className="muted small">{t('rm_khatma_choose')}</p>}
  </Card>
}

function LastTen({ ri, today }: { ri: RamadanInfo; today: string }) {
  const { t, lang, go } = useApp()
  const nights = oddNights(ri.days)
  return <Card title={t('rm_last_ten')} icon="✨">
    <ul className="simple">{nights.map(n => <li key={n.n} className={n.eve === today ? 'tonight' : n.eve < today ? 'muted' : ''}>
      <b>{t('rm_night_n', { n: n.n })}</b> — {t('rm_eve_of')} {fmtDate(n.eve, lang, { weekday: 'long', day: 'numeric', month: 'short' })}{n.eve === today && <small className="tag">{t('rm_tonight')}</small>}
    </li>)}</ul>
    <p className="dua-text center">اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي</p>
    <p className="muted small center">{t('rm_qadr_ref')}</p>
    <Btn kind="ghost" onClick={() => go({ sub: 'misbaha' })}>📿 {t('w_misbaha')}</Btn>
  </Card>
}

function IntentionsCard({ hYear }: { hYear: number }) {
  const { t } = useApp()
  const { note, save } = useYearNote(hYear)
  const list: string[] = note.intentions || ['', '', '']
  return <Card title={t('rm_intentions')} icon="🤍">
    <p className="muted small">{t('rm_intentions_hint')}</p>
    <ol className="prio">{[0, 1, 2, 3, 4].map(i => <li key={i}><input value={list[i] || ''} placeholder={t('rm_intention_ph')} onChange={e => { const n = [...list]; n[i] = e.target.value; save({ intentions: n }) }} /></li>)}</ol>
  </Card>
}

function IntentionLine({ hYear, day }: { hYear: number; day: number }) {
  const { t } = useApp()
  const { note } = useYearNote(hYear)
  const list = (note.intentions || []).filter((x: string) => x?.trim())
  if (!list.length) return null
  return <p className="rm-intention">🤍 {t('rm_remember_intention')}: «{list[day % list.length]}»</p>
}

function LetterCard({ ri, today }: { ri: RamadanInfo; today: string }) {
  const { t, store, lang } = useApp()
  const id = keyId('ramadan-letter', String(ri.hYear))
  const letter = useRows('journal_entries', r => r.id === id)[0]
  const [edit, setEdit] = useState(false)
  const opened = today >= ri.eid
  if (opened) return <Card title={t('rm_letter')} icon="💌" className="letter open">
    {letter?.body ? <p className="letter-body">{letter.body}</p> : <Empty>{t('rm_letter_none')}</Empty>}
  </Card>
  const save = (v: string) => store.save('journal_entries', { id, kind: 'letter', body: v, entry_at: new Date().toISOString(), unlock_on: ri.eid })
  return <Card title={t('rm_letter')} icon="💌" className="letter">
    <p className="muted small">{t('rm_letter_hint', { d: fmtDate(ri.eid, lang, { day: 'numeric', month: 'long' }) })}</p>
    {letter?.body && !edit ? <div className="sealed"><p>✉️ {t('rm_letter_sealed')}</p><Btn kind="ghost" onClick={() => setEdit(true)}>✏️ {t('rm_letter_edit')}</Btn></div>
      : <AutoText rows={5} value={letter?.body || ''} placeholder={t('rm_letter_ph')} onSave={save} />}
  </Card>
}

function ZakatCard({ ri }: { ri: RamadanInfo }) {
  const { t, store, lang, profile } = useApp()
  const people = useRows('people')
  const { note, save } = useYearNote(ri.hYear)
  const z = note.zakat || {}
  const n = Number(z.people ?? people.length + 1), amount = Number(z.amount || 0)
  const cur = profile.currency || 'DZD'
  const txId = keyId('zakat-fitr', String(ri.hYear))
  const pay = () => {
    const today = new Date().toISOString().slice(0, 10)
    store.save('transactions', { id: txId, direction: 'out', amount: n * amount, category: 'sadaqa', currency: cur, tx_date: today, note: t('rm_zakat'), deleted_at: null })
    save({ zakat: { ...z, people: n, amount, paid_on: today } })
  }
  return <Card title={t('rm_zakat')} icon="🌾">
    <div className="row">
      <Field label={t('rm_zakat_people')}><input type="number" min={1} className="num" value={n} onChange={e => save({ zakat: { ...z, people: Math.max(1, Number(e.target.value) || 1) } })} /></Field>
      <Field label={t('rm_zakat_amount', { c: cur })}><input type="number" min={0} className="num" value={z.amount ?? ''} onChange={e => save({ zakat: { ...z, amount: Math.max(0, Number(e.target.value) || 0) } })} /></Field>
    </div>
    <p>{t('rm_zakat_total')}: <b>{fmtMoney(n * amount, cur, lang)}</b></p>
    <p className="muted small">{t('rm_zakat_hint')}</p>
    {z.paid_on ? <p className="pos">✓ {t('rm_zakat_paid', { d: z.paid_on })} <button className="link" onClick={() => { store.remove('transactions', txId); save({ zakat: { ...z, paid_on: null } }) }}>{t('undo')}</button></p>
      : <Btn kind="primary" disabled={!amount} onClick={pay}>🌾 {t('rm_zakat_pay')}</Btn>}
  </Card>
}

function EidCard({ ri }: { ri: RamadanInfo }) {
  const { t } = useApp()
  return <>
    <Card className="ramadan-hero eid" icon="🎉" title={t('rm_eid_title')}><p className="rm-big">تقبّل الله منا ومنكم</p><p>{t('rm_eid_text')}</p></Card>
    <ReviewSummary days={ri.days} type="ramadan" />
  </>
}
