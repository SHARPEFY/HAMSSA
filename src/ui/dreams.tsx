// «أحلامي وأفكاري»: from an idea or a dream → I reflect → a goal → it becomes a task, project, habit/challenge, learning or saving
// in its own place → achieved. Every link stays visible on the dream, and the dream on what it became.
import { useEffect, useState } from 'react'
import type { Row } from '../lib/tables'
import { AutoText, Btn, Card, Empty, Field, Modal, fmtDate, useApp, useRows } from './core'
import { ItemForm, challengeProgress } from './items'
import { ProjectForm, PTYPES, TrackForm } from './work'
import { PlanForm } from './worship'
import { useRecs, useSaveRec } from './records'
import { SmartField, TagText } from './web'

export const STAGES = ['idea', 'reflect', 'goal', 'doing', 'done'] as const
const STAGE_ICON: Record<string, string> = { idea: '💡', reflect: '🤔', goal: '🎯', doing: '🚀', done: '🏁', paused: '⏸️', dropped: '🍂' }
const OLD: Record<string, string> = { idea: 'reflect', exploring: 'reflect', planning: 'goal', executing: 'doing', resumed: 'doing', rescue: 'doing', stumbled: 'doing', paused: 'paused', achieved: 'done', partial: 'done', closed: 'dropped' }
export const stageOf = (p: Row) => p.stage || (p.kind === 'idea' ? 'idea' : OLD[p.status] || 'reflect')
const DEST: [string, string][] = [['worship', '🕌'], ['health', '🌿'], ['hamasat', '💗'], ['bayti', '🏡'], ['projects', '🎯'], ['learning', '🎓'], ['money', '💰']]
const NEEDS = ['time', 'money', 'learning', 'help'] as const

/** Old goals (from «مشاريعي ← الأهداف») become dreams at the «goal» stage, once. */
function useMigrateGoals() {
  const { store } = useApp()
  const goals = useRecs('goal', g => !g.migrated_to)
  useEffect(() => {
    for (const g of goals) { const id = crypto.randomUUID(); store.save('paths', { id, kind: 'dream', stage: 'goal', title: g.title, icon: '🎯', target_date: g.deadline || null, krs: g.krs || [], dest: 'projects' }); store.save('items', { id: g.id, migrated_to: id }) }
  }, [goals.length])
}

export function DreamsScreen() {
  const { t, nav, go, today, lang } = useApp()
  useMigrateGoals()
  const all = useRows('paths')
  const caps = useRows('captures', c => !c.processed_to && (c.kind === 'idea' || c.kind === 'note' || !c.kind))
  const [add, setAdd] = useState<'idea' | 'dream' | null>(null)
  if (nav.id) return <DreamView id={nav.id} />
  const ideas = all.filter(p => stageOf(p) === 'idea')
  const by = (st: string) => all.filter(p => stageOf(p) === st)
  const sleeping = [...ideas, ...by('reflect')].filter(p => (p.updated_at || p.created_at_local || today) < new Date(Date.now() - 30 * 864e5).toISOString()).slice(0, 1)[0]
  const row = (p: Row) => <button key={p.id} className="proj-row" onClick={() => go({ id: p.id })}>
    <span className="pr-ic">{p.icon || (p.kind === 'idea' ? '💡' : '🌟')}</span>
    <span className="pr-main"><b>{p.title}</b><small className="muted">{DEST.find(d => d[0] === p.dest)?.[1] || ''} {p.dest ? t('ds_' + p.dest) : ''}{p.target_date ? ' · ⏳ ' + fmtDate(p.target_date, lang, { day: 'numeric', month: 'short', year: 'numeric' }) : ''}</small></span><span /><span className="pr-go">‹</span></button>
  return <div>
    <div className="row"><Btn kind="primary" onClick={() => setAdd('idea')}>💡 {t('dr_new_idea')}</Btn><Btn kind="primary" onClick={() => setAdd('dream')}>🌟 {t('dr_new_dream')}</Btn></div>
    <p className="muted small">{t('dr_intro')}</p>
    {sleeping && <Card className="nudge" title={t('dr_sleeping')} icon="⏰"><p className="small"><b>{sleeping.title}</b> — {t('dr_sleeping_q')}</p><Btn onClick={() => go({ id: sleeping.id })}>{t('dr_look')}</Btn></Card>}
    <section className="ps-sec"><h4 className="ps-h">💡 {t('dr_st_idea')} <small>{ideas.length + caps.length}</small></h4>
      <div className="proj-list">{ideas.map(row)}{caps.map(c => <div key={c.id} className="proj-row"><span className="pr-ic">📥</span><span className="pr-main"><b><TagText text={c.body} /></b><small className="muted">{t('dr_from_capture')}</small></span>
        <IdeaCapture c={c} /></div>)}</div>
      {!ideas.length && !caps.length && <p className="muted small">{t('dr_ideas_empty')}</p>}</section>
    {(['reflect', 'goal', 'doing', 'paused'] as const).map(st => by(st).length ? <section key={st} className="ps-sec"><h4 className="ps-h">{STAGE_ICON[st]} {t('dr_st_' + st)} <small>{by(st).length}</small></h4><div className="proj-list">{by(st).map(row)}</div></section> : null)}
    {(['done', 'dropped'] as const).map(st => by(st).length ? <details key={st} className="ps-sec"><summary><h4 className="ps-h">{STAGE_ICON[st]} {t('dr_st_' + st)} <small>{by(st).length}</small></h4></summary><div className="proj-list">{by(st).map(row)}</div></details> : null)}
    {!all.length && !caps.length && <Empty>{t('dr_empty')}</Empty>}
    {add && <NewDream kind={add} onClose={() => setAdd(null)} />}
  </div>
}

