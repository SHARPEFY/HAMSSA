import { JUZ_NAMES } from '../lib/hifzmap'
// «التوقّف والعودة» inside every part (each with its own name) + «توقّفاتي» (all together) + «إنجازاتي».
// Every moment (stopped / back) is stamped automatically and editable. Pauses link to items, health (cycle), heart, achievements.
import { useMemo, useState } from 'react'
import { addDays, diffDays, monthDays, monthKey, addMonths, weekday } from '../lib/dates'
import { clock, isoAt, inPause, detectPauses, activityByDay } from '../lib/lifelog'
import { worldOf, WORLDS } from '../lib/links'
import type { Row } from '../lib/tables'
import { lifeForPush } from './lifepush'
import { Btn, Card, Empty, Field, Modal, fmtDate, useApp, useRows } from './core'
import { useRecs, useSaveRec } from './records'
import { Attachments } from './attachments'
import { useLogData } from './lifelog'
import { useRestoreList } from './heart'

export const PAUSE_PARTS: Record<string, { icon: string; what: string[] }> = {
  worship: { icon: '🕌', what: ['pw_prayer_time', 'pw_wird', 'pw_hifz', 'pw_adhkar', 'pw_fasting'] },
  health: { icon: '🌿', what: ['pw_sport', 'pw_meds', 'pw_herbs', 'pw_sleep', 'pw_food'] },
  hamasat: { icon: '💗', what: ['pw_writing', 'pw_mood', 'pw_selfcare'] },
  paths: { icon: '💭', what: ['pw_goal'] },
  kids: { icon: '🧒', what: ['pw_homework', 'pw_kids_hifz', 'pw_activities', 'pw_patience'] },
  family: { icon: '👨‍👩‍👧', what: ['pw_contact', 'pw_visits', 'pw_silah'] },
  home: { icon: '🏠', what: ['pw_cleaning', 'pw_cooking', 'pw_tidy', 'pw_shopping'] },
  work: { icon: '💼', what: ['pw_project', 'pw_tasks', 'pw_focus'] },
  learning: { icon: '🎓', what: ['pw_lessons', 'pw_review', 'pw_course'] },
  budget: { icon: '💰', what: ['pw_tx', 'pw_budget'] },
}
const WHY = ['tired', 'pressure', 'sick', 'period', 'travel', 'fatigue_faith', 'busy', 'dontknow'] as const
const partOfDomain = (d: string) => d === 'hamasat' ? 'hamasat' : PAUSE_PARTS[d] ? d : null

