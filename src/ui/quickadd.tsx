// The single ＋ : what is it? · for which part of my life? · when?  → saved in its one home, shown wherever the day needs it.
import { useState } from 'react'
import { addDays } from '../lib/dates'
import { parseAmount } from '../lib/tags'
import { Btn, Field, Modal, useApp, useRows } from './core'
import { ItemForm } from './items'
import { TxForm } from './budget'
import { useRecs } from './records'
import { SmartField } from './web'

const KINDS = [['task', '✅'], ['appointment', '📅'], ['habit', '🔁'], ['idea', '💡'], ['note', '📝'], ['money', '💳']] as const
const PARTS = [['worship', '🕌'], ['health', '🌿'], ['hamasat', '💗'], ['paths', '💭'], ['kids', '🧒'], ['family', '👨‍👩‍👧'], ['home', '🏠'], ['work', '🎯'], ['budget', '💰']] as const
const DEST: Record<string, string> = { worship: 'worship', health: 'health', hamasat: 'hamasat', paths: '', kids: 'bayti', family: 'bayti', home: 'bayti', work: 'projects', budget: 'money' }

export function QuickAdd() {
  const { t, nav, today, store, toast } = useApp()
  const [open, setOpen] = useState(false)
  const [kind, setKind] = useState<string>('task')
  const [part, setPart] = useState<string>('')
  const [title, setTitle] = useState('')
  const [when, setWhen] = useState<'today' | 'tomorrow' | 'date' | 'later'>('today')
  const [date, setDate] = useState(today)
  const [time, setTime] = useState('')
  const [freq, setFreq] = useState<'daily' | 'weekly'>('daily')
  const [days, setDays] = useState<number[]>([])
  const [challenge, setChallenge] = useState<number>(0)
  const [projectId, setProjectId] = useState('')
  const [personId, setPersonId] = useState('')
  const [more, setMore] = useState<any>(null)
  const [tx, setTx] = useState<any>(null)
  const projects = useRecs('project', p => p.status !== 'done')
  const people = useRows('people')
  const reset = () => { setTitle(''); setPart(''); setWhen('today'); setTime(''); setChallenge(0); setProjectId(''); setPersonId(''); setDays([]) }
  const day = when === 'today' ? (nav.date >= today ? nav.date : today) : when === 'tomorrow' ? addDays(today, 1) : when === 'date' ? date : null
  const base = () => ({ title: title.trim(), domain: part || 'general', person_id: personId || null, parent_id: projectId || null, current_date_: day, original_date: day, start_time: time || null, flexible: !time, priority: 'normal' })
  const toItem = () => kind === 'habit' ? { ...base(), kind: 'habit', current_date_: day || today, original_date: day || today, recurrence: { freq, interval: 1, ...(freq === 'weekly' && days.length ? { byweekday: days } : {}) }, challenge_days: challenge || null }
    : { ...base(), kind: kind === 'appointment' ? 'appointment' : 'task', flexible: kind === 'appointment' ? false : !time }
  const save = async () => {
    if (!title.trim() && kind !== 'money') return
    if (kind === 'money') { const a = parseAmount(title); setTx({ note: title, person_id: personId || null, project_id: projectId || null, ...(a ? { amount: a.value, currency: a.currency } : {}) }); setOpen(false); return }
    if (kind === 'idea' || (kind === 'task' && when === 'later')) { const p = await store.save('paths', { kind: 'idea', stage: 'idea', title: title.trim(), dest: DEST[part] || null, icon: '💡' }); toast('💡 ' + t('qa_saved_idea'), () => store.remove('paths', p.id)); reset(); setOpen(false); return }
    if (kind === 'note') { const e = await store.save('journal_entries', { kind: 'journal', template: 'free', body: title.trim(), day: today, entry_at: new Date().toISOString() }); toast('📝 ' + t('qa_saved_note'), () => store.remove('journal_entries', e.id)); reset(); setOpen(false); return }
    const it = await store.save('items', toItem())
    toast('✓ ' + t('qa_saved'), () => store.remove('items', it.id)); reset(); setOpen(false)
  }
  const needsWhen = kind === 'task' || kind === 'appointment' || kind === 'habit'
  return <>
    <button className="fab" onClick={() => setOpen(true)} aria-label={t('qa_title')}>＋</button>
    {open && <Modal title={t('qa_title')} onClose={() => setOpen(false)}><div className="form qa">
      <Field label={'1 · ' + t('qa_what')}><div className="qa-kinds">{KINDS.map(([k, ic]) => <button key={k} type="button" className={kind === k ? 'on' : ''} onClick={() => setKind(k)}><span>{ic}</span><small>{t('qk_' + k)}</small></button>)}</div></Field>
      <SmartField multiline={kind === 'note'} rows={3} autoFocus value={title} onChange={setTitle} placeholder={t('qk_ph_' + kind)} />
      {kind !== 'note' && <Field label={'2 · ' + t('qa_part')}><div className="chips">{PARTS.map(([k, ic]) => <button key={k} type="button" className={`chip ${part === k ? 'on' : ''}`} onClick={() => { setPart(part === k ? '' : k); setProjectId(''); setPersonId('') }}>{ic} {t('qp_' + k)}</button>)}</div></Field>}
      {part === 'work' && projects.length > 0 && <Field label={t('qa_which_project')}><select value={projectId} onChange={e => setProjectId(e.target.value)}><option value="">—</option>{projects.map(p => <option key={p.id} value={p.id}>{p.icon || '📁'} {p.title}</option>)}</select></Field>}
      {(part === 'kids' || part === 'family') && people.length > 0 && <Field label={t('qa_which_person')}><select value={personId} onChange={e => setPersonId(e.target.value)}><option value="">—</option>{people.map(p => <option key={p.id} value={p.id}>{p.icon || '👤'} {p.name}</option>)}</select></Field>}
      {needsWhen && <Field label={'3 · ' + t('qa_when')}>
        {kind === 'habit' ? <>
          <div className="seg3 seg2">{(['daily', 'weekly'] as const).map(f => <button key={f} type="button" className={freq === f ? 'on' : ''} onClick={() => setFreq(f)}>{t('qa_' + f)}</button>)}</div>
          {freq === 'weekly' && <div className="chips">{[6, 0, 1, 2, 3, 4, 5].map(w => <button key={w} type="button" className={`chip ${days.includes(w) ? 'on' : ''}`} onClick={() => setDays(days.includes(w) ? days.filter(x => x !== w) : [...days, w])}>{t('wd_' + w)}</button>)}</div>}
          <p className="small">{t('ch_label')}</p><div className="chips">{[0, 7, 21, 30, 40, 100].map(n => <button key={n} type="button" className={`chip ${challenge === n ? 'on' : ''}`} onClick={() => setChallenge(n)}>{n ? t('ch_days', { n }) : t('qa_forever')}</button>)}</div>
        </> : <>
          <div className="chips">{(['today', 'tomorrow', 'date', ...(kind === 'task' ? ['later'] as const : [])] as const).map(w => <button key={w} type="button" className={`chip ${when === w ? 'on' : ''}`} onClick={() => setWhen(w as any)}>{t('qw_' + w)}</button>)}</div>
          {when === 'date' && <input type="date" value={date} onChange={e => setDate(e.target.value)} />}
          {when !== 'later' && <div className="row"><small className="muted">{t('qa_time')}</small><input type="time" value={time} onChange={e => setTime(e.target.value)} /></div>}
        </>}
      </Field>}
      <div className="row end">
        {needsWhen && <Btn kind="ghost" onClick={() => { setMore(toItem()); setOpen(false) }}>{t('qa_more')}</Btn>}
        <Btn onClick={() => setOpen(false)}>{t('cancel')}</Btn>
        <Btn kind="primary" disabled={!title.trim() && kind !== 'money'} onClick={save}>{t('save')}</Btn>
      </div>
    </div></Modal>}
    {more && <ItemForm initial={more} onClose={() => { setMore(null); reset() }} />}
    {tx && <TxForm initial={tx} onClose={() => { setTx(null); reset() }} />}
  </>
}

