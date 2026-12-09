// 🏡 Home 2.0 — zones with freshness + a timed "power clean", fair sharing of chores, things of the house
// (warranties, service), hosting planner, and pantry minimums → shopping list.
import { useState } from 'react'
import { addDays, addMonths } from '../lib/dates'
import { choreShare, consumption, freshness, lowStock, powerClean, warrantyLeft } from '../lib/life'
import type { Row } from '../lib/tables'
import { AutoText, Btn, Card, Empty, Field, Modal, fmtDate, keyId, useApp, useRows } from './core'
import { Attachments } from './attachments'
import { useRecs, useSaveRec } from './records'

const ZONE_TEMPLATES: [string, string, number, number][] = [ // key, icon, cadence days, minutes
  ['kitchen', '🍳', 1, 15], ['bathroom', '🚿', 3, 15], ['living', '🛋️', 3, 15], ['bedroom', '🛏️', 7, 20], ['kids_room', '🧸', 3, 15],
  ['entrance', '🚪', 7, 10], ['fridge', '🧊', 14, 20], ['laundry', '🧺', 2, 30], ['windows', '🪟', 30, 40], ['floors', '🧹', 2, 20],
]

export function Zones() {
  const { t, today, lang, toast, store } = useApp()
  const zones = useRecs('zone'), log = useRecs('clean')
  const people = useRows('people')
  const save = useSaveRec()
  const [mins, setMins] = useState<number | null>(null)
  const last = (id: string) => log.filter(l => l.parent_id === id).map(l => l.current_date_ as string).sort().pop()
  const st = zones.map(z => ({ z, last: last(z.id), fresh: freshness(last(z.id), Number(z.cadence || 7), today) })).sort((a, b) => a.fresh - b.fresh)
  const done = (z: Row) => { const id = crypto.randomUUID(); save('clean', { id, domain: 'home', title: z.title, parent_id: z.id, current_date_: today, minutes: Number(z.minutes || 15), person_id: z.person_id || null }); toast('✨ ' + z.title, () => store.remove('items', id)) }
  const pick = mins ? powerClean(st.map(s => ({ id: s.z.id, minutes: Number(s.z.minutes || 15), fresh: s.fresh })), mins) : []
  const share = choreShare(log, today.slice(0, 7) + '-01')
  const total = Object.values(share).reduce((a, b) => a + b, 0)
  return <div className="grid2">
    <Card title={t('hz_title')} icon="🏠">
      {st.length ? <ul className="zones">{st.map(({ z, last: l, fresh }) => <li key={z.id}>
        <span className="zf" style={{ background: `linear-gradient(90deg, var(--sage) ${Math.round(fresh * 100)}%, var(--line) 0)` }} />
        <span className="zn">{z.icon} {z.title}{z.person_id ? <small className="muted"> · {people.find(p => p.id === z.person_id)?.name}</small> : null}<br /><small className="muted">{l ? t('hz_last', { d: fmtDate(l, lang, { day: 'numeric', month: 'short' }) }) : t('hz_never')} · {t('hz_every', { n: z.cadence })}</small></span>
        <Btn kind="ghost" onClick={() => done(z)}>✓</Btn>
      </li>)}</ul> : <Empty>{t('hz_empty')}</Empty>}
      <ZoneAdd zones={zones} />
    </Card>
    <Card title={t('hz_power')} icon="⚡">
      <p className="muted small">{t('hz_power_hint')}</p>
      <div className="chips">{[10, 15, 30, 60].map(m => <button key={m} className={`chip ${mins === m ? 'on' : ''}`} onClick={() => setMins(m)}>{m} {t('min')}</button>)}</div>
      {mins && (pick.length ? <><ul className="simple">{pick.map(p => { const z = zones.find(x => x.id === p.id)!; return <li key={p.id}>{z.icon} {z.title} <small className="muted">{z.minutes} {t('min')}</small></li> })}</ul>
        <Btn kind="primary" onClick={() => { pick.forEach(p => done(zones.find(x => x.id === p.id)!)); setMins(null) }}>✓ {t('hz_power_done')}</Btn></> : <p className="pos">{t('hz_all_fresh')}</p>)}
    </Card>
    {total > 0 && <Card title={t('hz_share')} icon="🤝">
      <ul className="simple">{Object.entries(share).sort((a, b) => b[1] - a[1]).map(([k, v]) => <li key={k}><b>{k === 'me' ? t('me') : people.find(p => p.id === k)?.name}</b> <div className="bal-track"><i style={{ width: `${Math.round((v / total) * 100)}%` }} /></div> <small className="muted">{v} {t('min')}</small></li>)}</ul>
      <p className="muted small">{t('hz_share_hint')}</p>
    </Card>}
  </div>
}

