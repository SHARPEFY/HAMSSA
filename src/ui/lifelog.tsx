// «سجلّ حياتي» + «التوقّف والعودة»: a calendar of everything she did, with the days she stopped shaded.
import { useMemo, useState } from 'react'
import { addDays, monthDays, monthKey, addMonths, weekday } from '../lib/dates'
import { activityByDay, clock, detectPauses, inPause, isoAt, logEntries, type LogData, type LogEntry } from '../lib/lifelog'
import { worldOf, WORLDS } from '../lib/links'
import { Btn, Card, Empty, Field, Modal, fmtDate, useApp, useRows } from './core'

export function useLogData(): LogData {
  const items = useRows('items'), events = useRows('item_events'), prayers = useRows('prayer_logs'), quran = useRows('quran_progress'), plans = useRows('quran_plans')
  const tx = useRows('transactions'), moods = useRows('moods'), journal = useRows('journal_entries'), health = useRows('health_logs'), captures = useRows('captures')
  return useMemo(() => ({ items, events, prayers, quran, plans, tx, moods, journal, health, captures }), [items, events, prayers, quran, plans, tx, moods, journal, health, captures])
}

export function usePauses(days: string[]) {
  const { profile, today } = useApp()
  const data = useLogData()
  return useMemo(() => {
    const act = activityByDay(days, data)
    const lowMood = new Set(data.moods.filter(m => !m.deleted_at && Number(m.energy) > 0 && Number(m.energy) <= 1).map(m => m.log_date as string))
    return { act, pauses: detectPauses(days, act, lowMood, profile.pauses || [], today) }
  }, [days.join(), data, profile.pauses, today])
}

