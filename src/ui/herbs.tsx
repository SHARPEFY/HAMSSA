// «الطب البديل»: herbs & remedies (her own recipes), stock, hijama on the Sunnah days, ruqya, practitioners.
// Linked to: shopping (low stock), money (price), habits (take daily), doctor visits (the list goes into her questions).
import { useMemo, useState } from 'react'
import { addDays } from '../lib/dates'
import { toHijri } from '../lib/hijri'
import type { Row } from '../lib/tables'
import { AutoText, Btn, Card, Empty, Field, Modal, fmtDate, keyId, useApp } from './core'
import { ALT_CATS, AppointmentForm, Directory } from './care'
import { ItemForm } from './items'
import { TxForm } from './budget'
import { useRecs, useSaveRec } from './records'
import { DeleteRec } from './home2'
import { SmartField, TagText } from './web'

/** Next Sunnah hijama days (17, 19, 21 of the Hijri month) in the next ~70 days. */
export function hijamaDays(today: string, offset = 0, n = 6) {
  const out: { date: string; day: number }[] = []
  for (let i = 1; i <= 70 && out.length < n; i++) { const d = addDays(today, i); const h = toHijri(d, offset); if (h && [17, 19, 21].includes(h.d)) out.push({ date: d, day: h.d }) }
  return out
}

export function AltMedicine() {
  const { t, profile, today, lang, store, toast } = useApp()
  const herbs = useRecs('herb').sort((a, b) => Number(a.state === 'stopped') - Number(b.state === 'stopped'))
  const [form, setForm] = useState<any>(null)
  const [habit, setHabit] = useState<any>(null)
  const [tx, setTx] = useState<any>(null)
  const [appt, setAppt] = useState<any>(null)
  const sensitive = profile.repro_mode === 'pregnant' || profile.repro_mode === 'postpartum'
  const hd = useMemo(() => hijamaDays(today, Number(profile.hijri_offset || 0)), [today, profile.hijri_offset])
  const low = herbs.filter(h => h.state !== 'stopped' && h.min_qty != null && Number(h.qty || 0) <= Number(h.min_qty))
  return <div className="grid2">
    <Card title={t('herb_title')} icon="🌿" action={<Btn kind="ghost" onClick={() => setForm({ state: 'using', start: today })}>＋</Btn>}>
      {sensitive && <p className="warn-box small">🤰 {t('herb_caution')}</p>}
      {herbs.length ? <ul className="simple">{herbs.map(h => <li key={h.id} className={h.state === 'stopped' ? 'done' : ''}>
        <span onClick={() => setForm(h)}>{h.icon || '🌿'} <b>{h.title}</b>{h.use ? <small className="muted"> · {h.use}</small> : null}
          {h.worked && <small className="tag">{h.worked === 'yes' ? '👍' : h.worked === 'no' ? '👎' : '🤔'}</small>}
          {h.min_qty != null && <small className={`tag ${Number(h.qty || 0) <= Number(h.min_qty) ? 'warn' : ''}`}>{h.qty || 0}</small>}</span>
      </li>)}</ul> : <Empty>{t('herb_empty')}</Empty>}
      {low.length > 0 && <p className="warn-box small">🫙 {t('herb_low', { h: low.map(h => h.title).join('، ') })} <Btn kind="ghost" onClick={() => { low.forEach(h => store.save('shopping_items', { id: keyId('shop', 'herb', h.id), name: h.title, checked: false, source: 'herb', deleted_at: null })); toast(t('added_to_shopping')) }}>🛒 {t('add_to_shopping')}</Btn></p>}
      <p className="muted small">{t('herb_hint')}</p>
    </Card>
    <Card title={t('hij_title')} icon="🩸">
      <p className="small">{t('hij_intro')}</p>
      <ul className="simple">{hd.map(d => <li key={d.date}><b>{fmtDate(d.date, lang, { weekday: 'short', day: 'numeric', month: 'short' })}</b> <small className="muted">· {d.day} {t('hij_hijri')}</small>
        <Btn kind="ghost" onClick={() => setAppt({ kind: 'appointment', domain: 'health', title: '🩸 ' + t('hij_title'), icon: '🩸', current_date_: d.date })}>📅 {t('hij_book')}</Btn></li>)}</ul>
      {sensitive && <p className="muted small">{t('hij_caution')}</p>}
    </Card>
    <Card title={t('ruq_title')} icon="📖">
      <p className="small">{t('ruq_intro')}</p>
      <Btn onClick={() => setHabit({ kind: 'habit', domain: 'worship', title: '📖 ' + t('ruq_title'), current_date_: today, recurrence: { freq: 'daily', interval: 1 } })}>🔁 {t('ruq_make_habit')}</Btn>
    </Card>
    <Directory cats={ALT_CATS as any} title={t('alt_team')} icon="🧑‍⚕️" />
    {form && <HerbForm h={form} onClose={() => setForm(null)} onHabit={h => { setForm(null); setHabit({ kind: 'habit', domain: 'health', title: '🌿 ' + h.title, notes: h.method, current_date_: today, recurrence: { freq: 'daily', interval: 1 }, herb_id: h.id }) }}
      onBuy={h => { setForm(null); setTx({ direction: 'out', category: 'health', note: `🌿 ${h.title}`, amount: h.price || '' }) }} />}
    {habit && <ItemForm initial={habit} onClose={() => setHabit(null)} />}
    {tx && <TxForm initial={tx} onClose={() => setTx(null)} />}
    {appt && <AppointmentForm initial={appt} onClose={() => setAppt(null)} />}
  </div>
}