function ZoneAdd({ zones }: { zones: Row[] }) {
  const { t, toast, store } = useApp()
  const people = useRows('people')
  const save = useSaveRec()
  const [edit, setEdit] = useState<any>(null)
  const have = new Set(zones.map(z => z.tpl))
  return <>
    {ZONE_TEMPLATES.some(z => !have.has(z[0])) && <p className="small muted">{t('hz_add_hint')}</p>}
    <div className="chips">{ZONE_TEMPLATES.filter(z => !have.has(z[0])).map(([k, ic, c, m]) => <button key={k} className="chip" onClick={() => { const id = crypto.randomUUID(); save('zone', { id, domain: 'home', tpl: k, icon: ic, title: t('zone_' + k), cadence: c, minutes: m }); toast(t('hz_added', { x: t('zone_' + k) }), () => store.remove('items', id)) }}>{ic} {t('zone_' + k)} ＋</button>)}
      <button className="chip" onClick={() => setEdit({ icon: '✨', title: '', cadence: 7, minutes: 15 })}>✏️ {t('hz_custom')}</button></div>
    {zones.length > 0 && <details><summary className="muted small">{t('hz_edit')}</summary>{zones.map(z => <p key={z.id}><button className="link" onClick={() => setEdit(z)}>{z.icon} {z.title}</button></p>)}</details>}
    {edit && <Modal title={t('hz_zone')} onClose={() => setEdit(null)}><div className="form">
      <div className="row"><Field label={t('icon')}><input className="icon-in" value={edit.icon} onChange={e => setEdit({ ...edit, icon: e.target.value })} /></Field><Field label={t('title')}><input value={edit.title} onChange={e => setEdit({ ...edit, title: e.target.value })} /></Field></div>
      <div className="row"><Field label={t('hz_cadence')}><input type="number" min={1} className="num" value={edit.cadence} onChange={e => setEdit({ ...edit, cadence: Number(e.target.value) })} /></Field><Field label={t('hz_minutes')}><input type="number" min={5} step={5} className="num" value={edit.minutes} onChange={e => setEdit({ ...edit, minutes: Number(e.target.value) })} /></Field></div>
      <Field label={t('hz_assigned')}><select value={edit.person_id || ''} onChange={e => setEdit({ ...edit, person_id: e.target.value || null })}><option value="">{t('me')}</option>{people.map(p => <option key={p.id} value={p.id}>{p.icon} {p.name}</option>)}</select></Field>
      <div className="row end">{edit.id && <DeleteRec id={edit.id} onDone={() => setEdit(null)} />}<Btn kind="primary" onClick={() => { if (edit.title) { save('zone', { domain: 'home', ...edit }); setEdit(null) } }}>{t('save')}</Btn></div>
    </div></Modal>}
  </>
}
export function DeleteRec({ id, onDone }: { id: string; onDone: () => void }) {
  const { t, store } = useApp()
  return <Btn kind="danger" onClick={() => { if (confirm(t('confirm_delete'))) { store.remove('items', id); onDone() } }}>{t('delete')}</Btn>
}

