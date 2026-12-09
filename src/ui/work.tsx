// 💼📚 Work & Study — one universal system for any student, learner, employee, freelancer or founder.
// Dashboard · Projects (kanban, deadlines, time & earnings → budget) · Focus (timer that respects prayer times
// if wanted, golden hours) · Study (subjects, units, reverse exam plan into the agenda) · Cards (spaced repetition)
// · Grades (coefficients, "what do I need?") · Notes ([[links]] + backlinks) · Reading · Goals (OKR).
import { useEffect, useState } from 'react'
import { addDays, nowTimeIn, toMin, weekDays } from '../lib/dates'
import { backlinks, daysLeft, examPlan, fitSession, goldenHours, isDue, minutesToNextPrayer, neededFor, noteLinks, previews, review, studyStreak, timeByProject, weightedAverage, type Grade } from '../lib/learn'
import { timesForProfile } from '../lib/prayer'
import type { Row } from '../lib/tables'
import { AutoText, Btn, Card, Chips, Empty, Field, Modal, fmtDate, fmtMoney, useApp, useRows } from './core'
import { useRecs, useSaveRec } from './records'
import { DeleteRec } from './home2'
import { PlanForm } from './worship'
import { ItemForm, challengeProgress } from './items'
import { HealthBadge, SpaceBar, SpaceHome, SpacesOverview, spaceOf, useProjectHealth, useSpace } from './spaces'
import { WebButton } from './web'
import { TxForm } from './budget'
import { asToken, norm, parseTags, tagKey } from '../lib/tags'
import { PauseCard } from './pauses'

const STAGES = ['todo', 'doing', 'done'] as const
const WORK_TABS = ['dash', 'projects', 'focus', 'notes'] as const
const LEARN_TABS = ['dash', 'study', 'focus', 'cards', 'grades', 'notes', 'reading'] as const

/** Work and learning are two different worlds: work = organisations/spaces → projects → tasks; learning = what I learn, how and when. */
export function WorkStudyScreen({ domain }: { domain: 'work' | 'learning' }) {
  const { t, nav, go, profile } = useApp()
  const tracks = useRecs('subject')
  const work = domain === 'work'
  const showGrades = isAcademicStage(profile.learn_profile?.stage) || profile.learn_profile?.focus === 'academic' || tracks.some(x => x.ltype === 'academic')
  const tabs: readonly string[] = work ? WORK_TABS : LEARN_TABS.filter(k => k !== 'grades' || showGrades)
  const typed = work && (nav.sub || '').startsWith('projects-') ? (nav.sub || '').slice(9) : null
  const tab = typed ? 'projects' : tabs.includes(nav.sub || '') ? nav.sub! : 'dash'
  const px = work ? 'wk_' : 'ln_'
  return <div>
    <PauseCard part={!work || typed === 'learning' ? 'learning' : 'work'} />
    {work && (!typed || typed === 'work') && <SpaceBar />}
    {!(typed && typed !== 'work') && <div className="ws-tabs">{tabs.map(k => <button key={k} className={k === tab ? 'on' : ''} onClick={() => go({ sub: k, id: undefined }, true)}>{t(px + k)}</button>)}</div>}
    {work ? <>
      {tab === 'dash' && <Dashboard />}
      {tab === 'projects' && <Projects domain="work" />}
      {tab === 'focus' && <Focus domain="work" />}
      {tab === 'notes' && <Notes domain="work" />}
    </> : <>
      {tab === 'dash' && <LearnDashboard />}
      {tab === 'study' && <Study />}
      {tab === 'focus' && <Focus domain="learning" />}
      {tab === 'cards' && <Cards />}
      {tab === 'grades' && <Grades />}
      {tab === 'notes' && <Notes domain="learning" />}
      {tab === 'reading' && <Reading />}
    </>}
  </div>
}

// ───────────── dashboard ─────────────
function Dashboard() {
  const { current } = useSpace()
  return current ? <SpaceHome s={current} /> : <><SpacesOverview /><WorkDashboard /></>
}
const isWorkSession = (s: Row) => s.domain !== 'learning'
function WorkDashboard() {
  const { t, today, lang, go } = useApp()
  const sessions = useRecs('session', isWorkSession), projects = useRecs('project', p => p.domain !== 'learning'), goals = useRecs('goal')
  const week = weekDays(today)
  const todayMin = sessions.filter(s => s.current_date_ === today).reduce((a, s) => a + Number(s.minutes || 0), 0)
  const weekMin = sessions.filter(s => week.includes(s.current_date_)).reduce((a, s) => a + Number(s.minutes || 0), 0)
  const activeN = projects.filter(p => (p.status || 'active') === 'active').length
  const golden = goldenHours(sessions).slice(0, 3)
  const deadlines = [
    ...projects.filter(p => p.deadline && p.status !== 'done').map(p => ({ k: 'p', id: p.id, title: (p.icon || '💼') + ' ' + p.title, d: p.deadline })),
    ...goals.filter(g => g.deadline && g.deadline >= today).map(g => ({ k: 'g', id: g.id, title: '🎯 ' + g.title, d: g.deadline })),
  ].filter(x => daysLeft(x.d, today)! <= 21).sort((a, b) => a.d.localeCompare(b.d))
  const next = projects.filter(p => (p.status || 'active') === 'active').map(p => ({ p, n: p.next_action })).filter(x => x.n)
  return <div className="grid2">
    <Card title={t('ws_today')} icon="📊">
      <div className="row around">
        <div className="stat"><b className="rm-big">{activeN}</b><small>{t('wk_active_projects')}</small></div>
        <div className="stat"><b className="rm-big">{todayMin}</b><small>{t('ws_min_today')}</small></div>
        <div className="stat"><b className="rm-big">{Math.round(weekMin / 6) / 10}</b><small>{t('ws_hours_week')}</small></div>
      </div>
      <div className="row wrap"><Btn kind="primary" onClick={() => go({ sub: 'focus' })}>⏱️ {t('ws_start_focus')}</Btn><Btn onClick={() => go({ sub: 'projects' })}>💼 {t('wk_projects')}</Btn></div>
    </Card>
    <Card title={t('ws_deadlines')} icon="⏳">{deadlines.length ? <ul className="simple">{deadlines.map(x => { const n = daysLeft(x.d, today)!; return <li key={x.k + x.id} className={n <= 3 ? 'warn' : ''} onClick={() => x.k === 'p' && go({ sub: 'projects', id: x.id })}><b>{n === 0 ? t('today') : t('in_days', { n })}</b> — {x.title} <small className="muted">{fmtDate(x.d, lang, { day: 'numeric', month: 'short' })}</small></li> })}</ul> : <Empty>{t('ws_no_deadlines')}</Empty>}</Card>
    <Card title={t('ws_next_actions')} icon="➡️">{next.length ? <ul className="simple">{next.map(x => <li key={x.p.id} onClick={() => go({ sub: 'projects', id: x.p.id })}>{x.p.icon || '💼'} <b>{x.p.title}</b>: {x.n}</li>)}</ul> : <p className="muted small">{t('ws_next_hint')}</p>}</Card>
    <Card title={t('ws_golden')} icon="🌟">{golden.length ? <><ul className="simple">{golden.map(g => <li key={g.hour}><b dir="ltr">{String(g.hour).padStart(2, '0')}:00</b> — {t('ws_quality')} {g.avg}/5 · {g.sessions} {t('ws_sessions')}</li>)}</ul><p className="muted small">{t('ws_golden_hint')}</p></> : <p className="muted small">{t('ws_golden_empty')}</p>}</Card>
    <p className="muted small">{t('ws_intro_work')}</p>
  </div>
}

