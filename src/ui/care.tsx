// 🩺 Care: one directory (doctors, labs, pharmacies… and home/school providers), smart appointments auto-filled
// from the directory (address, phone, maps, what to bring, questions, after-visit summary, follow-up, fee → budget),
// and a medical/emergency card + vaccines per person.
import { useState } from 'react'
import { addDays } from '../lib/dates'
import { BRING, leaveAt, mapsUrl, telUrl } from '../lib/life'
import type { Row } from '../lib/tables'
import { AutoText, Btn, Card, Empty, Field, Modal, fmtDate, fmtMoney, useApp, useRows } from './core'
import { Attachments } from './attachments'
import { useRecs, useSaveRec } from './records'
import { DeleteRec } from './home2'

export const HEALTH_CATS = ['doctor', 'specialist', 'dentist', 'pediatrician', 'lab', 'imaging', 'pharmacy', 'hospital', 'therapist', 'herbalist', 'hijama', 'nutritionist', 'ruqya'] as const
export const ALT_CATS = ['herbalist', 'hijama', 'nutritionist', 'ruqya'] as const
export const HOME_CATS = ['plumber', 'electrician', 'gas', 'mechanic', 'cleaning', 'internet', 'landlord', 'syndic', 'administration'] as const
export const KIDS_CATS = ['school', 'teacher', 'nursery', 'coach'] as const
const CAT_ICON: Record<string, string> = { doctor: '🩺', specialist: '👩‍⚕️', dentist: '🦷', pediatrician: '🧸', lab: '🧪', imaging: '🩻', pharmacy: '💊', hospital: '🏥', therapist: '🧠', herbalist: '🌿', hijama: '🩸', nutritionist: '🥗', ruqya: '📖', plumber: '🔧', electrician: '💡', gas: '🔥', mechanic: '🚗', cleaning: '🧽', internet: '📶', landlord: '🔑', syndic: '🏢', administration: '🏛️', school: '🏫', teacher: '👩‍🏫', nursery: '🍼', coach: '⚽', other: '📇' }
const isApple = () => /iPhone|iPad|Macintosh/.test(navigator.userAgent)

export function ContactLinks({ c, compact }: { c: Row; compact?: boolean }) {
  const { t } = useApp()
  return <span className="clinks" onClick={e => e.stopPropagation()}>
    {c.phone && <a className="btn ghost" href={telUrl(c.phone)}>📞{compact ? '' : ' ' + t('call')}</a>}
    {c.address && <a className="btn ghost" href={mapsUrl(c.address, isApple())} target="_blank" rel="noreferrer">🗺️{compact ? '' : ' ' + t('directions')}</a>}
    {c.email && !compact && <a className="btn ghost" href={'mailto:' + c.email}>✉️</a>}
  </span>
}

/** Directory filtered to a set of categories (health, home, kids…). */
export function Directory({ cats, title, icon }: { cats: readonly string[]; title: string; icon: string }) {
  const { t } = useApp()
  const list = useRecs('card', r => cats.includes(r.cat || 'other') || (cats.includes('other') && !r.cat), [cats.join()])
  const [edit, setEdit] = useState<any>(null), [q, setQ] = useState('')
  const shown = list.filter(c => !q || [c.title, c.specialty, c.address, c.notes].join(' ').toLowerCase().includes(q.toLowerCase())).sort((a, b) => String(a.title).localeCompare(String(b.title)))
  return <Card title={title} icon={icon} action={<Btn kind="primary" onClick={() => setEdit({ cat: cats[0], title: '' })}>＋</Btn>}>
    {list.length > 4 && <input value={q} onChange={e => setQ(e.target.value)} placeholder={'🔎 ' + t('search')} />}
    {shown.length ? <ul className="dir">{shown.map(c => <li key={c.id} onClick={() => setEdit(c)}>
      <span><b>{CAT_ICON[c.cat] || '📇'} {c.title}</b>{c.specialty ? <small className="muted"> · {c.specialty}</small> : null}<br /><small className="muted">{c.address}</small></span>
      <ContactLinks c={c} compact />
    </li>)}</ul> : <Empty>{t('dir_empty')}</Empty>}
    {edit && <ContactForm c={edit} cats={cats} onClose={() => setEdit(null)} />}
  </Card>
}

