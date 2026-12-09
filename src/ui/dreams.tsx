// «أحلامي وأهدافي»: 💡 ideas (quick, then do it / grow it / delete) · 🌟 dreams (step by step, saved at each step)
// · 🎯 goals (with a success criterion) → plan → execution (tasks, habits/challenges, projects, learning, saving) → 🏆 achieved.
import { useEffect, useState } from 'react'
import type { Row } from '../lib/tables'
import { Btn, Card, Empty, Field, Modal, fmtDate, useApp, useRows } from './core'
import { ItemForm, challengeProgress } from './items'
import { ProjectForm, PTYPES, TrackForm } from './work'
import { PlanForm } from './worship'
import { useRecs, useSaveRec } from './records'
import { SmartField, TagText } from './web'
import { Attachments } from './attachments'
import { PauseCard } from './pauses'
import { GoalMeans } from './goalmeans'

export const STAGES = ['idea', 'dream', 'goal', 'plan', 'doing', 'done'] as const
export const STAGE_ICON: Record<string, string> = { idea: '💡', dream: '🌟', goal: '🎯', plan: '🗺️', doing: '🚀', done: '🏆', paused: '⏸️', dropped: '🍂' }
const OLD: Record<string, string> = { reflect: 'dream', idea: 'dream', exploring: 'dream', planning: 'goal', executing: 'doing', resumed: 'doing', rescue: 'doing', stumbled: 'doing', paused: 'paused', achieved: 'done', partial: 'done', closed: 'dropped' }
export const stageOf = (p: Row) => p.stage === 'reflect' ? 'dream' : p.stage || (p.kind === 'idea' ? 'idea' : OLD[p.status] || 'dream')
const DEST: [string, string][] = [['worship', '🕌'], ['health', '🌿'], ['hamasat', '💗'], ['bayti', '🏡'], ['projects', '🎯'], ['money', '💰']]
const NEEDS = ['time', 'money', 'learning', 'help'] as const
const TABS = ['ideas', 'dreams', 'goals'] as const

function useMigrateGoals() {
  const { store } = useApp()
  const goals = useRecs('goal', g => !g.migrated_to)
  useEffect(() => { for (const g of goals) { const id = crypto.randomUUID(); store.save('paths', { id, kind: 'dream', stage: 'goal', title: g.title, icon: '🎯', target_date: g.deadline || null, dest: 'projects' }); store.save('items', { id: g.id, migrated_to: id }) } }, [goals.length])
}

