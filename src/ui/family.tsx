// 👨‍👩‍👧 Family 2.0 — connection compass (who is waiting for you), love card (what they like, sizes, gift ideas),
// yearly dates kept in the Gregorian OR Hijri calendar, and what you wrote about them in your journal.
import { useMemo, useState } from 'react'
import { hijriLabel, toHijri } from '../lib/hijri'
import { extractMentions, entryDay } from '../lib/journal'
import { ICON_FOR, LIVING, RELATIONS, isChild, isParent, lastContactOf, livingOf, tracksContact, upcomingDates, warmth, withMeOn, type YearlyDate, groupOf } from '../lib/life'
import { weekday } from '../lib/dates'
import type { Row } from '../lib/tables'
import { AutoText, Btn, Card, Chips, Empty, Field, Modal, fmtDate, useApp, useRows } from './core'
import { DomainItems } from './health'
import { useRecs, useSaveRec } from './records'
import { WebButton } from './web'
import { PauseCard } from './pauses'

const RHYTHMS = [0, 1, 3, 7, 14, 30, 90] as const
const CONTACT = [['call', '📞'], ['visit', '🏠'], ['message', '💬'], ['gift', '🎁'], ['help', '🤝']] as const

function Warmth({ w }: { w: number }) {
  const deg = Math.round(w * 360)
  return <span className="warmth" style={{ background: `conic-gradient(var(--rose, #e9a6b8) ${deg}deg, var(--line) 0)` }} title={Math.round(w * 100) + '%'}><i /></span>
}

export function useFamilyDates() {
  const recs = useRecs('ydate')
  return recs.map(r => ({ id: r.id, person_id: r.person_id, title: r.title, cal: r.cal || 'g', month: Number(r.month), day: Number(r.day), year: r.year ? Number(r.year) : undefined }) as YearlyDate)
}

export function FamilyScreen() {
  const { t, nav, go, today, lang, profile } = useApp()
  const people = useRows('people')
  const contacts = useRecs('contact')
  const dates = useFamilyDates()
  const [add, setAdd] = useState(false)
  const hoff = Number(profile.hijri_offset || 0)
  const ups = useMemo(() => upcomingDates(dates, today, 30, hoff), [dates, today, hoff])
  if (nav.id) return <PersonScreen id={nav.id} />
  const group = (['parents', 'relatives', 'friends'] as const).find(g => g === nav.sub)
  const shown = group ? people.filter(p => groupOf(p) === group) : people
  const states = shown.map(p => ({ p, ...warmth(lastContactOf(p.id, contacts), Number(p.rhythm || 0), today) }))
  const waiting = states.filter(s => tracksContact(s.p) && Number(s.p.rhythm) > 0 && s.overdue > 0).sort((a, b) => b.overdue - a.overdue)
  return <div>
    <PauseCard part="family" />
    {waiting.length > 0 && <Card title={t('fam_waiting')} icon="🤍" className="waiting">
      {waiting.slice(0, 5).map(s => <div key={s.p.id} className="wait-row">
        <span onClick={() => go({ id: s.p.id })}><Warmth w={s.warmth} /> <b>{s.p.icon} {s.p.name}</b> <small className="muted">{s.days === null ? t('fam_never') : t('fam_days_since', { n: s.days })}</small></span>
        <QuickContact person={s.p} />
      </div>)}
      <p className="muted small">{t('fam_waiting_hint')}</p>
    </Card>}
    {ups.length > 0 && <Card title={t('fam_upcoming')} icon="🎈">
      <ul className="simple">{ups.map(u => { const p = people.find(x => x.id === u.y.person_id); return <li key={u.y.id}>
        <b>{u.inDays === 0 ? t('today') : u.inDays === 1 ? t('tomorrow') : t('in_days', { n: u.inDays })}</b> — {p ? p.icon + ' ' + p.name + ' · ' : ''}{u.y.title}{u.age ? ` (${u.age})` : ''} <small className="muted">{fmtDate(u.date!, lang, { day: 'numeric', month: 'short' })}{u.y.cal === 'h' ? ' · ' + hijriLabel(toHijri(u.date!, hoff), lang, false) : ''}</small>
      </li> })}</ul>
    </Card>}
    <div className="people">{states.map(s => { const tc = tracksContact(s.p); const here = withMeOn(s.p, weekday(today)); return <Card key={s.p.id} onClick={() => go({ id: s.p.id })} title={<>{tc && Number(s.p.rhythm) > 0 ? <Warmth w={s.warmth} /> : null} {s.p.icon || ICON_FOR[s.p.relation] || '👤'} {s.p.name}</>}>
      <small className="muted">{t('rel_' + (s.p.relation || 'other'))} · {here ? '🏠 ' + t('fam_with_me_today') : tc ? (s.days !== null ? t('fam_days_since', { n: s.days }) : t('lv_' + livingOf(s.p))) : t('lv_' + livingOf(s.p))}</small></Card> })}
      <Card className="add-card" onClick={() => setAdd(true)}><p>＋ {t(group ? 'add_in_' + group : 'add_person')}</p></Card></div>
    {!group && <DomainItems domain="family" />}
    {add && <PersonForm onClose={() => setAdd(false)} init={group ? { name: '', relation: group === 'parents' ? 'mother' : group === 'friends' ? 'friend' : 'sister', icon: group === 'parents' ? '👩' : group === 'friends' ? '🫶' : '👩' } : undefined} />}
  </div>
}

