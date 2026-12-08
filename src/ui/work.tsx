// 💼📚 Work & Study — one universal system for any student, learner, employee, freelancer or founder.
// Dashboard · Projects (kanban, deadlines, time & earnings → budget) · Focus (timer that respects prayer times
// if wanted, golden hours) · Study (subjects, units, reverse exam plan into the agenda) · Cards (spaced repetition)
// · Grades (coefficients, "what do I need?") · Notes ([[links]] + backlinks) · Reading · Goals (OKR).
import { useEffect, useState } from 'react'
import { addDays, nowTimeIn, toMin, weekDays } from '../lib/dates'
import { backlinks, daysLeft, examPlan, fitSession, goldenHours, isDue, krProgress, minutesToNextPrayer, neededFor, noteLinks, previews, review, studyStreak, timeByProject, weightedAverage, type Grade } from '../lib/learn'
import { timesForProfile } from '../lib/prayer'
import type { Row } from '../lib/tables'
import { AutoText, Btn, Card, Chips, Empty, Field, Modal, Ring, fmtDate, fmtMoney, useApp, useRows } from './core'
import { ItemForm } from './items'
import { useRecs, useSaveRec } from './records'
import { DeleteRec } from './home2'
import { HealthBadge, SpaceBar, SpaceHome, SpacesOverview, spaceOf, useProjectHealth, useSpace } from './spaces'

const TABS = ['dash', 'projects', 'focus', 'study', 'cards', 'grades', 'notes', 'reading', 'goals'] as const
type Tab = typeof TABS[number]
const STAGES = ['todo', 'doing', 'done'] as const

export function WorkStudyScreen({ domain }: { domain: 'work' | 'learning' }) {
  const { t, nav, go } = useApp()
  const tab = ((TABS as readonly string[]).includes(nav.sub || '') ? nav.sub : 'dash') as Tab
  return <div>
    <SpaceBar />
    <div className="ws-tabs">{TABS.map(k => <button key={k} className={k === tab ? 'on' : ''} onClick={() => go({ sub: k, id: undefined }, true)}>{t('ws_' + k)}</button>)}</div>
    {tab === 'dash' && <Dashboard domain={domain} />}
    {tab === 'projects' && <Projects domain={domain} />}
    {tab === 'focus' && <Focus />}
    {tab === 'study' && <Study />}
    {tab === 'cards' && <Cards />}
    {tab === 'grades' && <Grades />}
    {tab === 'notes' && <Notes />}
    {tab === 'reading' && <Reading />}
    {tab === 'goals' && <Goals />}
  </div>
}

// ───────────── dashboard ─────────────
function Dashboard({ domain }: { domain: string }) {
  const { current } = useSpace()
  return current ? <SpaceHome s={current} /> : <><SpacesOverview /><AllDashboard domain={domain} /></>
}
function AllDashboard({ domain }: { domain: string }) {
  const { t, today, lang, go } = useApp()
  const sessions = useRecs('session'), cards = useRecs('card'), projects = useRecs('project'), exams = useRecs('exam'), subjects = useRecs('subject'), goals = useRecs('goal')
  const week = weekDays(today)
  const todayMin = sessions.filter(s => s.current_date_ === today).reduce((a, s) => a + Number(s.minutes || 0), 0)
  const weekMin = sessions.filter(s => week.includes(s.current_date_)).reduce((a, s) => a + Number(s.minutes || 0), 0)
  const due = cards.filter(c => isDue(c, today)).length
  const days = new Set([...sessions.map(s => s.current_date_), ...cards.filter(c => c.last_review).map(c => c.last_review)])
  const streak = studyStreak(days, today)
  const golden = goldenHours(sessions).slice(0, 3)
  const deadlines = [
    ...projects.filter(p => p.deadline && p.status !== 'done').map(p => ({ k: 'p', id: p.id, title: '💼 ' + p.title, d: p.deadline })),
    ...exams.filter(e => e.current_date_ >= today).map(e => ({ k: 'e', id: e.id, title: '📝 ' + (subjects.find(s => s.id === e.parent_id)?.title || '') + ' — ' + e.title, d: e.current_date_ })),
    ...goals.filter(g => g.deadline && g.deadline >= today).map(g => ({ k: 'g', id: g.id, title: '🎯 ' + g.title, d: g.deadline })),
  ].filter(x => daysLeft(x.d, today)! <= 21).sort((a, b) => a.d.localeCompare(b.d))
  const next = projects.filter(p => p.status === 'active').map(p => ({ p, n: p.next_action })).filter(x => x.n)
  return <div className="grid2">
    <Card title={t('ws_today')} icon="📊">
      <div className="row around">
        <div className="stat"><b className="rm-big">{todayMin}</b><small>{t('ws_min_today')}</small></div>
        <div className="stat"><b className="rm-big">{Math.round(weekMin / 6) / 10}</b><small>{t('ws_hours_week')}</small></div>
        <div className="stat"><b className="rm-big">{streak}</b><small>{t('ws_streak')}</small></div>
      </div>
      <div className="row wrap"><Btn kind="primary" onClick={() => go({ sub: 'focus' })}>⏱️ {t('ws_start_focus')}</Btn>{due > 0 && <Btn onClick={() => go({ sub: 'cards' })}>🃏 {t('ws_cards_due', { n: due })}</Btn>}</div>
    </Card>
    <Card title={t('ws_deadlines')} icon="⏳">{deadlines.length ? <ul className="simple">{deadlines.map(x => { const n = daysLeft(x.d, today)!; return <li key={x.k + x.id} className={n <= 3 ? 'warn' : ''}><b>{n === 0 ? t('today') : t('in_days', { n })}</b> — {x.title} <small className="muted">{fmtDate(x.d, lang, { day: 'numeric', month: 'short' })}</small></li> })}</ul> : <Empty>{t('ws_no_deadlines')}</Empty>}</Card>
    <Card title={t('ws_next_actions')} icon="➡️">{next.length ? <ul className="simple">{next.map(x => <li key={x.p.id} onClick={() => go({ sub: 'projects', id: x.p.id })}>{x.p.icon || '💼'} <b>{x.p.title}</b>: {x.n}</li>)}</ul> : <p className="muted small">{t('ws_next_hint')}</p>}</Card>
    <Card title={t('ws_golden')} icon="🌟">{golden.length ? <><ul className="simple">{golden.map(g => <li key={g.hour}><b dir="ltr">{String(g.hour).padStart(2, '0')}:00</b> — {t('ws_quality')} {g.avg}/5 · {g.sessions} {t('ws_sessions')}</li>)}</ul><p className="muted small">{t('ws_golden_hint')}</p></> : <p className="muted small">{t('ws_golden_empty')}</p>}</Card>
    <p className="muted small">{t(domain === 'work' ? 'ws_intro_work' : 'ws_intro_learning')}</p>
  </div>
}