export function DreamsScreen() {
  const { t, nav, go, lang } = useApp()
  useMigrateGoals()
  const all = useRows('paths')
  const caps = useRows('captures', c => !c.processed_to && (c.kind === 'idea' || c.kind === 'note' || !c.kind))
  const [newIdea, setNewIdea] = useState(false)
  const [wizard, setWizard] = useState<{ id?: string; step: number } | null>(null)
  if (nav.id) return <DreamPage id={nav.id} />
  const tab = (TABS as readonly string[]).includes(nav.sub || '') ? nav.sub! : 'ideas'
  const by = (...st: string[]) => all.filter(p => st.includes(stageOf(p)))
  const ideas = by('idea').filter(p => !p.converted_to)
  const row = (p: Row) => <button key={p.id} className="proj-row" onClick={() => go({ id: p.id })}>
    <span className="pr-ic">{STAGE_ICON[stageOf(p)]}</span>
    <span className="pr-main"><b>{p.title}</b><small className="muted">{p.dest ? DEST.find(d => d[0] === p.dest)?.[1] + ' ' + t('ds_' + p.dest) : ''}{p.target_date ? ' · ⏳ ' + fmtDate(p.target_date, lang, { day: 'numeric', month: 'short', year: 'numeric' }) : ''}{p.wizard_open ? ' · ✎ ' + t('dw_incomplete') : ''}</small></span><span /><span className="pr-go">‹</span></button>
  return <div>
    <PauseCard part="paths" />
    <div className="heart-tabs three">{TABS.map(k => <button key={k} className={k === tab ? 'on' : ''} onClick={() => go({ sub: k }, true)}><span>{{ ideas: '💡', dreams: '🌟', goals: '🎯' }[k]}</span><small>{t('dt_' + k)}</small></button>)}</div>
    <p className="muted small">{t('dti_' + tab)}</p>
    {tab === 'ideas' && <>
      <Btn kind="primary" className="wide" onClick={() => setNewIdea(true)}>＋ {t('dr_new_idea')}</Btn>
      {ideas.length || caps.length ? <div className="proj-list">{ideas.map(p => <IdeaRow key={p.id} p={p} onGrow={() => setWizard({ id: p.id, step: 2 })} />)}
        {caps.map(c => <CaptureRow key={c.id} c={c} />)}</div> : <Empty>{t('dr_ideas_empty')}</Empty>}
    </>}
    {tab === 'dreams' && <>
      <Btn kind="primary" className="wide" onClick={() => setWizard({ step: 1 })}>＋ {t('dr_new_dream')}</Btn>
      {by('dream').length ? <div className="proj-list">{by('dream').map(row)}</div> : <Empty>{t('dr_dreams_empty')}</Empty>}
      {by('paused', 'dropped').length > 0 && <details className="ps-sec"><summary><h4 className="ps-h">⏸️ {t('dr_st_paused')} / 🍂 {t('dr_st_dropped')} <small>{by('paused', 'dropped').length}</small></h4></summary><div className="proj-list">{by('paused', 'dropped').map(row)}</div></details>}
    </>}
    {tab === 'goals' && <>
      {(['goal', 'plan', 'doing'] as const).map(st => by(st).length ? <section key={st} className="ps-sec"><h4 className="ps-h">{STAGE_ICON[st]} {t('dr_st_' + st)} <small>{by(st).length}</small></h4><div className="proj-list">{by(st).map(row)}</div></section> : null)}
      {!by('goal', 'plan', 'doing').length && <Empty>{t('dr_goals_empty')}</Empty>}
      {by('done').length > 0 && <details className="ps-sec"><summary><h4 className="ps-h">🏆 {t('dr_st_done')} <small>{by('done').length}</small></h4></summary><div className="proj-list">{by('done').map(row)}</div></details>}
    </>}
    {newIdea && <IdeaForm onClose={() => setNewIdea(false)} />}
    {wizard && <DreamWizard id={wizard.id} step={wizard.step} onClose={id => { setWizard(null); if (id) go({ sub: 'dreams', id }) }} />}
  </div>
}

function IdeaForm({ onClose }: { onClose: () => void }) {
  const { t, store, toast } = useApp()
  const [f, setF] = useState({ title: '', dest: '' })
  return <Modal title={'💡 ' + t('dr_new_idea')} onClose={onClose}><div className="form">
    <p className="muted small">{t('dr_idea_def')}</p>
    <SmartField autoFocus multiline rows={2} value={f.title} onChange={v => setF({ ...f, title: v })} placeholder={t('dr_idea_ph')} />
    <Field label={t('dr_dest')}><div className="chips">{DEST.map(([k, ic]) => <button key={k} type="button" className={`chip ${f.dest === k ? 'on' : ''}`} onClick={() => setF({ ...f, dest: f.dest === k ? '' : k })}>{ic} {t('ds_' + k)}</button>)}</div></Field>
    <div className="row end"><Btn onClick={onClose}>{t('cancel')}</Btn><Btn kind="primary" disabled={!f.title.trim()} onClick={() => { store.save('paths', { kind: 'idea', stage: 'idea', title: f.title.trim(), dest: f.dest || null, icon: '💡' }); toast('💡 ' + t('qa_saved_idea')); onClose() }}>{t('save')}</Btn></div>
  </div></Modal>
}
function IdeaRow({ p, onGrow }: { p: Row; onGrow: () => void }) {
  const { t, store, today, toast } = useApp()
  const [task, setTask] = useState(false)
  return <div className="idea-row">
    <div><b><TagText text={p.title} /></b>{p.dest && <small className="muted"> · {DEST.find(d => d[0] === p.dest)?.[1]} {t('ds_' + p.dest)}</small>}</div>
    <div className="row wrap"><Btn onClick={() => setTask(true)}>✅ {t('di_do')}</Btn><Btn onClick={onGrow}>🌟 {t('di_grow')}</Btn>
      <Btn kind="ghost" onClick={() => { store.remove('paths', p.id); toast(t('deleted'), () => store.restore('paths', p.id)) }}>🗑️</Btn></div>
    {task && <ItemForm initial={{ kind: 'task', title: p.title, current_date_: today, idea_id: p.id }} onClose={() => { setTask(false); store.save('paths', { id: p.id, converted_to: 'task' }) }} />}
  </div>
}
function CaptureRow({ c }: { c: Row }) {
  const { t, store } = useApp()
  return <div className="idea-row"><div><b><TagText text={c.body} /></b> <small className="muted">📥 {t('dr_from_capture')}</small></div>
    <div className="row"><Btn onClick={async () => { const p = await store.save('paths', { kind: 'idea', stage: 'idea', title: String(c.body || '').slice(0, 120), icon: '💡' }); store.save('captures', { id: c.id, processed_to: 'paths:' + p.id }) }}>＋ {t('di_keep')}</Btn>
      <Btn kind="ghost" onClick={() => store.remove('captures', c.id)}>🗑️</Btn></div></div>
}

