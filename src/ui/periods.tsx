import { Fragment, useMemo, useState } from 'react'
import { completionRate, conflicts, occurrencesOn, sumStats, trackerStats } from '../lib/agenda'
import { addDays, addMonths, monthDays, monthKey, weekDays, weekKey, weekStart, weekday } from '../lib/dates'
import { AutoText, Btn, Card, Empty, Ring, fmtDate, keyId, useApp, useRows } from './core'
import { ItemForm, OccRow, challengeProgress } from './items'
import { FastingTodayCard, HijriBadge, PrayerStrip, QuranTodayCard } from './worship'
import { fastingInfo, toHijri, hijriLabel } from '../lib/hijri'
import { GratitudeQuick, MoodQuick, WhisperCard } from './hamasat'
import { HealthQuick } from './health'
import { MealsDay, MealsWeek } from './home'
import { DuesList } from './budget'
import { ReviewSummary } from './review'
import { MemoriesCard } from './journal'
import { WeekBalance, useCapacity } from './balance'
import { balance } from '../lib/capacity'
import { RamadanDayCard } from './ramadan'
import { GoalsTodayCard } from './goalmeans'
import { timesForProfile, type PrayerTimes } from '../lib/prayer'
import { WINDOWS, windowOf, windowStart } from '../lib/anchors'
import type { Occurrence } from '../lib/agenda'
import { DayLayoutEditor, dayCardOrder, enabledDomains } from './onboarding'

export function useAgenda() {
  const items = useRows('items')
  const events = useRows('item_events')
  return { items, events }
}

function PeriodNotes({ type, pkey, fields }: { type: 'month' | 'week' | 'day'; pkey: string; fields: ('priorities' | 'review')[] }) {
  const { t, store } = useApp()
  const id = keyId('period', type, pkey)
  const notes = useRows('period_notes', r => r.id === id)[0]
  const save = (patch: Record<string, any>) => store.save('period_notes', { period_type: type, period_key: pkey, ...(notes || {}), ...patch, id })
  const pr: string[] = notes?.priorities || ['', '', '']
  return <>
    {fields.includes('priorities') && <Card title={t(type === 'day' ? 'top3' : 'priorities_' + type)} icon="⭐">
      <ol className="prio">{[0, 1, 2].map(i => (
        <li key={i}><input value={pr[i] || ''} placeholder={`${i + 1}.`} onChange={e => { const n = [...pr]; n[i] = e.target.value; save({ priorities: n }) }} /></li>
      ))}</ol>
    </Card>}
    {fields.includes('review') && <Card title={t('review_' + type)} icon="🔍">
      <div className="form">
        <label>{t('rv_progressed')}<AutoText value={notes?.rv_progressed} onSave={v => save({ rv_progressed: v })} rows={2} /></label>
        <label>{t('rv_stumbled')}<AutoText value={notes?.rv_stumbled} onSave={v => save({ rv_stumbled: v })} rows={2} /></label>
        <label>{t('rv_adjust')}<AutoText value={notes?.rv_adjust} onSave={v => save({ rv_adjust: v })} rows={2} /></label>
        {type === 'week' && <label>{t('rv_next_step')}<AutoText value={notes?.rv_next} onSave={v => save({ rv_next: v })} rows={1} /></label>}
      </div>
    </Card>}
  </>
}