// ───────────── projects ─────────────
const PSTATUS = ['idea', 'active', 'paused', 'done'] as const
function Projects({ domain }: { domain: string }) {
  const { t, nav, go, today, lang } = useApp()
  const { spaces, current } = useSpace()
  const projects = useRecs('project')
  const sessions = useRecs('session')
  const health = useProjectHealth()
  const save = useSaveRec()
  const [filter, setFilter] = useState<string>('active')
  const [n, setN] = useState(''), [sp, setSp] = useState<string>('')
  if (nav.id && projects.some(p => p.id === nav.id)) return <ProjectView p={projects.find(p => p.id === nav.id)!} />
  const time = timeByProject(sessions, projects, today.slice(0, 7) + '-01')
  const inScope = projects.filter(p => !current || p.space_id === current.id)
  const list = inScope.filter(p => filter === 'all' || (p.status || 'active') === filter)
  const target = current?.id || sp
  const needSpace = spaces.length > 0 && !target
  const create = () => {
    if (!n.trim() || needSpace) return
    const space = spaces.find(x => x.id === target)
    save('project', { domain, title: n.trim(), status: 'active', icon: space?.icon || (domain === 'work' ? '💼' : '📚'), space_id: target || null, start: today, rate: space?.rate || null, phases: [] }); setN('')
  }
  // grouped by space when looking at all spaces
  const groups = current ? [{ s: current, ps: list }] : [...spaces.map(s => ({ s, ps: list.filter(p => p.space_id === s.id) })), { s: null as Row | null, ps: list.filter(p => !spaceOf(p, spaces)) }].filter(g => g.ps.length)
  return <div>
    <div className="row wrap"><input value={n} onChange={e => setN(e.target.value)} placeholder={t('ws_new_project')} onKeyDown={e => e.key === 'Enter' && create()} />
      {!current && spaces.length > 0 && <select value={sp} onChange={e => setSp(e.target.value)} className={needSpace && n ? 'need' : ''}><option value="">{t('sp_choose')}</option>{spaces.map(x => <option key={x.id} value={x.id}>{x.icon} {x.title}</option>)}</select>}
      <Btn kind="primary" disabled={!n.trim() || needSpace} onClick={create}>＋</Btn></div>
    {needSpace && n && <p className="warn small">⚠ {t('sp_need_space')}</p>}
    <Chips options={[...PSTATUS, 'all'] as const} value={filter as any} onChange={v => setFilter(v)} render={o => t('ps_' + o)} />
    {groups.length ? groups.map(g => <div key={g.s?.id || 'none'}>
      {!current && <h4 className="sp-h" style={{ color: g.s?.color }}>{g.s ? `${g.s.icon} ${g.s.title}` : '⚠️ ' + t('sp_orphans')}</h4>}
      <div className="people">{g.ps.map(p => { const h = health(p); return <Card key={p.id} onClick={() => go({ id: p.id })} title={<>{p.icon || '💼'} {p.title}</>} className="proj-card">
        <HealthBadge h={h.h} />
        <div className="bal-track"><i style={{ width: `${Math.round(h.progress * 100)}%` }} /></div>
        <small className="muted">{p.deadline ? '⏳ ' + fmtDate(p.deadline, lang, { day: 'numeric', month: 'short' }) + ' · ' : ''}{Math.round((time.get(p.id)?.minutes || 0) / 6) / 10} {t('h_month')}</small>
      </Card> })}</div></div>) : <Empty>{t('ws_no_projects')}</Empty>}
  </div>
}