function IdeaCapture({ c }: { c: Row }) {
  const { store } = useApp()
  return <span className="row"><Btn kind="ghost" onClick={async () => { const p = await store.save('paths', { kind: 'idea', stage: 'idea', title: String(c.body || '').slice(0, 80), notes: c.body, icon: '💡' }); store.save('captures', { id: c.id, processed_to: 'paths:' + p.id }) }}>＋</Btn>
    <button className="link" onClick={() => store.remove('captures', c.id)}>✕</button></span>
}

function NewDream({ kind, onClose, initial }: { kind: 'idea' | 'dream'; onClose: () => void; initial?: Partial<Row> }) {
  const { t, store, go } = useApp()
  const [f, setF] = useState<any>({ title: '', dest: '', why: '', ...initial })
  return <Modal title={kind === 'idea' ? '💡 ' + t('dr_new_idea') : '🌟 ' + t('dr_new_dream')} onClose={onClose}><div className="form">
    <p className="muted small">{t(kind === 'idea' ? 'dr_idea_def' : 'dr_dream_def')}</p>
    <Field label={t('title')}><SmartField autoFocus value={f.title} onChange={v => setF({ ...f, title: v })} placeholder={t(kind === 'idea' ? 'dr_idea_ph' : 'dr_dream_ph')} /></Field>
    <Field label={t('dr_dest')}><div className="chips">{DEST.map(([k, ic]) => <button key={k} type="button" className={`chip ${f.dest === k ? 'on' : ''}`} onClick={() => setF({ ...f, dest: f.dest === k ? '' : k })}>{ic} {t('ds_' + k)}</button>)}</div></Field>
    {kind === 'dream' && <Field label={t('dr_why')}><SmartField multiline value={f.why} onChange={v => setF({ ...f, why: v })} placeholder={t('dr_why_ph')} /></Field>}
    <div className="row end"><Btn onClick={onClose}>{t('cancel')}</Btn><Btn kind="primary" disabled={!f.title.trim()} onClick={async () => {
      const p = await store.save('paths', { ...f, title: f.title.trim(), kind, stage: kind === 'idea' ? 'idea' : 'reflect', icon: kind === 'idea' ? '💡' : '🌟' })
      onClose(); if (kind === 'dream') go({ id: p.id })
    }}>{t('save')}</Btn></div>
  </div></Modal>
}

