// 🏢 Spaces — Organisation/client/personal → Projects → Phases → Tasks.
// A coloured "you are in" band and a space switcher make the context explicit at all times; every project,
// focus session, note and goal created inside a space belongs to it, so nothing ends up in the wrong place.
import { useState } from 'react'
import { addDays, weekDays } from '../lib/dates'
import { projectHealth, timeByProject, type Health } from '../lib/learn'
import type { Row } from '../lib/tables'
import { AutoText, Btn, Card, Chips, Empty, Field, Modal, fmtDate, fmtMoney, useApp, useRows } from './core'
import { useRecs, useSaveRec } from './records'

export const SPACE_KINDS = ['company', 'client', 'association', 'personal', 'study'] as const
const COLORS = ['#8e6bb8', '#5f9e7c', '#c79a4a', '#5b7fc2', '#c0546a', '#4aa3a2', '#7a7a7a']

export function useSpace() {
  const { profile, setProfile } = useApp()
  const spaces = useRecs('space', s => !s.archived)
  const current = spaces.find(s => s.id === profile.current_space) || null
  return { spaces, current, setCurrent: (id: string | null) => setProfile({ current_space: id }) }
}
/** Projects with their space resolved (null = not yet placed in a space). */
export const spaceOf = (p: Row, spaces: Row[]) => spaces.find(s => s.id === p.space_id) || null

export function SpaceBar() {
  const { t } = useApp()
  const { spaces, current, setCurrent } = useSpace()
  const [form, setForm] = useState<any>(null)
  return <>
    <div className="space-bar">
      <button className={!current ? 'on' : ''} onClick={() => setCurrent(null)}>🌐 {t('sp_all')}</button>
      {spaces.map(s => <button key={s.id} className={current?.id === s.id ? 'on' : ''} style={{ '--sc': s.color || COLORS[0] } as any} onClick={() => setCurrent(s.id)}>{s.icon || '🏢'} {s.title}</button>)}
      <button onClick={() => setForm({ icon: '🏢', title: '', skind: 'company', color: COLORS[spaces.length % COLORS.length] })} aria-label={t('sp_new')}>＋ {t('sp_space_short')}</button>
    </div>
    {current && <div className="space-band" style={{ background: current.color || COLORS[0] }}>
      <span>{t('sp_you_are_in')} <b>{current.icon} {current.title}</b></span>
      <button className="link" onClick={() => setForm(current)}>✎</button>
    </div>}
    {form && <SpaceForm s={form} onClose={() => setForm(null)} />}
  </>
}

function SpaceForm({ s, onClose }: { s: Row; onClose: () => void }) {
  const { t } = useApp()
  const save = useSaveRec()
  const { setCurrent } = useSpace()
  const [f, setF] = useState<any>(s)
  return <Modal title={s.id ? s.title : t('sp_new')} onClose={onClose}><div className="form">
    <div className="row"><Field label={t('icon')}><input className="icon-in" value={f.icon || ''} onChange={e => setF({ ...f, icon: e.target.value })} /></Field>
      <Field label={t('sp_name')}><input value={f.title} onChange={e => setF({ ...f, title: e.target.value })} placeholder={t('sp_name_ph')} /></Field></div>
    <Chips options={SPACE_KINDS} value={f.skind || 'company'} onChange={v => setF({ ...f, skind: v })} render={o => t('spk_' + o)} />
    <div className="colors">{COLORS.map(c => <button key={c} className={f.color === c ? 'on' : ''} style={{ background: c }} onClick={() => setF({ ...f, color: c })} aria-label={c} />)}</div>
    <Field label={t('sp_default_rate')}><input type="number" min={0} className="num" value={f.rate || ''} onChange={e => setF({ ...f, rate: Number(e.target.value) || null })} /></Field>
    <p className="muted small">{t('sp_form_hint')}</p>
    <div className="row end">
      {s.id && <Btn kind="ghost" onClick={() => { save('space', { ...f, archived: true }); setCurrent(null); onClose() }}>🗄️ {t('sp_archive')}</Btn>}
      <Btn kind="primary" onClick={() => { if (!f.title?.trim()) return; const id = f.id || crypto.randomUUID(); save('space', { domain: 'work', ...f, id, title: f.title.trim() }); setCurrent(id); onClose() }}>{t('save')}</Btn>
    </div>
  </div></Modal>
}

export function HealthBadge({ h }: { h: Health }) {
  const { t } = useApp()
  const ic = { done: '✅', on_track: '🟢', at_risk: '🟠', late: '🔴', no_plan: '⚪', idle: '💤' }[h]
  return <small className={`health h-${h}`}>{ic} {t('hl_' + h)}</small>
}

export function useProjectHealth() {
  const { today } = useApp()
  const tasks = useRows('items', i => !!i.parent_id && i.kind === 'task')
  const sessions = useRecs('session')
  return (p: Row) => {
    const ts = tasks.filter(x => x.parent_id === p.id)
    const last = [...sessions.filter(s => s.parent_id === p.id).map(s => s.current_date_ as string), ...ts.map(x => String(x.updated_at || x.created_at || '').slice(0, 10)), String(p.updated_at || p.start || '').slice(0, 10)].filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort().pop() || today
    return projectHealth(p, ts, today, last)
  }
}