function ProjectView({ p }: { p: Row }) {
  const { t, go, store, today, lang, profile, toast } = useApp()
  const { spaces, setCurrent } = useSpace()
  const space = spaceOf(p, spaces)
  const save = useSaveRec()
  const health = useProjectHealth()(p)
  const tasks = useRows('items', i => i.parent_id === p.id && i.kind === 'task', [p.id])
  const sessions = useRecs('session', s => s.parent_id === p.id, [p.id])
  const phases: string[] = p.phases || []
  const [phase, setPhase] = useState<string>('all'), [np, setNp] = useState('')
  const [nt, setNt] = useState(''), [form, setForm] = useState<any>(null), [edit, setEdit] = useState(false)
  const stageOf = (x: Row) => x.status === 'done' ? 'done' : (x.stage || 'todo')
  const move = (x: Row, st: string) => store.save('items', { ...x, stage: st, status: st === 'done' ? 'done' : 'open' })
  const shown = tasks.filter(x => phase === 'all' || (x.phase || '') === phase)
  const mins = sessions.reduce((a, s) => a + Number(s.minutes || 0), 0)
  const unbilled = sessions.filter(s => !s.billed).reduce((a, s) => a + Number(s.minutes || 0), 0)
  const rate = Number(p.rate || space?.rate || 0)
  const cur = profile.currency || 'DZD'
  const bill = () => {
    const amount = Math.round((unbilled / 60) * rate * 100) / 100
    store.save('transactions', { direction: 'in', amount, category: 'work', currency: cur, tx_date: today, note: `${space ? space.title + ' › ' : ''}${p.title} — ${Math.round(unbilled / 6) / 10} h` })
    sessions.filter(s => !s.billed).forEach(s => store.save('items', { ...s, billed: today }))
    toast(t('ws_billed', { a: fmtMoney(amount, cur, lang) }))
  }
  const addTask = () => { if (!nt.trim()) return; store.save('items', { kind: 'task', domain: p.domain || 'work', parent_id: p.id, space_id: p.space_id || null, icon: space?.icon || p.icon, title: nt.trim(), stage: 'todo', phase: phase === 'all' ? (phases[0] || null) : phase, current_date_: null, original_date: null }); setNt('') }
  const done = tasks.filter(x => x.status === 'done').length
  return <div>
    <div className="crumbs"><Btn kind="ghost" onClick={() => go({ id: undefined })}>‹ {t('ws_projects')}</Btn>{space && <button className="link" style={{ color: space.color }} onClick={() => { setCurrent(space.id); go({ sub: 'dash', id: undefined }) }}>{space.icon} {space.title}</button>}</div>
    <h2>{p.icon || '💼'} {p.title} <Btn kind="ghost" onClick={() => setEdit(true)}>✎</Btn></h2>
    <p className="muted"><HealthBadge h={health.h} /> · {t('ps_' + (p.status || 'active'))}{p.client ? ' · ' + p.client : ''}{p.deadline ? ' · ⏳ ' + fmtDate(p.deadline, lang, { day: 'numeric', month: 'long' }) + ` (${t('in_days', { n: daysLeft(p.deadline, today) })})` : ''}</p>
    {!space && spaces.length > 0 && <p className="warn-box small">⚠ {t('sp_orphan_project')}</p>}
    {health.h === 'at_risk' && <p className="warn-box small">🟠 {t('hl_at_risk_explain', { a: Math.round(health.progress * 100), b: Math.round((health.expected || 0) * 100) })}</p>}
    {health.h === 'no_plan' && <p className="warn-box small">⚪ {t('hl_no_plan_explain')}</p>}
    <Card title={t('ws_next_action')} icon="➡️"><AutoText rows={1} value={p.next_action || ''} placeholder={t('ws_next_action_ph')} onSave={v => save('project', { ...p, next_action: v })} /></Card>
    <div className="row wrap phases">
      <button className={`chip ${phase === 'all' ? 'on' : ''}`} onClick={() => setPhase('all')}>{t('ph_all')} ({tasks.length})</button>
      {phases.map(ph => { const ts = tasks.filter(x => x.phase === ph); return <button key={ph} className={`chip ${phase === ph ? 'on' : ''}`} onClick={() => setPhase(ph)}>{ph} ({ts.filter(x => x.status === 'done').length}/{ts.length})</button> })}
      <input className="ph-in" value={np} onChange={e => setNp(e.target.value)} placeholder={t('ph_new')} onKeyDown={e => { if (e.key === 'Enter' && np.trim() && !phases.includes(np.trim())) { save('project', { ...p, phases: [...phases, np.trim()] }); setNp('') } }} />
    </div>
    <div className="kanban">{STAGES.map(st => <div key={st} className="kb-col"><h5>{t('st_' + st)} <small>{shown.filter(x => stageOf(x) === st).length}</small></h5>
      {shown.filter(x => stageOf(x) === st).map(x => <div key={x.id} className="kb-card"><span onClick={() => setForm(x)}>{x.title}{x.phase && phase === 'all' ? <small className="tag">{x.phase}</small> : null}{x.current_date_ ? <small className="muted"> · {fmtDate(x.current_date_, lang, { day: 'numeric', month: 'short' })}</small> : null}</span>
        <span className="kb-move">{STAGES.filter(s2 => s2 !== st).map(s2 => <button key={s2} className="icon-btn" onClick={() => move(x, s2)} title={t('st_' + s2)}>{s2 === 'todo' ? '○' : s2 === 'doing' ? '◐' : '✓'}</button>)}</span></div>)}
      {st === 'todo' && <div className="row"><input value={nt} onChange={e => setNt(e.target.value)} placeholder={t('phase_or_task')} onKeyDown={e => e.key === 'Enter' && addTask()} /><Btn onClick={addTask}>＋</Btn></div>}
    </div>)}</div>
    <p className="muted small">{t('ws_kanban_hint')}</p>
    <div className="grid2">
      <Card title={t('ws_time')} icon="⏱️">
        <p>{t('ws_time_total', { h: Math.round(mins / 6) / 10 })} · {done}/{tasks.length} {t('tasks')}</p>
        {rate ? <><p>{t('ws_unbilled', { h: Math.round(unbilled / 6) / 10, a: fmtMoney(Math.round((unbilled / 60) * rate * 100) / 100, cur, lang) })}</p>
          {unbilled > 0 && <Btn onClick={bill}>💰 {t('ws_bill')}</Btn>}</> : <p className="muted small">{t('ws_rate_hint')}</p>}
        <Btn kind="ghost" onClick={() => go({ sub: 'focus', id: p.id })}>⏱️ {t('ws_start_focus')}</Btn>
      </Card>
      <Card title={t('notes')} icon="📝"><AutoText rows={5} value={p.notes || ''} placeholder={t('notes_ideas')} onSave={v => save('project', { ...p, notes: v })} /></Card>
    </div>
    {form && <ItemForm initial={form} onClose={() => setForm(null)} />}
    {edit && <Modal title={p.title} onClose={() => setEdit(false)}><ProjectForm p={p} onClose={() => setEdit(false)} /></Modal>}
  </div>
}
function ProjectForm({ p, onClose }: { p: Row; onClose: () => void }) {
  const { t, go, store } = useApp()
  const { spaces } = useSpace()
  const save = useSaveRec()
  const [f, setF] = useState<any>(p)
  const submit = () => {
    save('project', f)
    if (f.space_id !== p.space_id) for (const x of store.all('items').filter((i: Row) => i.parent_id === p.id)) store.save('items', { ...x, space_id: f.space_id || null })
    onClose()
  }
  return <div className="form">
    <div className="row"><Field label={t('icon')}><input className="icon-in" value={f.icon || ''} onChange={e => setF({ ...f, icon: e.target.value })} /></Field><Field label={t('title')}><input value={f.title} onChange={e => setF({ ...f, title: e.target.value })} /></Field></div>
    {spaces.length > 0 && <Field label={t('sp_space')}><select value={f.space_id || ''} onChange={e => setF({ ...f, space_id: e.target.value || null })}><option value="">—</option>{spaces.map(s => <option key={s.id} value={s.id}>{s.icon} {s.title}</option>)}</select></Field>}
    <Chips options={PSTATUS} value={f.status || 'active'} onChange={v => setF({ ...f, status: v })} render={o => t('ps_' + o)} />
    <div className="row"><Field label={t('ws_start_date')}><input type="date" value={f.start || ''} onChange={e => setF({ ...f, start: e.target.value || null })} /></Field><Field label={t('ws_deadline')}><input type="date" value={f.deadline || ''} onChange={e => setF({ ...f, deadline: e.target.value || null })} /></Field></div>
    <div className="row"><Field label={t('ws_client')}><input value={f.client || ''} onChange={e => setF({ ...f, client: e.target.value })} /></Field><Field label={t('ws_rate')}><input type="number" min={0} className="num" value={f.rate || ''} onChange={e => setF({ ...f, rate: Number(e.target.value) || null })} /></Field></div>
    <div className="row end"><DeleteRec id={p.id} onDone={() => { onClose(); go({ id: undefined }) }} /><Btn kind="primary" onClick={submit}>{t('save')}</Btn></div>
  </div>
}