/** Light, explainable rules: is something in this part quietly stopping? (never saved without her yes) */
export function detect(part: string, store: any, today: string): string | null {
  const ago = (iso?: string | null) => iso ? diffDays(String(iso).slice(0, 10), today) : 999
  const last = (rows: Row[], f: (r: Row) => string | null | undefined) => rows.filter(r => !r.deleted_at).map(f).filter(Boolean).sort().pop() as string | undefined
  const items: Row[] = store.all('items'), events: Row[] = store.all('item_events').filter((e: Row) => e.event === 'done' && !e.deleted_at)
  const habitsLast = (dom: string) => { const ids = new Set(items.filter(i => i.domain === dom && i.recurrence && !i.deleted_at && i.kind !== 'note').map(i => i.id)); if (!ids.size) return null; return last(events.filter(e => ids.has(e.item_id)), e => e.at_date || e.occurrence_date) || '0000' }
  switch (part) {
    case 'worship': {
      const pr = store.all('prayer_logs').filter((r: Row) => r.status === 'done'); const plans = store.all('quran_plans').filter((p: Row) => p.status === 'active')
      if (pr.length > 5 && ago(last(pr, r => r.log_date)) >= 3) return 'pd_worship_prayer'
      if (plans.length && ago(last(store.all('quran_progress'), r => r.log_date)) >= 5) return 'pd_worship_wird'
      return null }
    case 'health': { const l = habitsLast('health'); return l && ago(l) >= 5 ? 'pd_health' : null }
    case 'hamasat': { const any = store.all('moods').length + store.all('journal_entries').length; return any > 3 && ago(last([...store.all('moods'), ...store.all('journal_entries')], r => r.log_date || r.day || String(r.entry_at || '').slice(0, 10))) >= 7 ? 'pd_hamasat' : null }
    case 'paths': return store.all('paths').some((p: Row) => !p.deleted_at && ['goal', 'plan', 'doing'].includes(p.stage) && ago(p.updated_at || p.created_at_local) >= 21) ? 'pd_paths' : null
    case 'kids': return items.filter(i => i.domain === 'kids' && i.kind === 'task' && i.status !== 'done' && !i.deleted_at && i.current_date_ && i.current_date_ < addDays(today, -2)).length >= 3 ? 'pd_kids' : null
    case 'family': return lifeForPush(store, today).overdue.length >= 2 ? 'pd_family' : null
    case 'home': { const l = habitsLast('home'); return l && ago(l) >= 5 ? 'pd_home' : null }
    case 'work': { const ps = items.filter(i => i.kind === 'note' && i.rec === 'project' && (i.ptype || 'work') === 'work' && (i.status || 'active') === 'active' && !i.deleted_at); if (!ps.length) return null
      const ids = new Set(ps.map(p => p.id)); const ses = last(items.filter(i => i.rec === 'session' && ids.has(i.parent_id)), r => r.current_date_); const tk = last(events.filter(e => ids.has(items.find(i => i.id === e.item_id)?.parent_id)), e => e.at_date)
      return ago([ses, tk].filter(Boolean).sort().pop() || ps.map(p => p.start).sort().pop()) >= 14 ? 'pd_work' : null }
    case 'learning': { const tr = items.filter(i => i.rec === 'subject' && i.status !== 'done' && !i.deleted_at); if (!tr.length) return null; const ids = new Set(tr.map(x => x.id)); return ago(last(items.filter(i => i.rec === 'session' && ids.has(i.parent_id)), r => r.current_date_) || tr.map(x => x.start).sort().pop()) >= 10 ? 'pd_learning' : null }
    case 'budget': { const tx = store.all('transactions'); return tx.length > 5 && ago(last(tx, r => r.tx_date)) >= 7 ? 'pd_budget' : null }
  }
  return null
}

/** The calm card at the top of each part: nothing / «it seems…» / «الفتور منذ 6 أيام» + today's small step + «عدتُ». */
export function PauseCard({ part }: { part: string }) {
  const { t, store, today, profile, setProfile, toast } = useApp()
  const save = useSaveRec()
  const pauses = useRecs('pause', r => r.part === part, [part])
  const active = pauses.find(p => !p.ended_at)
  useRows('items'); useRows('prayer_logs'); useRows('transactions')
  const dismissed = (profile.pause_dismiss || {})[part]
  const hint = !active && (!dismissed || diffDays(dismissed, today) >= 7) ? detect(part, store, today) : null
  const [sheet, setSheet] = useState(false)
  const [start, setStart] = useState<any>(null)
  const [back, setBack] = useState(false)
  const conf = PAUSE_PARTS[part]
  if (!conf) return null
  const days = active ? diffDays(String(active.started_at).slice(0, 10), today) : 0
  return <>
    {active ? <div className={`pause-card w-${worldOf(part)}`} onClick={() => setSheet(true)}>
      <div><b>🌫️ {t('pn_' + part)} {days > 0 ? t('pz_since', { n: days }) : t('pz_today')}</b>{active.what?.length ? <small> · {active.what.map((w: string) => w.startsWith('pw_') ? t(w) : w).join('، ')}</small> : null}</div>
      <p className="small">🌱 {t('pst_' + part)}</p>
      <div className="row" onClick={e => e.stopPropagation()}><Btn kind="primary" onClick={() => setBack(true)}>🌱 {t('pz_back')}</Btn><Btn kind="ghost" onClick={() => setSheet(true)}>{t('pz_details')}</Btn></div>
    </div> : hint ? <div className={`pause-card soft w-${worldOf(part)}`}>
      <p className="small">🌫️ {t(hint)}</p>
      <div className="row"><Btn onClick={() => setStart({ what: [], why: [] })}>{t('pz_yes_record')}</Btn><Btn kind="ghost" onClick={() => setProfile({ pause_dismiss: { ...(profile.pause_dismiss || {}), [part]: today } })}>{t('pz_ignore')}</Btn></div>
    </div> : <div className="pause-mini"><button className="link small" onClick={() => setStart({ what: [], why: [] })}>🌫️ {t('pz_i_stopped', { n: t('pn_' + part) })}</button>{pauses.length > 0 && <button className="link small" onClick={() => setSheet(true)}>· {t('pz_history_n', { n: pauses.length })}</button>}</div>}
    {start && <StartPause part={part} onClose={() => setStart(null)} onSave={row => { save('pause', row); toast('🌫️ ' + t('pz_saved')); setStart(null) }} />}
    {back && active && <BackPause p={active} onClose={() => setBack(false)} onSave={patch => { save('pause', { ...active, ...patch }); toast('🌱 ' + t('pz_welcome_back')); setBack(false) }} />}
    {sheet && <PauseSheet part={part} pauses={pauses} onClose={() => setSheet(false)} />}
    <span hidden>{store.state}</span>
  </>
}

