import { ANCHORS, resolveAnchor } from '../lib/anchors'
import { timesForProfile } from '../lib/prayer'
import { useState } from 'react'
import { applyStatus, helpSuggestions, HELP_REASONS, type EventKind, type Occurrence } from '../lib/agenda'
import { addDays } from '../lib/dates'
import type { Row } from '../lib/tables'
import { DOMAINS } from '../content/library'
import { Btn, Chips, Field, Modal, useApp, useRows } from './core'
import { SmartField, TagText } from './web'

export const PRIORITIES = ['critical', 'important', 'normal', 'low'] as const
export const KINDS = ['task', 'appointment', 'habit', 'routine', 'step', 'study'] as const

export async function setStatus(store: any, it: Row, occDate: string, ev: EventKind, at: string, extra: Record<string, any> = {}) {
  const ch = applyStatus(it, occDate, ev, at, extra)
  if (ch.item) await store.save('items', ch.item)
  await store.save('item_events', ch.event)
}

/** Add/edit any agenda element. Defaults: date = the day it is opened from (not "today"). */
export function ItemForm({ initial, onClose, onSaved }: { initial: Partial<Row>; onClose: () => void; onSaved?: (r: Row) => void }) {
  const { t, store, toast } = useApp()
  const people = useRows('people')
  const paths = useRows('paths')
  const [f, setF] = useState<Row>({
    kind: 'task', domain: 'general', priority: 'normal', postponable: true, flexible: true, status: 'open', ...initial,
    id: initial.id || crypto.randomUUID(),
  } as Row)
  const isNew = !initial.id
  const set = (k: string, v: any) => setF(p => ({ ...p, [k]: v }))
  const rec = f.recurrence || null
  const save = async () => {
    if (!f.title?.trim()) return toast(t('title_required'))
    const row: Row = { ...f, title: f.title.trim() }
    if (row.kind === 'appointment') row.flexible = false
    if (!row.original_date) row.original_date = row.current_date_
    await store.save('items', row)
    onSaved?.(row)
    onClose()
  }
  return (
    <Modal title={isNew ? t('add_item') : t('edit_item')} onClose={onClose}>
      <div className="form">
        <Field label={t('title')}><SmartField autoFocus value={f.title || ''} onChange={v => set('title', v)} /></Field>
        <div className="row">
          <Field label={t('icon')}><input className="icon-in" value={f.icon || ''} onChange={e => set('icon', e.target.value)} placeholder="✨" /></Field>
          <Field label={t('kind')}><select value={f.kind} onChange={e => set('kind', e.target.value)}>{KINDS.map(k => <option key={k} value={k}>{t('kind_' + k)}</option>)}</select></Field>
          <Field label={t('domain')}><select value={f.domain} onChange={e => set('domain', e.target.value)}>
            <option value="general">{t('d_general')}</option>{DOMAINS.map(d => <option key={d.k} value={d.k}>{d.icon} {t('d_' + d.k)}</option>)}</select></Field>
        </div>
        <div className="row">
          <Field label={t('date')}><input type="date" value={f.current_date_ || ''} onChange={e => { set('current_date_', e.target.value); if (isNew || !f.postpone_count) set('original_date', e.target.value) }} /></Field>
          {!f.anchor && <Field label={t('start')}><input type="time" value={f.start_time || ''} onChange={e => set('start_time', e.target.value || null)} /></Field>}
          {!f.anchor && <Field label={t('end')}><input type="time" value={f.end_time || ''} onChange={e => set('end_time', e.target.value || null)} /></Field>}
        </div>
        <AnchorPicker f={f} set={set} />
        <Field label={t('priority')}><Chips options={PRIORITIES} value={f.priority} onChange={v => set('priority', v)} render={o => t('p_' + o)} /></Field>
        <div className="row wrap">
          <label className="check"><input type="checkbox" checked={f.postponable !== false} onChange={e => set('postponable', e.target.checked)} />{t('postponable')}</label>
          {f.kind !== 'appointment' && <label className="check"><input type="checkbox" checked={f.flexible !== false} onChange={e => set('flexible', e.target.checked)} />{t('flexible_carry')}</label>}
        </div>
        <Field label={t('repeat')}>
          <select value={rec?.freq || ''} onChange={e => set('recurrence', e.target.value ? { freq: e.target.value, interval: 1 } : null)}>
            <option value="">{t('no_repeat')}</option><option value="daily">{t('daily')}</option><option value="weekly">{t('weekly')}</option><option value="monthly">{t('monthly')}</option>
          </select>
        </Field>
        {rec?.freq === 'weekly' && <Chips multi options={['6', '0', '1', '2', '3', '4', '5'] as const} value={(rec.byweekday || []).map(String) as any}
          onChange={(v: string[]) => set('recurrence', { ...rec, byweekday: v.map(Number) })} render={o => t('wd_' + o)} />}
        {rec && <Field label={t('until')}><input type="date" value={rec.until || ''} onChange={e => set('recurrence', { ...rec, until: e.target.value || null })} /></Field>}
        {rec && <Field label={t('ch_label')}><div className="chips">{[0, 7, 21, 30, 40, 100].map(n => <button key={n} type="button" className={`chip ${Number(f.challenge_days || 0) === n ? 'on' : ''}`} onClick={() => set('challenge_days', n || null)}>{n ? t('ch_days', { n }) : t('ch_none')}</button>)}</div></Field>}
        <div className="row">
          <Field label={t('person')}><select value={f.person_id || ''} onChange={e => set('person_id', e.target.value || null)}>
            <option value="">—</option>{people.map(p => <option key={p.id} value={p.id}>{p.icon} {p.name}</option>)}</select></Field>
          <Field label={t('path')}><select value={f.path_id || ''} onChange={e => set('path_id', e.target.value || null)}>
            <option value="">—</option>{paths.map(p => <option key={p.id} value={p.id}>{p.icon} {p.title}</option>)}</select></Field>
        </div>
        <Field label={t('location_link')}><input value={f.location || ''} onChange={e => set('location', e.target.value)} /></Field>
        <Field label={t('reminder')}><select value={f.reminder ?? ''} onChange={e => set('reminder', e.target.value === '' ? null : Number(e.target.value))}>
          <option value="">{t('none')}</option><option value="0">{t('at_time')}</option><option value="15">15 {t('min_before')}</option><option value="60">60 {t('min_before')}</option><option value="1440">{t('day_before')}</option></select></Field>
        <Field label={t('notes')}><SmartField multiline value={f.notes || ''} onChange={v => set('notes', v)} /></Field>
        <div className="row end">
          {!isNew && <Btn kind="danger" onClick={async () => { if (confirm(t('confirm_delete'))) { await store.remove('items', f.id); onClose(); toast(t('moved_to_trash')) } }}>{t('delete')}</Btn>}
          <Btn onClick={onClose}>{t('cancel')}</Btn><Btn kind="primary" onClick={save}>{t('save')}</Btn>
        </div>
      </div>
    </Modal>
  )
}