export function Assets() {
  const { t, today, lang } = useApp()
  const assets = useRecs('asset').sort((a, b) => String(a.title).localeCompare(String(b.title)))
  const save = useSaveRec()
  const [edit, setEdit] = useState<any>(null)
  const nextService = (a: Row) => a.service_months ? addMonths(a.last_service || a.bought_on || today, Number(a.service_months)) : null
  const alerts = assets.flatMap(a => {
    const out: string[] = []; const w = warrantyLeft(a, today); const s = nextService(a)
    if (w !== null && w >= 0 && w <= 30) out.push(t('as_warranty_soon', { x: a.title, n: w }))
    if (s && s <= addDays(today, 14)) out.push(t('as_service_due', { x: a.title, d: fmtDate(s, lang, { day: 'numeric', month: 'short' }) }))
    return out
  })
  return <div className="grid2">
    <Card title={t('hm_assets')} icon="🧰" action={<Btn kind="primary" onClick={() => setEdit({ icon: '🔌', title: '' })}>＋</Btn>}>
      {alerts.length > 0 && <div className="warn-box small">{alerts.map((a, i) => <p key={i}>⚠ {a}</p>)}</div>}
      {assets.length ? <ul className="simple">{assets.map(a => { const w = warrantyLeft(a, today); return <li key={a.id} onClick={() => setEdit(a)}>{a.icon} <b>{a.title}</b> <small className="muted">{w === null ? '' : w < 0 ? t('as_warranty_over') : t('as_warranty_left', { n: w })}{nextService(a) ? ' · 🔧 ' + fmtDate(nextService(a)!, lang, { day: 'numeric', month: 'short', year: 'numeric' }) : ''}</small></li> })}</ul> : <Empty>{t('as_empty')}</Empty>}
      <p className="muted small">{t('as_hint')}</p>
    </Card>
    {edit && <Modal title={t('hm_assets')} onClose={() => setEdit(null)}><div className="form">
      <div className="row"><Field label={t('icon')}><input className="icon-in" value={edit.icon} onChange={e => setEdit({ ...edit, icon: e.target.value })} /></Field><Field label={t('title')}><input value={edit.title} onChange={e => setEdit({ ...edit, title: e.target.value })} placeholder={t('as_title_ph')} /></Field></div>
      <div className="row"><Field label={t('as_bought')}><input type="date" value={edit.bought_on || ''} onChange={e => setEdit({ ...edit, bought_on: e.target.value || null })} /></Field><Field label={t('as_warranty_until')}><input type="date" value={edit.warranty_until || ''} onChange={e => setEdit({ ...edit, warranty_until: e.target.value || null })} /></Field></div>
      <div className="row"><Field label={t('as_service_every')}><input type="number" min={0} className="num" value={edit.service_months || ''} onChange={e => setEdit({ ...edit, service_months: Number(e.target.value) || null })} /></Field><Field label={t('as_last_service')}><input type="date" value={edit.last_service || ''} onChange={e => setEdit({ ...edit, last_service: e.target.value || null })} /></Field></div>
      <Field label={t('notes')}><textarea rows={2} value={edit.notes || ''} onChange={e => setEdit({ ...edit, notes: e.target.value })} placeholder={t('as_notes_ph')} /></Field>
      {edit.id && <Attachments ownerTable="items" ownerId={edit.id} />}
      {edit.id && edit.service_months && <Btn onClick={() => { save('asset', { ...edit, last_service: today }); setEdit(null) }}>🔧 {t('as_serviced_today')}</Btn>}
      <div className="row end">{edit.id && <DeleteRec id={edit.id} onDone={() => setEdit(null)} />}<Btn kind="primary" onClick={() => { if (edit.title) { save('asset', { domain: 'home', ...edit }); setEdit(null) } }}>{t('save')}</Btn></div>
    </div></Modal>}
  </div>
}

const HOST_STEPS = ['hs_invite', 'hs_menu', 'hs_shop', 'hs_clean', 'hs_prep', 'hs_table', 'hs_welcome']
export function Hosting() {
  const { t, today, lang, store } = useApp()
  const events = useRecs('hosting').sort((a, b) => String(a.current_date_).localeCompare(String(b.current_date_)))
  const save = useSaveRec()
  const [sel, setSel] = useState<string | null>(null)
  const [nf, setNf] = useState({ title: '', date: addDays(today, 7), guests: 6 })
  const ev = events.find(e => e.id === sel)
  if (ev) {
    const steps: Record<string, boolean> = ev.steps || {}
    const when = (k: string) => addDays(ev.current_date_, ({ hs_invite: -7, hs_menu: -5, hs_shop: -2, hs_clean: -1, hs_prep: -1, hs_table: 0, hs_welcome: 0 } as any)[k])
    return <div>
      <Btn kind="ghost" onClick={() => setSel(null)}>‹ {t('hm_hosting')}</Btn>
      <h3>🎉 {ev.title} <small className="muted">{fmtDate(ev.current_date_, lang, { weekday: 'long', day: 'numeric', month: 'long' })} · {ev.guests} {t('guests')}</small></h3>
      <div className="grid2">
        <Card title={t('host_timeline')} icon="🗓️"><ul className="simple">{HOST_STEPS.map(k => <li key={k}><label className="check"><input type="checkbox" checked={!!steps[k]} onChange={() => save('hosting', { ...ev, steps: { ...steps, [k]: !steps[k] } })} /><b>{fmtDate(when(k), lang, { weekday: 'short', day: 'numeric' })}</b> — {t(k)}</label></li>)}</ul></Card>
        <Card title={t('host_menu')} icon="🍽️"><AutoText rows={5} value={ev.menu || ''} placeholder={t('host_menu_ph')} onSave={v => save('hosting', { ...ev, menu: v })} />
          <Btn onClick={() => { for (const line of String(ev.menu || '').split('\n').map(s => s.trim()).filter(Boolean)) store.save('shopping_items', { id: keyId('shop', 'host', ev.id, line), name: line, checked: false, source: 'host:' + ev.id, deleted_at: null }); alert(t('host_added_shopping')) }}>🛒 {t('host_to_shopping')}</Btn></Card>
        <Card title={t('host_notes')} icon="📝"><AutoText rows={4} value={ev.notes || ''} placeholder={t('host_notes_ph')} onSave={v => save('hosting', { ...ev, notes: v })} /></Card>
      </div>
      <DeleteRec id={ev.id} onDone={() => setSel(null)} />
    </div>
  }
  return <Card title={t('hm_hosting')} icon="🎉">
    <div className="row wrap"><input value={nf.title} onChange={e => setNf({ ...nf, title: e.target.value })} placeholder={t('host_title_ph')} /><input type="date" value={nf.date} onChange={e => setNf({ ...nf, date: e.target.value })} /><input type="number" min={1} className="num" value={nf.guests} onChange={e => setNf({ ...nf, guests: Number(e.target.value) })} />
      <Btn kind="primary" onClick={() => { if (nf.title) { save('hosting', { domain: 'home', title: nf.title, current_date_: nf.date, guests: nf.guests }); setNf({ ...nf, title: '' }) } }}>＋</Btn></div>
    {events.length ? <ul className="simple">{events.map(e => <li key={e.id} onClick={() => setSel(e.id)} className={e.current_date_ < today ? 'muted' : ''}>🎉 <b>{e.title}</b> — {fmtDate(e.current_date_, lang, { weekday: 'short', day: 'numeric', month: 'short' })} · {Object.values(e.steps || {}).filter(Boolean).length}/{HOST_STEPS.length}</li>)}</ul> : <Empty>{t('host_empty')}</Empty>}
    <p className="muted small">{t('host_hint')}</p>
  </Card>
}

