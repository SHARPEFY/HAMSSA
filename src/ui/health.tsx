import { Appointments, Directory, HEALTH_CATS, MedicalCards } from './care'
import { useMemo, useState } from 'react'
import { HEALTH_TEMPLATES } from '../content/library'
import { addDays, diffDays } from '../lib/dates'
import { occurrencesOn } from '../lib/agenda'
import { Btn, Card, Chips, Empty, Field, Modal, fmtDate, keyId, useApp, useRows } from './core'
import { ItemForm, OccRow } from './items'
import { Attachments } from './attachments'

export function HealthQuick({ date }: { date: string }) {
  const { t, store, go, profile } = useApp()
  const wId = keyId('health', date, 'water'); const sId = keyId('health', date, 'sleep')
  const water = useRows('health_logs', r => r.id === wId)[0]
  const sleep = useRows('health_logs', r => r.id === sId)[0]
  const goal = profile.water_goal || 8
  const meds = useRows('medications', m => m.active !== false)
  const doses = useRows('med_doses', d => d.log_date === date)
  return <Card title={t('health_care')} icon="🌿" action={<Btn kind="ghost" onClick={() => go({ domain: 'health' })}>›</Btn>}>
    <div className="row"><span>💧 {t('water')}</span>
      <Btn kind="ghost" onClick={() => store.save('health_logs', { id: wId, log_date: date, kind: 'water', value: Math.max(0, (water?.value || 0) - 1) })}>−</Btn>
      <b>{water?.value || 0}/{goal}</b>
      <Btn kind="ghost" onClick={() => store.save('health_logs', { id: wId, log_date: date, kind: 'water', value: (water?.value || 0) + 1 })}>＋</Btn>
    </div>
    <div className="row"><span>😴 {t('sleep_hours')}</span><input type="number" step={0.5} min={0} max={24} className="num" value={sleep?.value ?? ''} onChange={e => store.save('health_logs', { id: sId, log_date: date, kind: 'sleep', value: e.target.value === '' ? null : Number(e.target.value) })} /></div>
    {meds.map(m => (m.times?.length ? m.times : ['—']).map((slot: string) => {
      const id = keyId('dose', m.id, date, slot); const taken = doses.find(d => d.id === id && !d.deleted_at)
      return <label key={id} className="check"><input type="checkbox" checked={!!taken} onChange={e => e.target.checked ? store.save('med_doses', { id, medication_id: m.id, log_date: date, slot, taken: true, deleted_at: null }) : store.remove('med_doses', id)} />💊 {m.name} {slot !== '—' && <small>{slot}</small>}</label>
    }))}
  </Card>
}

const TABS = ['routine', 'appointments', 'team', 'card', 'meds', 'docs', 'symptoms', 'sport', 'cycle'] as const
export function HealthScreen() {
  const { t, nav, go } = useApp()
  const tab = (nav.sub || 'routine') as typeof TABS[number]
  return <div>
    <div className="ws-tabs">{TABS.map(k => <button key={k} className={k === tab ? 'on' : ''} onClick={() => go({ sub: k }, true)}>{t('hs_' + k)}</button>)}</div>
    {tab === 'routine' && <Routine />}
    {tab === 'meds' && <Meds />}
    {tab === 'appointments' && <Appointments />}
    {tab === 'team' && <Directory cats={HEALTH_CATS} title={t('hs_team')} icon="👩‍⚕️" />}
    {tab === 'card' && <MedicalCards />}
    {tab === 'docs' && <Docs />}
    {tab === 'symptoms' && <Symptoms />}
    {tab === 'sport' && <Sport />}
    {tab === 'cycle' && <Cycle />}
  </div>
}

function Routine() {
  const { t, store, nav, lang, today } = useApp()
  const items = useRows('items', i => i.domain === 'health' && !!i.recurrence)
  const events = useRows('item_events')
  const occ = occurrencesOn(nav.date, items, events, today)
  return <div className="grid2">
    <HealthQuick date={nav.date} />
    <Card title={t('daily_routine')} icon="🧴">{occ.length ? <ul className="occs">{occ.map(o => <OccRow key={o.item.id} o={o} day={nav.date} />)}</ul> : <Empty>{t('add_from_templates')}</Empty>}</Card>
    <Card title={t('templates')} icon="✨">
      <div className="chips">{HEALTH_TEMPLATES.filter(h => !items.some(i => i.title === h.title || i.title === h.titleFr)).map(h => <button key={h.title} className="chip" onClick={() => store.save('items', { kind: 'routine', domain: 'health', icon: h.icon, title: lang === 'fr' ? h.titleFr : h.title, recurrence: { freq: 'daily' }, original_date: nav.date, current_date_: nav.date })}>{h.icon} {lang === 'fr' ? h.titleFr : h.title} ＋</button>)}</div>
    </Card>
  </div>
}