/** One step per screen. Every «next» saves; «save & continue later» keeps it marked unfinished. */
function DreamWizard({ id, step: s0, onClose }: { id?: string; step: number; onClose: (id?: string) => void }) {
  const { t, store } = useApp()
  const existing = useRows('paths', r => r.id === id, [id])[0]
  const [f, setF] = useState<any>(existing ? { ...existing } : { title: '', dest: '', why: '', needs: [], smallest_step: '', target_date: '', success_criteria: '' })
  const [step, setStep] = useState(s0)
  const [rid, setRid] = useState<string | undefined>(id)
  const persist = async (open: boolean) => {
    const goal = !!(f.target_date || f.success_criteria?.trim())
    const st = existing && ['plan', 'doing', 'done'].includes(stageOf(existing)) ? stageOf(existing) : goal ? 'goal' : 'dream'
    const row = await store.save('paths', { ...f, id: rid, kind: 'dream', stage: st, converted_to: null, icon: f.icon && f.icon !== '💡' ? f.icon : st === 'goal' ? '🎯' : '🌟', wizard_open: open })
    setRid(row.id); return row.id
  }
  const N = 5
  const next = async () => { const i = await persist(step < N); if (step < N) setStep(step + 1); else onClose(i) }
  const later = async () => onClose(await persist(true))
  return <Modal title={`🌟 ${t('dw_step', { n: step, of: N })}`} onClose={() => onClose(rid)}><div className="form wizard">
    <div className="wz-dots">{Array.from({ length: N }, (_, i) => <i key={i} className={i + 1 === step ? 'on' : i + 1 < step ? 'past' : ''} />)}</div>
    {step === 1 && <><h3>{t('dw_q1')}</h3><SmartField autoFocus value={f.title} onChange={v => setF({ ...f, title: v })} placeholder={t('dr_dream_ph')} /></>}
    {step === 2 && <><h3>{t('dw_q2')}</h3><div className="chips">{DEST.map(([k, ic]) => <button key={k} type="button" className={`chip ${f.dest === k ? 'on' : ''}`} onClick={() => setF({ ...f, dest: k })}>{ic} {t('ds_' + k)}</button>)}</div><p className="muted small">{t('dr_dest_hint')}</p></>}
    {step === 3 && <><h3>{t('dw_q3')}</h3><SmartField multiline rows={3} value={f.why || ''} onChange={v => setF({ ...f, why: v })} placeholder={t('dr_why_ph')} /><p className="muted small">{t('dw_optional')}</p></>}
    {step === 4 && <><h3>{t('dw_q4')}</h3><div className="chips">{NEEDS.map(k => { const on = (f.needs || []).includes(k); return <button key={k} type="button" className={`chip ${on ? 'on' : ''}`} onClick={() => setF({ ...f, needs: on ? f.needs.filter((x: string) => x !== k) : [...(f.needs || []), k] })}>{t('dn_' + k)}</button> })}</div>
      <Field label={t('dr_smallest')}><input value={f.smallest_step || ''} onChange={e => setF({ ...f, smallest_step: e.target.value })} /></Field></>}
    {step === 5 && <><h3>{t('dw_q5')}</h3><p className="muted small">{t('dw_q5_hint')}</p>
      <Field label={t('dr_target_date')}><input type="date" value={f.target_date || ''} onChange={e => setF({ ...f, target_date: e.target.value })} /></Field>
      <Field label={t('dr_success')}><input value={f.success_criteria || ''} onChange={e => setF({ ...f, success_criteria: e.target.value })} placeholder={t('dr_success_ph')} /></Field></>}
    <div className="row end wz-btns">
      {step > 1 && <Btn kind="ghost" onClick={() => setStep(step - 1)}>‹ {t('dw_back')}</Btn>}
      {step > 1 && step < N && <Btn onClick={later}>{t('dw_later')}</Btn>}
      <Btn kind="primary" disabled={step === 1 && !f.title?.trim()} onClick={next}>{step < N ? t('dw_next') : t('dw_finish')}</Btn>
    </div>
  </div></Modal>
}