function LearnDashboard() {
  const { t, today, lang, go, profile } = useApp()
  const sessions = useRecs('session', s => s.domain === 'learning'), cards = useRecs('card'), exams = useRecs('exam'), tracks = useRecs('subject', x => x.status !== 'done')
  if (!profile.learn_profile?.stage) return <LearnProfileForm />
  const week = weekDays(today)
  const todayMin = sessions.filter(s => s.current_date_ === today).reduce((a, s) => a + Number(s.minutes || 0), 0)
  const weekMin = sessions.filter(s => week.includes(s.current_date_)).reduce((a, s) => a + Number(s.minutes || 0), 0)
  const due = cards.filter(c => isDue(c, today)).length
  const days = new Set([...sessions.map(s => s.current_date_), ...cards.filter(c => c.last_review).map(c => c.last_review)])
  const streak = studyStreak(days, today)
  const wd = new Date(today + 'T12:00:00').getDay()
  const todays = tracks.filter(x => x.schedule === 'fixed' && (x.days || []).includes(wd))
  const behind = tracks.filter(x => x.schedule !== 'fixed' && Number(x.hours_week) > 0).map(x => ({ x, m: sessions.filter(s => s.parent_id === x.id && week.includes(s.current_date_)).reduce((a, s) => a + Number(s.minutes || 0), 0) })).filter(o => o.m < Number(o.x.hours_week) * 60)
  const upcoming = exams.filter(e => e.current_date_ >= today && daysLeft(e.current_date_, today)! <= 30).sort((a, b) => a.current_date_.localeCompare(b.current_date_))
  return <div className="grid2">
    <Card title={t('ln_dash')} icon="📚">
      <div className="row around">
        <div className="stat"><b className="rm-big">{todayMin}</b><small>{t('ws_min_today')}</small></div>
        <div className="stat"><b className="rm-big">{Math.round(weekMin / 6) / 10}</b><small>{t('ws_hours_week')}</small></div>
        <div className="stat"><b className="rm-big">{streak}</b><small>{t('ws_streak')}</small></div>
      </div>
      <div className="row wrap"><Btn kind="primary" onClick={() => go({ sub: 'focus' })}>⏱️ {t('ln_focus')}</Btn>{due > 0 && <Btn onClick={() => go({ sub: 'cards' })}>🃏 {t('ws_cards_due', { n: due })}</Btn>}</div>
    </Card>
    <Card title={t('ln_today_slots')} icon="📅">{todays.length ? <ul className="simple">{todays.map(x => <li key={x.id} onClick={() => go({ sub: 'study', id: x.id })}>{x.icon || ltIcon(x.ltype)} <b>{x.title}</b>{x.time ? ' — ' + x.time : ''}</li>)}</ul> : <p className="muted small">{t('ln_no_slots')}</p>}</Card>
    <Card title={t('ln_week_flex')} icon="🌊">{behind.length ? <ul className="simple">{behind.map(({ x, m }) => <li key={x.id} onClick={() => go({ sub: 'study', id: x.id })}>{x.icon || ltIcon(x.ltype)} <b>{x.title}</b> <small className="muted">{t('lt_week_progress', { a: Math.round(m / 6) / 10, b: x.hours_week })}</small></li>)}</ul> : <p className="muted small">{tracks.length ? t('ln_flex_ok') : t('lt_empty')}</p>}</Card>
    {upcoming.length > 0 && <Card title={t('ws_exams')} icon="📝"><ul className="simple">{upcoming.map(e => { const n = daysLeft(e.current_date_, today)!; return <li key={e.id} className={n <= 3 ? 'warn' : ''}><b>{n === 0 ? t('today') : t('in_days', { n })}</b> — {tracks.find(s => s.id === e.parent_id)?.title} · {e.title} <small className="muted">{fmtDate(e.current_date_, lang, { day: 'numeric', month: 'short' })}</small></li> })}</ul></Card>}
    <Btn className="wide" onClick={() => go({ sub: 'study' })}>📚 {t('ln_study')} ({tracks.length})</Btn>
  </div>
}

