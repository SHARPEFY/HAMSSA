import { useState } from 'react'
import { DOMAINS } from '../content/library'
import type { Row } from '../lib/tables'
import { AutoText, Btn, Card, Chips, Empty, Field, Modal, fmtDate, useApp, useRows } from './core'
import { ItemForm } from './items'
import { DomainItems } from './health'

export const PATH_STATUSES = ['idea', 'exploring', 'planning', 'executing', 'paused', 'stumbled', 'rescue', 'resumed', 'achieved', 'partial', 'closed'] as const

/** Progress with an explicit method: steps done / quantity / qualitative milestones. */
export function pathProgress(p: Row, steps: Row[]) {
  if (p.progress_method === 'quantity') {
    const target = Number(p.target_qty) || 0
    return { value: target ? Math.min(1, (Number(p.current_qty) || 0) / target) : null, method: 'quantity' }
  }
  if (p.progress_method === 'milestones') {
    const ms: { done: boolean }[] = p.milestones || []
    return { value: ms.length ? ms.filter(m => m.done).length / ms.length : null, method: 'milestones' }
  }
  const relevant = steps.filter(s => s.status !== 'cancelled')
  return { value: relevant.length ? relevant.filter(s => s.status === 'done').length / relevant.length : null, method: 'steps' }
}

export function PathsScreen() {
  const { t, nav, go } = useApp()
  const paths = useRows('paths')
  const steps = useRows('items', i => !!i.path_id)
  const [add, setAdd] = useState(false)
  if (nav.id) return <PathView id={nav.id} />
  return <div>
    <p className="muted">{t('paths_intro')}</p>
    <div className="grid2">
      {paths.map(p => { const pr = pathProgress(p, steps.filter(s => s.path_id === p.id)); return <Card key={p.id} onClick={() => go({ id: p.id })} title={<>{p.icon || '🧭'} {p.title}</>}>
        <small className={`tag ps-${p.status}`}>{t('pst_' + p.status)}</small>
        <div className="bar"><i style={{ width: `${(pr.value ?? 0) * 100}%` }} /></div><small className="muted">{pr.value === null ? '—' : Math.round(pr.value * 100) + '%'} · {t('pm2_' + pr.method)}</small>
      </Card> })}
      <Card className="add-card" onClick={() => setAdd(true)}><p>＋ {t('add_path')}</p></Card>
    </div>
    {add && <NewPath onClose={() => setAdd(false)} />}
  </div>
}
function NewPath({ onClose }: { onClose: () => void }) {
  const { t, store, today, go } = useApp()
  const [f, setF] = useState({ title: '', icon: '🌱', domain: 'paths', why: '' })
  return <Modal title={t('add_path')} onClose={onClose}><div className="form">
    <Field label={t('title')}><input value={f.title} onChange={e => setF({ ...f, title: e.target.value })} /></Field>
    <div className="row"><Field label={t('icon')}><input className="icon-in" value={f.icon} onChange={e => setF({ ...f, icon: e.target.value })} /></Field>
      <Field label={t('domain')}><select value={f.domain} onChange={e => setF({ ...f, domain: e.target.value })}>{DOMAINS.map(d => <option key={d.k} value={d.k}>{d.icon} {t('d_' + d.k)}</option>)}</select></Field></div>
    <Field label={t('why_matters')}><textarea rows={3} value={f.why} onChange={e => setF({ ...f, why: e.target.value })} /></Field>
    <Btn kind="primary" onClick={async () => {
      if (!f.title) return
      const p = await store.save('paths', { ...f, status: 'idea', progress_method: 'steps' })
      await store.save('path_plans', { path_id: p.id, label: 'A', is_active: true, archived: false })
      await store.save('path_events', { path_id: p.id, event: 'status:idea', at_date: today })
      onClose(); go({ id: p.id })
    }}>{t('save')}</Btn>
  </div></Modal>
}