/** Pantry minimums → shopping (one tap). */
export function LowStockBar() {
  const { t, store } = useApp()
  const pantry = useRows('pantry_items'), shopping = useRows('shopping_items')
  const lows = lowStock(pantry, shopping)
  if (!lows.length) return null
  return <p className="warn-box small">🫙 {t('low_stock', { n: lows.length })}: {lows.map(l => l.name).join('، ')} <Btn kind="ghost" onClick={() => lows.forEach(l => store.save('shopping_items', { id: keyId('shop', 'low', l.id), name: l.name, unit: l.unit, checked: false, source: 'low', deleted_at: null }))}>🛒 {t('add_to_shopping')}</Btn></p>
}

// ───────────── home info card + meter readings ─────────────
const INFO_FIELDS = ['hi_address', 'hi_emergency', 'hi_wifi', 'hi_electric_ref', 'hi_water_ref', 'hi_gas_ref', 'hi_insurance', 'hi_lease', 'hi_trash', 'hi_notes'] as const
export function HomeInfo() {
  const { t, profile, setProfile } = useApp()
  const info: Record<string, string> = profile.home_info || {}
  const set = (k: string, v: string) => setProfile({ home_info: { ...info, [k]: v } })
  return <Card title={t('hi_title')} icon="🏠">
    {INFO_FIELDS.map(k => <label key={k}>{t(k)}<AutoText rows={k === 'hi_notes' || k === 'hi_emergency' ? 2 : 1} value={info[k] || ''} placeholder={t(k + '_ph')} onSave={v => set(k, v)} /></label>)}
    <p className="muted small">🔒 {t('hi_private')}</p>
  </Card>
}
const METERS = [['electricity', '⚡', 'kWh'], ['water', '💧', 'm³'], ['gas', '🔥', 'm³']] as const
export function Meters() {
  const { t, today, lang } = useApp()
  const save = useSaveRec()
  const all = useRecs('meter')
  const [v, setV] = useState<Record<string, string>>({})
  return <div className="grid2">{METERS.map(([k, ic, unit]) => {
    const rs = all.filter(r => r.meter === k).map(r => ({ id: r.id, date: r.current_date_ as string, value: Number(r.value) })).sort((a, b) => a.date.localeCompare(b.date))
    const cons = consumption(rs)
    const last = cons[cons.length - 1], prev = cons[cons.length - 2]
    return <Card key={k} title={t('mt_' + k)} icon={ic}>
      <div className="row"><input type="number" className="num" value={v[k] || ''} onChange={e => setV({ ...v, [k]: e.target.value })} placeholder={unit} /><Btn onClick={() => { if (v[k]) { save('meter', { domain: 'home', title: k, meter: k, value: Number(v[k]), current_date_: today }); setV({ ...v, [k]: '' }) } }}>＋</Btn></div>
      {last && <p>{t('mt_per_day', { n: last.perDay, u: unit })}{prev ? <small className={last.perDay > prev.perDay ? 'warn' : 'pos'}> {last.perDay > prev.perDay ? '▲' : '▼'} {Math.abs(Math.round(((last.perDay - prev.perDay) / (prev.perDay || 1)) * 100))}%</small> : null}</p>}
      <ul className="simple small">{[...rs].reverse().slice(0, 5).map(r => <li key={r.id}>{fmtDate(r.date, lang, { day: 'numeric', month: 'short', year: 'numeric' })} — {r.value} {unit} <DeleteRec id={r.id} onDone={() => {}} /></li>)}</ul>
      {rs.length < 2 && <p className="muted small">{t('mt_hint')}</p>}
    </Card>
  })}</div>
}