// ───────────── MONTH ─────────────
export function MonthView() {
  const { t, lang, nav, go, today, profile } = useApp()
  const hoff = Number(profile.hijri_offset || 0)
  const mk = monthKey(nav.date)
  const days = monthDays(mk)
  const { items, events } = useAgenda()
  const bills = useRows('bills', b => !!b.due_date && b.due_date.startsWith(mk))
  const occByDay = useMemo(() => Object.fromEntries(days.map(d => [d, occurrencesOn(d, items, events, today, false)])), [items, events, mk, today])
  const stats = useMemo(() => sumStats(trackerStats(days.filter(d => d <= today), items, events)), [items, events, mk])
  const habitStats = useMemo(() => sumStats(trackerStats(days.filter(d => d <= today), items, events, i => !!i.recurrence)), [items, events, mk])
  const first = days[0]
  const lead = (weekday(first) - 6 + 7) % 7
  const important = days.flatMap(d => occByDay[d].filter(o => o.item.kind === 'appointment' || o.item.priority === 'critical').map(o => ({ d, o })))
  const weeks = [...new Set(days.map(d => weekStart(d)))]
  const [add, setAdd] = useState<string | null>(null)
  const ctx = useCapacity(days[0], days[days.length - 1])
  return <div className="period">
    <div className="period-nav">
      <Btn kind="ghost" onClick={() => go({ date: addMonths(mk + '-01', -1) })} aria-label={t('prev')}>‹</Btn>
      <h2>{fmtDate(mk + '-01', lang, { month: 'long', year: 'numeric' })}<br /><small className="hijri">{hijriLabel(toHijri(days[0], hoff), lang)} — {hijriLabel(toHijri(days[days.length - 1], hoff), lang)}</small></h2>
      <Btn kind="ghost" onClick={() => go({ date: addMonths(mk + '-01', 1) })} aria-label={t('next')}>›</Btn>
    </div>
    <p className="center"><button className="link small" onClick={() => go({ view: 'year', date: nav.date })}>🗓️ {t('year_view', { y: mk.slice(0, 4) })}</button> · <small className="muted"><i className="lg bal-over" /> {t('bal_legend_over')} <i className="lg bal-full" /> {t('bal_legend_full')}</small></p>
    <Card className="cal">
      <div className="cal-grid">
        {['6', '0', '1', '2', '3', '4', '5'].map(w => <div key={w} className="cal-wd">{t('wd_' + w)}</div>)}
        {Array.from({ length: lead }).map((_, i) => <div key={'b' + i} />)}
        {days.map(d => {
          const occ = occByDay[d]; const due = bills.filter(b => b.due_date === d)
          return <button key={d} className={`cal-d ${d === today ? 'today' : ''} bal-${occ.length ? balance(occ, d, ctx).level : 'none'}`} onClick={() => go({ view: 'day', date: d, domain: undefined })}>
            <span>{Number(d.slice(8))}<small className="hd">{toHijri(d, hoff)?.d}</small></span>
            <span className="dots">{(() => { const f = fastingInfo(d, hoff); return f.some(r => r.kind === 'forbidden') ? <i className="dot fast-forbidden" /> : f.some(r => r.key !== 'monday' && r.key !== 'thursday' && r.key !== 'muharram' && r.key !== 'shaaban') ? <i className="dot fast-sunnah" /> : null })()}{occ.slice(0, 4).map((o, i) => <i key={i} className={`dot pri-${o.item.priority} st-${o.status}`} />)}{due.length > 0 && <i className="dot bill" />}</span>
          </button>
        })}
      </div>
    </Card>
    <div className="grid2">
      <Card title={t('important_dates')} icon="📌" action={<Btn kind="ghost" onClick={() => setAdd(nav.date)}>＋</Btn>}>
        {important.length ? <ul className="simple">{important.slice(0, 12).map(({ d, o }) => <li key={o.item.id + d} onClick={() => go({ view: 'day', date: d })}><b>{Number(d.slice(8))}</b> {o.item.icon} {o.item.title} {o.item.start_time?.slice(0, 5)}</li>)}</ul> : <Empty>{t('nothing_yet')}</Empty>}
      </Card>
      <Card title={t('weeks_of_month')} icon="🗓️">
        <ul className="simple">{weeks.map(w => <li key={w} onClick={() => go({ view: 'week', date: w })}>{t('week_of')} {fmtDate(w, lang, { day: 'numeric', month: 'short' })}</li>)}</ul>
      </Card>
      <PeriodNotes type="month" pkey={mk} fields={['priorities']} />
      <Card title={t('month_progress')} icon="📈" onClick={() => go({ view: 'tracker' })}>
        <div className="row around">
          <div className="stat"><Ring value={completionRate(stats)} label={t('tasks')} /><small>{t('all_items')}</small></div>
          <div className="stat"><Ring value={completionRate(habitStats)} label={t('habits')} /><small>{t('d_habits')}</small></div>
          <div className="stat-list small"><div>✓ {stats.done}</div><div>⏭ {stats.postponed}</div><div>🌙 {stats.excused + stats.rest}</div><div>✗ {stats.missed}</div></div>
        </div>
        <p className="muted small">{t('rate_method')}</p>
      </Card>
      <DuesList from={days[0]} to={days[days.length - 1]} />
      <ReviewSummary days={days} type="month" />
      <PeriodNotes type="month" pkey={mk} fields={['review']} />
    </div>
    {add && <ItemForm initial={{ current_date_: add, kind: 'appointment' }} onClose={() => setAdd(null)} />}
  </div>
}