// ───────────── projects ─────────────
const PSTATUS = ['idea', 'active', 'paused', 'done'] as const
/** Every project of her life has a type; learning projects open the learning tools. */
export const PTYPES: [string, string][] = [['work', '💼'], ['learning', '🎓'], ['family', '👨‍👩‍👧'], ['personal', '👤'], ['faith', '🕌']]
const FAMILY_FOR = ['kids', 'parents', 'relatives', 'home', 'other'] as const
export const ptypeOf = (p: Row) => p.ptype === 'self' ? 'personal' : p.ptype || 'work'
const ptIcon = (k: string) => (PTYPES.find(x => x[0] === k) || PTYPES[3])[1]
/** Quick starts per type: a project, optionally with its daily/weekly habit or challenge. */
interface Tpl { k: string; type: string; icon: string; habit?: { freq: 'daily' | 'weekly'; interval: number; byweekday?: number[] }; days?: number; domain?: string; open?: 'wird' | 'hifz' | 'track' }
export const TEMPLATES: Tpl[] = [
  { k: 'waqf', type: 'faith', icon: '🕌' }, { k: 'halaqa', type: 'faith', icon: '📖' }, { k: 'charity', type: 'faith', icon: '🤝' }, { k: 'umrah', type: 'faith', icon: '🕋' }, { k: 'ilm', type: 'faith', icon: '🎓', open: 'track' },
  { k: 'declutter', type: 'personal', icon: '🧹' }, { k: 'book_write', type: 'personal', icon: '✍️' }, { k: 'books', type: 'personal', icon: '📚' }, { k: 'skill', type: 'personal', icon: '🍳', open: 'track' },
  { k: 'kids_project', type: 'family', icon: '👧' }, { k: 'home_reno', type: 'family', icon: '🏡' }, { k: 'family_trip', type: 'family', icon: '✈️' }, { k: 'family_event', type: 'family', icon: '🎉' },
  { k: 'course', type: 'learning', icon: '💻', open: 'track' }, { k: 'language', type: 'learning', icon: '🗣️', open: 'track' }, { k: 'degree', type: 'learning', icon: '🎓', open: 'track' },
]
function TypeHeader({ type, onCreate }: { type: string; onCreate: (tpl: string) => void }) {
  const { t, go } = useApp()
  const [plan, setPlan] = useState<'wird' | 'hifz' | null>(null)
  const [track, setTrack] = useState(false)
  const tpls = TEMPLATES.filter(x => x.type === type)
  return <Card className="type-head" title={t('pt_' + type)} icon={ptIcon(type)}>
    <p className="muted small">{t('pth_' + type)}</p>
    {tpls.length > 0 && <><p className="small"><b>{t('tp_quick')}</b></p><div className="tpl-grid">{tpls.map(x => <button key={x.k} onClick={() => x.open === 'track' ? setTrack(true) : x.open ? setPlan(x.open) : onCreate(x.k)}>
      <span>{x.icon}</span><small>{t('tp_' + x.k)}</small>{x.days ? <i>{t('ch_days', { n: x.days })}</i> : null}</button>)}</div></>}
    {type === 'faith' && <p className="muted small">🕌 {t('pth_faith_link')} <button className="link" onClick={() => go({ domain: 'worship', sub: 'myprojects' })}>{t('wp_worship')} ›</button></p>}
    {plan && <PlanForm track={plan} onClose={() => setPlan(null)} onSaved={id => { setPlan(null); go({ domain: 'worship', sub: 'quran', id: 'plan:' + id }) }} />}
    {track && <TrackForm initial={{ id: '' as any, ltype: type === 'faith' ? 'religious' : 'skill', schedule: 'flexible', methods: [], level: 'beginner' }} onClose={() => setTrack(false)} onCreated={id => go({ domain: 'learning', sub: 'study', id })} />}
  </Card>
}
const PORDER: [string, string][] = [['active', '🚀'], ['idea', '💡'], ['paused', '⏸️'], ['done', '🏆']]
const P_STAGES = ['idea', 'dream', 'goal', 'plan', 'doing', 'done'] as const
const P_ICON: Record<string, string> = { idea: '💡', dream: '🌟', goal: '🎯', plan: '🗺️', doing: '🚀', done: '🏆' }
export const projectStage = (p: Row, started: boolean) => p.status === 'done' ? 'done' : p.stage6 || ((p.status || 'active') === 'idea' ? 'idea' : started ? 'doing' : 'plan')
/** The six stages on every project; «did it come true?» uses the success criterion, then it goes to «إنجازاتي». */
function ProjectStages({ p, tasksDone }: { p: Row; tasksDone: number }) {
  const { t, today, toast } = useApp()
  const save = useSaveRec()
  const sessions = useRecs('session', s => s.parent_id === p.id, [p.id])
  const st = projectStage(p, tasksDone > 0 || sessions.length > 0)
  const [check, setCheck] = useState(false)
  return <>
    <div className="stepper">{P_STAGES.map(s => <span key={s} className={`${s === st ? 'on' : ''} ${P_STAGES.indexOf(s) < P_STAGES.indexOf(st as any) ? 'past' : ''}`}><span>{P_ICON[s]}</span><small>{t('sg_' + s)}</small></span>)}</div>
    {p.success_criteria && <p className="small">✔️ {t('dr_success')}: <b>{p.success_criteria}</b></p>}
    {st !== 'done' && (p.status || 'active') !== 'idea' && <button className="link small" onClick={() => setCheck(true)}>🏆 {t('dn2_check')}</button>}
    {check && <Modal title={'🏆 ' + t('dn2_check')} onClose={() => setCheck(false)}><div className="form">
      <p>{p.success_criteria ? t('dc_question', { c: p.success_criteria }) : t('dc_question_free')}</p>
      <div className="row end"><Btn onClick={() => setCheck(false)}>{t('dc_not_yet')}</Btn><Btn kind="primary" onClick={() => { save('project', { ...p, status: 'done', stage6: 'done', done_on: today }); toast('🏆 ' + t('dr_achieved_toast')); setCheck(false) }}>🏆 {t('dc_yes')}</Btn></div>
    </div></Modal>}
  </>
}
function Projects({ domain }: { domain: string }) {
  const { t, nav, go, today, lang } = useApp()
  const { spaces, current } = useSpace()
  const projects = useRecs('project', p => p.domain !== 'learning')
  const sessions = useRecs('session')
  const health = useProjectHealth()
  const [creating, setCreating] = useState<string | null>(null)
  const fixed = (nav.sub || '').startsWith('projects-') ? (nav.sub || '').slice(9) : null
  const [ptype0, setPtype] = useState<string>('all')
  const ptype = fixed || ptype0
  const [picker, setPicker] = useState<string | null>(null)
  const [trackForm, setTrackForm] = useState<any>(null)
  const tracks = useRecs('subject')
  const people = useRows('people')
  if (nav.id && projects.some(p => p.id === nav.id)) return <ProjectView p={projects.find(p => p.id === nav.id)!} />
  const time = timeByProject(sessions, projects, today.slice(0, 7) + '-01')
  const all: Row[] = [...projects, ...tracks.map(x => ({ ...x, ptype: 'learning', _track: true, status: x.status === 'done' ? 'done' : 'active' }) as Row)]
  const inScope = all.filter(p => (!current || (ptypeOf(p) === 'work' && p.space_id === current.id)) && (ptype === 'all' || ptypeOf(p) === ptype))
  const tcount = (k: string) => all.filter(p => !current || (ptypeOf(p) === 'work' && p.space_id === current.id)).filter(p => k === 'all' || ptypeOf(p) === k).length
  const startNew = (status: string) => { if (ptype !== 'all') { ptype === 'learning' ? setTrackForm({ ltype: 'skill', schedule: 'flexible', methods: [], level: 'beginner', start: today }) : setCreating(status + ':' + ptype) } else setPicker(status) }
  const row = (p: Row) => { if (p._track) return <button key={p.id} className="proj-row" onClick={() => go({ domain: 'learning', sub: 'study', id: p.id })}>
      <span className="pr-ic">{p.icon || '🎓'}</span><span className="pr-main"><b>{p.title}</b><small className="muted">🎓 {t('pt_learning')}{p.level ? ' · ' + t('lv2_' + p.level) : ''}</small></span><span /><span className="pr-go">‹</span></button>
    const h = health(p); const sp = !current && spaces.length > 0 ? spaceOf(p, spaces) : null
    return <button key={p.id} className="proj-row" onClick={() => go({ id: p.id })}>
      <span className="pr-ic">{p.icon || '💼'}</span>
      <span className="pr-main"><b>{p.title}</b><small className="muted">{ptIcon(ptypeOf(p))} {ptypeOf(p) === 'family' ? t('pf_' + (p.for || 'other')) + (people.find(x => x.id === p.person_id) ? ' · ' + people.find(x => x.id === p.person_id)!.name : '') : t('pt_' + ptypeOf(p))}{sp ? ' · ' + sp.icon + ' ' + sp.title : ''}{p.deadline ? (sp ? ' · ' : '') + '⏳ ' + fmtDate(p.deadline, lang, { day: 'numeric', month: 'short' }) : ''}{time.get(p.id)?.minutes ? ` · ⏱️ ${Math.round(time.get(p.id)!.minutes / 6) / 10} h` : ''}{p.next_action && (p.status || 'active') === 'active' ? ' · ➡️ ' + p.next_action : ''}</small>
        {(p.status || 'active') === 'active' && <span className="bal-track"><i style={{ width: `${Math.round(h.progress * 100)}%` }} /></span>}</span>
      {(p.status || 'active') === 'active' ? <HealthBadge h={h.h} /> : <span />}<span className="pr-go">‹</span>
    </button> }
  return <div>
    <Btn kind="primary" className="wide" onClick={() => startNew('active')}>＋ {t('ws_new_project_btn')}</Btn>
    {fixed && <TypeHeader type={fixed} onCreate={k => setCreating('active:' + fixed + ':' + k)} />}
    {!current && !fixed && <div className="filter-row">{[['all', '✦'] as [string, string], ...PTYPES].map(([k, ic]) => <button key={k} className={`fchip ${ptype === k ? 'on' : ''}`} onClick={() => setPtype(k)}>{ic} {t(k === 'all' ? 'ps_all' : 'pt_' + k)} <b>{tcount(k)}</b></button>)}</div>}
    {!inScope.length && <Empty>{t('ws_no_projects_hint')}</Empty>}
    {PORDER.map(([st, ic]) => { const ps = inScope.filter(p => (p.status || 'active') === st)
      if (!ps.length && st !== 'idea') return null
      const body = <div className="proj-list">{ps.map(row)}{st === 'idea' && <button className="proj-row add-idea" onClick={() => startNew('idea')}><span className="pr-ic">＋</span><span className="pr-main"><small className="muted">{t('wk_add_idea')}</small></span></button>}</div>
      return st === 'done' ? <details key={st} className="ps-sec"><summary><h4 className="ps-h">{ic} {t('wk_sec_' + st)} <small>{ps.length}</small></h4></summary>{body}</details>
        : (st === 'idea' && !ps.length && !inScope.length) ? null : <section key={st} className="ps-sec"><h4 className="ps-h">{ic} {t('wk_sec_' + st)} <small>{ps.length}</small></h4>{body}</section> })}
    <p className="muted small">{t('wk_status_hint')}</p>
    {picker && <Modal title={t('pt_pick')} onClose={() => setPicker(null)}><div className="type-pick">{PTYPES.map(([k, ic]) => <button key={k} className="life-tile" onClick={() => { const st = picker; setPicker(null); k === 'learning' ? setTrackForm({ ltype: 'skill', schedule: 'flexible', methods: [], level: 'beginner', start: today }) : setCreating(st + ':' + k) }}>
      <span className="lt-ic">{ic}</span><b>{t('pt_' + k)}</b><small>{t('pt_' + k + '_hint')}</small></button>)}</div></Modal>}
    {creating && <Modal title={'＋ ' + t(creating.startsWith('idea') ? 'wk_add_idea' : 'ws_new_project_btn')} onClose={() => setCreating(null)}><ProjectForm template={creating.split(':')[2]} p={{ domain, status: creating.split(':')[0], ptype: creating.split(':')[1], id: '' as any, icon: creating.split(':')[1] === 'work' ? current?.icon || '💼' : ptIcon(creating.split(':')[1]), space_id: creating.split(':')[1] === 'work' ? current?.id || null : null, start: today, phases: [] }} onClose={() => setCreating(null)} onCreated={id => { setCreating(null); go({ id }) }} /></Modal>}
    {trackForm && <TrackForm initial={trackForm} onClose={() => setTrackForm(null)} onCreated={id => go({ domain: 'learning', sub: 'study', id })} />}
  </div>
}