function PathView({ id }: { id: string }) {
  const { t, store, go, today, lang, nav } = useApp()
  const p = useRows('paths', r => r.id === id)[0]
  const steps = useRows('items', i => i.path_id === id, [id])
  const plans = useRows('path_plans', r => r.path_id === id, [id])
  const events = useRows('path_events', r => r.path_id === id, [id]).sort((a, b) => (b.created_at_local || b.at_date).localeCompare(a.created_at_local || a.at_date))
  const [stepForm, setStepForm] = useState<any>(null)
  const [lesson, setLesson] = useState('')
  if (!p) return <Empty>…</Empty>
  const save = (patch: any) => store.save('paths', { id, ...patch })
  const setStatus = async (s: string) => {
    await save({ status: s })
    await store.save('path_events', { path_id: id, event: 'status:' + s, at_date: today, from: p.status, created_at_local: new Date().toISOString() })
  }
  const pr = pathProgress(p, steps)
  const activePlan = plans.find(x => x.is_active && !x.archived)
  return <div>
    <Btn kind="ghost" onClick={() => go({ id: undefined })}>‹ {t('d_paths')}</Btn>
    <h2>{p.icon} {p.title}</h2>
    <Chips options={PATH_STATUSES} value={p.status} onChange={setStatus} render={o => t('pst_' + o)} />
    <div className="grid2">
      <Card title={t('progress')} icon="📈">
        <div className="bar big"><i style={{ width: `${(pr.value ?? 0) * 100}%` }} /></div>
        <p>{pr.value === null ? '—' : Math.round(pr.value * 100) + '%'}</p>
        <Field label={t('progress_method')}><Chips options={['steps', 'quantity', 'milestones'] as const} value={p.progress_method} onChange={v => save({ progress_method: v })} render={o => t('pm2_' + o)} /></Field>
        {p.progress_method === 'quantity' && <div className="row"><input type="number" className="num" value={p.current_qty || 0} onChange={e => save({ current_qty: Number(e.target.value) })} /> / <input type="number" className="num" value={p.target_qty || ''} onChange={e => save({ target_qty: Number(e.target.value) })} placeholder={t('target')} /><input value={p.qty_unit || ''} onChange={e => save({ qty_unit: e.target.value })} placeholder={t('unit')} /></div>}
        {p.progress_method === 'milestones' && <Milestones p={p} save={save} />}
        <p className="muted small">{t('progress_explain_' + pr.method)}</p>
      </Card>
      <Card title={t('steps')} icon="👣" action={<Btn kind="ghost" onClick={() => setStepForm({ kind: 'step', domain: p.domain || 'paths', path_id: id, current_date_: nav.date, plan_label: activePlan?.label })}>＋</Btn>}>
        {steps.length ? <ul className="simple">{steps.map(s => <li key={s.id} onClick={() => setStepForm(s)} className={s.status === 'done' ? 'done' : ''}>{s.status === 'done' ? '✓' : '○'} {s.title} <small className="muted">{s.current_date_ ? fmtDate(s.current_date_, lang, { day: 'numeric', month: 'short' }) : t('no_date')} {s.plan_label ? `· Plan ${s.plan_label}` : ''}</small></li>)}</ul> : <Empty>{t('add_first_step')}</Empty>}
        <p className="muted small">{t('steps_in_agenda')}</p>
      </Card>
      {(['why', 'vision', 'start_point', 'success_criteria', 'strategy', 'obstacles', 'resources', 'rescue_plan', 'smallest_step'] as const).map(k => (
        <Card key={k} title={t('pf_' + k)} icon="✎"><AutoText rows={2} value={p[k] || ''} onSave={v => save({ [k]: v })} /></Card>
      ))}
      <Card title={t('plans_abc')} icon="🅰️">
        {plans.map(pl => <div key={pl.id} className={`plan-abc ${pl.is_active ? 'active' : ''} ${pl.archived ? 'archived' : ''}`}>
          <b>Plan {pl.label}</b> {pl.archived && <small className="tag">{t('previous_attempt')}</small>}
          <AutoText rows={2} value={pl.text || ''} onSave={v => store.save('path_plans', { id: pl.id, text: v })} />
          {!pl.is_active && !pl.archived && <Btn kind="ghost" onClick={async () => {
            for (const o of plans.filter(x => x.is_active)) await store.save('path_plans', { id: o.id, is_active: false, archived: true })
            await store.save('path_plans', { id: pl.id, is_active: true })
            await store.save('path_events', { path_id: id, event: 'switch_plan:' + pl.label, at_date: today, created_at_local: new Date().toISOString() })
          }}>{t('switch_to_plan')}</Btn>}
        </div>)}
        {plans.length < 3 && <Btn kind="ghost" onClick={() => store.save('path_plans', { path_id: id, label: ['A', 'B', 'C'][plans.length], is_active: false, archived: false })}>＋ Plan {['A', 'B', 'C'][plans.length]}</Btn>}
        <p className="muted small">{t('plans_kept')}</p>
      </Card>
      <Card title={t('results_lessons')} icon="💡">
        <div className="row"><input value={lesson} onChange={e => setLesson(e.target.value)} placeholder={t('lesson_placeholder')} /><Btn onClick={() => { if (lesson) store.save('path_events', { path_id: id, event: 'lesson', text: lesson, at_date: today, created_at_local: new Date().toISOString() }); setLesson('') }}>{t('add')}</Btn></div>
      </Card>
      <Card title={t('change_history')} icon="🕰️">
        <ul className="simple small">{events.map(e => <li key={e.id}><b>{e.at_date}</b> {e.event.startsWith('status:') ? `${t('status')}: ${t('pst_' + e.event.slice(7))}` : e.event === 'lesson' ? `💡 ${e.text}` : e.event.startsWith('switch_plan') ? `${t('switched_plan')} ${e.event.split(':')[1]}` : e.event}</li>)}</ul>
        <p className="muted small">{t('returns_count', { n: events.filter(e => e.event === 'status:resumed').length })}</p>
      </Card>
    </div>
    {stepForm && <ItemForm initial={stepForm} onClose={() => setStepForm(null)} />}
  </div>
}
function Milestones({ p, save }: { p: Row; save: (x: any) => void }) {
  const { t } = useApp()
  const ms: { title: string; done: boolean }[] = p.milestones || []
  const [n, setN] = useState('')
  return <div>
    {ms.map((m, i) => <label key={i} className="check"><input type="checkbox" checked={m.done} onChange={e => save({ milestones: ms.map((x, j) => j === i ? { ...x, done: e.target.checked } : x) })} />{m.title}</label>)}
    <div className="row"><input value={n} onChange={e => setN(e.target.value)} placeholder={t('milestone')} /><Btn onClick={() => { if (n) save({ milestones: [...ms, { title: n, done: false }] }); setN('') }}>＋</Btn></div>
  </div>
}