function StartPause({ part, onClose, onSave }: { part: string; onClose: () => void; onSave: (r: any) => void }) {
  const { t, today, profile } = useApp()
  const tz = profile.timezone || 'Europe/Paris'
  const habits = useRows('items', i => i.domain === part && !!i.recurrence && i.kind !== 'note' && !i.deleted_at, [part])
  const [f, setF] = useState<any>({ what: [], why: [], note: '', date: today, time: clock(new Date().toISOString(), tz) })
  const tog = (k: 'what' | 'why', v: string) => setF({ ...f, [k]: f[k].includes(v) ? f[k].filter((x: string) => x !== v) : [...f[k], v] })
  return <Modal title={'🌫️ ' + t('pn_' + part)} onClose={onClose}><div className="form">
    <Field label={t('pz_what')}><div className="chips">{[...PAUSE_PARTS[part].what, ...habits.map(h => h.title)].map(w => <button key={w} type="button" className={`chip ${f.what.includes(w) ? 'on' : ''}`} onClick={() => tog('what', w)}>{w.startsWith('pw_') ? t(w) : w}</button>)}</div></Field>
    <Field label={t('pz_why')}><div className="chips">{WHY.map(w => <button key={w} type="button" className={`chip ${f.why.includes(w) ? 'on' : ''}`} onClick={() => tog('why', w)}>{t('py_' + w)}</button>)}</div></Field>
    <Field label={t('pz_note')}><textarea rows={2} value={f.note} onChange={e => setF({ ...f, note: e.target.value })} placeholder={t('pz_note_ph')} /></Field>
    <div className="row"><Field label={t('pz_since_when')}><input type="date" value={f.date} onChange={e => setF({ ...f, date: e.target.value })} /></Field><Field label={t('lg_time')}><input type="time" value={f.time} onChange={e => setF({ ...f, time: e.target.value })} /></Field></div>
    <p className="muted small">{t('pz_start_hint')}</p>
    <div className="row end"><Btn onClick={onClose}>{t('cancel')}</Btn><Btn kind="primary" onClick={() => onSave({ domain: part, part, what: f.what, why: f.why, note: f.note.trim(), started_at: isoAt(f.date, f.time || '12:00', tz), current_date_: f.date, title: t('pn_' + part) })}>{t('save')}</Btn></div>
  </div></Modal>
}

