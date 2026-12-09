import { useMemo, useState } from 'react'
import { completionRate, occurrencesOn, sumStats, trackerStats, type DayStats } from '../lib/agenda'
import { addDays, monthDays, monthKey, range, weekDays } from '../lib/dates'
import { DOMAINS } from '../content/library'
import { TABLE_NAMES, type Row, type TableName } from '../lib/tables'
import { Btn, Card, Chips, Empty, Field, Modal, Ring, fmtDate, useApp, useRows } from './core'
import { ItemForm, OccRow } from './items'
import { TxForm } from './budget'
import { AmountHint, SmartField } from './web'

// ───────────── Agenda (all domains) ─────────────
export function AgendaAll() {
  const { t, lang, nav, today, go } = useApp()
  const items = useRows('items'); const events = useRows('item_events'); const people = useRows('people')
  const [mode, setMode] = useState<'day' | 'week' | 'month' | 'year' | 'list'>('week')
  const [domain, setDomain] = useState('all'); const [person, setPerson] = useState('all'); const [status, setStatus] = useState('all'); const [q, setQ] = useState('')
  const days = mode === 'day' ? [nav.date] : mode === 'week' ? weekDays(nav.date) : mode === 'month' ? monthDays(monthKey(nav.date)) : mode === 'year' ? range(nav.date.slice(0, 4) + '-01-01', nav.date.slice(0, 4) + '-12-31') : range(nav.date, addDays(nav.date, 60))
  const filt = (r: Row) => (domain === 'all' || r.domain === domain) && (person === 'all' || r.person_id === person) && (!q || (r.title || '').includes(q))
  const fi = useMemo(() => items.filter(filt), [items, domain, person, q])
  const rows = useMemo(() => days.flatMap(d => occurrencesOn(d, fi, events, today, d === today).filter(o => status === 'all' || o.status === status).map(o => ({ d, o }))), [days.join(), fi, events, status])
  return <div>
    <div className="filters">
      <Chips options={['day', 'week', 'month', 'year', 'list'] as const} value={mode} onChange={setMode} render={o => t('v_' + o)} />
      <div className="row wrap">
        <select value={domain} onChange={e => setDomain(e.target.value)}><option value="all">{t('all_domains')}</option><option value="general">{t('d_general')}</option>{DOMAINS.map(d => <option key={d.k} value={d.k}>{d.icon} {t('d_' + d.k)}</option>)}</select>
        <select value={person} onChange={e => setPerson(e.target.value)}><option value="all">{t('all_people')}</option>{people.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        <select value={status} onChange={e => setStatus(e.target.value)}><option value="all">{t('all_statuses')}</option>{['open', 'done', 'postponed', 'missed', 'excused', 'rest', 'cancelled'].map(s => <option key={s} value={s}>{t('ev_' + s)}</option>)}</select>
        <input placeholder={t('search')} value={q} onChange={e => setQ(e.target.value)} />
      </div>
    </div>
    {rows.length ? days.map(d => { const r = rows.filter(x => x.d === d); return r.length ? <Card key={d} title={<span className="link" onClick={() => go({ view: 'day', date: d })}>{fmtDate(d, lang)}</span>}>
      <ul className="occs">{r.map(({ o }) => <OccRow key={o.item.id + o.occurrenceDate} o={o} day={d} />)}</ul></Card> : null }) : <Empty>{t('nothing_found')}</Empty>}
    <p className="muted small">{t('agenda_single_source')}</p>
  </div>
}

// ───────────── Tracker ─────────────
export function Tracker() {
  const { t, nav, today, lang } = useApp()
  const items = useRows('items'); const events = useRows('item_events')
  const prayers = useRows('prayer_logs'); const moods = useRows('moods')
  const [period, setPeriod] = useState<'week' | 'month'>('week')
  const [domain, setDomain] = useState('all')
  const [drill, setDrill] = useState<{ label: string; records: Row[] } | null>(null)
  const days = (period === 'week' ? weekDays(nav.date) : monthDays(monthKey(nav.date))).filter(d => d <= today)
  const filter = (i: Row) => domain === 'all' || i.domain === domain || (domain === 'habits' && !!i.recurrence)
  const per = useMemo(() => trackerStats(days, items, events, filter), [items, events, days.join(), domain])
  const tot = sumStats(per)
  const max = Math.max(1, ...days.map(d => per[d].planned))
  const prayerDays = days.map(d => ({ d, done: prayers.filter(p => p.log_date === d && ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].includes(p.prayer_key) && p.status === 'done' && !p.deleted_at).length, excused: prayers.filter(p => p.log_date === d && p.prayer_key !== 'fast' && p.status === 'excused').length }))
  const records = (d: string) => per[d].records
  return <div>
    <div className="row wrap"><Chips options={['week', 'month'] as const} value={period} onChange={setPeriod} render={o => t('v_' + o)} />
      <select value={domain} onChange={e => setDomain(e.target.value)}><option value="all">{t('all_domains')}</option><option value="general">{t('d_general')}</option>{DOMAINS.map(d => <option key={d.k} value={d.k}>{d.icon} {t('d_' + d.k)}</option>)}</select></div>
    <p className="muted small">{t('tracker_period', { from: days[0] || '—', to: days[days.length - 1] || '—' })} · {t('tracker_method')}</p>
    <div className="grid2">
      <Card title={t('tasks_habits')} icon="📊">
        <div className="row around">
          <Ring value={completionRate(tot)} size={80} label={t('completion')} />
          <div className="stat-list">
            {(['planned', 'done', 'postponed', 'missed', 'excused', 'rest', 'cancelled', 'unlogged'] as (keyof DayStats)[]).map(k => <button key={k} className="link" onClick={() => setDrill({ label: t('st_' + k), records: days.flatMap(d => per[d].records.filter(r => r.event === k)) })}>{t('st_' + k)}: <b>{tot[k]}</b></button>)}
          </div>
        </div>
        <p className="muted small">{t('rate_method')}</p>
      </Card>
      <Card title={t('daily_bars')} icon="📶">
        <div className="bars">{days.map(d => { const s = per[d]; return <button key={d} className="bar-col" title={`${d}: ✓${s.done} ⏭${s.postponed} ✗${s.missed} 🌙${s.excused + s.rest}`} onClick={() => setDrill({ label: fmtDate(d, lang), records: records(d) })}>
          <i className="b-done" style={{ height: `${(s.done / max) * 100}%` }} /><i className="b-exc" style={{ height: `${((s.excused + s.rest) / max) * 100}%` }} /><i className="b-post" style={{ height: `${(s.postponed / max) * 100}%` }} />
          <small>{Number(d.slice(8))}</small></button> })}</div>
        <p className="muted small">{t('bars_legend')}</p>
      </Card>
      <Card title={t('prayers')} icon="🕌">
        <div className="bars">{prayerDays.map(p => <div key={p.d} className="bar-col" title={`${p.d}: ${p.done}/5`}><i className="b-done" style={{ height: `${(p.done / 5) * 100}%` }} /><small>{Number(p.d.slice(8))}</small></div>)}</div>
        <p className="muted small">{t('prayers_metric')}</p>
      </Card>
      <Card title={t('fasting')} icon="🌙">
        {(() => { const f = prayers.filter(p => p.prayer_key === 'fast' && !p.deleted_at && days.includes(p.log_date)); return <div className="row around">
          <div className="stat"><b>{f.filter(x => x.status === 'done').length}</b><small>{t('fs_done')}</small></div>
          <div className="stat"><b>{f.filter(x => x.status === 'excused').length}</b><small>{t('fs_excused')}</small></div>
          <div className="stat"><b>{f.filter(x => x.status === 'missed').length}</b><small>{t('fs_missed')}</small></div></div> })()}
        <p className="muted small">{t('fast_metric')}</p>
      </Card>
      <Card title={t('feelings_energy_trend')} icon="🌸">
        <div className="bars">{days.map(d => { const m = moods.find(x => x.log_date === d); return <div key={d} className="bar-col" title={m ? `⚡${m.energy}` : t('unlogged')}><i className="b-energy" style={{ height: `${((m?.energy || 0) / 5) * 100}%` }} /><small>{Number(d.slice(8))}</small></div> })}</div>
        <p className="muted small">{t('mood_metric')}</p>
      </Card>
    </div>
    {drill && <Modal title={drill.label} onClose={() => setDrill(null)}>
      {drill.records.length ? <ul className="simple">{drill.records.map(r => { const it = items.find(i => i.id === r.item_id); return <li key={r.id}><b>{r.at_date}</b> {t('ev_' + r.event)} — {it?.title}{r.to_date ? ` → ${r.to_date}` : ''}{r.reason ? ` (${t('hr_' + r.reason)})` : ''}</li> })}</ul> : <Empty>{t('no_records')}</Empty>}
    </Modal>}
  </div>
}