export function LifeLog() {
  const { t, lang, nav, go, today, profile, setProfile } = useApp()
  const [mk, setMk] = useState(monthKey(nav.date))
  const day = nav.date
  const days = monthDays(mk)
  const window90 = useMemo(() => Array.from({ length: 90 }, (_, i) => addDays(today, i - 89)), [today])
  const { act, pauses } = usePauses([...new Set([...window90, ...days])].sort())
  const data = useLogData()
  const entries = logEntries(day, data)
  const [edit, setEdit] = useState<LogEntry | null>(null)
  const [pauseNote, setPauseNote] = useState<string | null>(null)
  const max = Math.max(4, ...days.map(d => act[d] || 0))
  const ongoing = (profile.pauses || []).find((p: any) => !p.to)
  const lead = (weekday(days[0]) + 1) % 7   // grid starts on Saturday
  return <div className="lifelog">
    <Card title={t('lt2_log')} icon="📜">
      <div className="row between"><Btn kind="ghost" onClick={() => setMk(addMonths(mk, -1))}>‹</Btn><b>{fmtDate(mk + '-01', lang, { month: 'long', year: 'numeric' })}</b><Btn kind="ghost" onClick={() => setMk(addMonths(mk, 1))}>›</Btn></div>
      <div className="log-cal">
        {[6, 0, 1, 2, 3, 4, 5].map(w => <small key={w} className="muted">{(lang === 'ar' ? 'حنثرخجس' : 'DLMMJVS')[w]}</small>)}
        {Array.from({ length: lead }, (_, i) => <span key={'b' + i} />)}
        {days.map(d => { const n = act[d] || 0; return <button key={d} className={`lc-day ${d === day ? 'sel' : ''} ${d === today ? 'today' : ''} ${inPause(d, pauses) ? 'pause' : ''} ${d > today ? 'future' : ''}`} onClick={() => go({ date: d }, true)}>
          <span>{Number(d.slice(8))}</span><i style={{ opacity: d > today ? 0 : 0.15 + 0.85 * Math.min(1, n / max) }} /></button> })}
      </div>
      <p className="muted small">{t('lg_legend')}</p>
    </Card>
    <Card title={fmtDate(day, lang, { weekday: 'long', day: 'numeric', month: 'long' })} icon="🗓️">
      {entries.length ? <ul className="log-list">{entries.map(e => { const w = WORLDS.find(x => x.k === worldOf(e.domain)); return <li key={e.table + e.id}>
        <span className="lg-time">{clock(e.at, profile.timezone || 'Europe/Paris') || '—'}</span>
        <span className="lg-ic">{e.icon}</span>
        <span className="lg-tx">{t(e.key, { ...e.vars, p: e.vars?.p ? t((e.key === 'lg_sunnah' ? 'sn_' : 'pr_') + e.vars.p) : '' } as any)}</span>
        {w && <small className="lg-w" title={t('wl_' + w.k)}>{w.icon}</small>}
        <button className="link" onClick={() => setEdit(e)} aria-label={t('edit')}>✎</button>
      </li> })}</ul> : <Empty>{day > today ? t('lg_future') : t('lg_empty')}</Empty>}
      <p className="muted small">{t('lg_hint')}</p>
    </Card>
    <Card title={t('ps_title')} icon="🌫️" className="pause-card">
      <p className="small">{t('ps_intro')}</p>
      {pauses.length ? <ul className="simple small">{[...pauses].reverse().slice(0, 6).map((p, i) => <li key={i}>{p.manual ? '✋' : '🌫️'} {fmtDate(p.from, lang, { day: 'numeric', month: 'short' })} → {p.ongoing ? t('ps_now') : fmtDate(p.to, lang, { day: 'numeric', month: 'short' })}{p.days ? ` · ${t('ps_days', { n: p.days })}` : ''}{p.note ? ` · «${p.note}»` : ''}</li>)}</ul> : <p className="muted small">{t('ps_none')}</p>}
      <div className="row wrap">{ongoing
        ? <><Btn kind="primary" onClick={() => setProfile({ pauses: (profile.pauses || []).map((p: any) => p === ongoing ? { ...p, to: today } : p), minimal_mode: false })}>🌱 {t('ps_back')}</Btn>
          <Btn onClick={() => setProfile({ minimal_mode: !profile.minimal_mode })}>{profile.minimal_mode ? '☀️ ' + t('ps_full_day') : '🕯️ ' + t('ps_minimal')}</Btn></>
        : <Btn onClick={() => setPauseNote('')}>✋ {t('ps_start')}</Btn>}</div>
      <p className="muted small">{t('ps_hint')}</p>
    </Card>
    {edit && <EditMoment e={edit} day={day} onClose={() => setEdit(null)} />}
    {pauseNote !== null && <Modal title={'✋ ' + t('ps_start')} onClose={() => setPauseNote(null)}><div className="form">
      <Field label={t('ps_note')}><textarea rows={3} value={pauseNote} onChange={e => setPauseNote(e.target.value)} placeholder={t('ps_note_ph')} /></Field>
      <p className="muted small">{t('ps_start_hint')}</p>
      <div className="row end"><Btn onClick={() => setPauseNote(null)}>{t('cancel')}</Btn><Btn kind="primary" onClick={() => { setProfile({ pauses: [...(profile.pauses || []), { from: today, to: null, note: pauseNote.trim() || undefined }], minimal_mode: true }); setPauseNote(null) }}>{t('save')}</Btn></div>
    </div></Modal>}
  </div>
}

function EditMoment({ e, day, onClose }: { e: LogEntry; day: string; onClose: () => void }) {
  const { t, store, profile, toast } = useApp()
  const tz = profile.timezone || 'Europe/Paris'
  const [v, setV] = useState(clock(e.at, tz) || '12:00')
  const [d, setD] = useState(day)
  return <Modal title={'✎ ' + t('lg_edit_time')} onClose={onClose}><div className="form">
    <div className="row"><Field label={t('date')}><input type="date" value={d} onChange={x => setD(x.target.value)} /></Field><Field label={t('lg_time')}><input type="time" value={v} onChange={x => setV(x.target.value)} /></Field></div>
    <div className="row end">
      <Btn onClick={() => { store.remove(e.table as any, e.id); toast(t('deleted')); onClose() }}>🗑️ {t('delete')}</Btn>
      <Btn onClick={onClose}>{t('cancel')}</Btn>
      <Btn kind="primary" onClick={() => { const patch: Record<string, any> = { id: e.id, [e.field]: isoAt(d, v, tz) }
        if (d !== day) { if (e.table === 'item_events') patch.at_date = d; else if (e.table === 'prayer_logs' || e.table === 'quran_progress' || e.table === 'moods' || e.table === 'health_logs') patch.log_date = d; else if (e.table === 'transactions') patch.tx_date = d }
        store.save(e.table as any, patch); toast(t('saved')); onClose() }}>{t('save')}</Btn>
    </div>
  </div></Modal>
}