function HerbForm({ h, onClose, onHabit, onBuy }: { h: Row; onClose: () => void; onHabit: (h: Row) => void; onBuy: (h: Row) => void }) {
  const { t } = useApp()
  const save = useSaveRec()
  const [f, setF] = useState<any>({ icon: '🌿', ...h })
  const isNew = !h.id
  const set = (patch: any) => setF({ ...f, ...patch })
  const submit = (then?: (x: Row) => void) => { if (!f.title?.trim()) return; const id = f.id || crypto.randomUUID(); const row = { domain: 'health', ...f, id, title: f.title.trim() }; save('herb', row); if (then) then(row as Row); else onClose() }
  return <Modal title={isNew ? '＋ ' + t('herb_new') : '✎ ' + f.title} onClose={onClose}><div className="form">
    <div className="row"><Field label={t('icon')}><input className="icon-in" value={f.icon || ''} onChange={e => set({ icon: e.target.value })} /></Field>
      <Field label={t('herb_name')}><input autoFocus={isNew} value={f.title || ''} onChange={e => set({ title: e.target.value })} placeholder={t('herb_name_ph')} /></Field></div>
    <Field label={t('herb_use')}><input value={f.use || ''} onChange={e => set({ use: e.target.value })} placeholder={t('herb_use_ph')} /></Field>
    <Field label={t('herb_method')}><SmartField multiline value={f.method || ''} onChange={v => set({ method: v })} placeholder={t('herb_method_ph')} /></Field>
    <Field label={t('herb_source')}><input value={f.source || ''} onChange={e => set({ source: e.target.value })} placeholder={t('herb_source_ph')} /></Field>
    <div className="row"><Field label={t('ws_start_date')}><input type="date" value={f.start || ''} onChange={e => set({ start: e.target.value || null })} /></Field>
      <Field label={t('herb_state')}><select value={f.state || 'using'} onChange={e => set({ state: e.target.value })}><option value="using">{t('herb_using')}</option><option value="stopped">{t('herb_stopped')}</option></select></Field></div>
    <Field label={t('herb_worked')}><div className="chips">{[['yes', '👍'], ['unsure', '🤔'], ['no', '👎']].map(([k, ic]) => <button key={k} type="button" className={`chip ${f.worked === k ? 'on' : ''}`} onClick={() => set({ worked: f.worked === k ? null : k })}>{ic} {t('herb_w_' + k)}</button>)}</div></Field>
    <div className="row"><Field label={t('herb_qty')}><input type="number" min={0} className="num" value={f.qty ?? ''} onChange={e => set({ qty: e.target.value === '' ? null : Number(e.target.value) })} /></Field>
      <Field label={t('herb_min')}><input type="number" min={0} className="num" value={f.min_qty ?? ''} onChange={e => set({ min_qty: e.target.value === '' ? null : Number(e.target.value) })} /></Field>
      <Field label={t('herb_price')}><input type="number" min={0} className="num" value={f.price ?? ''} onChange={e => set({ price: e.target.value === '' ? null : Number(e.target.value) })} /></Field></div>
    <Field label={t('notes')}><AutoText rows={2} value={f.notes || ''} onSave={v => set({ notes: v })} /></Field>
    {f.method && <p className="small"><TagText text={f.method} /></p>}
    <div className="row wrap end">
      <Btn onClick={() => submit(onHabit)}>🔁 {t('herb_as_habit')}</Btn>
      <Btn onClick={() => submit(onBuy)}>💳 {t('herb_bought')}</Btn>
      {!isNew && <DeleteRec id={f.id} onDone={onClose} />}
      <Btn onClick={onClose}>{t('cancel')}</Btn><Btn kind="primary" disabled={!f.title?.trim()} onClick={() => submit()}>{isNew ? t('add') : t('save')}</Btn>
    </div>
  </div></Modal>
}