// ───────────── focus ─────────────
interface Running { start: number; minutes: number; target?: string; label?: string }
const RKEY = 'hamsa-focus'
function readRunning(): Running | null { try { return JSON.parse(localStorage.getItem(RKEY) || 'null') } catch { return null } }
function Focus() {
  const { t, nav, today, profile, setProfile, lang } = useApp()
  const { current } = useSpace()
  const projects = useRecs('project', p => p.status !== 'done' && (!current || p.space_id === current.id), [current?.id]), subjects = useRecs('subject')
  const sessions = useRecs('session', x => !current || x.space_id === current.id, [current?.id])
  const save = useSaveRec()
  const [run, setRun] = useState<Running | null>(readRunning)
  const [len, setLen] = useState(Number(profile.focus_len || 25))
  const [target, setTarget] = useState<string>(nav.id || '')
  const [finish, setFinish] = useState<{ minutes: number; start: string } | null>(null)
  const [now, setNow] = useState(Date.now())
  useEffect(() => { if (!run) return; const h = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(h) }, [run])
  const pt = timesForProfile(profile, today)
  const tz = profile.prayer_location?.tz || profile.timezone || 'Europe/Paris'
  const toPrayer = profile.focus_prayer_aware === false ? null : minutesToNextPrayer(toMin(nowTimeIn(tz))!, pt)
  const fit = fitSession(len, toPrayer)
  const left = run ? Math.max(0, Math.round((run.start + run.minutes * 60000 - now) / 1000)) : 0
  useEffect(() => { if (run && left === 0) { try { navigator.vibrate?.([200, 100, 200]) } catch { /* */ } stop(true) } })
  const begin = () => { const r = { start: Date.now(), minutes: fit.minutes, target }; localStorage.setItem(RKEY, JSON.stringify(r)); setRun(r) }
  const stop = (complete: boolean) => {
    if (!run) return
    const minutes = complete ? run.minutes : Math.round((Date.now() - run.start) / 60000)
    localStorage.removeItem(RKEY); setRun(null)
    if (minutes >= 1) setFinish({ minutes, start: new Date(run.start).toTimeString().slice(0, 5) })
  }
  const targets = [...projects.map(p => ({ id: p.id, l: (p.icon || '💼') + ' ' + p.title })), ...subjects.map(s => ({ id: s.id, l: (s.icon || '📘') + ' ' + s.title }))]
  const week = weekDays(today)
  const byDay = week.map(d => sessions.filter(s => s.current_date_ === d).reduce((a, s) => a + Number(s.minutes || 0), 0))
  const max = Math.max(60, ...byDay)
  return <div className="grid2">
    <Card title={t('ws_focus')} icon="⏱️" className="focus-card">
      {run ? <>
        <p className="fc-time center" dir="ltr">{String(Math.floor(left / 60)).padStart(2, '0')}:{String(left % 60).padStart(2, '0')}</p>
        <div className="fc-bar"><i style={{ width: `${100 - Math.round((left / (run.minutes * 60)) * 100)}%` }} /></div>
        <p className="center muted">{targets.find(x => x.id === run.target)?.l || t('ws_free_focus')}</p>
        <div className="row center"><Btn onClick={() => stop(false)}>⏹ {t('ws_stop')}</Btn></div>
        <p className="muted small center">{t('ws_focus_tip')}</p>
      </> : <>
        <Field label={t('ws_on_what')}><select value={target} onChange={e => setTarget(e.target.value)}><option value="">{t('ws_free_focus')}</option>{targets.map(x => <option key={x.id} value={x.id}>{x.l}</option>)}</select></Field>
        <div className="chips">{[15, 25, 50, 90].map(m => <button key={m} className={`chip ${len === m ? 'on' : ''}`} onClick={() => { setLen(m); setProfile({ focus_len: m }) }}>{m} {t('min')}</button>)}</div>
        {fit.cut && <p className="info-box small">🕌 {t('ws_prayer_soon', { n: toPrayer, m: fit.minutes })}</p>}
        <Btn kind="primary" onClick={begin}>▶ {t('ws_start')} ({fit.minutes} {t('min')})</Btn>
        <label className="check small"><input type="checkbox" checked={profile.focus_prayer_aware !== false} onChange={e => setProfile({ focus_prayer_aware: e.target.checked })} />{t('ws_prayer_aware')}</label>
      </>}
    </Card>
    <Card title={t('ws_this_week')} icon="📈">
      <div className="wbars">{week.map((d, i) => <div key={d} className="wbar"><i style={{ height: `${Math.round((byDay[i] / max) * 100)}%` }} /><small>{fmtDate(d, lang, { weekday: 'narrow' })}</small></div>)}</div>
      <p className="muted small">{t('ws_week_total', { h: Math.round(byDay.reduce((a, b) => a + b, 0) / 6) / 10 })}</p>
    </Card>
    {finish && <Modal title={'🌿 ' + t('ws_session_done', { n: finish.minutes })} onClose={() => setFinish(null)}>
      <SessionEnd onSave={(q, note) => { const p = projects.find(x => x.id === target), s = subjects.find(x => x.id === target)
        save('session', { domain: s ? 'learning' : 'work', title: (p || s)?.title || t('ws_free_focus'), parent_id: target || null, space_id: p?.space_id || current?.id || null, current_date_: today, start_time: finish.start, minutes: finish.minutes, quality: q, note }); setFinish(null) }} />
    </Modal>}
  </div>
}
function SessionEnd({ onSave }: { onSave: (q: number, note: string) => void }) {
  const { t } = useApp()
  const [q, setQ] = useState(4), [note, setNote] = useState('')
  return <div className="form">
    <p>{t('ws_how_focused')}</p>
    <div className="chips">{[1, 2, 3, 4, 5].map(v => <button key={v} className={`chip ${q === v ? 'on' : ''}`} onClick={() => setQ(v)}>{'★'.repeat(v)}</button>)}</div>
    <textarea rows={2} value={note} onChange={e => setNote(e.target.value)} placeholder={t('ws_session_note_ph')} />
    <p className="muted small">{t('ws_break_tip')}</p>
    <Btn kind="primary" onClick={() => onSave(q, note)}>{t('save')}</Btn>
  </div>
}