export function ContactForm({ c, cats, onClose, onSaved }: { c: Row; cats: readonly string[]; onClose: () => void; onSaved?: (id: string) => void }) {
  const { t } = useApp()
  const save = useSaveRec()
  const [f, setF] = useState<any>(c)
  const set = (k: string, v: any) => setF({ ...f, [k]: v })
  return <Modal title={c.id ? c.title : t('dir_new')} onClose={onClose}><div className="form">
    <Field label={t('dir_category')}><select value={f.cat || cats[0]} onChange={e => set('cat', e.target.value)}>{[...cats, 'other'].map(k => <option key={k} value={k}>{CAT_ICON[k]} {t('dc2_' + k)}</option>)}</select></Field>
    <Field label={t('dir_name')}><input value={f.title || ''} onChange={e => set('title', e.target.value)} placeholder={t('dir_name_ph')} /></Field>
    <Field label={t('dir_specialty')}><input value={f.specialty || ''} onChange={e => set('specialty', e.target.value)} /></Field>
    <div className="row"><Field label={t('dir_phone')}><input type="tel" value={f.phone || ''} onChange={e => set('phone', e.target.value)} /></Field><Field label={t('dir_phone2')}><input type="tel" value={f.phone2 || ''} onChange={e => set('phone2', e.target.value)} /></Field></div>
    <Field label={t('dir_address')}><textarea rows={2} value={f.address || ''} onChange={e => set('address', e.target.value)} placeholder={t('dir_address_ph')} /></Field>
    {f.address && <a href={mapsUrl(f.address, isApple())} target="_blank" rel="noreferrer" className="small">🗺️ {t('dir_check_map')}</a>}
    <div className="row"><Field label={t('dir_hours')}><input value={f.hours || ''} onChange={e => set('hours', e.target.value)} placeholder={t('dir_hours_ph')} /></Field><Field label={t('dir_fee')}><input type="number" min={0} className="num" value={f.fee || ''} onChange={e => set('fee', Number(e.target.value) || null)} /></Field></div>
    <div className="row"><Field label={t('dir_travel')}><input type="number" min={0} className="num" value={f.travel_min || ''} onChange={e => set('travel_min', Number(e.target.value) || null)} /></Field><Field label="Email"><input type="email" value={f.email || ''} onChange={e => set('email', e.target.value)} /></Field></div>
    <Field label={t('notes')}><textarea rows={2} value={f.notes || ''} onChange={e => set('notes', e.target.value)} placeholder={t('dir_notes_ph')} /></Field>
    {f.id && <Attachments ownerTable="items" ownerId={f.id} />}
    <div className="row end">{f.id && <DeleteRec id={f.id} onDone={onClose} />}<Btn kind="primary" onClick={() => { if (!f.title?.trim()) return; const id = f.id || crypto.randomUUID(); save('card', { domain: 'general', ...f, id, title: f.title.trim() }); onSaved?.(id); onClose() }}>{t('save')}</Btn></div>
  </div></Modal>
}