function DreamView({ id }: { id: string }) {
  const { t, store, go, today, toast } = useApp()
  const p = useRows('paths', r => r.id === id, [id])[0]
  const projects = useRecs('project', r => r.dream_id === id, [id])
  const tracks = useRecs('subject', r => r.dream_id === id, [id])
  const items = useRows('items', r => r.dream_id === id && r.kind !== 'note', [id])
  const plans = useRows('quran_plans', r => r.dream_id === id, [id])
  const savings = useRecs('saving', r => r.dream_id === id, [id])
  const events = useRows('item_events')
  const capsules = useRows('journal_entries', r => r.unlock_dream_id === id, [id])
  const saveRec = useSaveRec()
  const [make, setMake] = useState<string | null>(null)
  const [ptype, setPtype] = useState<string | null>(null)
  const [saving, setSaving] = useState({ amount: '', currency: 'EUR' })
  const linked = projects.length + tracks.length + items.length + plans.length + savings.length
  const st0 = p ? stageOf(p) : ''
  useEffect(() => { if (p && linked && ['idea', 'reflect', 'goal'].includes(st0)) store.save('paths', { id, stage: 'doing' }) }, [linked, st0])
  if (!p) return <Empty>…</Empty>
  const st = st0
  const save = (patch: any) => store.save('paths', { id, ...patch })
  const achieve = () => {
    save({ stage: 'done', achieved_on: today })
    for (const c of capsules) store.save('journal_entries', { id: c.id, unlock_on: today })
    toast('🏁 ' + t('dr_achieved_toast'))
  }
  const after = { dream_id: id }
  return <div>
    <Btn kind="ghost" onClick={() => go({ id: undefined })}>‹ {t('wp_dreams')}</Btn>
    <Card className="proj-head">
      <h2>{p.icon || '🌟'} <TagText text={p.title} /></h2>
      <div className="stepper">{STAGES.map(s => <button key={s} className={`${s === st ? 'on' : ''} ${STAGES.indexOf(s) < STAGES.indexOf(st as any) ? 'past' : ''}`} onClick={() => s === 'done' ? achieve() : save({ stage: s, kind: s === 'idea' ? 'idea' : 'dream' })}><span>{STAGE_ICON[s]}</span><small>{t('dr_st_' + s)}</small></button>)}</div>
      <div className="row wrap"><Btn kind="ghost" onClick={() => save({ stage: st === 'paused' ? 'reflect' : 'paused' })}>{st === 'paused' ? '▶ ' + t('dr_resume') : '⏸️ ' + t('dr_st_paused')}</Btn>
        <Btn kind="ghost" onClick={() => save({ stage: 'dropped' })}>🍂 {t('dr_st_dropped')}</Btn>
        <Btn kind="ghost" onClick={() => { if (confirm(t('confirm_delete'))) { store.remove('paths', id); go({ id: undefined }) } }}>🗑️</Btn></div>
    </Card>
    <div className="grid2">
      <Card title={t('dr_dest')} icon="🧭">
        <div className="chips">{DEST.map(([k, ic]) => <button key={k} className={`chip ${p.dest === k ? 'on' : ''}`} onClick={() => save({ dest: p.dest === k ? null : k })}>{ic} {t('ds_' + k)}</button>)}</div>
        <p className="muted small">{t('dr_dest_hint')}</p>
      </Card>
      <Card title={t('dr_reflect')} icon="🤔">
        <Field label={t('dr_why')}><AutoText rows={2} value={p.why || ''} onSave={v => save({ why: v })} placeholder={t('dr_why_ph')} /></Field>
        <Field label={t('dr_needs')}><div className="chips">{NEEDS.map(k => { const on = (p.needs || []).includes(k); return <button key={k} className={`chip ${on ? 'on' : ''}`} onClick={() => save({ needs: on ? p.needs.filter((x: string) => x !== k) : [...(p.needs || []), k] })}>{t('dn_' + k)}</button> })}</div></Field>
        <Field label={t('dr_smallest')}><AutoText rows={1} value={p.smallest_step || ''} onSave={v => save({ smallest_step: v })} /></Field>
      </Card>
      <Card title={t('dr_goal')} icon="🎯">
        <div className="row"><Field label={t('dr_target_date')}><input type="date" value={p.target_date || ''} onChange={e => save({ target_date: e.target.value || null, stage: st === 'reflect' || st === 'idea' ? 'goal' : st })} /></Field></div>
        <Field label={t('dr_success')}><AutoText rows={1} value={p.success_criteria || ''} onSave={v => save({ success_criteria: v })} placeholder={t('dr_success_ph')} /></Field>
      </Card>
      <Card title={t('dr_make')} icon="✨" className="make-card">
        <p className="muted small">{t('dr_make_hint')}</p>
        <div className="make-grid">
          <button onClick={() => setMake('task')}>✅<small>{t('dr_mk_task')}</small></button>
          <button onClick={() => setPtype('pick')}>🎯<small>{t('dr_mk_project')}</small></button>
          <button onClick={() => setMake('habit')}>🔁<small>{t('dr_mk_habit')}</small></button>
          <button onClick={() => setMake('track')}>🎓<small>{t('dr_mk_learning')}</small></button>
          <button onClick={() => setMake('quran')}>📗<small>{t('dr_mk_quran')}</small></button>
          <button onClick={() => setMake('saving')}>💰<small>{t('dr_mk_saving')}</small></button>
        </div>
      </Card>
      <Card title={t('dr_linked')} icon="🕸️">
        {linked ? <ul className="simple">
          {projects.map(x => <li key={x.id} onClick={() => go({ domain: 'work', sub: 'projects', id: x.id })}>🎯 {x.title} <small className="muted">{t('ps_' + (x.status || 'active'))}</small></li>)}
          {tracks.map(x => <li key={x.id} onClick={() => go({ domain: 'learning', sub: 'study', id: x.id })}>🎓 {x.title}</li>)}
          {plans.map(x => <li key={x.id} onClick={() => go({ domain: 'worship', sub: 'quran', id: 'plan:' + x.id })}>📗 {x.title}</li>)}
          {items.map(x => { const c = x.challenge_days ? challengeProgress(x, events) : null; return <li key={x.id} className={x.status === 'done' ? 'done' : ''}>{x.recurrence ? '🔁' : '✅'} {x.title}{c && <small className="muted"> · {Math.min(c.done, c.total)}/{c.total} {c.complete ? '🏆' : ''}</small>}</li> })}
          {savings.map(x => <li key={x.id}>💰 {x.title}: <input type="number" className="num mini" value={x.saved || 0} onChange={e => saveRec('saving', { ...x, saved: Number(e.target.value) })} /> / {x.target_amount} {x.currency}
            <span className="bal-track"><i style={{ width: `${Math.min(100, Math.round((Number(x.saved || 0) / Number(x.target_amount || 1)) * 100))}%` }} /></span></li>)}
        </ul> : <p className="muted small">{t('dr_linked_empty')}</p>}
      </Card>
      <Card title={t('notes')} icon="📝"><AutoText rows={3} value={p.notes || ''} onSave={v => save({ notes: v })} /></Card>
      {st === 'done' && <Card title={t('dr_lesson')} icon="💡"><AutoText rows={2} value={p.lesson || ''} onSave={v => save({ lesson: v })} placeholder={t('dr_lesson_ph')} /></Card>}
      {capsules.length > 0 && <Card title={t('dr_capsules')} icon="💌"><p className="small">{t('dr_capsules_n', { n: capsules.length })}</p></Card>}
    </div>
    {make === 'task' && <ItemForm initial={{ kind: 'task', title: p.smallest_step || p.title, current_date_: today, domain: p.dest === 'bayti' ? 'home' : p.dest === 'money' ? 'budget' : p.dest === 'projects' ? 'work' : p.dest || 'paths', ...after }} onClose={() => setMake(null)} />}
    {make === 'habit' && <ItemForm initial={{ kind: 'habit', title: p.title, current_date_: today, recurrence: { freq: 'daily', interval: 1 }, challenge_days: 40, domain: p.dest === 'bayti' ? 'home' : p.dest === 'projects' || !p.dest ? 'habits' : p.dest === 'money' ? 'budget' : p.dest, ...after }} onClose={() => setMake(null)} />}
    {make === 'track' && <TrackForm initial={{ id: '' as any, title: p.title, ltype: p.dest === 'worship' ? 'religious' : 'skill', schedule: 'flexible', methods: [], level: 'beginner', start: today, goal: p.why, ...after }} onClose={() => setMake(null)} onCreated={() => setMake(null)} />}
    {make === 'quran' && <PlanForm track="hifz" onClose={() => setMake(null)} onSaved={pid => { store.save('quran_plans', { id: pid, dream_id: id }); setMake(null) }} />}
    {make === 'saving' && <Modal title={'💰 ' + t('dr_mk_saving')} onClose={() => setMake(null)}><div className="form">
      <div className="row"><Field label={t('amount')}><input type="number" min={0} value={saving.amount} onChange={e => setSaving({ ...saving, amount: e.target.value })} /></Field>
        <Field label={t('currency')}><select value={saving.currency} onChange={e => setSaving({ ...saving, currency: e.target.value })}>{['EUR', 'DZD', 'USD', 'GBP', 'MAD', 'TND'].map(c => <option key={c}>{c}</option>)}</select></Field></div>
      {p.target_date && Number(saving.amount) > 0 && <p className="small">{t('dr_per_month', { a: Math.ceil(Number(saving.amount) / Math.max(1, Math.ceil((Date.parse(p.target_date) - Date.parse(today)) / (30 * 864e5)))), c: saving.currency })}</p>}
      <div className="row end"><Btn onClick={() => setMake(null)}>{t('cancel')}</Btn><Btn kind="primary" disabled={!(Number(saving.amount) > 0)} onClick={() => { saveRec('saving', { domain: 'budget', title: p.title, target_amount: Number(saving.amount), currency: saving.currency, saved: 0, target_date: p.target_date || null, dream_id: id }); setMake(null) }}>{t('save')}</Btn></div>
    </div></Modal>}
    {ptype === 'pick' && <Modal title={t('pt_pick')} onClose={() => setPtype(null)}><div className="type-pick">{PTYPES.map(([k, ic]) => <button key={k} className="life-tile" onClick={() => { if (k === 'learning') { setPtype(null); setMake('track') } else setPtype(k) }}><span className="lt-ic">{ic}</span><b>{t('pt_' + k)}</b></button>)}</div></Modal>}
    {ptype && ptype !== 'pick' && <Modal title={'＋ ' + t('ws_new_project_btn')} onClose={() => setPtype(null)}><ProjectForm p={{ domain: 'work', status: 'active', ptype, id: '' as any, icon: PTYPES.find(x => x[0] === ptype)?.[1], title: p.title, start: today, phases: [], dream_id: id }} onClose={() => setPtype(null)} onCreated={() => setPtype(null)} /></Modal>}
  </div>
}