// ───────────── study: subjects, units, exams → reverse plan in the agenda ─────────────
function Study() {
  const { t, today, lang, store } = useApp()
  const subjects = useRecs('subject'), units = useRecs('unit'), exams = useRecs('exam')
  const save = useSaveRec()
  const [n, setN] = useState(''), [sel, setSel] = useState<string | null>(null), [nu, setNu] = useState(''), [exam, setExam] = useState<any>(null), [preview, setPreview] = useState<any>(null)
  const s = subjects.find(x => x.id === sel)
  if (s) {
    const us = units.filter(u => u.parent_id === s.id).sort((a, b) => Number(a.order || 0) - Number(b.order || 0))
    const ex = exams.filter(e => e.parent_id === s.id).sort((a, b) => String(a.current_date_).localeCompare(String(b.current_date_)))
    const done = us.filter(u => u.done).length
    const makePlan = (e: Row) => {
      const target = us.filter(u => (e.units || us.map(x => x.id)).includes(u.id))
      setPreview({ e, plan: examPlan(target.map(u => ({ id: u.id, weight: Number(u.weight || 1) })), addDays(today, 1), e.current_date_, { finalDays: 2 }) })
    }
    const apply = () => {
      for (const it of store.all('items').filter((i: Row) => i.exam_id === preview.e.id && i.status !== 'done')) store.remove('items', it.id)
      for (const d of preview.plan) {
        const title = [...d.learn.map((id: string) => '📖 ' + us.find(u => u.id === id)?.title), ...(d.review.length ? ['🔁 ' + t('ws_review_n', { n: d.review.length })] : [])].join(' · ')
        store.save('items', { kind: 'study', domain: 'learning', title: `${s.title}: ${title}`, icon: s.icon || '📘', current_date_: d.date, original_date: d.date, exam_id: preview.e.id, priority: 'important', flexible: true })
      }
      setPreview(null)
    }
    return <div>
      <Btn kind="ghost" onClick={() => setSel(null)}>‹ {t('ws_study')}</Btn>
      <h2>{s.icon || '📘'} {s.title} <small className="muted">{done}/{us.length}</small></h2>
      <div className="grid2">
        <Card title={t('ws_units')} icon="📑">
          <ul className="simple">{us.map(u => <li key={u.id}><label className="check"><input type="checkbox" checked={!!u.done} onChange={() => save('unit', { ...u, done: !u.done })} />{u.title}</label>
            <select className="mini" value={u.weight || 1} onChange={e => save('unit', { ...u, weight: Number(e.target.value) })} title={t('ws_weight')}>{[1, 2, 3].map(w => <option key={w} value={w}>{'●'.repeat(w)}</option>)}</select>
            <button className="link" onClick={() => store.remove('items', u.id)}>✕</button></li>)}</ul>
          <div className="row"><input value={nu} onChange={e => setNu(e.target.value)} placeholder={t('ws_unit_ph')} onKeyDown={e => { if (e.key === 'Enter' && nu.trim()) { save('unit', { domain: 'learning', parent_id: s.id, title: nu.trim(), order: us.length }); setNu('') } }} /><Btn onClick={() => { if (nu.trim()) { save('unit', { domain: 'learning', parent_id: s.id, title: nu.trim(), order: us.length }); setNu('') } }}>＋</Btn></div>
          <p className="muted small">{t('ws_weight_hint')}</p>
        </Card>
        <Card title={t('ws_exams')} icon="📝" action={<Btn kind="ghost" onClick={() => setExam({ parent_id: s.id, title: '', current_date_: addDays(today, 14) })}>＋</Btn>}>
          {ex.length ? <ul className="simple">{ex.map(e => <li key={e.id}><b>{e.title}</b> — {fmtDate(e.current_date_, lang, { weekday: 'short', day: 'numeric', month: 'short' })} {e.current_date_ >= today && <small className="muted">({t('in_days', { n: daysLeft(e.current_date_, today) })})</small>}
            {e.current_date_ > today && <Btn kind="ghost" onClick={() => makePlan(e)}>🗺️ {t('ws_reverse_plan')}</Btn>}</li>)}</ul> : <Empty>{t('ws_no_exams')}</Empty>}
          <p className="muted small">{t('ws_reverse_hint')}</p>
        </Card>
      </div>
      {exam && <Modal title={t('ws_new_exam')} onClose={() => setExam(null)}><div className="form">
        <Field label={t('title')}><input value={exam.title} onChange={e => setExam({ ...exam, title: e.target.value })} placeholder={t('ws_exam_ph')} /></Field>
        <Field label={t('date')}><input type="date" value={exam.current_date_} onChange={e => setExam({ ...exam, current_date_: e.target.value })} /></Field>
        <p className="small">{t('ws_exam_units')}</p>
        <div className="chips">{us.map(u => { const on = (exam.units || us.map(x => x.id)).includes(u.id); return <button key={u.id} className={`chip ${on ? 'on' : ''}`} onClick={() => { const cur: string[] = exam.units || us.map(x => x.id); setExam({ ...exam, units: on ? cur.filter(x => x !== u.id) : [...cur, u.id] }) }}>{u.title}</button> })}</div>
        <Btn kind="primary" onClick={() => { if (exam.title) { save('exam', { domain: 'learning', ...exam }); setExam(null) } }}>{t('save')}</Btn>
      </div></Modal>}
      {preview && <Modal title={'🗺️ ' + t('ws_reverse_plan')} onClose={() => setPreview(null)}>
        {preview.plan.length ? <><ul className="simple small">{preview.plan.map((d: any) => <li key={d.date}><b>{fmtDate(d.date, lang, { weekday: 'short', day: 'numeric', month: 'short' })}</b> — {d.learn.map((id: string) => '📖 ' + us.find(u => u.id === id)?.title).join('، ')}{d.review.length ? ` 🔁 ${t('ws_review_n', { n: d.review.length })}` : ''}</li>)}</ul>
          <p className="muted small">{t('ws_plan_explain')}</p>
          <div className="row end"><Btn onClick={() => setPreview(null)}>{t('cancel')}</Btn><Btn kind="primary" onClick={apply}>📅 {t('ws_add_to_agenda')}</Btn></div></> : <p>{t('ws_plan_need_units')}</p>}
      </Modal>}
    </div>
  }
  return <div>
    <div className="row"><input value={n} onChange={e => setN(e.target.value)} placeholder={t('ws_subject_ph')} /><Btn kind="primary" onClick={() => { if (n.trim()) { save('subject', { domain: 'learning', title: n.trim(), icon: '📘', coef: 1 }); setN('') } }}>＋</Btn></div>
    {subjects.length ? <div className="people">{subjects.map(x => { const us = units.filter(u => u.parent_id === x.id); const nx = exams.filter(e => e.parent_id === x.id && e.current_date_ >= today).sort((a, b) => a.current_date_.localeCompare(b.current_date_))[0]
      return <Card key={x.id} onClick={() => setSel(x.id)} title={<>{x.icon || '📘'} {x.title}</>}><Ring value={us.length ? us.filter(u => u.done).length / us.length : 0} label={`${us.filter(u => u.done).length}/${us.length}`} />{nx && <small className="muted"> 📝 {t('in_days', { n: daysLeft(nx.current_date_, today) })}</small>}</Card> })}</div>
      : <Empty>{t('ws_no_subjects')}</Empty>}
    <p className="muted small">{t('ws_study_hint')}</p>
  </div>
}

