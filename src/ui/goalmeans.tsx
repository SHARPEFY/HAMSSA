// «وسائلي»: what carries a goal into real days — next step, when, what leads to it (habits, tasks, projects,
// learning, Quran plans, savings), who helps, resources, obstacles with their way around, reward, weekly check.
// Lives on the goal page; the goals due today appear in the day view.
import { useState } from 'react'
import type { Row } from '../lib/tables'
import { Btn, Card, Chips, Field, useApp, useRows } from './core'
import { MeansSummary, SLOTS } from './qplan'

export interface GoalMeansData { slot?: string; time?: string; days?: number[]; helper?: string | null; resources?: { title: string; url?: string }[]; obstacles?: { o: string; s: string }[]; reward?: string; review_day?: number | null }
const WD = ['6', '0', '1', '2', '3', '4', '5'] as const

export function GoalMeans({ p, linked, onAdd }: { p: Row; linked: React.ReactNode; onAdd: () => void }) {
  const { t, store, go } = useApp()
  const people = useRows('people')
  const plans = useRows('quran_plans', r => r.dream_id === p.id, [p.id])
  const m: GoalMeansData = p.means || {}
  const save = (patch: Partial<GoalMeansData>) => store.save('paths', { id: p.id, means: { ...m, ...patch } })
  const [res, setRes] = useState({ title: '', url: '' })
  const [obs, setObs] = useState({ o: '', s: '' })
  const helper = people.find(x => x.id === m.helper)
  return <Card title={t('gm_title')} icon="🧰" className="goal-means">
    <Field label={'👣 ' + t('gm_next')}><input defaultValue={p.smallest_step || ''} key={p.smallest_step} placeholder={t('gm_next_ph')} onBlur={e => e.target.value !== (p.smallest_step || '') && store.save('paths', { id: p.id, smallest_step: e.target.value.trim() })} /></Field>

    <Field label={'⏰ ' + t('gm_when')}>
      <div className="chips">{SLOTS.map(sl => <button key={sl} type="button" className={`chip ${m.slot === sl ? 'on' : ''}`} onClick={() => save({ slot: m.slot === sl ? undefined : sl })}>{t('slot_' + sl)}</button>)}</div>
      {m.slot === 'time' && <input type="time" value={m.time || ''} onChange={e => save({ time: e.target.value })} />}
      <Chips multi options={WD} value={(m.days || []).map(String) as any} onChange={(v: string[]) => save({ days: v.map(Number) })} render={o => t('wd_' + o)} />
      <small className="muted">{t('gm_when_hint')}</small>
    </Field>

    <div className="gm-sec"><div className="row between"><b>🛠️ {t('gm_leads')}</b><Btn kind="ghost" onClick={onAdd}>＋ {t('gm_add_mean')}</Btn></div>
      {linked || <p className="muted small">{t('gm_leads_empty')}</p>}
      {plans.map(pl => <div key={pl.id} className="small"><button className="link" onClick={() => go({ domain: 'worship', sub: 'quran', id: 'plan:' + pl.id })}>📗 <b>{pl.title}</b> ›</button><MeansSummary plan={pl} /></div>)}
    </div>

    <Field label={'🤝 ' + t('gm_helper')}><select value={m.helper || ''} onChange={e => save({ helper: e.target.value || null })}><option value="">—</option>{people.map(x => <option key={x.id} value={x.id}>{x.icon || '👤'} {x.name}</option>)}</select>
      {helper && <button className="link small" onClick={() => go({ domain: 'family', sub: undefined, id: helper.id })}>{t('gm_open_person', { n: helper.name })} ›</button>}</Field>

    <div className="gm-sec"><b>📚 {t('gm_resources')}</b>
      <ul className="simple small">{(m.resources || []).map((r, i) => <li key={i}>{r.url ? <a href={r.url} target="_blank" rel="noreferrer">{r.title || r.url} ↗</a> : r.title} <button className="link" onClick={() => save({ resources: (m.resources || []).filter((_, k) => k !== i) })}>✕</button></li>)}</ul>
      <div className="row"><input value={res.title} onChange={e => setRes({ ...res, title: e.target.value })} placeholder={t('gm_res_title')} /><input value={res.url} onChange={e => setRes({ ...res, url: e.target.value })} placeholder="https://…" dir="ltr" />
        <Btn onClick={() => { if (!res.title.trim() && !res.url.trim()) return; save({ resources: [...(m.resources || []), { title: res.title.trim(), url: res.url.trim() || undefined }] }); setRes({ title: '', url: '' }) }}>＋</Btn></div>
    </div>

    <div className="gm-sec"><b>🧱 {t('gm_obstacles')}</b>
      <ul className="simple small">{(m.obstacles || []).map((x, i) => <li key={i}>⚠️ {x.o} ← 💡 <b>{x.s}</b> <button className="link" onClick={() => save({ obstacles: (m.obstacles || []).filter((_, k) => k !== i) })}>✕</button></li>)}</ul>
      <div className="row"><input value={obs.o} onChange={e => setObs({ ...obs, o: e.target.value })} placeholder={t('gm_obs_ph')} /><input value={obs.s} onChange={e => setObs({ ...obs, s: e.target.value })} placeholder={t('gm_sol_ph')} />
        <Btn onClick={() => { if (!obs.o.trim()) return; save({ obstacles: [...(m.obstacles || []), { o: obs.o.trim(), s: obs.s.trim() }] }); setObs({ o: '', s: '' }) }}>＋</Btn></div>
    </div>

    <Field label={'🎁 ' + t('gm_reward')}><input defaultValue={m.reward || ''} key={m.reward} placeholder={t('gm_reward_ph')} onBlur={e => e.target.value !== (m.reward || '') && save({ reward: e.target.value.trim() })} /></Field>
    <Field label={'📅 ' + t('gm_review')}><select value={m.review_day ?? ''} onChange={e => save({ review_day: e.target.value === '' ? null : Number(e.target.value) })}><option value="">—</option>{WD.map(d => <option key={d} value={d}>{t('wd_' + d)}</option>)}</select></Field>
  </Card>
}

/** Day view: goals that have their day today, with the next step and the time; and the weekly check of each goal. */
export function GoalsTodayCard({ date }: { date: string }) {
  const { t, go } = useApp()
  const wd = new Date(date + 'T12:00:00').getDay()
  const goals = useRows('paths', r => !r.deleted_at && ['goal', 'plan', 'doing'].includes(r.stage) && (((r.means?.days || []) as number[]).includes(wd) || r.means?.review_day === wd), [wd])
  if (!goals.length) return null
  return <Card title={t('gm_today')} icon="🎯">{goals.map(g => { const m: GoalMeansData = g.means || {}; return <div key={g.id} className="mini-plan" onClick={() => go({ domain: 'paths', sub: undefined, id: g.id })}>
    <b>{g.icon || '🎯'} {g.title}</b>
    {(m.days || []).includes(wd) && <p className="small">👣 {g.smallest_step || t('gm_no_step')}{m.slot ? ' · ⏰ ' + (m.slot === 'time' ? m.time || '' : t('slot_' + m.slot)) : ''}</p>}
    {m.review_day === wd && <p className="small info-box">📅 {t('gm_review_today')}</p>}
  </div> })}</Card>
}