// ───────────── Quick capture & inbox ─────────────
const CAPTURE_KINDS = ['idea', 'task', 'appointment', 'expense', 'feeling', 'dua', 'note'] as const
export function CaptureButton() {
  const { t, store, nav, toast } = useApp()
  const [open, setOpen] = useState(false)
  const [kind, setKind] = useState<typeof CAPTURE_KINDS[number]>('note')
  const [body, setBody] = useState('')
  const [form, setForm] = useState<any>(null)
  const [tx, setTx] = useState(false)
  const [amt, setAmt] = useState<{ value: number; currency: string } | null>(null)
  const save = async () => {
    if (kind === 'task' || kind === 'appointment') { setForm({ kind, title: body, current_date_: nav.date }); setOpen(false); return }
    if (kind === 'expense') { setTx(true); setOpen(false); return }
    if (kind === 'dua') await store.save('dhikr_items', { category: 'dua', text_ar: body })
    else await store.save('captures', { kind, body, captured_on: nav.date })
    toast(t('captured')); setBody(''); setOpen(false)
  }
  return <>
    <button className="fab" onClick={() => setOpen(true)} aria-label={t('quick_capture')}>＋</button>
    {open && <Modal title={t('quick_capture')} onClose={() => setOpen(false)}>
      <div className="form">
        <Chips options={CAPTURE_KINDS} value={kind} onChange={setKind} render={o => t('ck_' + o)} />
        <SmartField multiline rows={3} autoFocus value={body} onChange={setBody} placeholder={t('capture_placeholder')} />
        <AmountHint text={body} onUse={a => { setAmt(a); setTx(true); setOpen(false) }} />
        <p className="muted small">{t('capture_hint')}</p>
        <div className="row end"><Btn kind="primary" onClick={save}>{t('save')}</Btn></div>
      </div>
    </Modal>}
    {form && <ItemForm initial={form} onClose={() => setForm(null)} />}
    {tx && <TxForm onClose={() => { setTx(false); setAmt(null); setBody('') }} initial={{ note: body, ...(amt ? { amount: amt.value, currency: amt.currency } : {}) }} />}
  </>
}
export function Inbox() {
  const { t, store, lang, nav } = useApp()
  const caps = useRows('captures', c => !c.processed_to).sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''))
  const [form, setForm] = useState<{ cap: Row; init: any } | null>(null)
  const moveToJournal = async (c: Row) => { const e = await store.save('journal_entries', { kind: 'journal', body: c.body, entry_at: new Date().toISOString() }); await store.save('captures', { id: c.id, processed_to: 'journal_entries:' + e.id }) }
  return <Card title={t('inbox')} icon="📥">
    {caps.length ? <ul className="simple">{caps.map(c => <li key={c.id}>
      <span>{t('ck_' + c.kind)} · {c.body}</span> <small className="muted">{c.captured_on && fmtDate(c.captured_on, lang, { day: 'numeric', month: 'short' })}</small>
      <div className="row wrap">
        <Btn kind="ghost" onClick={() => setForm({ cap: c, init: { kind: 'task', title: c.body, current_date_: c.captured_on || nav.date, notes: c.body } })}>→ {t('kind_task')}</Btn>
        <Btn kind="ghost" onClick={() => moveToJournal(c)}>→ {t('h_journal')}</Btn>
        <Btn kind="ghost" onClick={() => store.remove('captures', c.id)}>✕</Btn>
      </div></li>)}</ul> : <Empty>{t('inbox_empty')}</Empty>}
    {form && <ItemForm initial={form.init} onSaved={r => store.save('captures', { id: form.cap.id, processed_to: 'items:' + r.id })} onClose={() => setForm(null)} />}
  </Card>
}