const STATUS_BTNS: { ev: EventKind; icon: string }[] = [
  { ev: 'done', icon: '✓' }, { ev: 'postponed', icon: '⏭' }, { ev: 'missed', icon: '✗' }, { ev: 'help', icon: '🤝' }, { ev: 'excused', icon: '🌙' },
]

export function OccRow({ o, day }: { o: Occurrence; day: string }) {
  const { t, store, today } = useApp()
  const [edit, setEdit] = useState(false)
  const [help, setHelp] = useState(false)
  const [postpone, setPostpone] = useState(false)
  const it = o.item
  const person = it.person_id ? store.get('people', it.person_id) : null
  const pend = store.isPending('items', it.id)
  const record = (ev: EventKind, extra: Record<string, any> = {}) => setStatus(store, it, o.occurrenceDate, ev, day > today ? today : day, extra)
  return (
    <li className={`occ st-${o.status} pri-${it.priority}`}>
      <div className="occ-main" onClick={() => setEdit(true)}>
        <span className="occ-time" title={it.anchor ? t('an_' + it.anchor.p) : undefined}>{it.anchored ? '🕌' : ''}{it.start_time ? it.start_time.slice(0, 5) : ''}</span>
        <span className="occ-ic">{it.icon || (it.kind === 'appointment' ? '📅' : it.recurrence ? '🔁' : '•')}</span>
        <span className="occ-title"><TagText text={it.title} />
          {person && <small className="tag">{person.icon} {person.name}</small>}
          {o.carried && <small className="tag warn">{t('carried_days', { n: o.overdueDays })}</small>}
          {(it.postpone_count || 0) > 0 && <small className="tag">⏭×{it.postpone_count}</small>}
          {it.challenge_days > 0 && <ChallengeTag it={it} />}
          {pend && <small className="tag pend" title={t('pending_sync')}>⏳</small>}
        </span>
      </div>
      <div className="occ-actions">
        {o.status === 'open' || o.status === 'help' ? STATUS_BTNS.filter(b => b.ev !== 'postponed' || (it.postponable !== false && !it.recurrence)).map(b => (
          <button key={b.ev} className={`sbtn s-${b.ev}`} title={t('ev_' + b.ev)} aria-label={t('ev_' + b.ev)} onClick={() => {
            if (b.ev === 'help') return setHelp(true)
            if (b.ev === 'postponed') return setPostpone(true)
            record(b.ev)
          }}>{b.icon}</button>
        )) : <button className="sbtn" onClick={() => record('reopened')} title={t('reopen')}>↺ <small>{t('ev_' + o.status)}</small></button>}
      </div>
      {edit && <ItemForm initial={it} onClose={() => setEdit(false)} />}
      {postpone && <PostponeDialog onClose={() => setPostpone(false)} day={day} onPick={async to => { await record('postponed', { to_date: to }); setPostpone(false) }} />}
      {help && <HelpDialog it={it} onClose={() => setHelp(false)} onDone={async (reason, action, to) => {
        await record('help', { reason, suggestion: action })
        if (action === 'reschedule' && to && it.postponable !== false && !it.recurrence) await setStatus(store, store.get('items', it.id)!, o.occurrenceDate, 'postponed', day, { to_date: to, reason })
        if (action === 'split') { await store.save('items', { kind: 'task', domain: it.domain, title: `${it.title} — ${t('part')} 1`, current_date_: day, original_date: day, parent_id: it.id, priority: it.priority }); }
        if (action === 'lighten') { await store.save('items', { id: it.id, title: `${it.title} (${t('light_version')})` }) }
        if (action === 'rest') await record('rest')
        setHelp(false)
        if (action === 'clarify' || action === 'ask_help') setEdit(true)
      }} />}
    </li>
  )
}