function ProjectView({ p }: { p: Row }) {
  const { t, go, store, today, lang, profile, toast } = useApp()
  const { spaces, setCurrent } = useSpace()
  const space = spaceOf(p, spaces)
  const save = useSaveRec()
  const health = useProjectHealth()(p)
  const tasks = useRows('items', i => i.parent_id === p.id && i.kind === 'task', [p.id])
  const habits = useRows('items', i => i.parent_id === p.id && !!i.recurrence && i.kind !== 'task', [p.id])
  const hevents = useRows('item_events')
  const [habitForm, setHabitForm] = useState<any>(null)
  const sessions = useRecs('session', s => s.parent_id === p.id, [p.id])
  const phases: string[] = p.phases || []
  const [phase, setPhase] = useState<string>('all')
  const [taskForm, setTaskForm] = useState<any>(null), [edit, setEdit] = useState(false), [phaseForm, setPhaseForm] = useState(false), [view, setView] = useState<'board' | 'list'>('list')
  const stageOf = (x: Row) => x.status === 'done' ? 'done' : (x.stage || 'todo')
  const move = (x: Row, st: string) => { const before = { ...x }; store.save('items', { ...x, stage: st, status: st === 'done' ? 'done' : 'open' }); toast(t('st_moved_' + st), () => store.save('items', before)) }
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
  const done = tasks.filter(x => x.status === 'done').length
  const newTask = () => setTaskForm({ phase: phase === 'all' ? (phases[0] || '') : phase })
  const TaskRow = ({ x }: { x: Row }) => { const st = stageOf(x); return <li className={`task-row st-${st}`}>
    <button className="tr-check" onClick={() => move(x, st === 'done' ? 'todo' : 'done')} aria-label={t('st_done')}>{st === 'done' ? '✓' : ''}</button>
    <span className="tr-main" onClick={() => setTaskForm(x)}><b>{x.title}</b><small className="muted">{[x.phase, x.current_date_ ? '📅 ' + fmtDate(x.current_date_, lang, { day: 'numeric', month: 'short' }) : '', x.priority === 'critical' ? '🔴' : x.priority === 'important' ? '🟠' : ''].filter(Boolean).join(' · ')}</small></span>
    {st !== 'done' && <button className={`tr-doing ${st === 'doing' ? 'on' : ''}`} onClick={() => move(x, st === 'doing' ? 'todo' : 'doing')}>{st === 'doing' ? '◐ ' + t('st_doing') : '▶ ' + t('st_start')}</button>}
  </li> }
  return <div>
    <div className="crumbs"><Btn kind="ghost" onClick={() => go({ id: undefined })}>‹ {t('ws_projects')}</Btn>{space && <button className="link" style={{ color: space.color }} onClick={() => { setCurrent(space.id); go({ sub: 'dash', id: undefined }) }}>{space.icon} {space.title}</button>}</div>
    <Card className="proj-head">
      <h2>{p.icon || '💼'} {p.title}</h2>
      <ProjectStages p={p} tasksDone={done} />
      <p className="muted small"><HealthBadge h={health.h} /> · {t('ps_' + (p.status || 'active'))}{p.client ? ' · ' + p.client : ''}{p.deadline ? ' · ⏳ ' + fmtDate(p.deadline, lang, { day: 'numeric', month: 'long' }) + ` (${t('in_days', { n: daysLeft(p.deadline, today) })})` : ''}</p>
      <div className="row"><span className="bal-track grow"><i style={{ width: `${Math.round(health.progress * 100)}%` }} /></span><small>{done}/{tasks.length}</small></div>
      <div className="action-row">
        <Btn kind="primary" onClick={newTask}>＋ {t('ws_add_task')}</Btn>
        <Btn onClick={() => setPhaseForm(true)}>＋ {t('ws_add_phase')}</Btn>
        <WebButton sym="#" name={p.title} />
        <Btn onClick={() => go({ sub: 'focus', id: p.id })}>⏱️ {t('ws_focus')}</Btn>
        <Btn onClick={() => setEdit(true)}>✎ {t('edit')}</Btn>
      </div>
    </Card>
    {!space && spaces.length > 0 && <p className="warn-box small">⚠ {t('sp_orphan_project')}</p>}
    {health.h === 'at_risk' && <p className="warn-box small">🟠 {t('hl_at_risk_explain', { a: Math.round(health.progress * 100), b: Math.round((health.expected || 0) * 100) })}</p>}
    {health.h === 'no_plan' && <p className="warn-box small">⚪ {t('hl_no_plan_explain')}</p>}
    <Card title={t('ph_habits')} icon="🔁" action={<Btn kind="ghost" onClick={() => setHabitForm({ kind: 'habit', domain: ptypeOf(p) === 'faith' ? 'worship' : ptypeOf(p) === 'self' ? 'hamasat' : ptypeOf(p) === 'family' ? 'family' : ptypeOf(p) === 'work' ? 'work' : 'health', title: p.title, icon: p.icon, parent_id: p.id, recurrence: { freq: 'daily', interval: 1 }, challenge_days: 40, current_date_: today })}>＋</Btn>}>
      {habits.length ? <ul className="simple">{habits.map(h => { const c = challengeProgress(h, hevents); return <li key={h.id} onClick={() => setHabitForm(h)}>🔁 {h.title}
        {h.challenge_days ? <><small className="muted"> · {Math.min(c.done, c.total)}/{c.total} {c.complete ? '🏆' : ''}</small><span className="bal-track"><i style={{ width: `${Math.min(100, Math.round((c.done / c.total) * 100))}%` }} /></span></> : null}</li> })}</ul>
        : <p className="muted small">{t('ph_habits_hint')}</p>}
    </Card>
    <Card title={t('ws_next_action')} icon="➡️"><AutoText rows={1} value={p.next_action || ''} placeholder={t('ws_next_action_ph')} onSave={v => save('project', { ...p, next_action: v })} /></Card>
    <div className="filter-row">
      <button className={`fchip ${phase === 'all' ? 'on' : ''}`} onClick={() => setPhase('all')}>{t('ph_all')} <b>{tasks.length}</b></button>
      {phases.map(ph => { const ts = tasks.filter(x => x.phase === ph); return <button key={ph} className={`fchip ${phase === ph ? 'on' : ''}`} onClick={() => setPhase(ph)}>{ph} <b>{ts.filter(x => x.status === 'done').length}/{ts.length}</b></button> })}
      <span className="grow" /><button className="fchip" onClick={() => setView(view === 'list' ? 'board' : 'list')}>{view === 'list' ? '▦ ' + t('ws_board') : '☰ ' + t('ws_list')}</button>
    </div>
    {view === 'list' ? <Card>
      {STAGES.map(st => { const l = shown.filter(x => stageOf(x) === st); if (!l.length) return null; return <div key={st}><h5 className="st-h">{t('st_' + st)} <small className="muted">{l.length}</small></h5><ul className="task-list">{l.map(x => <TaskRow key={x.id} x={x} />)}</ul></div> })}
      {!shown.length && <Empty>{t('ws_no_tasks_hint')}</Empty>}
      <Btn kind="ghost" onClick={newTask}>＋ {t('ws_add_task')}</Btn>
    </Card> : <div className="kanban">{STAGES.map(st => <div key={st} className="kb-col"><h5>{t('st_' + st)} <small>{shown.filter(x => stageOf(x) === st).length}</small></h5>
      {shown.filter(x => stageOf(x) === st).map(x => <div key={x.id} className="kb-card" onClick={() => setTaskForm(x)}><b>{x.title}</b>{x.phase ? <small className="tag">{x.phase}</small> : null}
        <span className="kb-move" onClick={e => e.stopPropagation()}>{st !== 'todo' && <button className="mini-btn" onClick={() => move(x, st === 'done' ? 'doing' : 'todo')}>‹</button>}{st !== 'done' && <button className="mini-btn" onClick={() => move(x, st === 'todo' ? 'doing' : 'done')}>›</button>}</span></div>)}
    </div>)}</div>}
    <div className="grid2">
      <Card title={t('ws_time')} icon="⏱️">
        <p>{t('ws_time_total', { h: Math.round(mins / 6) / 10 })}</p>
        {rate ? <><p>{t('ws_unbilled', { h: Math.round(unbilled / 6) / 10, a: fmtMoney(Math.round((unbilled / 60) * rate * 100) / 100, cur, lang) })}</p>
          {unbilled > 0 && <Btn onClick={bill}>💰 {t('ws_bill')}</Btn>}</> : <p className="muted small">{t('ws_rate_hint')}</p>}
      </Card>
      <ProjectMoney p={p} />
      <Card title={t('notes')} icon="📝"><AutoText rows={5} value={p.notes || ''} placeholder={t('notes_ideas')} onSave={v => save('project', { ...p, notes: v })} /></Card>
    </div>
    {taskForm && <TaskForm p={p} space={space} initial={taskForm} onClose={() => setTaskForm(null)} />}
    {habitForm && <ItemForm initial={habitForm} onClose={() => setHabitForm(null)} />}
    {phaseForm && <PhaseForm p={p} onClose={() => setPhaseForm(false)} />}
    {edit && <Modal title={'✎ ' + p.title} onClose={() => setEdit(false)}><ProjectForm p={p} onClose={() => setEdit(false)} /></Modal>}
  </div>
}