function Meds() {
  const { t, store } = useApp()
  const meds = useRows('medications')
  const [f, setF] = useState({ name: '', dose_as_prescribed: '', times: '' })
  return <div className="grid2">
    <Card title={t('medications')} icon="💊">
      {meds.length ? <ul className="simple">{meds.map(m => <li key={m.id}><b>{m.name}</b> — {m.dose_as_prescribed} <small>{(m.times || []).join('، ')}</small>
        <button className="link" onClick={() => store.save('medications', { id: m.id, active: m.active === false })}>{m.active === false ? t('resume') : t('stop')}</button></li>)}</ul> : <Empty>{t('no_meds')}</Empty>}
    </Card>
    <Card title={t('add_medication')} icon="＋">
      <div className="form">
        <Field label={t('med_name')}><input value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></Field>
        <Field label={t('dose_as_prescribed')}><input value={f.dose_as_prescribed} onChange={e => setF({ ...f, dose_as_prescribed: e.target.value })} /></Field>
        <Field label={t('times_comma')}><input value={f.times} placeholder="08:00, 20:00" onChange={e => setF({ ...f, times: e.target.value })} /></Field>
        <p className="muted small">{t('meds_disclaimer')}</p>
        <Btn kind="primary" onClick={() => { if (!f.name) return; store.save('medications', { name: f.name, dose_as_prescribed: f.dose_as_prescribed, times: f.times.split(/[,،]/).map(x => x.trim()).filter(Boolean), active: true }); setF({ name: '', dose_as_prescribed: '', times: '' }) }}>{t('add')}</Btn>
      </div>
    </Card>
  </div>
}

export function DomainItems({ domain, kind, personId }: { domain?: string; kind?: string; personId?: string }) {
  const { t, lang, nav } = useApp()
  const items = useRows('items', i => i.kind !== 'note' && (!domain || i.domain === domain) && (!kind || i.kind === kind) && (!personId || i.person_id === personId), [domain, kind, personId])
  const [edit, setEdit] = useState<any>(null)
  const sorted = [...items].sort((a, b) => (a.current_date_ || '9').localeCompare(b.current_date_ || '9'))
  return <Card title={t(kind ? 'kind_' + kind : 'items')} icon="📋" action={<Btn kind="ghost" onClick={() => setEdit({ domain: domain || 'general', kind: kind || 'task', person_id: personId, current_date_: nav.date })}>＋</Btn>}>
    {sorted.length ? <ul className="simple">{sorted.map(i => <li key={i.id} onClick={() => setEdit(i)} className={i.status === 'done' ? 'done' : ''}>
      {i.icon || (i.status === 'done' ? '✓' : '○')} {i.title} <small className="muted">{i.current_date_ ? fmtDate(i.current_date_, lang, { day: 'numeric', month: 'short' }) : ''} {i.start_time?.slice(0, 5)} {i.recurrence ? '🔁' : ''}</small></li>)}</ul> : <Empty>{t('nothing_yet')}</Empty>}
    {edit && <ItemForm initial={edit} onClose={() => setEdit(null)} />}
  </Card>
}