// ───────────── flashcards (spaced repetition) ─────────────
function Cards() {
  const { t, today } = useApp()
  const cards = useRecs('card'), subjects = useRecs('subject')
  const save = useSaveRec()
  const [deck, setDeck] = useState<string>('all'), [mode, setMode] = useState<'review' | 'add' | 'list'>('review'), [show, setShow] = useState(false)
  const [f, setF] = useState({ front: '', back: '' })
  const inDeck = cards.filter(c => deck === 'all' || (c.parent_id || '') === deck)
  const due = inDeck.filter(c => isDue(c, today)).sort((a, b) => String(a.due || '').localeCompare(String(b.due || '')))
  const cur = due[0]
  const answer = (g: Grade) => { save('card', { ...cur, ...review(cur as any, g, today), last_review: today }); setShow(false) }
  return <div>
    <div className="row wrap"><select value={deck} onChange={e => setDeck(e.target.value)}><option value="all">{t('ws_all_decks')}</option>{subjects.map(s => <option key={s.id} value={s.id}>{s.icon} {s.title}</option>)}</select>
      <Chips options={['review', 'add', 'list'] as const} value={mode} onChange={setMode} render={o => t('cm_' + o) + (o === 'review' ? ` (${due.length})` : '')} /></div>
    {mode === 'review' && (cur ? <Card className="flash">
      <p className="flash-front">{cur.title}</p>
      {show ? <><hr /><p className="flash-back">{cur.back}</p>
        <div className="flash-btns">{previews(cur as any, today).map(p => <button key={p.g} className={`fb fb-${p.g}`} onClick={() => answer(p.g)}><b>{t('g_' + p.g)}</b><small>{p.days} {t('d_short')}</small></button>)}</div></>
        : <Btn kind="primary" onClick={() => setShow(true)}>{t('ws_show_answer')}</Btn>}
      <p className="muted small">{t('ws_cards_left', { n: due.length })}</p>
    </Card> : <Card><p className="center">🎉 {t('ws_cards_done')}</p><p className="muted small center">{t('ws_cards_explain')}</p></Card>)}
    {mode === 'add' && <Card title={t('cm_add')} icon="➕">
      <Field label={t('ws_front')}><textarea rows={2} value={f.front} onChange={e => setF({ ...f, front: e.target.value })} placeholder={t('ws_front_ph')} /></Field>
      <Field label={t('ws_back')}><textarea rows={3} value={f.back} onChange={e => setF({ ...f, back: e.target.value })} placeholder={t('ws_back_ph')} /></Field>
      <Btn kind="primary" onClick={() => { if (f.front.trim()) { save('card', { domain: 'learning', title: f.front.trim(), back: f.back.trim(), parent_id: deck === 'all' ? null : deck, due: today }); setF({ front: '', back: '' }) } }}>{t('add')}</Btn>
      <p className="muted small">{t('ws_cards_add_hint')}</p>
    </Card>}
    {mode === 'list' && <Card>{inDeck.length ? <ul className="simple small">{inDeck.map(c => <li key={c.id}><b>{c.title}</b> — {c.back} <small className="muted">{c.due ? '📅 ' + c.due : ''}</small> <DeleteRec id={c.id} onDone={() => {}} /></li>)}</ul> : <Empty>{t('nothing_yet')}</Empty>}</Card>}
  </div>
}