function BackPause({ p, onClose, onSave }: { p: Row; onClose: () => void; onSave: (patch: any) => void }) {
  const { t, today, profile } = useApp()
  const tz = profile.timezone || 'Europe/Paris'
  const restore = useRestoreList()
  const [f, setF] = useState({ date: today, time: clock(new Date().toISOString(), tz), helped: '' })
  return <Modal title={'🌱 ' + t('pz_back')} onClose={onClose}><div className="form">
    <p>{t('pz_back_msg', { n: diffDays(String(p.started_at).slice(0, 10), f.date) })}</p>
    <Field label={t('pz_helped')}><div className="chips">{restore.map(r => <button key={r.t} type="button" className={`chip ${f.helped.includes(r.t) ? 'on' : ''}`} onClick={() => setF({ ...f, helped: f.helped.includes(r.t) ? f.helped.replace(r.t, '').trim() : (f.helped + ' ' + r.t).trim() })}>{r.icon} {r.t}</button>)}</div>
      <textarea rows={2} value={f.helped} onChange={e => setF({ ...f, helped: e.target.value })} /></Field>
    <div className="row"><Field label={t('date')}><input type="date" value={f.date} onChange={e => setF({ ...f, date: e.target.value })} /></Field><Field label={t('lg_time')}><input type="time" value={f.time} onChange={e => setF({ ...f, time: e.target.value })} /></Field></div>
    <div className="row end"><Btn onClick={onClose}>{t('cancel')}</Btn><Btn kind="primary" onClick={() => onSave({ ended_at: isoAt(f.date, f.time || '12:00', tz), helped: f.helped.trim() })}>{t('save')}</Btn></div>
  </div></Modal>
}

/** The bottom sheet: this part's pauses, with every moment editable. */
function PauseSheet({ part, pauses, onClose }: { part: string; pauses: Row[]; onClose: () => void }) {
  const { t, lang, profile, store } = useApp()
  const save = useSaveRec()
  const tz = profile.timezone || 'Europe/Paris'
  const [edit, setEdit] = useState<{ p: Row; field: 'started_at' | 'ended_at' } | null>(null)
  const sorted = [...pauses].sort((a, b) => String(b.started_at).localeCompare(String(a.started_at)))
  return <Modal title={'🌫️ ' + t('pn_' + part)} onClose={onClose}><div className="form">
    {sorted.length ? <ul className="pause-list">{sorted.map(p => <li key={p.id}>
      <div><b>{fmtDate(String(p.started_at).slice(0, 10), lang, { day: 'numeric', month: 'short' })}</b> <small className="muted">{clock(p.started_at, tz)}</small> <button className="link" onClick={() => setEdit({ p, field: 'started_at' })}>✎</button>
        {' → '}{p.ended_at ? <><b>{fmtDate(String(p.ended_at).slice(0, 10), lang, { day: 'numeric', month: 'short' })}</b> <small className="muted">{clock(p.ended_at, tz)}</small> <button className="link" onClick={() => setEdit({ p, field: 'ended_at' })}>✎</button>
          <small className="muted"> · {t('ps_days', { n: diffDays(String(p.started_at).slice(0, 10), String(p.ended_at).slice(0, 10)) })}</small></> : <b>{t('ps_now')}</b>}</div>
      {p.what?.length > 0 && <small>⏸ {p.what.map((w: string) => w.startsWith('pw_') ? t(w) : w).join('، ')}</small>}
      {p.why?.length > 0 && <small>❔ {p.why.map((w: string) => t('py_' + w)).join('، ')}</small>}
      {p.note && <small>📝 {p.note}</small>}{p.helped && <small>🌱 {p.helped}</small>}
      <button className="link small" onClick={() => store.remove('items', p.id)}>🗑️</button>
    </li>)}</ul> : <Empty>{t('pz_none')}</Empty>}
    <p className="muted small">{t('pz_sheet_hint')}</p>
    {edit && <Modal title={'✎ ' + t('lg_edit_time')} onClose={() => setEdit(null)}><EditStamp iso={edit.p[edit.field]} onSave={iso => { save('pause', { ...edit.p, [edit.field]: iso, ...(edit.field === 'started_at' ? { current_date_: iso.slice(0, 10) } : {}) }); setEdit(null) }} /></Modal>}
  </div></Modal>
}
function EditStamp({ iso, onSave }: { iso: string; onSave: (iso: string) => void }) {
  const { t, profile } = useApp()
  const tz = profile.timezone || 'Europe/Paris'
  const [d, setD] = useState(String(iso || new Date().toISOString()).slice(0, 10)), [v, setV] = useState(clock(iso, tz) || '12:00')
  return <div className="form"><div className="row"><Field label={t('date')}><input type="date" value={d} onChange={e => setD(e.target.value)} /></Field><Field label={t('lg_time')}><input type="time" value={v} onChange={e => setV(e.target.value)} /></Field></div>
    <div className="row end"><Btn kind="primary" onClick={() => onSave(isoAt(d, v, tz))}>{t('save')}</Btn></div></div>
}