// ───────────── WEEK ─────────────
export function WeekView() {
  const { t, lang, nav, go, today, profile } = useApp()
  const hoff = Number(profile.hijri_offset || 0)
  const days = weekDays(nav.date)
  const wk = weekKey(nav.date)
  const { items, events } = useAgenda()
  const people = useRows('people')
  const [add, setAdd] = useState<string | null>(null)
  return <div className="period">
    <div className="period-nav">
      <Btn kind="ghost" onClick={() => go({ date: addDays(days[0], -7) })}>‹</Btn>
      <h2>{fmtDate(days[0], lang, { day: 'numeric', month: 'short' })} — {fmtDate(days[6], lang, { day: 'numeric', month: 'short', year: 'numeric' })}</h2>
      <Btn kind="ghost" onClick={() => go({ date: addDays(days[0], 7) })}>›</Btn>
    </div>
    <WeekBalance days={days} items={items} events={events} />
    <div className="week">
      {days.map(d => {
        const occ = occurrencesOn(d, items, events, today, d === today && profile.auto_carry !== false)
        return <Card key={d} className={`wday ${d === today ? 'today' : ''}`} title={<span onClick={() => go({ view: 'day', date: d })} className="link">{fmtDate(d, lang, { weekday: 'short', day: 'numeric' })} <small className="hijri">{hijriLabel(toHijri(d, hoff), lang, false)}</small>{fastingInfo(d, hoff).some(r => r.kind !== 'forbidden') && ' 🌙'}</span>}
          action={<Btn kind="ghost" onClick={() => setAdd(d)} aria-label={t('add_item')}>＋</Btn>}>
          {occ.length ? <ul className="occs compact">{occ.map(o => <OccRow key={o.item.id + o.occurrenceDate} o={o} day={d} />)}</ul> : <Empty>—</Empty>}
        </Card>
      })}
    </div>
    <div className="grid2">
      <PeriodNotes type="week" pkey={wk} fields={['priorities']} />
      <MealsWeek days={days} />
      <Card title={t('family_week')} icon="👨‍👩‍👧" onClick={() => go({ domain: 'family' })}>
        {people.length ? <ul className="simple">{days.flatMap(d => occurrencesOn(d, items, events, today, false).filter(o => o.item.person_id).map(o => (
          <li key={o.item.id + d}><b>{fmtDate(d, lang, { weekday: 'short' })}</b> {store_person(people, o.item.person_id)} — {o.item.title}</li>
        )))}</ul> : <Empty>{t('add_family_hint')}</Empty>}
      </Card>
      <QuranTodayCard date={days[0]} weekDays={days} />
      <DuesList from={days[0]} to={days[6]} />
      <ReviewSummary days={days} type="week" />
      <PeriodNotes type="week" pkey={wk} fields={['review']} />
    </div>
    {add && <ItemForm initial={{ current_date_: add }} onClose={() => setAdd(null)} />}
  </div>
}
function store_person(people: any[], id: string) { const p = people.find(x => x.id === id); return p ? `${p.icon || '👤'} ${p.name}` : '' }