/** Add / edit a project task with explicit fields and Save / Cancel. */
function TaskForm({ p, space, initial, onClose }: { p: Row; space: Row | null; initial: Row; onClose: () => void }) {
  const { t, store, toast } = useApp()
  const phases: string[] = p.phases || []
  const [f, setF] = useState<any>({ title: '', priority: 'normal', stage: 'todo', ...initial })
  const set = (patch: any) => setF({ ...f, ...patch })
  const isNew = !f.id
  const submit = (again = false) => {
    if (!f.title?.trim()) return
    store.save('items', { kind: 'task', domain: p.domain || 'work', parent_id: p.id, space_id: p.space_id || null, icon: space?.icon || p.icon, original_date: f.current_date_ || null, ...f, title: f.title.trim(), status: f.stage === 'done' ? 'done' : 'open' })
    toast(isNew ? t('ws_task_added') : t('saved'))
    if (again) setF({ title: '', priority: 'normal', stage: 'todo', phase: f.phase }); else onClose()
  }
  return <Modal title={isNew ? '＋ ' + t('ws_add_task') : '✎ ' + t('ws_task')} onClose={onClose}><div className="form">
    <Field label={t('ws_task_title')}><input autoFocus value={f.title} onChange={e => set({ title: e.target.value })} placeholder={t('ws_task_ph')} onKeyDown={e => e.key === 'Enter' && submit(isNew)} /></Field>
    {phases.length > 0 && <Field label={t('ws_phase')}><select value={f.phase || ''} onChange={e => set({ phase: e.target.value || null })}><option value="">—</option>{phases.map(ph => <option key={ph} value={ph}>{ph}</option>)}</select></Field>}
    <Field label={t('ws_stage')}><div className="seg3">{STAGES.map(st => <button key={st} className={f.stage === st || (st === 'done' && f.status === 'done') ? 'on' : ''} onClick={() => set({ stage: st })}>{t('st_' + st)}</button>)}</div></Field>
    <div className="row"><Field label={t('ws_due')}><input type="date" value={f.current_date_ || ''} onChange={e => set({ current_date_: e.target.value || null })} /></Field>
      <Field label={t('priority')}><select value={f.priority || 'normal'} onChange={e => set({ priority: e.target.value })}><option value="normal">{t('p_normal')}</option><option value="important">🟠 {t('p_important')}</option><option value="critical">🔴 {t('p_critical')}</option></select></Field></div>
    <p className="muted small">{t('ws_due_hint')}</p>
    <Field label={t('notes')}><textarea rows={2} value={f.notes || ''} onChange={e => set({ notes: e.target.value })} /></Field>
    <div className="row end">
      {!isNew && <Btn kind="danger" onClick={() => { const before = { ...f }; store.remove('items', f.id); toast(t('deleted'), () => store.restore?.('items', before.id)); onClose() }}>{t('delete')}</Btn>}
      <Btn onClick={onClose}>{t('cancel')}</Btn>
      {isNew && <Btn onClick={() => submit(true)}>{t('ws_save_add_another')}</Btn>}
      <Btn kind="primary" disabled={!f.title?.trim()} onClick={() => submit(false)}>{t('save')}</Btn>
    </div>
  </div></Modal>
}
function PhaseForm({ p, onClose }: { p: Row; onClose: () => void }) {
  const { t, store } = useApp()
  const save = useSaveRec()
  const phases: string[] = p.phases || []
  const [n, setN] = useState('')
  const add = () => { const v = n.trim(); if (v && !phases.includes(v)) { save('project', { ...p, phases: [...phases, v] }); setN('') } }
  const remove = (ph: string) => { if (!confirm(t('ph_remove_confirm', { n: ph }))) return; save('project', { ...p, phases: phases.filter(x => x !== ph) }); for (const x of store.all('items').filter((i: Row) => i.parent_id === p.id && i.phase === ph)) store.save('items', { ...x, phase: null }) }
  const moveUp = (i: number) => { if (!i) return; const a = [...phases]; [a[i - 1], a[i]] = [a[i], a[i - 1]]; save('project', { ...p, phases: a }) }
  return <Modal title={t('ws_phases')} onClose={onClose}><div className="form">
    <p className="muted small">{t('ws_phases_hint')}</p>
    <ul className="layout-list">{phases.map((ph, i) => <li key={ph}><span>{i + 1}. {ph}</span><span className="row"><button className="icon-btn" disabled={!i} onClick={() => moveUp(i)}>▲</button><button className="icon-btn" onClick={() => remove(ph)}>✕</button></span></li>)}</ul>
    <Field label={t('ws_new_phase')}><input autoFocus value={n} onChange={e => setN(e.target.value)} placeholder={t('ws_phase_ph')} onKeyDown={e => e.key === 'Enter' && add()} /></Field>
    <div className="row end"><Btn onClick={onClose}>{t('done')}</Btn><Btn kind="primary" disabled={!n.trim()} onClick={add}>＋ {t('add')}</Btn></div>
  </div></Modal>
}
export function ProjectForm({ p, onClose, onCreated, template }: { p: Row; onClose: () => void; onCreated?: (id: string) => void; template?: string }) {
  const { t, go, store, toast, today } = useApp()
  const tpl = template ? TEMPLATES.find(x => x.k === template) : undefined
  const { spaces } = useSpace()
  const save = useSaveRec()
  const [f, setF] = useState<any>(tpl ? { ...p, title: t('tp_' + tpl.k), icon: tpl.icon } : p)
  const isNew = !p.id
  const people = useRows('people')
  const pt = f.ptype || 'work'
  const needSpace = pt === 'work' && spaces.length > 0 && !f.space_id
  const submit = () => {
    if (!f.title?.trim() || needSpace) return
    const id = f.id || crypto.randomUUID()
    const space = spaces.find(s => s.id === f.space_id)
    save('project', { ...f, id, title: f.title.trim(), rate: f.rate ?? space?.rate ?? null })
    if (isNew && tpl?.habit) store.save('items', { kind: 'habit', domain: tpl.domain, title: f.title.trim(), icon: f.icon, parent_id: id, recurrence: tpl.habit, challenge_days: tpl.days || null, current_date_: f.start || today, original_date: f.start || today, priority: 'important', flexible: true })
    if (!isNew && f.space_id !== p.space_id) for (const x of store.all('items').filter((i: Row) => i.parent_id === p.id)) store.save('items', { ...x, space_id: f.space_id || null })
    toast(isNew ? t('ws_project_created') : t('saved'))
    if (isNew) onCreated?.(id); else onClose()
  }
  return <div className="form">
    <div className="row"><Field label={t('icon')}><input className="icon-in" value={f.icon || ''} onChange={e => setF({ ...f, icon: e.target.value })} /></Field><Field label={t('ws_project_name')}><input autoFocus={isNew} value={f.title || ''} onChange={e => setF({ ...f, title: e.target.value })} placeholder={t('ws_project_name_ph')} /></Field></div>
    <Field label={t('pt_type')}><div className="chips">{PTYPES.filter(([k]) => k !== 'learning').map(([k, ic]) => <button key={k} className={`chip ${pt === k ? 'on' : ''}`} onClick={() => setF({ ...f, ptype: k, space_id: k === 'work' ? f.space_id : null })}>{ic} {t('pt_' + k)}</button>)}</div></Field>
    {pt === 'family' && <><Field label={t('pf_for')}><div className="chips">{FAMILY_FOR.map(k => <button key={k} className={`chip ${(f.for || 'kids') === k ? 'on' : ''}`} onClick={() => setF({ ...f, for: k })}>{t('pf_' + k)}</button>)}</div></Field>
      {people.length > 0 && <Field label={t('pf_person')}><select value={f.person_id || ''} onChange={e => setF({ ...f, person_id: e.target.value || null })}><option value="">—</option>{people.map(x => <option key={x.id} value={x.id}>{x.icon} {x.name}</option>)}</select></Field>}</>}
    {pt === 'work' && spaces.length > 0 && <Field label={t('sp_space') + ' *'}><select className={needSpace ? 'need' : ''} value={f.space_id || ''} onChange={e => setF({ ...f, space_id: e.target.value || null })}><option value="">{t('sp_choose')}</option>{spaces.map(s => <option key={s.id} value={s.id}>{s.icon} {s.title}</option>)}</select></Field>}
    {needSpace && <p className="warn small">⚠ {t('sp_need_space')}</p>}
    <Field label={t('ws_status')}><div className="seg4">{PSTATUS.map(st => <button key={st} className={(f.status || 'active') === st ? 'on' : ''} onClick={() => setF({ ...f, status: st })}>{t('ps_' + st)}</button>)}</div></Field>
    <Field label={t('dr_success')}><input value={f.success_criteria || ''} onChange={e => setF({ ...f, success_criteria: e.target.value })} placeholder={t('pj_success_ph')} /></Field>
    <div className="row"><Field label={t('ws_start_date')}><input type="date" value={f.start || ''} onChange={e => setF({ ...f, start: e.target.value || null })} /></Field><Field label={t('ws_deadline')}><input type="date" value={f.deadline || ''} onChange={e => setF({ ...f, deadline: e.target.value || null })} /></Field></div>
    {pt === 'work' && <div className="row"><Field label={t('ws_client')}><input value={f.client || ''} onChange={e => setF({ ...f, client: e.target.value })} /></Field><Field label={t('ws_rate')}><input type="number" min={0} className="num" value={f.rate || ''} onChange={e => setF({ ...f, rate: Number(e.target.value) || null })} /></Field></div>}
    <div className="row end">
      {!isNew && <DeleteRec id={p.id} onDone={() => { onClose(); go({ id: undefined }) }} />}
      <Btn onClick={onClose}>{t('cancel')}</Btn>
      <Btn kind="primary" disabled={!f.title?.trim() || needSpace} onClick={submit}>{isNew ? t('ws_create') : t('save')}</Btn>
    </div>
  </div>
}

// ───────────── focus ─────────────
interface Running { start: number; minutes: number; target?: string; label?: string }
const RKEY = 'hamsa-focus'
function readRunning(): Running | null { try { return JSON.parse(localStorage.getItem(RKEY) || 'null') } catch { return null } }
function Focus({ domain }: { domain: 'work' | 'learning' }) {
  const { t, nav, today, profile, setProfile, lang } = useApp()
  const work = domain === 'work'
  const { current } = useSpace()
  const projects = useRecs('project', p => work && p.domain !== 'learning' && (p.status || 'active') === 'active' && (!current || p.space_id === current.id), [current?.id, work]), subjects = useRecs('subject', x => !work && x.status !== 'done', [work])
  const sessions = useRecs('session', x => (work ? x.domain !== 'learning' && (!current || x.space_id === current.id) : x.domain === 'learning'), [current?.id, work])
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
        save('session', { domain, title: (p || s)?.title || t('ws_free_focus'), parent_id: target || null, space_id: p?.space_id || current?.id || null, current_date_: today, start_time: finish.start, minutes: finish.minutes, quality: q, note }); setFinish(null) }} />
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