function QuickContact({ person, onDone }: { person: Row; onDone?: () => void }) {
  const { t, today, toast, store } = useApp()
  const save = useSaveRec()
  return <span className="qc">{CONTACT.map(([k, ic]) => <button key={k} className="icon-btn" title={t('ct_' + k)} aria-label={t('ct_' + k)}
    onClick={e => { e.stopPropagation(); const id = crypto.randomUUID(); save('contact', { id, domain: 'family', title: t('ct_' + k), person_id: person.id, how: k, current_date_: today }); toast(t('fam_logged', { n: person.name }), () => store.remove('items', id)); onDone?.() }}>{ic}</button>)}</span>
}

function PersonForm({ onClose, person, init }: { onClose: () => void; person?: any; init?: any }) {
  const { t, store } = useApp()
  const [f, setF] = useState<any>(person || init || { name: '', relation: 'daughter', icon: '👧' })
  const living = livingOf(f)
  const setRel = (r: string) => setF({ ...f, relation: r, icon: !f.icon || Object.values(ICON_FOR).includes(f.icon) ? ICON_FOR[r] : f.icon, living: f.living && (f.living !== 'other_parent' || isChild(r)) ? f.living : undefined })
  return <Modal title={t(person ? 'edit' : 'add_person')} onClose={onClose}><div className="form">
    <Field label={t('name_or_nickname')}><input value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></Field>
    <Field label={t('relation')}><div className="chips">{RELATIONS.map(r => <button key={r} className={`chip ${f.relation === r ? 'on' : ''}`} onClick={() => setRel(r)}>{ICON_FOR[r]} {t('rel_' + r)}</button>)}</div></Field>
    <Field label={t('lv_question')}><div className="chips">{LIVING.filter(l => l !== 'other_parent' || isChild(f.relation)).map(l => <button key={l} className={`chip ${living === l ? 'on' : ''}`} onClick={() => setF({ ...f, living: l })}>{t('lv_' + l)}</button>)}</div></Field>
    {living === 'other_parent' && <Field label={t('lv_custody_days')}><div className="chips">{[6, 0, 1, 2, 3, 4, 5].map(w => { const on = (f.custody_days || []).includes(w); return <button key={w} className={`chip ${on ? 'on' : ''}`} onClick={() => setF({ ...f, custody_days: on ? f.custody_days.filter((x: number) => x !== w) : [...(f.custody_days || []), w] })}>{t('wd_' + w)}</button> })}</div></Field>}
    <p className="muted small">{living === 'with_me' ? t('lv_with_me_hint') : t('lv_away_hint')}</p>
    <div className="row"><Field label={t('icon')}><input className="icon-in" value={f.icon || ''} onChange={e => setF({ ...f, icon: e.target.value })} /></Field>
      <Field label={t('fam_birth')}><input type="date" value={f.birth || ''} onChange={e => setF({ ...f, birth: e.target.value || null })} /></Field></div>
    <div className="row end"><Btn onClick={onClose}>{t('cancel')}</Btn><Btn kind="primary" disabled={!f.name?.trim()} onClick={() => { store.save('people', { ...f, name: f.name.trim(), living }); onClose() }}>{t('save')}</Btn></div>
  </div></Modal>
}