// ───────────── grades with coefficients ─────────────
function Grades() {
  const { t } = useApp()
  const subjects = useRecs('subject'), grades = useRecs('grade')
  const save = useSaveRec()
  const [scale, setScale] = useState(20)
  const [tgt, setTgt] = useState({ target: 12, remaining: 1 })
  const [g, setG] = useState<any>({ subject: '', title: '', value: '', max: 20, coef: 1 })
  const subAvg = subjects.map(s => ({ s, avg: weightedAverage(grades.filter(x => x.parent_id === s.id).map(x => ({ value: Number(x.value), max: Number(x.max || 20), coef: Number(x.coef || 1) })), scale) }))
  const overall = weightedAverage(subAvg.filter(x => x.avg !== null).map(x => ({ value: x.avg, max: scale, coef: Number(x.s.coef || 1) })), scale)
  const rows = subAvg.filter(x => x.avg !== null).map(x => ({ value: x.avg, max: scale, coef: Number(x.s.coef || 1) }))
  const need = neededFor(rows, tgt.remaining, tgt.target, scale)
  return <div className="grid2">
    <Card title={t('ws_average')} icon="🎓">
      <p className="rm-big center">{overall ?? '—'} <small>/ {scale}</small></p>
      <div className="chips center">{[20, 10, 100, 4].map(sc => <button key={sc} className={`chip ${scale === sc ? 'on' : ''}`} onClick={() => setScale(sc)}>/{sc}</button>)}</div>
      <ul className="simple">{subAvg.map(({ s, avg }) => <li key={s.id}>{s.icon} {s.title} <small className="muted">×{s.coef || 1}</small> — <b>{avg ?? '—'}</b>
        <input type="number" min={0} step={0.5} className="num mini" value={s.coef || 1} title={t('ws_coef')} onChange={e => save('subject', { ...s, coef: Number(e.target.value) || 1 })} /></li>)}</ul>
      <p className="muted small">{t('ws_grades_hint')}</p>
    </Card>
    <Card title={t('ws_add_grade')} icon="➕">
      <select value={g.subject} onChange={e => setG({ ...g, subject: e.target.value })}><option value="">{t('ws_pick_subject')}</option>{subjects.map(s => <option key={s.id} value={s.id}>{s.icon} {s.title}</option>)}</select>
      <input value={g.title} onChange={e => setG({ ...g, title: e.target.value })} placeholder={t('ws_grade_title_ph')} />
      <div className="row"><input type="number" className="num" value={g.value} onChange={e => setG({ ...g, value: e.target.value })} placeholder="15" /><span>/</span><input type="number" className="num" value={g.max} onChange={e => setG({ ...g, max: Number(e.target.value) })} /><span>×</span><input type="number" className="num" value={g.coef} onChange={e => setG({ ...g, coef: Number(e.target.value) })} /></div>
      <Btn kind="primary" onClick={() => { if (g.subject && g.value !== '') { save('grade', { domain: 'learning', parent_id: g.subject, title: g.title || t('ws_grade'), value: Number(g.value), max: g.max, coef: g.coef }); setG({ ...g, title: '', value: '' }) } }}>{t('add')}</Btn>
      <ul className="simple small">{grades.slice(-8).reverse().map(x => <li key={x.id}>{subjects.find(s => s.id === x.parent_id)?.title}: {x.title} — {x.value}/{x.max} ×{x.coef} <DeleteRec id={x.id} onDone={() => {}} /></li>)}</ul>
    </Card>
    <Card title={t('ws_what_need')} icon="🎯">
      <div className="row"><Field label={t('ws_target')}><input type="number" className="num" value={tgt.target} onChange={e => setTgt({ ...tgt, target: Number(e.target.value) })} /></Field><Field label={t('ws_remaining_coef')}><input type="number" className="num" value={tgt.remaining} onChange={e => setTgt({ ...tgt, remaining: Number(e.target.value) })} /></Field></div>
      <p>{need === null ? '—' : need > scale ? t('ws_need_impossible', { n: need }) : need <= 0 ? t('ws_need_reached') : t('ws_need', { n: need, s: scale })}</p>
    </Card>
  </div>
}

// ───────────── linked notes ─────────────
function Notes() {
  const { t } = useApp()
  const { current } = useSpace()
  const notes = useRecs('knote', x => !current || x.space_id === current.id, [current?.id]).sort((a, b) => String(b.updated_at || '').localeCompare(String(a.updated_at || '')))
  const save = useSaveRec()
  const [q, setQ] = useState(''), [sel, setSel] = useState<string | null>(null)
  const open = (title: string) => { const n = notes.find(x => x.title.toLowerCase() === title.toLowerCase()); if (n) setSel(n.id); else { const id = crypto.randomUUID(); save('knote', { id, domain: 'learning', title, body: '', space_id: current?.id || null }); setSel(id) } }
  const n = notes.find(x => x.id === sel)
  if (n) {
    const links = noteLinks(n.body), back = backlinks(n.title, notes).filter(x => x.id !== n.id)
    return <div>
      <Btn kind="ghost" onClick={() => setSel(null)}>‹ {t('ws_notes')}</Btn>
      <input className="note-title" value={n.title} onChange={e => save('knote', { ...n, title: e.target.value })} />
      <AutoText rows={12} value={n.body || ''} placeholder={t('ws_note_ph')} onSave={v => save('knote', { ...n, body: v })} />
      {links.length > 0 && <p className="small">🔗 {links.map(l => <button key={l} className="chip" onClick={() => open(l)}>{l}</button>)}</p>}
      {back.length > 0 && <Card title={t('ws_backlinks')} icon="↩️"><ul className="simple small">{back.map(b => <li key={b.id} onClick={() => setSel(b.id)}>{b.title}</li>)}</ul></Card>}
      <p className="muted small">{t('ws_links_hint')}</p>
      <DeleteRec id={n.id} onDone={() => setSel(null)} />
    </div>
  }
  const list = notes.filter(x => !q || (x.title + ' ' + (x.body || '')).toLowerCase().includes(q.toLowerCase()))
  return <div>
    <div className="row"><input value={q} onChange={e => setQ(e.target.value)} placeholder={'🔎 ' + t('ws_note_search')} onKeyDown={e => { if (e.key === 'Enter' && q.trim() && !list.length) open(q.trim()) }} /><Btn kind="primary" onClick={() => open(q.trim() || t('ws_new_note'))}>＋</Btn></div>
    {list.length ? <div className="entries">{list.map(x => <Card key={x.id} onClick={() => setSel(x.id)} title={x.title}><p className="clip">{x.body}</p><small className="muted">↩️ {backlinks(x.title, notes).length}</small></Card>)}</div> : <Empty>{t('ws_notes_empty')}</Empty>}
  </div>
}