// ───────────── «توقّفاتي»: every part together ─────────────
export function PausesScreen() {
  const { t, lang, today, profile, setProfile, go } = useApp()
  const pauses = useRecs('pause')
  const cycle = useRows('cycle_days')
  const data = useLogData()
  const restore = useRestoreList()
  const [mk, setMk] = useState(monthKey(today))
  const days = monthDays(mk)
  const win = useMemo(() => Array.from({ length: 90 }, (_, i) => addDays(today, i - 89)), [today])
  const auto = useMemo(() => { const act = activityByDay(win, data); return detectPauses(win, act, new Set(), [], today) }, [win, data, today])
  const active = pauses.filter(p => !p.ended_at)
  const on = (d: string) => pauses.filter(p => String(p.started_at).slice(0, 10) <= d && (!p.ended_at || String(p.ended_at).slice(0, 10) >= d))
  const periodDays = new Set(cycle.filter(c => !c.deleted_at && c.flow === 'period').map(c => c.log_date as string))
  const closed = pauses.filter(p => p.ended_at)
  const avg = closed.length ? Math.round(closed.reduce((a, p) => a + diffDays(String(p.started_at).slice(0, 10), String(p.ended_at).slice(0, 10)), 0) / closed.length) : null
  const whyCount = WHY.map(w => ({ w, n: pauses.filter(p => (p.why || []).includes(w)).length })).filter(x => x.n).sort((a, b) => b.n - a.n)
  const onPeriod = pauses.filter(p => periodDays.has(String(p.started_at).slice(0, 10))).length
  const helped = closed.map(p => p.helped).filter(Boolean).slice(0, 5)
  const lead = (weekday(days[0]) + 1) % 7
  const long = active.some(p => diffDays(String(p.started_at).slice(0, 10), today) >= 14)
  return <div className="lifelog">
    {active.length >= 2 && <Card className="pause-card" title={t('pz_general')} icon="🌫️"><p className="small">{t('pz_general_msg', { n: active.length })}</p>
      <Btn kind="primary" onClick={() => setProfile({ minimal_mode: !profile.minimal_mode })}>{profile.minimal_mode ? '☀️ ' + t('ps_full_day') : '🕯️ ' + t('ps_minimal')}</Btn></Card>}
    <Card title={t('pz_now')} icon="⏸">{active.length ? <ul className="simple">{active.map(p => <li key={p.id} onClick={() => go({ domain: p.part === 'learning' ? 'learning' : p.part, sub: undefined })}>{PAUSE_PARTS[p.part]?.icon} <b>{t('pn_' + p.part)}</b> · {diffDays(String(p.started_at).slice(0, 10), today) > 0 ? t('pz_since', { n: diffDays(String(p.started_at).slice(0, 10), today) }) : t('pz_today')}</li>)}</ul> : <p className="muted small">{t('pz_none_now')}</p>}</Card>
    <Card title={t('pz_calendar')} icon="🗓️">
      <div className="row between"><Btn kind="ghost" onClick={() => setMk(addMonths(mk, -1))}>‹</Btn><b>{fmtDate(mk + '-01', lang, { month: 'long', year: 'numeric' })}</b><Btn kind="ghost" onClick={() => setMk(addMonths(mk, 1))}>›</Btn></div>
      <div className="log-cal">{[6, 0, 1, 2, 3, 4, 5].map(w => <small key={w} className="muted">{(lang === 'ar' ? 'حنثرخجس' : 'DLMMJVS')[w]}</small>)}
        {Array.from({ length: lead }, (_, i) => <span key={'b' + i} />)}
        {days.map(d => { const ps = on(d); return <div key={d} className={`lc-day ${inPause(d, auto) ? 'pause' : ''} ${d === today ? 'today' : ''}`}><span>{Number(d.slice(8))}</span>
          <span className="pz-dots">{[...new Set(ps.map(p => worldOf(p.part)))].map(w => <i key={w} className={`dot w-${w}`} />)}</span></div> })}</div>
      <p className="muted small">{t('pz_cal_legend')}</p>
      <div className="row wrap">{WORLDS.map(w => <small key={w.k} className="tag"><i className={`dot w-${w.k}`} /> {t('wl_' + w.k)}</small>)}</div>
    </Card>
    <Card title={t('pz_patterns')} icon="🔎">{pauses.length ? <>
      {avg !== null && <p className="small">{t('pz_avg', { n: avg })}</p>}
      {whyCount.length > 0 && <p className="small">{t('pz_why_most')}: {whyCount.slice(0, 3).map(x => `${t('py_' + x.w)} (${x.n})`).join('، ')}</p>}
      {onPeriod > 0 && <p className="small">🌸 {t('pz_on_period', { n: onPeriod, of: pauses.length })}</p>}
      {helped.length > 0 && <p className="small">🌱 {t('pz_helped_before')}: {helped.join(' · ')}</p>}
    </> : <p className="muted small">{t('pz_patterns_empty')}</p>}</Card>
    <Card title={t('rs_title')} icon="🌱" action={<Btn kind="ghost" onClick={() => go({ domain: 'hamasat', sub: 'restore' })}>›</Btn>}><div className="row wrap">{restore.map((r, i) => <small key={i} className="tag">{r.icon} {r.t}</small>)}</div></Card>
    <Card title={t('ach_title')} icon="🏆" onClick={() => go({ domain: 'achievements' })}><p className="small">{t('pz_remember_achievements')}</p></Card>
    {long && <Card title={t('pz_specialist')} icon="🫶"><p className="small">{t('pz_specialist_msg')}</p></Card>}
    <Card title={t('pz_all')} icon="📜">{pauses.length ? <ul className="simple small">{[...pauses].sort((a, b) => String(b.started_at).localeCompare(String(a.started_at))).slice(0, 20).map(p => <li key={p.id}>{PAUSE_PARTS[p.part]?.icon} {t('pn_' + p.part)} — {fmtDate(String(p.started_at).slice(0, 10), lang, { day: 'numeric', month: 'short' })}{p.ended_at ? ' → ' + fmtDate(String(p.ended_at).slice(0, 10), lang, { day: 'numeric', month: 'short' }) : ' → ' + t('ps_now')}</li>)}</ul> : <Empty>{t('pz_none')}</Empty>}</Card>
  </div>
}