/** All spaces at a glance + projects that are not yet placed in a space. */
export function SpacesOverview() {
  const { t, today, lang } = useApp()
  const { spaces, setCurrent } = useSpace()
  const projects = useRecs('project'), sessions = useRecs('session')
  const health = useProjectHealth()
  const save = useSaveRec()
  const week = weekDays(today)
  const orphans = projects.filter(p => !spaceOf(p, spaces) && p.status !== 'done')
  if (!spaces.length) return <Card title={t('sp_title')} icon="🏢"><p>{t('sp_intro')}</p><p className="muted small">{t('sp_example')}</p></Card>
  return <>
    <div className="people">{spaces.map(s => {
      const ps = projects.filter(p => p.space_id === s.id && p.status !== 'done')
      const risk = ps.filter(p => ['at_risk', 'late', 'no_plan'].includes(health(p).h)).length
      const mins = sessions.filter(x => x.space_id === s.id && week.includes(x.current_date_)).reduce((a, x) => a + Number(x.minutes || 0), 0)
      const next = ps.filter(p => p.deadline && p.deadline >= today).sort((a, b) => a.deadline.localeCompare(b.deadline))[0]
      return <Card key={s.id} className="space-card" onClick={() => setCurrent(s.id)} title={<span style={{ color: s.color }}>{s.icon} {s.title}</span>}>
        <small className="muted">{t('spk_' + (s.skind || 'company'))}</small>
        <p className="small">💼 {ps.length} · ⏱️ {Math.round(mins / 6) / 10} h {risk ? <b className="warn"> · 🟠 {risk}</b> : null}</p>
        {next && <p className="small muted">⏳ {next.title} — {fmtDate(next.deadline, lang, { day: 'numeric', month: 'short' })}</p>}
      </Card>
    })}</div>
    {orphans.length > 0 && <Card title={t('sp_orphans')} icon="⚠️" className="orphans">
      <p className="muted small">{t('sp_orphans_hint')}</p>
      <ul className="simple">{orphans.map(p => <li key={p.id}>{p.icon} {p.title} <select value="" onChange={e => e.target.value && save('project', { ...p, space_id: e.target.value })}><option value="">{t('sp_move_to')}</option>{spaces.map(s => <option key={s.id} value={s.id}>{s.icon} {s.title}</option>)}</select></li>)}</ul>
    </Card>}
  </>
}

/** Home of one space: health of its projects, deadlines, time & earnings, next actions, notes. */
export function SpaceHome({ s }: { s: Row }) {
  const { t, today, lang, go, profile } = useApp()
  const projects = useRecs('project', p => p.space_id === s.id, [s.id]), sessions = useRecs('session', x => x.space_id === s.id, [s.id])
  const health = useProjectHealth()
  const save = useSaveRec()
  const month = today.slice(0, 7) + '-01'
  const tp = timeByProject(sessions, projects, month)
  const minutes = [...tp.values()].reduce((a, b) => a + b.minutes, 0), earn = [...tp.values()].reduce((a, b) => a + b.earnings, 0)
  const active = projects.filter(p => p.status !== 'done')
  const order: Record<Health, number> = { late: 0, at_risk: 1, no_plan: 2, idle: 3, on_track: 4, done: 5 }
  const sorted = active.map(p => ({ p, ...health(p) })).sort((a, b) => order[a.h] - order[b.h])
  const deadlines = active.filter(p => p.deadline && p.deadline <= addDays(today, 30)).sort((a, b) => a.deadline.localeCompare(b.deadline))
  return <div className="grid2">
    <Card title={t('sp_projects_health')} icon="🩺">
      {sorted.length ? <ul className="simple">{sorted.map(({ p, h, progress, expected }) => <li key={p.id} onClick={() => go({ sub: 'projects', id: p.id })}>
        <b>{p.icon || '💼'} {p.title}</b> <HealthBadge h={h} />
        <div className="hp"><div className="bal-track"><i style={{ width: `${Math.round(progress * 100)}%` }} /></div>{expected !== null && <span className="hp-exp" style={{ insetInlineStart: `${Math.round(expected * 100)}%` }} />}</div>
      </li>)}</ul> : <Empty>{t('sp_no_projects')}</Empty>}
      <p className="muted small">{t('sp_health_hint')}</p>
    </Card>
    <Card title={t('ws_deadlines')} icon="⏳">{deadlines.length ? <ul className="simple">{deadlines.map(p => <li key={p.id} className={p.deadline < today ? 'warn' : ''}>{p.title} — {fmtDate(p.deadline, lang, { weekday: 'short', day: 'numeric', month: 'short' })}</li>)}</ul> : <Empty>{t('ws_no_deadlines')}</Empty>}</Card>
    <Card title={t('sp_this_month')} icon="⏱️">
      <p>{t('ws_time_total', { h: Math.round(minutes / 6) / 10 })}{earn ? ' · ' + fmtMoney(earn, profile.currency || 'DZD', lang) : ''}</p>
      <ul className="simple small">{[...tp.entries()].map(([id, v]) => <li key={id}>{projects.find(p => p.id === id)?.title || t('ws_free_focus')} — {Math.round(v.minutes / 6) / 10} h</li>)}</ul>
    </Card>
    <Card title={t('ws_next_actions')} icon="➡️">{active.filter(p => p.next_action).length ? <ul className="simple">{active.filter(p => p.next_action).map(p => <li key={p.id} onClick={() => go({ sub: 'projects', id: p.id })}><b>{p.title}</b>: {p.next_action}</li>)}</ul> : <p className="muted small">{t('ws_next_hint')}</p>}
      {active.some(p => !p.next_action) && <p className="warn small">⚠ {t('sp_missing_next', { n: active.filter(p => !p.next_action).length })}</p>}</Card>
    <Card title={t('sp_notes')} icon="📝"><AutoText rows={4} value={s.notes || ''} placeholder={t('sp_notes_ph')} onSave={v => save('space', { ...s, notes: v })} /></Card>
  </div>
}