// ───────────── smart appointment ─────────────
export function AppointmentForm({ initial, onClose }: { initial: Row; onClose: () => void }) {
  const { t, store, today, nav } = useApp()
  const doctors = useRecs('card', r => (HEALTH_CATS as readonly string[]).includes(r.cat))
  const people = useRows('people')
  const [f, setF] = useState<any>({ kind: 'appointment', domain: 'health', current_date_: nav.date || today, reminder: 1440, priority: 'important', flexible: false, bring: {}, questions: [], ...initial })
  const [newDoc, setNewDoc] = useState(false), [q, setQ] = useState('')
  const herbs = useRecs('herb', h => h.state !== 'stopped')
  const doc = doctors.find(d => d.id === f.doctor_id)
  const set = (patch: any) => setF({ ...f, ...patch })
  const pickDoctor = (id: string) => {
    const d = doctors.find(x => x.id === id)
    if (!d) return set({ doctor_id: null })
    const bring = Object.fromEntries((BRING[d.cat] || BRING.doctor).map(k => [t(k), f.bring?.[t(k)] || false]))
    const herbLine = !(ALT_CATS as readonly string[]).includes(d.cat) && herbs.length ? t('herb_tell_doctor', { h: herbs.map(h => h.title).join('، ') }) : null
    set({ doctor_id: id, title: `${d.title}${d.specialty ? " — " + d.specialty : ""}`, icon: CAT_ICON[d.cat] || '🩺', location: d.address || '', phone: d.phone || '', fee: f.fee ?? d.fee ?? null, travel_min: d.travel_min ?? null, bring,
      questions: herbLine && !(f.questions || []).includes(herbLine) ? [herbLine, ...(f.questions || [])] : f.questions })
  }
  const save = () => {
    if (!f.title?.trim()) return
    if (!f.original_date) f.original_date = f.current_date_
    const p = people.find(x => x.id === f.person_id)
    store.save('items', { ...f, title: f.title.trim(), icon: f.icon || '🩺', ...(p && !String(f.title).includes(p.name) ? { title: `${f.title.trim()} (${p.name})` } : {}) })
    onClose()
  }
  return <Modal title={'🩺 ' + t(f.id ? 'appt_edit' : 'appt_new')} onClose={onClose}><div className="form">
    <Field label={t('appt_with')}><div className="row"><select value={f.doctor_id || ''} onChange={e => pickDoctor(e.target.value)}><option value="">{t('appt_pick_doctor')}</option>{doctors.map(d => <option key={d.id} value={d.id}>{CAT_ICON[d.cat]} {d.title}{d.specialty ? ' · ' + d.specialty : ''}</option>)}</select><Btn onClick={() => setNewDoc(true)}>＋</Btn></div></Field>
    {doc && <p className="info-box small">✨ {t('appt_autofilled')} {doc.hours ? '· 🕐 ' + doc.hours : ''}</p>}
    <Field label={t('title')}><input value={f.title || ''} onChange={e => set({ title: e.target.value })} /></Field>
    <Field label={t('appt_for')}><select value={f.person_id || ''} onChange={e => set({ person_id: e.target.value || null })}><option value="">{t('me')}</option>{people.map(p => <option key={p.id} value={p.id}>{p.icon} {p.name}</option>)}</select></Field>
    <div className="row"><Field label={t('date')}><input type="date" value={f.current_date_ || ''} onChange={e => set({ current_date_: e.target.value, original_date: e.target.value })} /></Field><Field label={t('start')}><input type="time" value={f.start_time || ''} onChange={e => set({ start_time: e.target.value || null })} /></Field></div>
    <Field label={t('appt_reason')}><input value={f.reason || ''} onChange={e => set({ reason: e.target.value })} placeholder={t('appt_reason_ph')} /></Field>
    <Field label={t('dir_address')}><input value={f.location || ''} onChange={e => set({ location: e.target.value })} /></Field>
    <div className="row"><Field label={t('dir_phone')}><input type="tel" value={f.phone || ''} onChange={e => set({ phone: e.target.value })} /></Field><Field label={t('dir_travel')}><input type="number" min={0} className="num" value={f.travel_min || ''} onChange={e => set({ travel_min: Number(e.target.value) || null })} /></Field></div>
    {leaveAt(f.start_time, f.travel_min) && <p className="small">🚗 {t('appt_leave_at', { time: leaveAt(f.start_time, f.travel_min) })}</p>}
    <Field label={t('reminder')}><select value={f.reminder ?? ''} onChange={e => set({ reminder: e.target.value === '' ? null : Number(e.target.value) })}>
      <option value="">{t('none')}</option><option value="60">60 {t('min_before')}</option><option value="120">2 h</option><option value="1440">{t('day_before')}</option></select></Field>
    <b className="small">🎒 {t('appt_bring')}</b>
    <ul className="simple">{Object.entries(f.bring || {}).map(([k, v]) => <li key={k}><label className="check"><input type="checkbox" checked={!!v} onChange={() => set({ bring: { ...f.bring, [k]: !v } })} />{k}</label> <button className="link" onClick={() => { const b = { ...f.bring }; delete b[k]; set({ bring: b }) }}>✕</button></li>)}</ul>
    <BringAdd onAdd={x => set({ bring: { ...f.bring, [x]: false } })} />
    <b className="small">❓ {t('appt_questions')}</b>
    <ul className="simple small">{(f.questions || []).map((x: string, i: number) => <li key={i}>{x} <button className="link" onClick={() => set({ questions: f.questions.filter((_: string, j: number) => j !== i) })}>✕</button></li>)}</ul>
    <div className="row"><input value={q} onChange={e => setQ(e.target.value)} placeholder={t('appt_question_ph')} /><Btn onClick={() => { if (q.trim()) { set({ questions: [...(f.questions || []), q.trim()] }); setQ('') } }}>＋</Btn></div>
    <div className="row end">{f.id && <Btn kind="danger" onClick={() => { if (confirm(t('confirm_delete'))) { store.remove('items', f.id); onClose() } }}>{t('delete')}</Btn>}<Btn onClick={onClose}>{t('cancel')}</Btn><Btn kind="primary" onClick={save}>{t('save')}</Btn></div>
    {newDoc && <ContactForm c={{ cat: 'doctor', title: '' } as any} cats={HEALTH_CATS} onClose={() => setNewDoc(false)} onSaved={id => setTimeout(() => pickDoctor(id), 50)} />}
  </div></Modal>
}
function BringAdd({ onAdd }: { onAdd: (x: string) => void }) {
  const { t } = useApp()
  const [x, setX] = useState('')
  return <div className="row"><input value={x} onChange={e => setX(e.target.value)} placeholder={t('appt_bring_ph')} /><Btn onClick={() => { if (x.trim()) { onAdd(x.trim()); setX('') } }}>＋</Btn></div>
}