// ───────────── learning: profile + flexible tracks (academic, skills, languages, religious, professional, hobbies) ─────────────
export const LTYPES: [string, string][] = [['skill', '🛠️'], ['academic', '🎓'], ['language', '🗣️'], ['religious', '📿'], ['professional', '💼'], ['hobby', '🎨'], ['other', '✨']]
const METHODS: [string, string][] = [['online_course', '💻'], ['video', '🎥'], ['book', '📚'], ['mentor', '👩‍🏫'], ['practice', '🔧'], ['school', '🏫'], ['group', '👥'], ['app', '📱']]
const LEVELS = ['beginner', 'intermediate', 'advanced', 'expert'] as const
const STAGES_L = ['primary', 'middle', 'secondary', 'university', 'professional', 'at_home', 'retired', 'other'] as const
const ltIcon = (k?: string) => (LTYPES.find(x => x[0] === k) || LTYPES[6])[1]
export const isAcademicStage = (st?: string) => ['primary', 'middle', 'secondary', 'university'].includes(st || '')

function LearnProfileForm({ onDone }: { onDone?: () => void }) {
  const { t, profile, setProfile } = useApp()
  const lp: Record<string, any> = profile.learn_profile || {}
  const [f, setF] = useState<any>({ stage: lp.stage || '', focus: lp.focus || 'skills' })
  return <Card title={t('lp_title')} icon="🧭">
    <p className="muted small">{t('lp_intro')}</p>
    <Field label={t('lp_stage')}><div className="chips">{STAGES_L.map(st => <button key={st} className={`chip ${f.stage === st ? 'on' : ''}`} onClick={() => setF({ ...f, stage: st })}>{t('lps_' + st)}</button>)}</div></Field>
    <Field label={t('lp_focus')}><div className="seg3">{['skills', 'academic', 'both'].map(x => <button key={x} className={f.focus === x ? 'on' : ''} onClick={() => setF({ ...f, focus: x })}>{t('lpf_' + x)}</button>)}</div></Field>
    <div className="row end"><Btn kind="primary" disabled={!f.stage} onClick={() => { setProfile({ learn_profile: f }); onDone?.() }}>{t('save')}</Btn></div>
  </Card>
}

function Study() {
  const { t, today, lang, profile, nav, go } = useApp()
  const tracks = useRecs('subject'), exams = useRecs('exam'), sessions = useRecs('session')
  const [form, setForm] = useState<any>(null), [editProfile, setEditProfile] = useState(false)
  const lp: Record<string, any> = profile.learn_profile || {}
  const sel = tracks.find(x => x.id === nav.id)
  if (!lp.stage || editProfile) return <LearnProfileForm onDone={() => setEditProfile(false)} />
  if (sel) return <TrackView s={sel} onEdit={() => setForm(sel)} formEl={form && <TrackForm initial={form} onClose={() => setForm(null)} />} />
  const week = weekDays(today)
  const weekMin = (id: string) => sessions.filter(x => x.parent_id === id && week.includes(x.current_date_)).reduce((a, x) => a + Number(x.minutes || 0), 0)
  const active = tracks.filter(x => x.status !== 'done'), finished = tracks.filter(x => x.status === 'done')
  const Row1 = ({ x }: { x: Row }) => { const wm = weekMin(x.id), target = Number(x.hours_week || 0) * 60; const nx = exams.filter(e => e.parent_id === x.id && e.current_date_ >= today).sort((a, b) => a.current_date_.localeCompare(b.current_date_))[0]
    return <button className="proj-row" onClick={() => go({ id: x.id })}>
      <span className="pr-ic">{x.icon || ltIcon(x.ltype)}</span>
      <span className="pr-main"><b>{x.title}</b><small className="muted">{t('lt_' + (x.ltype || 'other'))}{x.level ? ' · ' + t('lv2_' + x.level) + (x.target_level && x.target_level !== x.level ? ' → ' + t('lv2_' + x.target_level) : '') : ''} · {x.schedule === 'fixed' ? '📅 ' + (x.days || []).map((w: number) => t('wd_' + w)).join('، ') + (x.time ? ' ' + x.time : '') : '🌊 ' + t('ls_flexible')}{nx ? ' · 📝 ' + t('in_days', { n: daysLeft(nx.current_date_, today) }) : ''}</small>
        {target > 0 && <span className="bal-track"><i style={{ width: `${Math.min(100, Math.round((wm / target) * 100))}%` }} /></span>}</span>
      {target > 0 ? <small className="muted">{Math.round(wm / 6) / 10}/{x.hours_week}h</small> : <span />}<span className="pr-go">‹</span>
    </button> }
  return <div>
    <p className="muted small">🧭 {t('lps_' + lp.stage)} · {t('lpf_' + lp.focus)} <button className="link" onClick={() => setEditProfile(true)}>✎</button></p>
    <Btn kind="primary" className="wide" onClick={() => setForm({ ltype: lp.focus === 'academic' ? 'academic' : 'skill', schedule: 'flexible', methods: [], level: 'beginner', start: today })}>＋ {t('lt_new')}</Btn>
    {active.length ? <div className="proj-list">{active.map(x => <Row1 key={x.id} x={x} />)}</div> : <Empty>{t('lt_empty')}</Empty>}
    {finished.length > 0 && <details><summary className="muted small">✓ {t('lt_finished')} ({finished.length})</summary><div className="proj-list">{finished.map(x => <Row1 key={x.id} x={x} />)}</div></details>}
    <p className="muted small">{t('lt_hint')}</p>
    {form && <TrackForm initial={form} onClose={() => setForm(null)} />}
    <span hidden>{lang}</span>
  </div>
}