/** Work & projects / Learning & teaching / Habits. Items stay in the single agenda source. */
export function GenericDomain({ domain }: { domain: 'work' | 'learning' | 'habits' }) {
  const { t, store, nav } = useApp()
  const projects = useRows('items', i => i.domain === domain && i.kind === 'project', [domain])
  const [proj, setProj] = useState('')
  const [form, setForm] = useState<any>(null)
  if (domain === 'habits') {
    return <div className="grid2">
      <HabitsList />
      <Card title={t('add_habit')} icon="＋" action={<Btn kind="primary" onClick={() => setForm({ kind: 'habit', domain: 'habits', current_date_: nav.date, recurrence: { freq: 'daily', interval: 1 } })}>＋</Btn>}><p className="muted small">{t('habit_explain')}</p></Card>
      {form && <ItemForm initial={form} onClose={() => setForm(null)} />}
    </div>
  }
  return <div className="grid2">
    <Card title={t(domain === 'work' ? 'projects' : 'courses')} icon={domain === 'work' ? '💼' : '📚'}>
      <div className="row"><input value={proj} onChange={e => setProj(e.target.value)} placeholder={t('title')} /><Btn kind="primary" onClick={() => { if (proj) store.save('items', { kind: 'project', domain, title: proj }); setProj('') }}>{t('add')}</Btn></div>
      {projects.map(p => <ProjectBlock key={p.id} p={p} />)}
    </Card>
    <DomainItems domain={domain} kind={domain === 'learning' ? 'study' : 'task'} />
    <DomainItems domain={domain} kind="appointment" />
  </div>
}
function ProjectBlock({ p }: { p: Row }) {
  const { t, store, nav } = useApp()
  const tasks = useRows('items', i => i.parent_id === p.id, [p.id])
  const [n, setN] = useState('')
  const done = tasks.filter(x => x.status === 'done').length
  return <details className="project"><summary><b>{p.title}</b> <small className="muted">{done}/{tasks.length}</small></summary>
    <ul className="simple">{tasks.map(x => <li key={x.id} className={x.status === 'done' ? 'done' : ''}><label className="check"><input type="checkbox" checked={x.status === 'done'} onChange={async e => {
      await store.save('items', { id: x.id, status: e.target.checked ? 'done' : 'open' })
      await store.save('item_events', { item_id: x.id, occurrence_date: x.original_date || x.current_date_ || nav.date, event: e.target.checked ? 'done' : 'reopened', at_date: nav.date, created_at_local: new Date().toISOString() })
    }} />{x.title}</label></li>)}</ul>
    <div className="row"><input value={n} onChange={e => setN(e.target.value)} placeholder={t('phase_or_task')} /><Btn onClick={() => { if (n) store.save('items', { kind: 'task', domain: p.domain, parent_id: p.id, title: n, current_date_: nav.date, original_date: nav.date }); setN('') }}>＋</Btn></div>
    <AutoText rows={2} value={p.notes || ''} onSave={v => store.save('items', { id: p.id, notes: v })} placeholder={t('notes_ideas')} />
  </details>
}
function HabitsList() {
  const { t } = useApp()
  const habits = useRows('items', i => !!i.recurrence && (i.kind === 'habit' || i.kind === 'routine'))
  const events = useRows('item_events')
  const { today } = useApp()
  const days = Array.from({ length: 28 }, (_, k) => { const d = new Date(today + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - 27 + k); return d.toISOString().slice(0, 10) })
  return <Card title={t('commitment_map')} icon="🗺️">
    {habits.length ? habits.map(h => <div key={h.id} className="heat-row"><span>{h.icon} {h.title}</span><div className="heat">{days.map(d => {
      const ev = events.filter(e => e.item_id === h.id && e.occurrence_date === d && !e.deleted_at).sort((a, b) => (a.created_at_local || '').localeCompare(b.created_at_local || '')).pop()
      return <i key={d} title={`${d}: ${ev ? t('ev_' + ev.event) : t('unlogged')}`} className={`hc ${ev?.event || 'none'}`} />
    })}</div></div>) : <Empty>{t('no_habits')}</Empty>}
    <p className="muted small">{t('heat_legend')}</p>
  </Card>
}