/** After the visit: summary, prescription → medications, follow-up appointment, fee → budget, documents. */
function VisitSummary({ a, onClose }: { a: Row; onClose: () => void }) {
  const { t, store, today, profile, lang, toast } = useApp()
  const [f, setF] = useState<any>({ visit_notes: a.visit_notes || '', diagnosis: a.diagnosis || '', followup_on: a.followup_on || '', paid: a.paid ?? a.fee ?? '' })
  const [med, setMed] = useState({ name: '', dose: '', times: '' })
  const cur = profile.currency || 'DZD'
  const finish = () => {
    const patch: Row = { ...a, ...f, status: 'done' }
    if (f.paid && !a.fee_recorded) { store.save('transactions', { direction: 'out', amount: Number(f.paid), category: 'health', currency: cur, tx_date: a.current_date_ || today, note: a.title }); patch.fee_recorded = true }
    if (f.followup_on && !a.followup_created) {
      store.save('items', { kind: 'appointment', domain: 'health', title: a.title, icon: a.icon, doctor_id: a.doctor_id, person_id: a.person_id, location: a.location, phone: a.phone, travel_min: a.travel_min, reminder: 1440, priority: 'important', flexible: false, current_date_: f.followup_on, original_date: f.followup_on, reason: t('appt_followup'), bring: Object.fromEntries(Object.keys(a.bring || {}).map(k => [k, false])), questions: [] })
      patch.followup_created = true
      toast(t('appt_followup_added', { d: fmtDate(f.followup_on, lang, { day: 'numeric', month: 'long' }) }))
    }
    store.save('items', patch); onClose()
  }
  return <Modal title={'📋 ' + t('visit_summary')} onClose={onClose}><div className="form">
    <p className="muted small">{a.title} — {fmtDate(a.current_date_, lang, { day: 'numeric', month: 'long' })}</p>
    <Field label={t('visit_diagnosis')}><input value={f.diagnosis} onChange={e => setF({ ...f, diagnosis: e.target.value })} /></Field>
    <Field label={t('visit_notes')}><textarea rows={4} value={f.visit_notes} onChange={e => setF({ ...f, visit_notes: e.target.value })} placeholder={t('visit_notes_ph')} /></Field>
    <b className="small">💊 {t('visit_prescription')}</b>
    <div className="row wrap"><input value={med.name} onChange={e => setMed({ ...med, name: e.target.value })} placeholder={t('med_name')} /><input value={med.dose} onChange={e => setMed({ ...med, dose: e.target.value })} placeholder={t('dose_as_prescribed')} /><input value={med.times} onChange={e => setMed({ ...med, times: e.target.value })} placeholder="08:00, 20:00" />
      <Btn onClick={() => { if (med.name) { store.save('medications', { name: med.name, dose_as_prescribed: med.dose, times: med.times.split(/[,،]/).map(x => x.trim()).filter(Boolean), active: true, from_appt: a.id, person_id: a.person_id || null }); toast('💊 ' + med.name); setMed({ name: '', dose: '', times: '' }) } }}>＋</Btn></div>
    <p className="muted small">{t('meds_disclaimer')}</p>
    <div className="row"><Field label={t('visit_followup')}><input type="date" min={addDays(today, 1)} value={f.followup_on} onChange={e => setF({ ...f, followup_on: e.target.value })} /></Field><Field label={t('visit_paid', { c: cur })}><input type="number" min={0} className="num" value={f.paid} onChange={e => setF({ ...f, paid: e.target.value })} /></Field></div>
    <Attachments ownerTable="items" ownerId={a.id} />
    <p className="muted small">{t('visit_docs_hint')}</p>
    <Btn kind="primary" onClick={finish}>{t('save')}</Btn>
    {a.fee_recorded && <p className="muted small">💰 {fmtMoney(Number(a.paid || 0), cur, lang)} ✓</p>}
  </div></Modal>
}