function PersonScreen({ id }: { id: string }) {
  const { t, store, go, today, lang, profile } = useApp()
  const p = useRows('people', r => r.id === id, [id])[0]
  const contacts = useRecs('contact', r => r.person_id === id, [id]).sort((a, b) => String(b.current_date_).localeCompare(String(a.current_date_)))
  const people = useRows('people')
  const journal = useRows('journal_entries', j => j.kind === 'journal')
  const mentions = journal.filter(j => (j.mentions || []).includes(id) || extractMentions(j.body, people).includes(id)).sort((a, b) => entryDay(b).localeCompare(entryDay(a)))
  const dates = useFamilyDates().filter(d => d.person_id === id)
  const save = (patch: any) => store.save('people', { ...p, ...patch, id })
  const saveRec = useSaveRec()
  const [edit, setEdit] = useState(false), [dateForm, setDateForm] = useState(false), [gift, setGift] = useState('')
  if (!p) return <Empty>…</Empty>
  const w = warmth(contacts[0]?.current_date_, Number(p.rhythm || 0), today)
  const hoff = Number(profile.hijri_offset || 0)
  return <div>
    <Btn kind="ghost" onClick={() => go({ id: undefined })}>‹ {t('d_family')}</Btn>
    <h2>{p.icon} {p.name} <Btn kind="ghost" onClick={() => setEdit(true)}>✎</Btn></h2>
    <p className="muted">{t('rel_' + (p.relation || 'other'))} · {t('lv_' + livingOf(p))}{livingOf(p) === 'other_parent' && (p.custody_days || []).length ? ' · ' + t('lv_with_me_on') + ' ' + p.custody_days.map((w: number) => t('wd_' + w)).join('، ') : ''}</p>
    <div className="row wrap">{isChild(p.relation) && <Btn onClick={() => go({ domain: 'kids', sub: undefined, id })}>🧒 {t('open_kid_space')}</Btn>}<WebButton sym="@" name={p.name} /></div>
    <div className="grid2">
      {tracksContact(p) ? <Card title={t('fam_connection')} icon="🤍">
        <div className="row"><Warmth w={Number(p.rhythm) > 0 ? w.warmth : 1} /><span>{w.days === null ? t('fam_never') : t('fam_days_since', { n: w.days })}</span></div>
        <Field label={t('fam_rhythm')}><select value={p.rhythm || 0} onChange={e => save({ rhythm: Number(e.target.value) })}>{RHYTHMS.map(r => <option key={r} value={r}>{t('rh_' + r)}</option>)}</select></Field>
        <QuickContact person={p} />
        <ul className="simple small">{contacts.slice(0, 6).map(c => <li key={c.id}>{CONTACT.find(x => x[0] === c.how)?.[1]} {c.title} — {fmtDate(c.current_date_, lang, { day: 'numeric', month: 'short' })} <button className="link" onClick={() => store.remove('items', c.id)}>✕</button></li>)}</ul>
      </Card> : <Card title={t('fam_connection')} icon="🏠"><p>{t('lv_with_me_card', { n: p.name })}</p><p className="muted small">{t('lv_change_hint')}</p></Card>}
      <Card title={t('fam_love_card')} icon="💝">
        <label>{t('fam_likes')}<AutoText rows={2} value={p.likes || ''} onSave={v => save({ likes: v })} /></label>
        <label>{t('fam_dislikes')}<AutoText rows={1} value={p.dislikes || ''} onSave={v => save({ dislikes: v })} /></label>
        <div className="row"><label>{t('fam_clothes')}<AutoText rows={1} value={p.size_clothes || ''} onSave={v => save({ size_clothes: v })} /></label><label>{t('fam_shoes')}<AutoText rows={1} value={p.size_shoes || ''} onSave={v => save({ size_shoes: v })} /></label></div>
        <label>{t('fam_allergies')}<AutoText rows={1} value={p.allergies || ''} onSave={v => save({ allergies: v })} /></label>
        <b className="small">🎁 {t('fam_gift_ideas')}</b>
        <ul className="simple small">{(p.gifts || []).map((g: string, i: number) => <li key={i}>{g} <button className="link" onClick={() => save({ gifts: p.gifts.filter((_: string, j: number) => j !== i) })}>✕</button></li>)}</ul>
        <div className="row"><input value={gift} onChange={e => setGift(e.target.value)} placeholder={t('fam_gift_ph')} /><Btn onClick={() => { if (gift.trim()) { save({ gifts: [...(p.gifts || []), gift.trim()] }); setGift('') } }}>＋</Btn></div>
      </Card>
      <Card title={t('fam_dates')} icon="🎈" action={<Btn kind="ghost" onClick={() => setDateForm(true)}>＋</Btn>}>
        {dates.length ? <ul className="simple">{dates.map(d => { const u = upcomingDates([d], today, 400, hoff)[0]; return <li key={d.id}>{d.title} — {d.cal === 'h' ? `${d.day}/${d.month} ${t('hijri_short')}` : `${d.day}/${d.month}`}{u ? <small className="muted"> · {u.inDays === 0 ? t('today') : t('in_days', { n: u.inDays })}</small> : null} <button className="link" onClick={() => store.remove('items', d.id)}>✕</button></li> })}</ul> : <Empty>{t('fam_dates_empty')}</Empty>}
        {p.birth && !dates.some(d => d.title === t('birthday')) && <Btn kind="ghost" onClick={() => saveRec('ydate', { domain: 'family', person_id: id, title: t('birthday'), cal: 'g', month: Number(p.birth.slice(5, 7)), day: Number(p.birth.slice(8)), year: Number(p.birth.slice(0, 4)) })}>🎂 {t('fam_add_birthday')}</Btn>}
      </Card>
      <Card title={t('fam_in_journal')} icon="📔">
        {mentions.length ? <ul className="simple small">{mentions.slice(0, 4).map(j => <li key={j.id}>{fmtDate(entryDay(j), lang, { day: 'numeric', month: 'short', year: 'numeric' })} — <span className="clip1">{String(j.body).slice(0, 80)}</span></li>)}</ul> : <p className="muted small">{t('fam_journal_hint', { n: p.name })}</p>}
        <Btn kind="ghost" onClick={() => go({ domain: 'hamasat', sub: 'journal', id: undefined })}>📔 {t('open_journal')}</Btn>
      </Card>
      {isParent(p.relation) && <Card title={t('parent_care')} icon="🤍">
        <label>{t('contact_visits')}<AutoText rows={2} value={p.visits || ''} onSave={v => save({ visits: v })} /></label>
        <label>{t('help_followup')}<AutoText rows={2} value={p.help || ''} onSave={v => save({ help: v })} /></label>
      </Card>}
      <DomainItems personId={id} />
      <Card title={t('needs_notes')} icon="📝"><AutoText rows={4} value={p.notes || ''} onSave={v => save({ notes: v })} /></Card>
    </div>
    <Btn kind="danger" onClick={() => { if (confirm(t('confirm_delete'))) { store.remove('people', id); go({ id: undefined }) } }}>{t('delete')}</Btn>
    {edit && <PersonForm person={p} onClose={() => setEdit(false)} />}
    {dateForm && <DateForm personId={id} onClose={() => setDateForm(false)} />}
  </div>
}