// ───────────── Trash ─────────────
export function Trash() {
  const { t, store } = useApp()
  useRows('items')
  const deleted = TABLE_NAMES.flatMap(tb => store.all(tb, true).filter(r => r.deleted_at).map(r => ({ tb, r })))
  return <Card title={t('trash')} icon="🗑️">
    {deleted.length ? <ul className="simple">{deleted.slice(0, 200).map(({ tb, r }) => <li key={tb + r.id}>
      <span>{r.title || r.name || r.body || r.text_ar || tb}</span> <small className="muted">{t('tbl_' + tb)} · {r.deleted_at?.slice(0, 10)}</small>
      <Btn kind="ghost" onClick={() => store.restore(tb as TableName, r.id)}>↺ {t('restore')}</Btn></li>)}</ul> : <Empty>{t('trash_empty')}</Empty>}
  </Card>
}

export function ConflictsPanel() {
  const { t, store } = useApp()
  useRows('items')
  if (!store.conflicts.length) return null
  return <Card title={t('conflicts')} icon="⚠️" className="warn-card">
    <p className="small">{t('conflicts_explain')}</p>
    {store.conflicts.map(c => <div key={c.cid} className="conflict">
      <b>{t('tbl_' + c.table)}</b>: {c.local.title || c.local.name || c.local.body || c.id}
      <div className="grid2 small"><div><b>{t('my_version')}</b><pre>{summ(c.local)}</pre></div><div><b>{t('server_version')}</b><pre>{c.server ? summ(c.server) : '—'}</pre></div></div>
      <div className="row"><Btn onClick={() => store.resolveConflict(c.cid, 'mine')}>{t('keep_mine')}</Btn><Btn onClick={() => store.resolveConflict(c.cid, 'server')}>{t('keep_server')}</Btn></div>
    </div>)}
  </Card>
}
function summ(r: Row) { const { id, user_id, version, updated_at, created_at, last_mutation, ...rest } = r; return JSON.stringify(rest, null, 1).slice(0, 400) }
export { Field }