export function Appointments() {
  const { t, today, lang } = useApp()
  const appts = useRows('items', i => i.kind === 'appointment' && i.domain === 'health')
  const people = useRows('people')
  const [form, setForm] = useState<any>(null), [sum, setSum] = useState<Row | null>(null), [who, setWho] = useState<string>('all')
  const mine = appts.filter(a => who === 'all' || (who === 'me' ? !a.person_id : a.person_id === who))
  const upcoming = mine.filter(a => (a.current_date_ || '') >= today && a.status !== 'done').sort((a, b) => `${a.current_date_}${a.start_time || ''}`.localeCompare(`${b.current_date_}${b.start_time || ''}`))
  const past = mine.filter(a => (a.current_date_ || '') < today || a.status === 'done').sort((a, b) => String(b.current_date_).localeCompare(String(a.current_date_)))
  const needSummary = past.filter(a => a.status !== 'done' && !a.visit_notes).slice(0, 3)
  return <div>
    <div className="row wrap"><Btn kind="primary" onClick={() => setForm({})}>＋ {t('appt_new')}</Btn>
      <select value={who} onChange={e => setWho(e.target.value)}><option value="all">{t('all')}</option><option value="me">{t('me')}</option>{people.map(p => <option key={p.id} value={p.id}>{p.icon} {p.name}</option>)}</select></div>
    {needSummary.length > 0 && <div className="warn-box small">{needSummary.map(a => <p key={a.id}>📋 {t('appt_how_was', { x: a.title })} <Btn kind="ghost" onClick={() => setSum(a)}>{t('visit_summary')}</Btn></p>)}</div>}
    <h4>{t('appt_upcoming')}</h4>
    {upcoming.length ? <div className="entries">{upcoming.map(a => { const b = Object.values(a.bring || {}); const leave = leaveAt(a.start_time, a.travel_min)
      return <Card key={a.id} className="appt" onClick={() => setForm(a)} title={<>{a.icon || '🩺'} {a.title}</>}>
        <p><b>{fmtDate(a.current_date_, lang, { weekday: 'long', day: 'numeric', month: 'long' })}</b>{a.start_time ? ' · ' + a.start_time.slice(0, 5) : ''}{leave ? <small className="muted"> · 🚗 {t('appt_leave_at', { time: leave })}</small> : null}</p>
        {a.reason && <p className="small">{a.reason}</p>}
        {a.location && <p className="small muted">📍 {a.location}</p>}
        <div className="row wrap"><ContactLinks c={{ id: a.id, phone: a.phone, address: a.location }} />{b.length > 0 && <small className="tag">🎒 {b.filter(Boolean).length}/{b.length}</small>}{(a.questions || []).length > 0 && <small className="tag">❓ {a.questions.length}</small>}</div>
      </Card> })}</div> : <Empty>{t('appt_none')}</Empty>}
    {past.length > 0 && <><h4>{t('appt_history')}</h4><ul className="simple">{past.slice(0, 20).map(a => <li key={a.id} onClick={() => setSum(a)}>{a.status === 'done' ? '✓' : '○'} {fmtDate(a.current_date_, lang, { day: 'numeric', month: 'short', year: 'numeric' })} — {a.title}{a.diagnosis ? <small className="muted"> · {a.diagnosis}</small> : null}</li>)}</ul></>}
    {form && <AppointmentForm initial={form} onClose={() => setForm(null)} />}
    {sum && <VisitSummary a={sum} onClose={() => setSum(null)} />}
  </div>
}