/** Add/edit what I'm learning: what, which kind, how, when (fixed slots → agenda, or flexible hours/week), level, goal. */
export function TrackForm({ initial, onClose, onCreated }: { initial: Row; onClose: () => void; onCreated?: (id: string) => void }) {
  const { t, store, today, toast, go } = useApp()
  const save = useSaveRec()
  const [f, setF] = useState<any>({ methods: [], days: [], ...initial })
  const set = (patch: any) => setF({ ...f, ...patch })
  const isNew = !f.id
  const toggleM = (m: string) => set({ methods: f.methods.includes(m) ? f.methods.filter((x: string) => x !== m) : [...f.methods, m] })
  const submit = () => {
    if (!f.title?.trim()) return
    const id = f.id || crypto.randomUUID()
    save('subject', { domain: 'learning', ...f, id, title: f.title.trim(), icon: f.icon || ltIcon(f.ltype), coef: f.coef || 1 })
    // fixed schedule → one recurring agenda item kept in sync with the track
    const slotId = f.slot_id || crypto.randomUUID()
    if (f.schedule === 'fixed' && (f.days || []).length) {
      const end = f.time && f.duration ? (() => { const [h, m] = f.time.split(':').map(Number); const x = h * 60 + m + Number(f.duration); return `${String(Math.floor(x / 60) % 24).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}` })() : null
      store.save('items', { id: slotId, kind: 'study', domain: 'learning', title: (f.icon || ltIcon(f.ltype)) + ' ' + f.title.trim(), icon: f.icon || ltIcon(f.ltype), track_id: id, recurrence: { freq: 'weekly', byweekday: f.days }, original_date: f.start || today, current_date_: f.start || today, start_time: f.time || null, end_time: end, flexible: false, priority: 'important', deleted_at: null })
      save('subject', { domain: 'learning', ...f, id, title: f.title.trim(), icon: f.icon || ltIcon(f.ltype), slot_id: slotId })
    } else if (f.slot_id) store.remove('items', f.slot_id)
    toast(isNew ? t('lt_added') : t('saved'))
    onClose(); if (isNew) { if (onCreated) onCreated(id); else go({ id }) }
  }
  return <Modal title={isNew ? '＋ ' + t('lt_new') : '✎ ' + f.title} onClose={onClose}><div className="form">
    <Field label={t('lt_what')}><input autoFocus={isNew} value={f.title || ''} onChange={e => set({ title: e.target.value })} placeholder={t('lt_what_ph')} /></Field>
    <Field label={t('lt_type')}><div className="chips">{LTYPES.map(([k, ic]) => <button key={k} className={`chip ${f.ltype === k ? 'on' : ''}`} onClick={() => set({ ltype: k, icon: !f.icon || LTYPES.some(x => x[1] === f.icon) ? ic : f.icon })}>{ic} {t('lt_' + k)}</button>)}</div></Field>
    <Field label={t('lt_how')}><div className="chips">{METHODS.map(([k, ic]) => <button key={k} className={`chip ${f.methods.includes(k) ? 'on' : ''}`} onClick={() => toggleM(k)}>{ic} {t('lm_' + k)}</button>)}</div></Field>
    <div className="row"><Field label={t('lt_source')}><input value={f.source || ''} onChange={e => set({ source: e.target.value })} placeholder={t('lt_source_ph')} /></Field><Field label={t('lt_link')}><input type="url" value={f.link || ''} onChange={e => set({ link: e.target.value })} placeholder="https://" /></Field></div>
    <Field label={t('lt_when')}><div className="seg3 seg2">{['flexible', 'fixed'].map(x => <button key={x} className={(f.schedule || 'flexible') === x ? 'on' : ''} onClick={() => set({ schedule: x })}>{x === 'flexible' ? '🌊 ' + t('ls_flexible') : '📅 ' + t('ls_fixed')}</button>)}</div></Field>
    {(f.schedule || 'flexible') === 'flexible' ? <Field label={t('lt_hours_week')}><input type="number" min={0} step={0.5} className="num" value={f.hours_week || ''} onChange={e => set({ hours_week: Number(e.target.value) || null })} placeholder="3" /></Field>
      : <><Field label={t('lt_days')}><div className="chips">{[6, 0, 1, 2, 3, 4, 5].map(w => { const on = (f.days || []).includes(w); return <button key={w} className={`chip ${on ? 'on' : ''}`} onClick={() => set({ days: on ? f.days.filter((x: number) => x !== w) : [...(f.days || []), w] })}>{t('wd_' + w)}</button> })}</div></Field>
        <div className="row"><Field label={t('start')}><input type="time" value={f.time || ''} onChange={e => set({ time: e.target.value })} /></Field><Field label={t('lt_duration')}><input type="number" min={10} step={5} className="num" value={f.duration || ''} onChange={e => set({ duration: Number(e.target.value) || null })} placeholder="60" /></Field></div>
        <p className="muted small">{t('lt_fixed_hint')}</p></>}
    <div className="row"><Field label={t('lt_level_now')}><select value={f.level || 'beginner'} onChange={e => set({ level: e.target.value })}>{LEVELS.map(l => <option key={l} value={l}>{t('lv2_' + l)}</option>)}</select></Field>
      <Field label={t('lt_level_goal')}><select value={f.target_level || ''} onChange={e => set({ target_level: e.target.value || null })}><option value="">—</option>{LEVELS.map(l => <option key={l} value={l}>{t('lv2_' + l)}</option>)}</select></Field></div>
    <Field label={t('lt_goal')}><textarea rows={2} value={f.goal || ''} onChange={e => set({ goal: e.target.value })} placeholder={t('lt_goal_ph')} /></Field>
    <div className="row"><Field label={t('ws_start_date')}><input type="date" value={f.start || ''} onChange={e => set({ start: e.target.value || null })} /></Field><Field label={t('lt_target_date')}><input type="date" value={f.target_date || ''} onChange={e => set({ target_date: e.target.value || null })} /></Field></div>
    <div className="row end">
      {!isNew && <Btn onClick={() => { save('subject', { ...f, status: f.status === 'done' ? 'active' : 'done' }); onClose() }}>{f.status === 'done' ? '↺ ' + t('lt_resume') : '🏁 ' + t('lt_mark_done')}</Btn>}
      {!isNew && <DeleteRec id={f.id} onDone={() => { if (f.slot_id) store.remove('items', f.slot_id); onClose(); go({ id: undefined }) }} />}
      <Btn onClick={onClose}>{t('cancel')}</Btn><Btn kind="primary" disabled={!f.title?.trim()} onClick={submit}>{isNew ? t('add') : t('save')}</Btn>
    </div>
  </div></Modal>
}