/** Quick starts for habits and challenges, in the part where they live (faith, heart, health…). */
export interface HabitTpl { k: string; icon: string; freq: 'daily' | 'weekly'; byweekday?: number[]; days?: number }
export const FAITH_HABITS: HabitTpl[] = [{ k: 'wird', icon: '📗', freq: 'daily' }, { k: 'qiyam', icon: '🌃', freq: 'daily', days: 40 }, { k: 'fast_mt', icon: '🌙', freq: 'weekly', byweekday: [1, 4] }, { k: 'sadaqa_fri', icon: '💝', freq: 'weekly', byweekday: [5] }, { k: 'adhkar', icon: '📿', freq: 'daily', days: 21 }, { k: 'challenge40', icon: '🔥', freq: 'daily', days: 40 }]
export const HEART_HABITS: HabitTpl[] = [{ k: 'gratitude30', icon: '🤍', freq: 'daily', days: 30 }, { k: 'screen21', icon: '📵', freq: 'daily', days: 21 }, { k: 'calm21', icon: '🌬️', freq: 'daily', days: 21 }]
export const HEALTH_HABITS: HabitTpl[] = [{ k: 'sport', icon: '🚶‍♀️', freq: 'weekly', byweekday: [0, 2, 4], days: 30 }, { k: 'water', icon: '💧', freq: 'daily', days: 21 }, { k: 'sleep_early', icon: '😴', freq: 'daily', days: 21 }]
export function HabitStarters({ list, domain, title }: { list: HabitTpl[]; domain: string; title?: string }) {
  const { t, today } = useApp()
  const [form, setForm] = useState<any>(null)
  return <div className="habit-starters"><p className="small"><b>{title || t('hb_quick')}</b></p>
    <div className="tpl-grid">{list.map(x => <button key={x.k} onClick={() => setForm({ kind: 'habit', domain, title: t('tp_' + x.k), icon: x.icon, current_date_: today, recurrence: { freq: x.freq, interval: 1, ...(x.byweekday ? { byweekday: x.byweekday } : {}) }, challenge_days: x.days || null })}>
      <span>{x.icon}</span><small>{t('tp_' + x.k)}</small>{x.days ? <i>🔥 {t('ch_days', { n: x.days })}</i> : <i>🔁</i>}</button>)}</div>
    {form && <ItemForm initial={form} onClose={() => setForm(null)} />}
  </div>
}