// ───────────── «إنجازاتي» ─────────────
export function AchievementsScreen() {
  const { t, lang, go, today } = useApp()
  const dreams = useRows('paths', p => p.stage === 'done')
  const projects = useRecs('project', p => p.stage === 'done' || p.status === 'done')
  const tracks = useRecs('subject', x => x.status === 'done')
  const challenges = useRows('items', i => !!i.challenge_resolved && !i.deleted_at)
  const manual = useRecs('achievement')
  const memos = useRecs('memo')
  const kids = useRows('people')
  const save = useSaveRec()
  const [add, setAdd] = useState<any>(null)
  const list = [
    ...dreams.map(d => ({ id: d.id, icon: '🌟', title: d.title, date: d.achieved_on || String(d.updated_at || '').slice(0, 10), kind: 'ach_dream', table: 'paths', go: () => go({ domain: 'paths', id: d.id }) })),
    ...projects.map(p => ({ id: p.id, icon: p.icon || '📁', title: p.title, date: p.done_on || String(p.updated_at || '').slice(0, 10), kind: 'ach_project', table: 'items', go: () => go({ domain: 'work', sub: 'projects', id: p.id }) })),
    ...tracks.map(x => ({ id: x.id, icon: '🎓', title: x.title, date: x.done_on || String(x.updated_at || '').slice(0, 10), kind: 'ach_learning', table: 'items', go: () => go({ domain: 'learning', sub: 'study', id: x.id }) })),
    ...challenges.map(c => ({ id: c.id, icon: '🔥', title: c.title + ' · ' + t('ch_days', { n: c.challenge_days }), date: c.challenge_done_on, kind: c.challenge_resolved === 'habit' ? 'ach_challenge_habit' : 'ach_challenge', table: 'items', go: () => {} })),
    ...memos.flatMap(mm => Object.entries((mm.juz_done || {}) as Record<string, string>).map(([n, d]) => { const who = kids.find(k => k.id === mm.owner_id); return { id: mm.id + n, icon: '📗', title: `${t('juz')} ${n} — ${JUZ_NAMES[Number(n) - 1]}${who ? ' · ' + who.name : ''}`, date: d, kind: 'ach_juz', table: 'items', go: () => go({ domain: 'worship', sub: 'qmemo', id: undefined }) } })),
    ...manual.map(m => ({ id: m.id, icon: m.icon || '🏅', title: m.title, date: m.current_date_, kind: 'ach_' + (m.akind || 'other'), table: 'items', go: () => setAdd(m) })),
  ].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))
  return <div>
    <Card className="ach-head"><h2>🏆 {t('ach_title')}</h2><p className="muted small">{t('ach_intro', { n: list.length })}</p>
      <Btn kind="primary" onClick={() => setAdd({ akind: 'certificate', current_date_: today, icon: '📜' })}>＋ {t('ach_add')}</Btn></Card>
    {list.length ? <div className="ach-grid">{list.map(a => <button key={a.kind + a.id} className="ach" onClick={a.go}>
      <span className="ach-ic">{a.icon}</span><b>{a.title}</b><small className="muted">{t(a.kind)}{a.date ? ' · ' + fmtDate(a.date, lang, { day: 'numeric', month: 'short', year: 'numeric' }) : ''}</small></button>)}</div> : <Empty>{t('ach_empty')}</Empty>}
    {add && <Modal title={'🏅 ' + t('ach_add')} onClose={() => setAdd(null)}><div className="form">
      <Field label={t('title')}><input value={add.title || ''} onChange={e => setAdd({ ...add, title: e.target.value })} placeholder={t('ach_title_ph')} /></Field>
      <div className="chips">{['certificate', 'skill', 'khatma', 'other'].map(k => <button key={k} type="button" className={`chip ${add.akind === k ? 'on' : ''}`} onClick={() => setAdd({ ...add, akind: k, icon: { certificate: '📜', skill: '🛠️', khatma: '📗', other: '🏅' }[k] })}>{t('ach_' + k)}</button>)}</div>
      <Field label={t('date')}><input type="date" value={add.current_date_ || today} onChange={e => setAdd({ ...add, current_date_: e.target.value })} /></Field>
      {add.id && <Attachments ownerTable="items" ownerId={add.id} />}
      <div className="row end"><Btn onClick={() => setAdd(null)}>{t('cancel')}</Btn><Btn kind="primary" disabled={!add.title?.trim()} onClick={() => { const id = add.id || crypto.randomUUID(); save('achievement', { domain: 'paths', ...add, id }); setAdd(add.id ? null : { ...add, id }) }}>{add.id ? t('save') : t('ach_save_attach')}</Btn></div>
    </div></Modal>}
  </div>
}
export { partOfDomain }