function TrackView({ s, onEdit, formEl }: { s: Row; onEdit: () => void; formEl: React.ReactNode }) {
  const { t, today, lang, store, go } = useApp()
  const save = useSaveRec()
  const units = useRecs('unit', u => u.parent_id === s.id, [s.id]).sort((a, b) => Number(a.order || 0) - Number(b.order || 0))
  const exams = useRecs('exam', e => e.parent_id === s.id, [s.id]).sort((a, b) => String(a.current_date_).localeCompare(String(b.current_date_)))
  const sessions = useRecs('session', x => x.parent_id === s.id, [s.id]).sort((a, b) => String(b.current_date_).localeCompare(String(a.current_date_)))
  const cards = useRecs('card', c => c.parent_id === s.id, [s.id])
  const [nu, setNu] = useState(''), [exam, setExam] = useState<any>(null), [preview, setPreview] = useState<any>(null), [ms, setMs] = useState(''), [res, setRes] = useState({ title: '', url: '' })
  const academic = s.ltype === 'academic'
  const week = weekDays(today)
  const wm = sessions.filter(x => week.includes(x.current_date_)).reduce((a, x) => a + Number(x.minutes || 0), 0)
  const total = sessions.reduce((a, x) => a + Number(x.minutes || 0), 0)
  const milestones: { t: string; done?: boolean }[] = s.milestones || []
  const resources: { title: string; url?: string; done?: boolean }[] = s.resources || []
  const makePlan = (e: Row) => { const target = units.filter(u => (e.units || units.map(x => x.id)).includes(u.id)); setPreview({ e, plan: examPlan(target.map(u => ({ id: u.id, weight: Number(u.weight || 1) })), addDays(today, 1), e.current_date_, { finalDays: 2 }) }) }
  const apply = () => {
    for (const it of store.all('items').filter((i: Row) => i.exam_id === preview.e.id && i.status !== 'done')) store.remove('items', it.id)
    for (const d of preview.plan) {
      const title = [...d.learn.map((id: string) => '📖 ' + units.find(u => u.id === id)?.title), ...(d.review.length ? ['🔁 ' + t('ws_review_n', { n: d.review.length })] : [])].join(' · ')
      store.save('items', { kind: 'study', domain: 'learning', title: `${s.title}: ${title}`, icon: s.icon || '📘', current_date_: d.date, original_date: d.date, exam_id: preview.e.id, priority: 'important', flexible: true })
    }
    setPreview(null)
  }
  return <div>
    <Btn kind="ghost" onClick={() => go({ id: undefined })}>‹ {t('ws_study')}</Btn>
    <Card className="proj-head">
      <h2>{s.icon || ltIcon(s.ltype)} {s.title}</h2>
      <p className="muted small">{t('lt_' + (s.ltype || 'other'))}{s.level ? ' · ' + t('lv2_' + s.level) + (s.target_level ? ' → ' + t('lv2_' + s.target_level) : '') : ''}{s.source ? ' · ' + s.source : ''}{s.target_date ? ' · 🎯 ' + fmtDate(s.target_date, lang, { day: 'numeric', month: 'short', year: 'numeric' }) : ''}</p>
      {(s.methods || []).length > 0 && <div className="row wrap">{s.methods.map((m: string) => <small key={m} className="tag">{METHODS.find(x => x[0] === m)?.[1]} {t('lm_' + m)}</small>)}</div>}
      <p className="small">{s.schedule === 'fixed' ? '📅 ' + (s.days || []).map((w: number) => t('wd_' + w)).join('، ') + (s.time ? ' · ' + s.time : '') + ' ' + t('lt_in_agenda') : '🌊 ' + t('ls_flexible') + (s.hours_week ? ' · ' + t('lt_week_progress', { a: Math.round(wm / 6) / 10, b: s.hours_week }) : '')}</p>
      {s.hours_week > 0 && <span className="bal-track"><i style={{ width: `${Math.min(100, Math.round((wm / (s.hours_week * 60)) * 100))}%` }} /></span>}
      {s.goal && <p className="small">🎯 {s.goal}</p>}
      <div className="action-row">
        <Btn kind="primary" onClick={() => go({ sub: 'focus', id: s.id })}>⏱️ {t('lt_session')}</Btn>
        <Btn onClick={() => go({ sub: 'cards', id: undefined })}>🃏 {cards.length}</Btn>
        {s.link ? <a className="btn" href={s.link} target="_blank" rel="noreferrer">🔗 {t('lt_open')}</a> : <span />}
        <Btn onClick={onEdit}>✎ {t('edit')}</Btn>
      </div>
    </Card>
    <div className="grid2">
      {academic ? <>
        <Card title={t('ws_units')} icon="📑">
          <ul className="simple">{units.map(u => <li key={u.id}><label className="check"><input type="checkbox" checked={!!u.done} onChange={() => save('unit', { ...u, done: !u.done })} />{u.title}</label>
            <select className="mini" value={u.weight || 1} onChange={e => save('unit', { ...u, weight: Number(e.target.value) })} title={t('ws_weight')}>{[1, 2, 3].map(w => <option key={w} value={w}>{'●'.repeat(w)}</option>)}</select>
            <button className="link" onClick={() => store.remove('items', u.id)}>✕</button></li>)}</ul>
          <div className="row"><input value={nu} onChange={e => setNu(e.target.value)} placeholder={t('ws_unit_ph')} onKeyDown={e => { if (e.key === 'Enter' && nu.trim()) { save('unit', { domain: 'learning', parent_id: s.id, title: nu.trim(), order: units.length }); setNu('') } }} /><Btn onClick={() => { if (nu.trim()) { save('unit', { domain: 'learning', parent_id: s.id, title: nu.trim(), order: units.length }); setNu('') } }}>＋</Btn></div>
          <p className="muted small">{t('ws_weight_hint')}</p>
        </Card>
        <Card title={t('ws_exams')} icon="📝" action={<Btn kind="ghost" onClick={() => setExam({ parent_id: s.id, title: '', current_date_: addDays(today, 14) })}>＋</Btn>}>
          {exams.length ? <ul className="simple">{exams.map(e => <li key={e.id}><b>{e.title}</b> — {fmtDate(e.current_date_, lang, { weekday: 'short', day: 'numeric', month: 'short' })} {e.current_date_ >= today && <small className="muted">({t('in_days', { n: daysLeft(e.current_date_, today) })})</small>}
            {e.current_date_ > today && <Btn kind="ghost" onClick={() => makePlan(e)}>🗺️ {t('ws_reverse_plan')}</Btn>}</li>)}</ul> : <Empty>{t('ws_no_exams')}</Empty>}
          <p className="muted small">{t('ws_reverse_hint')}</p>
        </Card>
      </> : <>
        <Card title={t('lt_roadmap')} icon="🗺️">
          <p className="muted small">{t('lt_roadmap_hint')}</p>
          <ul className="simple">{milestones.map((m, i) => <li key={i}><label className="check"><input type="checkbox" checked={!!m.done} onChange={() => save('subject', { ...s, milestones: milestones.map((x, j) => j === i ? { ...x, done: !x.done } : x) })} />{m.t}</label> <button className="link" onClick={() => save('subject', { ...s, milestones: milestones.filter((_, j) => j !== i) })}>✕</button></li>)}</ul>
          <div className="row"><input value={ms} onChange={e => setMs(e.target.value)} placeholder={t('lt_milestone_ph')} onKeyDown={e => { if (e.key === 'Enter' && ms.trim()) { save('subject', { ...s, milestones: [...milestones, { t: ms.trim() }] }); setMs('') } }} /><Btn onClick={() => { if (ms.trim()) { save('subject', { ...s, milestones: [...milestones, { t: ms.trim() }] }); setMs('') } }}>＋</Btn></div>
          {milestones.length > 0 && <p className="small">{milestones.filter(m => m.done).length}/{milestones.length} ✓</p>}
        </Card>
        <Card title={t('lt_resources')} icon="📎">
          <ul className="simple">{resources.map((r, i) => <li key={i}><label className="check"><input type="checkbox" checked={!!r.done} onChange={() => save('subject', { ...s, resources: resources.map((x, j) => j === i ? { ...x, done: !x.done } : x) })} />{r.url ? <a href={r.url} target="_blank" rel="noreferrer">{r.title || r.url}</a> : r.title}</label> <button className="link" onClick={() => save('subject', { ...s, resources: resources.filter((_, j) => j !== i) })}>✕</button></li>)}</ul>
          <div className="row wrap"><input value={res.title} onChange={e => setRes({ ...res, title: e.target.value })} placeholder={t('lt_resource_ph')} /><input type="url" value={res.url} onChange={e => setRes({ ...res, url: e.target.value })} placeholder="https://" /><Btn onClick={() => { if (res.title.trim() || res.url.trim()) { save('subject', { ...s, resources: [...resources, { title: res.title.trim(), url: res.url.trim() || undefined }] }); setRes({ title: '', url: '' }) } }}>＋</Btn></div>
        </Card>
      </>}
      <Card title={t('lt_practice_log')} icon="⏱️">
        <p className="small">{t('lt_total_time', { h: Math.round(total / 6) / 10 })}</p>
        {sessions.length ? <ul className="simple small">{sessions.slice(0, 8).map(x => <li key={x.id}>{fmtDate(x.current_date_, lang, { day: 'numeric', month: 'short' })} — {x.minutes} {t('min')}{x.note ? ' · ' + x.note : ''}</li>)}</ul> : <p className="muted small">{t('lt_practice_hint')}</p>}
      </Card>
      <Card title={t('notes')} icon="📝"><AutoText rows={4} value={s.notes || ''} placeholder={t('lt_notes_ph')} onSave={v => save('subject', { ...s, notes: v })} /></Card>
    </div>
    {exam && <Modal title={t('ws_new_exam')} onClose={() => setExam(null)}><div className="form">
      <Field label={t('title')}><input value={exam.title} onChange={e => setExam({ ...exam, title: e.target.value })} placeholder={t('ws_exam_ph')} /></Field>
      <Field label={t('date')}><input type="date" value={exam.current_date_} onChange={e => setExam({ ...exam, current_date_: e.target.value })} /></Field>
      <p className="small">{t('ws_exam_units')}</p>
      <div className="chips">{units.map(u => { const on = (exam.units || units.map(x => x.id)).includes(u.id); return <button key={u.id} className={`chip ${on ? 'on' : ''}`} onClick={() => { const cur: string[] = exam.units || units.map(x => x.id); setExam({ ...exam, units: on ? cur.filter(x => x !== u.id) : [...cur, u.id] }) }}>{u.title}</button> })}</div>
      <div className="row end"><Btn onClick={() => setExam(null)}>{t('cancel')}</Btn><Btn kind="primary" disabled={!exam.title} onClick={() => { save('exam', { domain: 'learning', ...exam }); setExam(null) }}>{t('save')}</Btn></div>
    </div></Modal>}
    {preview && <Modal title={'🗺️ ' + t('ws_reverse_plan')} onClose={() => setPreview(null)}>
      {preview.plan.length ? <><ul className="simple small">{preview.plan.map((d: any) => <li key={d.date}><b>{fmtDate(d.date, lang, { weekday: 'short', day: 'numeric', month: 'short' })}</b> — {d.learn.map((id: string) => '📖 ' + units.find(u => u.id === id)?.title).join('، ')}{d.review.length ? ` 🔁 ${t('ws_review_n', { n: d.review.length })}` : ''}</li>)}</ul>
        <p className="muted small">{t('ws_plan_explain')}</p>
        <div className="row end"><Btn onClick={() => setPreview(null)}>{t('cancel')}</Btn><Btn kind="primary" onClick={apply}>📅 {t('ws_add_to_agenda')}</Btn></div></> : <p>{t('ws_plan_need_units')}</p>}
    </Modal>}
    {formEl}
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
function Notes({ domain }: { domain: 'work' | 'learning' }) {
  const { t } = useApp()
  const { current } = useSpace()
  const notes = useRecs('knote', x => (domain === 'work' ? (x.domain === 'work' || !!x.space_id) && (!current || x.space_id === current.id) : x.domain !== 'work' && !x.space_id), [current?.id, domain]).sort((a, b) => String(b.updated_at || '').localeCompare(String(a.updated_at || '')))
  const save = useSaveRec()
  const [q, setQ] = useState(''), [sel, setSel] = useState<string | null>(null)
  const open = (title: string) => { const n = notes.find(x => x.title.toLowerCase() === title.toLowerCase()); if (n) setSel(n.id); else { const id = crypto.randomUUID(); save('knote', { id, domain, title, body: '', space_id: domain === 'work' ? current?.id || null : null }); setSel(id) } }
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
/** Money of a project: what was booked with it (by link or by #name), in and out, per currency. */
function ProjectMoney({ p }: { p: Row }) {
  const { t, lang } = useApp()
  const txs = useRows('transactions', x => !x.deleted_at)
  const key = '#' + norm(asToken(p.title))
  const mine = txs.filter(x => x.project_id === p.id || parseTags(x.note || '').some(tg => tagKey(tg) === key))
  const [tx, setTx] = useState<any>(null)
  const by = new Map<string, { in: number; out: number }>()
  for (const x of mine) { const c = x.currency || 'EUR'; const v = by.get(c) || { in: 0, out: 0 }; v[x.direction === 'in' ? 'in' : 'out'] += Number(x.amount || 0); by.set(c, v) }
  return <Card title={t('pm_title')} icon="💰" action={<span className="row"><Btn kind="ghost" onClick={() => setTx({ direction: 'out' })}>－</Btn><Btn kind="ghost" onClick={() => setTx({ direction: 'in' })}>＋</Btn></span>}>
    {by.size ? [...by.entries()].map(([c, v]) => <p key={c} className="small">{t('pm_in')} <b>{fmtMoney(v.in, c, lang)}</b> · {t('pm_out')} <b>{fmtMoney(v.out, c, lang)}</b> · {t('pm_net')} <b className={v.in - v.out < 0 ? 'warn' : ''}>{fmtMoney(v.in - v.out, c, lang)}</b></p>) : <p className="muted small">{t('pm_empty')}</p>}
    {tx && <TxForm initial={{ ...tx, project_id: p.id, space_id: p.space_id || null, category: 'work', note: '#' + asToken(p.title) + ' ' }} onClose={() => setTx(null)} />}
  </Card>
}