function Docs() {
  const { t } = useApp()
  return <Card title={t('health_docs')} icon="🗂️"><p className="muted small">{t('health_docs_hint')}</p><Attachments ownerTable="health_docs" ownerId={keyId('health_docs')} /></Card>
}
function Symptoms() {
  const { t, store, nav, lang } = useApp()
  const logs = useRows('health_logs', r => r.kind === 'symptom').sort((a, b) => b.log_date.localeCompare(a.log_date))
  const [s, setS] = useState('')
  return <Card title={t('symptoms_notes')} icon="📝">
    <div className="row"><input value={s} onChange={e => setS(e.target.value)} placeholder={t('symptom_placeholder')} /><Btn kind="primary" onClick={() => { if (s) store.save('health_logs', { log_date: nav.date, kind: 'symptom', note: s }); setS('') }}>{t('add')}</Btn></div>
    <ul className="simple">{logs.map(l => <li key={l.id}>{fmtDate(l.log_date, lang, { day: 'numeric', month: 'short' })} — {l.note}</li>)}</ul>
  </Card>
}
function Sport() {
  const { t, store, nav, lang } = useApp()
  const logs = useRows('health_logs', r => r.kind === 'workout').sort((a, b) => b.log_date.localeCompare(a.log_date))
  const weights = useRows('health_logs', r => r.kind === 'weight').sort((a, b) => b.log_date.localeCompare(a.log_date))
  const [w, setW] = useState({ type: '', minutes: 20, reps: '' }); const [kg, setKg] = useState('')
  return <div className="grid2">
    <Card title={t('workout_log')} icon="🏃‍♀️">
      <div className="form">
        <input value={w.type} onChange={e => setW({ ...w, type: e.target.value })} placeholder={t('workout_type')} />
        <div className="row"><input type="number" className="num" value={w.minutes} onChange={e => setW({ ...w, minutes: Number(e.target.value) })} /> {t('minutes')}
          <input value={w.reps} onChange={e => setW({ ...w, reps: e.target.value })} placeholder={t('reps_sets')} /></div>
        <Btn kind="primary" onClick={() => { if (!w.type) return; store.save('health_logs', { log_date: nav.date, kind: 'workout', value: w.minutes, type: w.type, reps: w.reps }); setW({ type: '', minutes: 20, reps: '' }) }}>{t('add')}</Btn>
      </div>
      <ul className="simple">{logs.slice(0, 20).map(l => <li key={l.id}>{fmtDate(l.log_date, lang, { day: 'numeric', month: 'short' })} — {l.type} · {l.value} {t('minutes')} {l.reps}</li>)}</ul>
      <p className="muted small">{t('sport_disclaimer')}</p>
    </Card>
    <DomainItems domain="health" kind="habit" />
    <Card title={t('weight')} icon="⚖️">
      <div className="row"><input type="number" step={0.1} value={kg} onChange={e => setKg(e.target.value)} placeholder="kg" className="num" /><Btn onClick={() => { if (kg) store.save('health_logs', { id: keyId('weight', nav.date), log_date: nav.date, kind: 'weight', value: Number(kg) }); setKg('') }}>{t('add')}</Btn></div>
      <ul className="simple">{weights.slice(0, 12).map(l => <li key={l.id}>{l.log_date} — {l.value} kg</li>)}</ul>
    </Card>
  </div>
}
function Cycle() {
  const { t, store, nav, profile, setProfile, lang } = useApp()
  const days = useRows('cycle_days').filter(d => d.flow === 'period').map(d => d.log_date).sort()
  const id = keyId('cycle', nav.date)
  const cur = useRows('cycle_days', r => r.id === id)[0]
  const starts = days.filter((d, i) => i === 0 || diffDays(days[i - 1], d) > 1)
  const avg = useMemo(() => {
    if (starts.length < 2) return null
    const gaps = starts.slice(1).map((s, i) => diffDays(starts[i], s)).filter(g => g > 15 && g < 60)
    return gaps.length ? Math.round(gaps.reduce((a, b) => a + b, 0) / gaps.length) : null
  }, [starts.join()])
  const next = avg && starts.length ? addDays(starts[starts.length - 1], avg) : null
  const [sym, setSym] = useState('')
  return <div className="grid2">
    <Card title={`${t('cycle_day')} — ${fmtDate(nav.date, lang, { day: 'numeric', month: 'short' })}`} icon="🌙">
      <Chips options={['period', 'spotting', 'none'] as const} value={cur?.flow || 'none'} onChange={v => store.save('cycle_days', { id, log_date: nav.date, flow: v, symptoms: cur?.symptoms || [] })} render={o => t('flow_' + o)} />
      <div className="row mt"><input value={sym} onChange={e => setSym(e.target.value)} placeholder={t('symptom_placeholder')} /><Btn onClick={() => { if (sym) store.save('cycle_days', { id, log_date: nav.date, flow: cur?.flow || 'none', symptoms: [...(cur?.symptoms || []), sym] }); setSym('') }}>{t('add')}</Btn></div>
      <div>{(cur?.symptoms || []).map((s: string) => <small key={s} className="tag">{s}</small>)}</div>
    </Card>
    <Card title={t('cycle_estimate')} icon="📅">
      <p>{avg ? t('avg_cycle', { n: avg }) : t('need_two_cycles')}</p>
      {next && <p><b>{t('next_estimated')}:</b> {fmtDate(next, lang)}</p>}
      <p className="muted small">{t('cycle_disclaimer')}</p>
      <label className="check"><input type="checkbox" checked={profile.cycle_worship_link === true} onChange={e => setProfile({ cycle_worship_link: e.target.checked })} />{t('link_cycle_worship')}</label>
    </Card>
  </div>
}
export { Modal }