// ───────────── DAY ─────────────
export function DayView() {
  const { t, lang, nav, go, today, profile, setProfile } = useApp()
  const d = nav.date
  const { items, events } = useAgenda()
  const occ = useMemo(() => occurrencesOn(d, items, events, today, d === today && profile.auto_carry !== false), [items, events, d, today])
  const timed = occ.filter(o => o.item.start_time)
  const untimed = occ.filter(o => !o.item.start_time)
  const clash = conflicts(occ)
  const [add, setAdd] = useState(false)
  const [layout, setLayout] = useState(false)
  const [full, setFull] = useState(false)
  const resume = d === today ? occ.find(o => o.item.kind === 'task' && (o.carried || o.item.postpone_count > 0) && ['open','help'].includes(o.status)) : undefined
  const pt = timesForProfile(profile, d)
  const dayCard = (k: string) => {
    switch (k) {
      case 'priorities': return <TopThree occ={untimed} day={d} />
      case 'timeline': return <Card title={t('timeline')} icon="🕰️" action={<Btn kind="ghost" onClick={() => setAdd(true)}>＋</Btn>}>
        {clash.length > 0 && <p className="warn-box">⚠ {t('conflict_times')}: {clash.map(([a, b]) => `${a.item.title} / ${b.item.title}`).join('، ')}</p>}
        {pt && profile.timeline_mode !== 'clock' ? <PrayerTimeline occs={timed} times={pt} day={d} />
          : timed.length ? <ul className="occs timeline">{timed.map(o => <OccRow key={o.item.id + o.occurrenceDate} o={o} day={d} />)}</ul> : <Empty>{t('no_appointments')}</Empty>}
        {pt && <p className="center"><button className="link small" onClick={() => setProfile({ timeline_mode: profile.timeline_mode === 'clock' ? 'prayer' : 'clock' })}>{profile.timeline_mode === 'clock' ? '🕌 ' + t('view_by_prayer') : '🕰️ ' + t('view_by_clock')}</button></p>}
      </Card>
      case 'tasks': return <Card title={t('tasks_habits')} icon="✅" action={<Btn kind="ghost" onClick={() => setAdd(true)}>＋</Btn>}>
        {untimed.length ? <ul className="occs">{untimed.map(o => <OccRow key={o.item.id + o.occurrenceDate} o={o} day={d} />)}</ul> : <Empty>{t('add_first_task')}</Empty>}
      </Card>
      case 'prayers': return <PrayerStrip date={d} />
      case 'fasting': return <FastingTodayCard date={d} />
      case 'quran': return <QuranTodayCard date={d} />
      case 'meals': return <MealsDay date={d} />
      case 'health': return <HealthQuick date={d} />
      case 'mood': return <MoodQuick date={d} />
      case 'gratitude': return <GratitudeQuick date={d} />
      case 'whisper': return <WhisperCard date={d} />
      case 'memories': return <MemoriesCard date={d} />
      default: return null
    }
  }
  return <div className="period">
    <div className="period-nav">
      <Btn kind="ghost" onClick={() => go({ date: addDays(d, -1) })}>‹</Btn>
      <h2>{fmtDate(d, lang, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}{d === today && <small className="tag">{t('today')}</small>}<br /><HijriBadge date={d} /></h2>
      <Btn kind="ghost" onClick={() => go({ date: addDays(d, 1) })}>›</Btn>
    </div>
    {profile.minimal_mode && d === today && !full ? <div className="grid2">
      <Card title={t('ps_minimal')} icon="🕯️" className="minimal-card"><p className="small">{t('ps_minimal_msg')}</p>
        <div className="row wrap"><Btn onClick={() => setFull(true)}>☀️ {t('ps_full_day')}</Btn><Btn kind="ghost" onClick={() => go({ view: 'log' })}>📜 {t('lt2_log')}</Btn></div></Card>
      <RestoreMini />
      <PrayerStrip date={d} />
      <TopThree occ={untimed} day={d} limit={1} />
      <QuranTodayCard date={d} />
    </div> : <div className="grid2">
      {resume && <Card icon="🌱" title={t('return_thread')}><p>{t('return_hint')}</p><ul className="occs"><OccRow o={resume} day={d} /></ul></Card>}
      {d === today && <ChallengeDone />}
      <GoalsTodayCard date={d} />
      {enabledDomains(profile).includes('worship') && <RamadanDayCard date={d} />}
      {dayCardOrder(profile).map(k => <Fragment key={k}>{dayCard(k)}</Fragment>)}
    </div>}
    <p className="center"><button className="link small" onClick={() => setLayout(true)}>✏️ {t('day_layout')}</button> · <button className="link small" onClick={() => go({ view: 'life', domain: undefined })}>🌿 {t('nav_life')}</button></p>
    {layout && <DayLayoutEditor onClose={() => setLayout(false)} />}
    {add && <ItemForm initial={{ current_date_: d }} onClose={() => setAdd(false)} />}
  </div>
}

/** The day organised by prayer windows: each window shows its prayer time and what falls inside it. */
function PrayerTimeline({ occs, times, day }: { occs: Occurrence[]; times: PrayerTimes; day: string }) {
  const { t, today } = useApp()
  const nowW = day === today ? windowOf(new Date().toTimeString().slice(0, 5), times) : null
  const groups = WINDOWS.map(w => ({ w, list: occs.filter(o => windowOf(o.item.start_time, times) === w) }))
  return <div className="ptl">{groups.filter(g => g.list.length || g.w !== 'night_end').map(g => <section key={g.w} className={`ptl-w ${g.w === nowW ? 'now' : ''}`}>
    <h5><span>{t('win_' + g.w)}</span>{g.w !== 'night_end' && <small dir="ltr">{windowStart(g.w, times)}</small>}{g.w === nowW && <small className="tag">{t('now')}</small>}</h5>
    {g.list.length ? <ul className="occs">{g.list.map(o => <OccRow key={o.item.id + o.occurrenceDate} o={o} day={day} />)}</ul> : <p className="ptl-empty">·</p>}
  </section>)}</div>
}

/** «أهمّ ثلاثة»: computed from what she planned (pinned → important → carried longest → due soonest); she can pin. */
export function rankOcc(occ: Occurrence[], day: string) {
  const score = (o: Occurrence) => (o.item.pin_date === day ? 1000 : 0) + (o.item.priority === 'important' ? 100 : o.item.priority === 'low' ? -50 : 0) + (o.overdueDays || 0) * 5 - (o.item.deadline ? Math.min(60, Math.max(0, (Date.parse(o.item.deadline) - Date.parse(day)) / 864e5)) : 30)
  return occ.filter(o => o.status === 'open' && o.item.kind !== 'note').sort((a, b) => score(b) - score(a))
}
function TopThree({ occ, day, limit = 3 }: { occ: Occurrence[]; day: string; limit?: number }) {
  const { t, store } = useApp()
  const top = rankOcc(occ, day).slice(0, limit)
  return <Card title={t('top_three')} icon="⭐">
    {top.length ? <ul className="occs">{top.map(o => <div key={o.item.id + o.occurrenceDate} className="top-row"><OccRow o={o} day={day} />
      <button className={`link pin ${o.item.pin_date === day ? 'on' : ''}`} title={t('pin')} onClick={() => store.save('items', { id: o.item.id, pin_date: o.item.pin_date === day ? null : day })}>📌</button></div>)}</ul>
      : <p className="muted small">{t('top_three_empty')}</p>}
    <p className="muted small">{t('top_three_hint')}</p>
  </Card>
}

function RestoreMini() {
  const { t, go } = useApp()
  const { profile } = useApp()
  const list: { icon: string; t: string }[] = profile.restore_list || []
  return <Card title={t('rs_title')} icon="🌱" action={<Btn kind="ghost" onClick={() => go({ domain: 'hamasat', sub: 'restore' })}>›</Btn>}>
    {list.length ? <div className="row wrap">{list.map((x, i) => <small key={i} className="tag">{x.icon} {x.t}</small>)}</div> : <p className="muted small">{t('rs_intro')}</p>}
  </Card>
}

/** A challenge reached its days → «it became a habit?» (yes keeps it forever; no ends it). Both are kept in «إنجازاتي». */
function ChallengeDone() {
  const { t, store, today, toast } = useApp()
  const items = useRows('items', i => !!i.challenge_days && !i.challenge_resolved && !i.deleted_at)
  const events = useRows('item_events')
  const done = items.filter(i => challengeProgress(i, events).complete)
  if (!done.length) return null
  return <Card title={t('chd_title')} icon="🏆" className="challenge-done">{done.map(i => <div key={i.id} className="cd-row">
    <p className="small"><b>{i.title}</b> — {t('chd_text', { n: i.challenge_days })}</p>
    <div className="row wrap"><Btn kind="primary" onClick={() => { store.save('items', { id: i.id, challenge_resolved: 'habit', challenge_done_on: today }); toast('🌱 ' + t('chd_habit_toast')) }}>🔁 {t('chd_yes')}</Btn>
      <Btn onClick={() => { store.save('items', { id: i.id, challenge_resolved: 'ended', challenge_done_on: today, recurrence: { ...i.recurrence, until: today } }); toast('🏆 ' + t('chd_end_toast')) }}>🏁 {t('chd_no')}</Btn></div></div>)}</Card>
}