// ───────────── medical / emergency card ─────────────
const BLOOD = ['', 'O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-']
export function MedicalCards() {
  const { t, profile, setProfile, store } = useApp()
  const people = useRows('people')
  const [who, setWho] = useState<string>('me'), [big, setBig] = useState(false)
  const p = who === 'me' ? null : people.find(x => x.id === who)
  const med: Record<string, any> = (p ? p.medical : profile.medical) || {}
  const set = (k: string, v: any) => { const m = { ...med, [k]: v }; p ? store.save('people', { ...p, medical: m }) : setProfile({ medical: m }) }
  const meds = useRows('medications', m => m.active !== false && (p ? m.person_id === p.id : !m.person_id))
  const vaccines = useRecs('vaccine', v => (v.person_id || 'me') === who, [who]).sort((a, b) => String(b.current_date_).localeCompare(String(a.current_date_)))
  const save = useSaveRec()
  const [vx, setVx] = useState({ name: '', date: '', next: '' })
  const name = p ? p.name : (profile.display_name || t('me'))
  return <div className="grid2">
    <Card title={t('mc_title')} icon="🆘" action={<Btn kind="ghost" onClick={() => setBig(true)}>⛶</Btn>}>
      <select value={who} onChange={e => setWho(e.target.value)}><option value="me">{t('me')}</option>{people.map(x => <option key={x.id} value={x.id}>{x.icon} {x.name}</option>)}</select>
      <div className="row"><Field label={t('mc_blood')}><select value={med.blood || ''} onChange={e => set('blood', e.target.value)}>{BLOOD.map(b => <option key={b} value={b}>{b || '—'}</option>)}</select></Field>
        <Field label={t('mc_birth')}><input type="date" value={p ? p.birth || '' : med.birth || ''} onChange={e => p ? store.save('people', { ...p, birth: e.target.value }) : set('birth', e.target.value)} /></Field></div>
      <label>{t('mc_allergies')}<AutoText rows={1} value={med.allergies || ''} onSave={v => set('allergies', v)} /></label>
      <label>{t('mc_conditions')}<AutoText rows={2} value={med.conditions || ''} onSave={v => set('conditions', v)} /></label>
      <label>{t('mc_emergency')}<AutoText rows={2} value={med.emergency || ''} placeholder={t('mc_emergency_ph')} onSave={v => set('emergency', v)} /></label>
      <label>{t('mc_insurance')}<AutoText rows={1} value={med.insurance || ''} onSave={v => set('insurance', v)} /></label>
      <p className="muted small">🔒 {t('mc_private')}</p>
    </Card>
    <Card title={t('mc_vaccines')} icon="💉">
      <div className="row wrap"><input value={vx.name} onChange={e => setVx({ ...vx, name: e.target.value })} placeholder={t('mc_vaccine_ph')} /><input type="date" value={vx.date} onChange={e => setVx({ ...vx, date: e.target.value })} title={t('date')} /><input type="date" value={vx.next} onChange={e => setVx({ ...vx, next: e.target.value })} title={t('mc_next_dose')} />
        <Btn onClick={() => { if (vx.name) { save('vaccine', { domain: 'health', title: vx.name, current_date_: vx.date || null, next_dose: vx.next || null, person_id: who === 'me' ? null : who }); if (vx.next) store.save('items', { kind: 'appointment', domain: 'health', icon: '💉', title: `💉 ${vx.name} (${name})`, current_date_: vx.next, original_date: vx.next, person_id: who === 'me' ? null : who, reminder: 1440, flexible: false }); setVx({ name: '', date: '', next: '' }) } }}>＋</Btn></div>
      {vaccines.length ? <ul className="simple small">{vaccines.map(v => <li key={v.id}>💉 {v.title} — {v.current_date_ || '—'}{v.next_dose ? ` · ${t('mc_next_dose')}: ${v.next_dose}` : ''}</li>)}</ul> : <Empty>{t('nothing_yet')}</Empty>}
      <p className="muted small">{t('mc_vaccine_hint')}</p>
    </Card>
    {big && <Modal title={'🆘 ' + name} onClose={() => setBig(false)}><div className="emergency">
      {med.blood && <p><span>{t('mc_blood')}</span><b>{med.blood}</b></p>}
      {med.allergies && <p><span>{t('mc_allergies')}</span><b>{med.allergies}</b></p>}
      {med.conditions && <p><span>{t('mc_conditions')}</span><b>{med.conditions}</b></p>}
      {meds.length > 0 && <p><span>{t('medications')}</span><b>{meds.map(m => `${m.name} ${m.dose_as_prescribed || ''}`).join('، ')}</b></p>}
      {med.emergency && <p><span>{t('mc_emergency')}</span><b>{med.emergency}</b></p>}
      {med.insurance && <p><span>{t('mc_insurance')}</span><b>{med.insurance}</b></p>}
      <p className="muted small">{t('mc_show_hint')}</p>
    </div></Modal>}
  </div>
}