function DateForm({ personId, onClose }: { personId?: string; onClose: () => void }) {
  const { t, today, profile } = useApp()
  const save = useSaveRec()
  const h = toHijri(today, Number(profile.hijri_offset || 0))
  const [f, setF] = useState<any>({ title: '', cal: 'g', day: Number(today.slice(8)), month: Number(today.slice(5, 7)), year: '' })
  return <Modal title={t('fam_add_date')} onClose={onClose}><div className="form">
    <Field label={t('title')}><input value={f.title} onChange={e => setF({ ...f, title: e.target.value })} placeholder={t('fam_date_ph')} /></Field>
    <Chips options={['g', 'h'] as const} value={f.cal} onChange={v => setF({ ...f, cal: v, ...(v === 'h' && h ? { day: h.d, month: h.m } : {}) })} render={o => t('cal_' + o)} />
    <div className="row">
      <Field label={t('day')}><input type="number" min={1} max={30 + (f.cal === 'g' ? 1 : 0)} className="num" value={f.day} onChange={e => setF({ ...f, day: Number(e.target.value) })} /></Field>
      <Field label={t('month')}><input type="number" min={1} max={12} className="num" value={f.month} onChange={e => setF({ ...f, month: Number(e.target.value) })} /></Field>
      <Field label={t('year_optional')}><input type="number" className="num" value={f.year} onChange={e => setF({ ...f, year: e.target.value })} /></Field>
    </div>
    <p className="muted small">{t('fam_date_hint')}</p>
    <Btn kind="primary" onClick={() => { if (f.title.trim()) { save('ydate', { domain: 'family', person_id: personId, title: f.title.trim(), cal: f.cal, day: f.day, month: f.month, year: f.year ? Number(f.year) : null }); onClose() } }}>{t('save')}</Btn>
  </div></Modal>
}