function PostponeDialog({ day, onPick, onClose }: { day: string; onPick: (d: string) => void; onClose: () => void }) {
  const { t } = useApp()
  const [d, setD] = useState(addDays(day, 1))
  return <Modal title={t('postpone_to')} onClose={onClose}>
    <div className="row wrap">
      <Btn onClick={() => onPick(addDays(day, 1))}>{t('tomorrow')}</Btn>
      <Btn onClick={() => onPick(addDays(day, 2))}>{t('after_tomorrow')}</Btn>
      <Btn onClick={() => onPick(addDays(day, 7))}>{t('next_week')}</Btn>
    </div>
    <div className="row"><input type="date" value={d} onChange={e => setD(e.target.value)} /><Btn kind="primary" onClick={() => onPick(d)}>{t('ok')}</Btn></div>
    <p className="muted small">{t('postpone_keeps_history')}</p>
  </Modal>
}

function HelpDialog({ it, onClose, onDone }: { it: Row; onClose: () => void; onDone: (reason: string, action: string, to?: string) => void }) {
  const { t, today } = useApp()
  const [reason, setReason] = useState<typeof HELP_REASONS[number] | null>(null)
  return <Modal title={`🤝 ${t('help_me')} — ${it.title}`} onClose={onClose}>
    <p>{t('help_why')}</p>
    <Chips options={HELP_REASONS} value={reason as any} onChange={setReason} render={o => t('hr_' + o)} />
    {reason && <>
      <p className="mt">{t('help_suggest')}</p>
      <div className="col">
        {helpSuggestions(reason).map(a => <Btn key={a} onClick={() => onDone(reason, a, addDays(today, 1))}>{t('ha_' + a)}</Btn>)}
      </div>
    </>}
  </Modal>
}

/** "After Asr" instead of "15:00": the time follows the prayer times of each day. */
function AnchorPicker({ f, set }: { f: Row; set: (k: string, v: any) => void }) {
  const { t, profile } = useApp()
  const on = !!f.anchor
  const times = timesForProfile(profile, f.current_date_ || new Date().toISOString().slice(0, 10))
  const preview = on ? resolveAnchor(f.anchor, times) : null
  return <div className="anchor-box">
    <label className="check"><input type="checkbox" checked={on} onChange={e => { set('anchor', e.target.checked ? { p: 'after_asr' } : null); if (e.target.checked) { set('start_time', null); set('end_time', null) } }} />🕌 {t('anchor_toggle')}</label>
    {on && <>
      <div className="row wrap">
        <Field label={t('anchor_when')}><select value={f.anchor.p} onChange={e => set('anchor', { ...f.anchor, p: e.target.value, off: undefined })}>{ANCHORS.map(a => <option key={a} value={a}>{t('an_' + a)}</option>)}</select></Field>
        <Field label={t('anchor_duration')}><input type="number" min={5} step={5} className="num" value={f.duration_min ?? ''} placeholder="30" onChange={e => set('duration_min', e.target.value === '' ? null : Math.max(5, Number(e.target.value)))} /></Field>
      </div>
      <p className="muted small">{preview ? t('anchor_preview', { time: preview }) : t('anchor_need_location')}</p>
    </>}
  </div>
}

/** "Day 12/40" for a habit set as a challenge. */
export function challengeProgress(it: Row, events: Row[]) {
  const days = new Set(events.filter(e => !e.deleted_at && e.item_id === it.id && e.event === 'done').map(e => e.occurrence_date || e.at_date))
  return { done: days.size, total: Number(it.challenge_days || 0), complete: days.size >= Number(it.challenge_days || 0) }
}
function ChallengeTag({ it }: { it: Row }) {
  const events = useRows('item_events', e => e.item_id === it.id, [it.id])
  const c = challengeProgress(it, events)
  return <small className={`tag ${c.complete ? 'ok' : ''}`}>{c.complete ? '🏆' : '🎯'} {Math.min(c.done, c.total)}/{c.total}</small>
}