// ───────────── reading ─────────────
function Reading() {
  const { t, today } = useApp()
  const books = useRecs('book')
  const save = useSaveRec()
  const [f, setF] = useState({ title: '', author: '', pages: '' }), [quote, setQuote] = useState<Record<string, string>>({})
  const order = { reading: 0, want: 1, done: 2 } as any
  return <div>
    <div className="row wrap"><input value={f.title} onChange={e => setF({ ...f, title: e.target.value })} placeholder={t('rd_title')} /><input value={f.author} onChange={e => setF({ ...f, author: e.target.value })} placeholder={t('rd_author')} /><input type="number" className="num" value={f.pages} onChange={e => setF({ ...f, pages: e.target.value })} placeholder={t('rd_pages')} />
      <Btn kind="primary" onClick={() => { if (f.title) { save('book', { domain: 'learning', title: f.title, author: f.author, pages: Number(f.pages) || null, page: 0, status: 'want' }); setF({ title: '', author: '', pages: '' }) } }}>＋</Btn></div>
    {books.length ? <div className="entries">{[...books].sort((a, b) => order[a.status] - order[b.status]).map(b => <Card key={b.id} title={<>📖 {b.title} <small className="muted">{b.author}</small></>}>
      <Chips options={['want', 'reading', 'done'] as const} value={b.status || 'want'} onChange={v => save('book', { ...b, status: v, ...(v === 'done' ? { finished: today, page: b.pages || b.page } : {}) })} render={o => t('rs_' + o)} />
      {b.pages > 0 && <div className="row"><div className="bal-track"><i style={{ width: `${Math.round((Number(b.page || 0) / b.pages) * 100)}%` }} /></div><input type="number" className="num" value={b.page || 0} onChange={e => save('book', { ...b, page: Math.min(b.pages, Number(e.target.value)) })} /><small>/ {b.pages}</small></div>}
      {(b.quotes || []).map((q: string, i: number) => <p key={i} className="kid-quote">«{q}»</p>)}
      <div className="row"><input value={quote[b.id] || ''} onChange={e => setQuote({ ...quote, [b.id]: e.target.value })} placeholder={t('rd_quote_ph')} /><Btn onClick={() => { if (quote[b.id]) { save('book', { ...b, quotes: [...(b.quotes || []), quote[b.id]] }); setQuote({ ...quote, [b.id]: '' }) } }}>＋</Btn></div>
    </Card>)}</div> : <Empty>{t('rd_empty')}</Empty>}
  </div>
}

// ───────────── goals (OKR) ─────────────
function Goals() {
  const { t, today, lang } = useApp()
  const { current } = useSpace()
  const goals = useRecs('goal', g => !current || g.space_id === current.id, [current?.id])
  const save = useSaveRec()
  const [n, setN] = useState('')
  return <div>
    <div className="row"><input value={n} onChange={e => setN(e.target.value)} placeholder={t('gl_ph')} /><Btn kind="primary" onClick={() => { if (n.trim()) { save('goal', { domain: 'work', title: n.trim(), deadline: addDays(today, 90), krs: [], space_id: current?.id || null }); setN('') } }}>＋</Btn></div>
    <p className="muted small">{t('gl_hint')}</p>
    {goals.length ? <div className="entries">{goals.map(g => { const krs: Row[] = g.krs || []; const prog = krs.length ? krs.reduce((a, k) => a + krProgress(k), 0) / krs.length : 0
      return <Card key={g.id} title={<>🎯 {g.title}</>} action={<Ring value={prog} label={Math.round(prog * 100) + '%'} />}>
        <p className="muted small">⏳ <input type="date" value={g.deadline || ''} onChange={e => save('goal', { ...g, deadline: e.target.value })} /> {g.deadline ? `(${t('in_days', { n: daysLeft(g.deadline, today) })})` : ''}</p>
        <ul className="krs">{krs.map((k, i) => <li key={i}><span>{k.t}</span>
          <div className="row"><div className="bal-track"><i style={{ width: `${Math.round(krProgress(k) * 100)}%` }} /></div>
            <input type="number" className="num mini" value={k.current ?? k.start ?? 0} onChange={e => save('goal', { ...g, krs: krs.map((x, j) => j === i ? { ...x, current: Number(e.target.value) } : x) })} /><small>/ {k.target} {k.unit || ''}</small>
            <button className="link" onClick={() => save('goal', { ...g, krs: krs.filter((_, j) => j !== i) })}>✕</button></div></li>)}</ul>
        <KrAdd onAdd={kr => save('goal', { ...g, krs: [...krs, kr] })} />
        <DeleteRec id={g.id} onDone={() => {}} />
      </Card> })}</div> : <Empty>{t('gl_empty')}</Empty>}
    <p className="muted small">{fmtDate(today, lang, { month: 'long', year: 'numeric' })}</p>
  </div>
}
function KrAdd({ onAdd }: { onAdd: (k: any) => void }) {
  const { t } = useApp()
  const [k, setK] = useState({ t: '', start: 0, target: 10, unit: '' })
  return <div className="row wrap"><input value={k.t} onChange={e => setK({ ...k, t: e.target.value })} placeholder={t('gl_kr_ph')} /><input type="number" className="num" value={k.start} onChange={e => setK({ ...k, start: Number(e.target.value) })} title={t('gl_start')} /><span>→</span><input type="number" className="num" value={k.target} onChange={e => setK({ ...k, target: Number(e.target.value) })} title={t('gl_target')} /><input className="num" value={k.unit} onChange={e => setK({ ...k, unit: e.target.value })} placeholder={t('gl_unit')} />
    <Btn onClick={() => { if (k.t.trim()) { onAdd({ ...k, current: k.start }); setK({ t: '', start: 0, target: 10, unit: '' }) } }}>＋</Btn></div>
}