/** What a goal became, and whether execution has started. */
function useLinked(id: string) {
  const projects = useRecs('project', r => r.dream_id === id, [id])
  const tracks = useRecs('subject', r => r.dream_id === id, [id])
  const items = useRows('items', r => r.dream_id === id && r.kind !== 'note', [id])
  const plans = useRows('quran_plans', r => r.dream_id === id, [id])
  const savings = useRecs('saving', r => r.dream_id === id, [id])
  const events = useRows('item_events'), sessions = useRecs('session'), progress = useRows('quran_progress')
  const allItems = useRows('items')
  const started = items.some(i => events.some(e => e.item_id === i.id && e.event === 'done')) || tracks.some(x => sessions.some(s => s.parent_id === x.id))
    || plans.some(p => progress.some(q => q.plan_id === p.id)) || savings.some(s => Number(s.saved) > 0)
    || projects.some(p => allItems.some(i => i.parent_id === p.id && i.status === 'done') || sessions.some(s => s.parent_id === p.id))
  return { projects, tracks, items, plans, savings, events, count: projects.length + tracks.length + items.length + plans.length + savings.length, started }
}

function DreamPage({ id }: { id: string }) {
  const { t, store, go, today, toast } = useApp()
  const p = useRows('paths', r => r.id === id, [id])[0]
  const L = useLinked(id)
  const saveRec = useSaveRec()
  const capsules = useRows('journal_entries', r => r.unlock_dream_id === id, [id])
  const [wizard, setWizard] = useState<number | null>(null)
  const [make, setMake] = useState<string | null>(null)
  const [ptype, setPtype] = useState<string | null>(null)
  const [check, setCheck] = useState(false)
  const [saving, setSaving] = useState({ amount: '', currency: 'EUR' })
  const st0 = p ? stageOf(p) : ''
  const auto = !p || !['goal', 'plan', 'doing'].includes(st0) ? st0 : L.count === 0 ? 'goal' : L.started ? 'doing' : 'plan'
  useEffect(() => { if (p && auto !== st0) store.save('paths', { id, stage: auto }) }, [auto, st0])
  if (!p) return <Empty>…</Empty>
  const st = auto
  const save = (patch: any) => store.save('paths', { id, ...patch })
  const achieve = () => { save({ stage: 'done', achieved_on: today }); for (const c of capsules) store.save('journal_entries', { id: c.id, unlock_on: today }); toast('🏆 ' + t('dr_achieved_toast')) }
  const nextBtn = st === 'idea' || st === 'dream' ? <Btn kind="primary" className="wide" onClick={() => setWizard(st === 'idea' ? 2 : 5)}>🎯 {t('dn2_dream')}</Btn>
    : st === 'goal' ? <Btn kind="primary" className="wide" onClick={() => setMake('pick')}>🗺️ {t('dn2_goal')}</Btn>
    : st === 'plan' || st === 'doing' ? <div className="row"><Btn onClick={() => setMake('pick')}>＋ {t('dn2_add')}</Btn><Btn kind="primary" onClick={() => setCheck(true)}>🏆 {t('dn2_check')}</Btn></div>
    : st === 'done' ? null : <Btn onClick={() => save({ stage: 'dream' })}>▶ {t('dr_resume')}</Btn>
  return <div>
    <Btn kind="ghost" onClick={() => go({ id: undefined })}>‹ {t('wp_dreams')}</Btn>
    <Card className="proj-head">
      <h2>{STAGE_ICON[st]} <TagText text={p.title} /></h2>
      <div className="stepper">{STAGES.map(s => <span key={s} className={`${s === st ? 'on' : ''} ${STAGES.indexOf(s) < STAGES.indexOf(st as any) ? 'past' : ''}`}><span>{STAGE_ICON[s]}</span><small>{t('sg_' + s)}</small></span>)}</div>
      {p.dest && <p className="small">{DEST.find(d => d[0] === p.dest)?.[1]} {t('ds_' + p.dest)}</p>}
      {p.why && <p className="small">🤍 <TagText text={p.why} /></p>}
      {p.success_criteria && <p className="small">✔️ {t('dr_success')}: <b>{p.success_criteria}</b>{p.target_date ? ' · ⏳ ' + p.target_date : ''}</p>}
      {p.smallest_step && st !== 'done' && <p className="small">👣 {p.smallest_step}</p>}
      {nextBtn}
      <div className="row wrap small-links"><button className="link small" onClick={() => setWizard(1)}>✎ {t('edit')}</button>
        {st !== 'done' && <button className="link small" onClick={() => save({ stage: st === 'paused' ? 'dream' : 'paused' })}>{st === 'paused' ? '▶ ' + t('dr_resume') : '⏸️ ' + t('dr_st_paused')}</button>}
        {st !== 'done' && <button className="link small" onClick={() => save({ stage: 'dropped' })}>🍂 {t('dr_st_dropped')}</button>}
        <button className="link small" onClick={() => { if (confirm(t('confirm_delete'))) { store.remove('paths', id); go({ id: undefined }) } }}>🗑️ {t('delete')}</button></div>
    </Card>
    {['goal', 'plan', 'doing', 'paused'].includes(st) ? <GoalMeans p={p} onAdd={() => setMake('pick')} linked={L.count > 0 ? <ul className="simple">
      {L.projects.map(x => <li key={x.id} onClick={() => go({ domain: 'work', sub: 'projects', id: x.id })}>📁 {x.title}</li>)}
      {L.tracks.map(x => <li key={x.id} onClick={() => go({ domain: 'learning', sub: 'study', id: x.id })}>🎓 {x.title}</li>)}
      {L.items.map(x => { const c = x.challenge_days ? challengeProgress(x, L.events) : null; return <li key={x.id}>{x.recurrence ? (x.challenge_days ? '🔥' : '🔁') : '✅'} {x.title}{c && <small className="muted"> · {Math.min(c.done, c.total)}/{c.total}</small>}</li> })}
      {L.savings.map(x => <li key={x.id}>💰 {x.title}: <input type="number" className="num mini" value={x.saved || 0} onChange={e => saveRec('saving', { ...x, saved: Number(e.target.value) })} /> / {x.target_amount} {x.currency}
        <span className="bal-track"><i style={{ width: `${Math.min(100, Math.round((Number(x.saved || 0) / Number(x.target_amount || 1)) * 100))}%` }} /></span></li>)}
    </ul> : null} /> : L.count > 0 && <Card title={t('dr_linked')} icon="🕸️"><ul className="simple">
      {L.projects.map(x => <li key={x.id} onClick={() => go({ domain: 'work', sub: 'projects', id: x.id })}>📁 {x.title}</li>)}
      {L.tracks.map(x => <li key={x.id} onClick={() => go({ domain: 'learning', sub: 'study', id: x.id })}>🎓 {x.title}</li>)}
      {L.plans.map(x => <li key={x.id} onClick={() => go({ domain: 'worship', sub: 'quran', id: 'plan:' + x.id })}>📗 {x.title}</li>)}
      {L.items.map(x => <li key={x.id}>{x.recurrence ? '🔁' : '✅'} {x.title}</li>)}
    </ul></Card>}
    {st === 'done' && <Card title={t('dr_proof')} icon="📜"><p className="muted small">{t('dr_proof_hint')}</p><Attachments ownerTable="paths" ownerId={id} />
      <Field label={t('dr_lesson')}><textarea rows={2} defaultValue={p.lesson || ''} onBlur={e => save({ lesson: e.target.value })} placeholder={t('dr_lesson_ph')} /></Field></Card>}
    {capsules.length > 0 && st !== 'done' && <Card title={t('dr_capsules')} icon="💌"><p className="small">{t('dr_capsules_n', { n: capsules.length })}</p></Card>}
    {wizard && <DreamWizard id={id} step={wizard} onClose={() => setWizard(null)} />}
    {check && <Modal title={'🏆 ' + t('dn2_check')} onClose={() => setCheck(false)}><div className="form">
      <p>{p.success_criteria ? t('dc_question', { c: p.success_criteria }) : t('dc_question_free')}</p>
      <div className="row end"><Btn onClick={() => { setCheck(false); setMake('pick') }}>{t('dc_not_yet')}</Btn><Btn kind="primary" onClick={() => { achieve(); setCheck(false) }}>🏆 {t('dc_yes')}</Btn></div>
    </div></Modal>}
    {make === 'pick' && <Modal title={t('dr_make')} onClose={() => setMake(null)}><p className="muted small">{t('dr_make_hint')}</p><div className="make-grid">
      <button onClick={() => setMake('task')}>✅<small>{t('dr_mk_task')}</small></button>
      <button onClick={() => setMake('habit')}>🔥<small>{t('dr_mk_habit')}</small></button>
      <button onClick={() => setPtype('pick')}>📁<small>{t('dr_mk_project')}</small></button>
      <button onClick={() => setMake('track')}>🎓<small>{t('dr_mk_learning')}</small></button>
      <button onClick={() => setMake('quran')}>📗<small>{t('dr_mk_quran')}</small></button>
      <button onClick={() => setMake('saving')}>💰<small>{t('dr_mk_saving')}</small></button></div></Modal>}
    {make === 'task' && <ItemForm initial={{ kind: 'task', title: p.smallest_step || p.title, current_date_: today, domain: p.dest === 'bayti' ? 'home' : p.dest === 'money' ? 'budget' : p.dest === 'projects' ? 'work' : p.dest || 'paths', dream_id: id }} onClose={() => setMake(null)} />}
    {make === 'habit' && <ItemForm initial={{ kind: 'habit', title: p.title, current_date_: today, recurrence: { freq: 'daily', interval: 1 }, challenge_days: 40, domain: p.dest === 'bayti' ? 'home' : p.dest === 'projects' || !p.dest ? 'paths' : p.dest === 'money' ? 'budget' : p.dest, dream_id: id }} onClose={() => setMake(null)} />}
    {make === 'track' && <TrackForm initial={{ id: '' as any, title: p.title, ltype: p.dest === 'worship' ? 'religious' : 'skill', schedule: 'flexible', methods: [], level: 'beginner', start: today, goal: p.success_criteria || p.why, dream_id: id }} onClose={() => setMake(null)} onCreated={() => setMake(null)} />}
    {make === 'quran' && <PlanForm track="hifz" dreamId={id} preset={{ title: p.title }} onClose={() => setMake(null)} onSaved={() => setMake(null)} />}
    {make === 'saving' && <Modal title={'💰 ' + t('dr_mk_saving')} onClose={() => setMake(null)}><div className="form">
      <div className="row"><Field label={t('amount')}><input type="number" min={0} value={saving.amount} onChange={e => setSaving({ ...saving, amount: e.target.value })} /></Field>
        <Field label={t('currency')}><select value={saving.currency} onChange={e => setSaving({ ...saving, currency: e.target.value })}>{['EUR', 'DZD', 'USD', 'GBP', 'MAD', 'TND'].map(c => <option key={c}>{c}</option>)}</select></Field></div>
      {p.target_date && Number(saving.amount) > 0 && <p className="small">{t('dr_per_month', { a: Math.ceil(Number(saving.amount) / Math.max(1, Math.ceil((Date.parse(p.target_date) - Date.parse(today)) / (30 * 864e5)))), c: saving.currency })}</p>}
      <div className="row end"><Btn onClick={() => setMake(null)}>{t('cancel')}</Btn><Btn kind="primary" disabled={!(Number(saving.amount) > 0)} onClick={() => { saveRec('saving', { domain: 'budget', title: p.title, target_amount: Number(saving.amount), currency: saving.currency, saved: 0, target_date: p.target_date || null, dream_id: id }); setMake(null) }}>{t('save')}</Btn></div>
    </div></Modal>}
    {ptype === 'pick' && <Modal title={t('pt_pick')} onClose={() => setPtype(null)}><div className="type-pick">{PTYPES.map(([k, ic]) => <button key={k} className="life-tile" onClick={() => { if (k === 'learning') { setPtype(null); setMake('track') } else setPtype(k) }}><span className="lt-ic">{ic}</span><b>{t('pt_' + k)}</b></button>)}</div></Modal>}
    {ptype && ptype !== 'pick' && <Modal title={'＋ ' + t('ws_new_project_btn')} onClose={() => setPtype(null)}><ProjectForm p={{ domain: 'work', status: 'active', stage: 'plan', ptype, id: '' as any, icon: PTYPES.find(x => x[0] === ptype)?.[1], title: p.title, start: today, phases: [], dream_id: id, success_criteria: p.success_criteria }} onClose={() => { setPtype(null); setMake(null) }} onCreated={() => { setPtype(null); setMake(null) }} /></Modal>}
  </div>
}
