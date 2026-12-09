// 🌸 Women's health: cycle & ovulation · trying to conceive · pregnancy · after birth (nifas, breastfeeding).
// All estimates come from her own records, computed on the device; they are not contraception nor a diagnosis.
import { useEffect, useMemo, useState } from 'react'
import { addDays, diffDays, monthDays, weekday } from '../lib/dates'
import { hijriLabel, toHijri } from '../lib/hijri'
import { NIFAS_MAX, PREG_CHECKS, bbtShift, contractionStats, cycleStats, dueFromLmp, gestation, lmpFromDue, nextSide, phaseOf, postpartum, predict, type Phase } from '../lib/repro'
import type { Row } from '../lib/tables'
import { AutoText, Btn, Card, Chips, Field, Modal, fmtDate, keyId, useApp, useRows } from './core'
import { AppointmentForm } from './care'
import { useRecs, useSaveRec } from './records'

const MODES = ['cycle', 'ttc', 'pregnant', 'postpartum'] as const
type Mode = typeof MODES[number]
const SYMPTOMS = ['cramps', 'headache', 'bloating', 'back', 'breasts', 'acne', 'fatigue', 'cravings', 'nausea', 'insomnia', 'irritable', 'sad'] as const
const MUCUS = ['dry', 'sticky', 'creamy', 'watery', 'eggwhite'] as const

export function useRepro() {
  const { profile, setProfile } = useApp()
  const r: Record<string, any> = profile.repro || {}
  return { mode: (profile.repro_mode || 'cycle') as Mode, r, setMode: (m: Mode) => setProfile({ repro_mode: m }), setR: (patch: Record<string, any>) => setProfile({ repro: { ...r, ...patch } }) }
}

export function WomensHealth() {
  const { t } = useApp()
  const { mode, setMode } = useRepro()
  return <div>
    <div className="repro-modes">{MODES.map(m => <button key={m} className={m === mode ? 'on' : ''} onClick={() => setMode(m)}><span>{({ cycle: '🌙', ttc: '🌱', pregnant: '🤰', postpartum: '👶' })[m]}</span><small>{t('rm2_' + m)}</small></button>)}</div>
    {(mode === 'cycle' || mode === 'ttc') && <CycleSpace ttc={mode === 'ttc'} />}
    {mode === 'pregnant' && <Pregnancy />}
    {mode === 'postpartum' && <Postpartum />}
    <p className="muted small center">🔒 {t('wh_private')}</p>
  </div>
}

// ───────────── cycle & trying to conceive ─────────────
function useCycleData() {
  const { profile } = useApp()
  const cycle = useRows('cycle_days')
  const stats = useMemo(() => cycleStats(cycle, Number(profile.repro?.cycle_len || 0) || undefined), [cycle, profile.repro?.cycle_len])
  const logged = useMemo(() => new Set(cycle.filter(c => !c.deleted_at && c.flow === 'period').map(c => c.log_date as string)), [cycle])
  return { cycle, stats, logged }
}

function CycleSpace({ ttc }: { ttc: boolean }) {
  const { t, nav, today, lang, profile, setProfile } = useApp()
  const { cycle, stats, logged } = useCycleData()
  const { r, setR, setMode } = useRepro()
  const ph = phaseOf(today, stats, logged)
  const preds = predict(stats, 3)
  const cur = preds[0], next = preds[1]
  const late = stats.avg && cur ? diffDays(addDays(cur.start, stats.avg), today) : null
  const shift = cur ? bbtShift(cycle, cur.start) : null
  const showFertile = ttc || r.show_fertile !== false
  return <div className="grid2">
    <Card className={`repro-today ph-${ph.phase}`} title={ph.day ? t('wh_day_n', { n: ph.day }) : t('wh_today')} icon="🌸">
      <p className="rm-big">{t('ph_' + ph.phase)}</p>
      {ph.nextPeriod && <p>{t('wh_next_period')}: <b>{fmtDate(ph.nextPeriod, lang, { weekday: 'long', day: 'numeric', month: 'long' })}</b> <small className="muted">({t('in_days', { n: Math.max(0, diffDays(today, ph.nextPeriod)) })})</small></p>}
      {showFertile && next && cur && <p>🌿 {t('wh_fertile')}: {fmtDate(today <= cur.fertileTo ? cur.fertileFrom : next.fertileFrom, lang, { day: 'numeric', month: 'short' })} – {fmtDate(today <= cur.fertileTo ? cur.fertileTo : next.fertileTo, lang, { day: 'numeric', month: 'short' })} · 🥚 {fmtDate(today <= cur.fertileTo ? cur.ovulation : next.ovulation, lang, { day: 'numeric', month: 'short' })}</p>}
      {shift && <p className="small pos">🌡️ {t('wh_bbt_confirmed', { d: fmtDate(shift, lang, { day: 'numeric', month: 'short' }) })}</p>}
      {late !== null && late > 0 && <div className="info-box small">⏳ {t('wh_late', { n: late })}{ttc ? <> <Btn kind="ghost" onClick={() => { setR({ lmp: cur!.start, due: dueFromLmp(cur!.start), preg_start: today }); setMode('pregnant') }}>🤰 {t('wh_test_positive')}</Btn></> : null}</div>}
      {!stats.avg && <p className="muted small">{t('wh_need_data')}</p>}
      <p className="muted small">{t('wh_estimate_note')}</p>
    </Card>
    <DayLog date={nav.date} ttc={ttc} />
    <CycleCalendar stats={stats} logged={logged} showFertile={showFertile} />
    <Card title={t('wh_stats')} icon="📊">
      <p>{stats.avg ? t('avg_cycle', { n: stats.avg }) : t('need_two_cycles')} · {t('wh_period_len', { n: stats.periodLen })}</p>
      {stats.lengths.length > 0 && <div className="cyc-bars">{stats.lengths.map((l, i) => <div key={i}><i style={{ height: `${Math.min(100, (l / 45) * 100)}%` }} className={l < 21 || l > 35 ? 'off' : ''} /><small>{l}</small></div>)}</div>}
      {stats.irregular && <p className="warn-box small">{t('wh_irregular')}</p>}
      {stats.count < 2 && <Field label={t('wh_usual_len')}><input type="number" min={20} max={45} className="num" value={r.cycle_len || ''} placeholder="28" onChange={e => setR({ cycle_len: Number(e.target.value) || null })} /></Field>}
      {!ttc && <label className="check small"><input type="checkbox" checked={r.show_fertile !== false} onChange={e => setR({ show_fertile: e.target.checked })} />{t('wh_show_fertile')}</label>}
      <label className="check small"><input type="checkbox" checked={profile.cycle_worship_link === true} onChange={e => setProfile({ cycle_worship_link: e.target.checked })} />{t('link_cycle_worship')}</label>
      <label className="check small"><input type="checkbox" checked={profile.notify_period === true} onChange={e => setProfile({ notify_period: e.target.checked })} />{t('wh_notify_period')}</label>
    </Card>
    {ttc && <TtcCard stats={stats} cycle={cycle} />}
    <RedFlags kind="cycle" />
  </div>
}

function DayLog({ date, ttc }: { date: string; ttc: boolean }) {
  const { t, store, lang } = useApp()
  const id = keyId('cycle', date)
  const cur = useRows('cycle_days', r => r.id === id, [id])[0]
  const save = (patch: Record<string, any>) => store.save('cycle_days', { log_date: date, flow: 'none', symptoms: [], ...(cur || {}), ...patch, id })
  const sym: string[] = cur?.symptoms || []
  const [bbt, setBbt] = useState('')
  useEffect(() => setBbt(cur?.bbt ? String(cur.bbt) : ''), [cur?.bbt, date])
  return <Card title={`${t('wh_log')} — ${fmtDate(date, lang, { weekday: 'short', day: 'numeric', month: 'short' })}`} icon="📝">
    <Chips options={['period', 'spotting', 'none'] as const} value={cur?.flow || 'none'} onChange={v => save({ flow: v })} render={o => t('flow_' + o)} />
    {cur?.flow === 'period' && <Chips options={['light', 'medium', 'heavy'] as const} value={cur?.intensity || 'medium'} onChange={v => save({ intensity: v })} render={o => t('fi_' + o)} />}
    <p className="small muted">{t('wh_pain')}</p>
    <div className="chips">{[0, 1, 2, 3].map(v => <button key={v} className={`chip ${Number(cur?.pain || 0) === v ? 'on' : ''}`} onClick={() => save({ pain: v })}>{['😌', '🙂', '😣', '😖'][v]} {t('pain_' + v)}</button>)}</div>
    <p className="small muted">{t('wh_symptoms')}</p>
    <div className="chips">{SYMPTOMS.map(s => <button key={s} className={`chip ${sym.includes(s) ? 'on' : ''}`} onClick={() => save({ symptoms: sym.includes(s) ? sym.filter(x => x !== s) : [...sym, s] })}>{t('sy_' + s)}</button>)}</div>
    <details open={ttc}><summary className="small">{t('wh_fertility_signs')}</summary>
      <p className="small muted">{t('wh_mucus')}</p>
      <div className="chips">{MUCUS.map(m => <button key={m} className={`chip ${cur?.mucus === m ? 'on' : ''}`} onClick={() => save({ mucus: cur?.mucus === m ? null : m })}>{t('mu_' + m)}</button>)}</div>
      <div className="row wrap">
        <Field label={t('wh_bbt')}><input type="number" step={0.01} min={35} max={38.5} className="num" value={bbt} placeholder="36.45" onChange={e => setBbt(e.target.value)} onBlur={() => save({ bbt: bbt ? Number(bbt) : null })} /></Field>
        <Field label={t('wh_lh')}><select value={cur?.lh || ''} onChange={e => save({ lh: e.target.value || null })}><option value="">—</option><option value="neg">{t('lh_neg')}</option><option value="pos">{t('lh_pos')}</option></select></Field>
        <label className="check"><input type="checkbox" checked={!!cur?.intimacy} onChange={e => save({ intimacy: e.target.checked })} />💞 {t('wh_intimacy')}</label>
      </div>
    </details>
    <label className="small">{t('notes')}<AutoText rows={1} value={cur?.note || ''} onSave={v => save({ note: v })} /></label>
  </Card>
}

function CycleCalendar({ stats, logged, showFertile }: { stats: ReturnType<typeof cycleStats>; logged: Set<string>; showFertile: boolean }) {
  const { t, today, lang, go } = useApp()
  const [mk, setMk] = useState(today.slice(0, 7))
  const cycle = useRows('cycle_days')
  const marks = useMemo(() => new Map(cycle.filter(c => !c.deleted_at).map(c => [c.log_date, c])), [cycle])
  const days = monthDays(mk), lead = (weekday(days[0]) - 6 + 7) % 7
  const shift = (n: number) => { const [y, m] = mk.split('-').map(Number); setMk(new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7)) }
  const cls = (d: string): string => { const p: Phase = phaseOf(d, stats, logged).phase; if (!showFertile && (p === 'fertile' || p === 'ovulation')) return ''; return p === 'period' ? 'pp' : p === 'predicted_period' ? 'ppr' : p === 'ovulation' ? 'ov' : p === 'fertile' ? 'fe' : '' }
  return <Card title={t('wh_calendar')} icon="🗓️">
    <div className="period-nav"><Btn kind="ghost" onClick={() => shift(-1)}>‹</Btn><h4>{fmtDate(mk + '-01', lang, { month: 'long', year: 'numeric' })}</h4><Btn kind="ghost" onClick={() => shift(1)}>›</Btn></div>
    <div className="cal-grid ccal">
      {['6', '0', '1', '2', '3', '4', '5'].map(w => <div key={w} className="cal-wd">{t('wd_' + w)}</div>)}
      {Array.from({ length: lead }).map((_, i) => <div key={'b' + i} />)}
      {days.map(d => { const m = marks.get(d); return <button key={d} className={`cc ${cls(d)} ${d === today ? 'today' : ''}`} onClick={() => go({ date: d })}>
        {Number(d.slice(8))}{m?.flow === 'spotting' && <i className="dot sp" />}{m?.intimacy && <i className="dot it" />}{m?.lh === 'pos' && <i className="dot lh" />}</button> })}
    </div>
    <p className="legend small"><i className="lg pp" /> {t('ph_period')} <i className="lg ppr" /> {t('ph_predicted_period')}{showFertile && <> <i className="lg fe" /> {t('ph_fertile')} <i className="lg ov" /> {t('ph_ovulation')}</>}</p>
    <p className="muted small">{t('wh_tap_day')}</p>
  </Card>
}

function TtcCard({ stats, cycle }: { stats: ReturnType<typeof cycleStats>; cycle: Row[] }) {
  const { t, today } = useApp()
  const { r, setR } = useRepro()
  const cur = predict(stats, 1)[0]
  const temps = cur ? cycle.filter(c => !c.deleted_at && c.bbt && c.log_date >= cur.start).sort((a, b) => a.log_date.localeCompare(b.log_date)) : []
  const pts = useMemo(() => {
    if (temps.length < 2) return null
    const v = temps.map(x => Number(x.bbt)), lo = Math.min(...v) - 0.1, hi = Math.max(...v) + 0.1
    return temps.map((x, i) => `${(i / (temps.length - 1)) * 280 + 10},${90 - ((Number(x.bbt) - lo) / (hi - lo)) * 80}`).join(' ')
  }, [temps.length])
  const since = r.ttc_since || today
  return <Card title={t('wh_ttc')} icon="🌱">
    <p className="small">{t('wh_ttc_since')} <input type="date" value={r.ttc_since || ''} onChange={e => setR({ ttc_since: e.target.value })} /> {r.ttc_since ? `(${Math.max(0, Math.round(diffDays(since, today) / 30))} ${t('months')})` : ''}</p>
    {pts && <><svg viewBox="0 0 300 100" className="growth-chart"><polyline points={pts} fill="none" stroke="#c0546a" strokeWidth="2.5" /></svg><p className="muted small">{t('wh_bbt_chart')}</p></>}
    <ul className="simple small">
      <li>🌿 {t('ttc_tip_window')}</li><li>🌡️ {t('ttc_tip_bbt')}</li><li>💊 {t('ttc_tip_folic')}</li>
      <li>🩺 {t('ttc_tip_doctor')}</li>
    </ul>
  </Card>
}

function RedFlags({ kind }: { kind: 'cycle' | 'pregnant' | 'postpartum' }) {
  const { t } = useApp()
  const list = { cycle: ['rf_heavy', 'rf_long', 'rf_pain', 'rf_between', 'rf_irregular'], pregnant: ['rfp_bleeding', 'rfp_headache', 'rfp_fluid', 'rfp_movements', 'rfp_fever', 'rfp_pain'], postpartum: ['rfpp_bleeding', 'rfpp_fever', 'rfpp_leg', 'rfpp_breath', 'rfpp_mood'] }[kind]
  return <Card title={t('rf_title')} icon="⚠️" className="redflags"><ul className="simple small">{list.map(k => <li key={k}>{t(k)}</li>)}</ul><p className="small"><b>{t(kind === 'cycle' ? 'rf_action' : 'rf_action_urgent')}</b></p></Card>
}

// ───────────── pregnancy ─────────────
const BAG = ['bag_docs', 'bag_clothes', 'bag_nightwear', 'bag_hygiene', 'bag_pads', 'bag_baby_clothes', 'bag_diapers', 'bag_blanket', 'bag_charger', 'bag_snacks']
function Pregnancy() {
  const { t, today, lang, profile, store } = useApp()
  const { r, setR, setMode } = useRepro()
  const [appt, setAppt] = useState<any>(null), [born, setBorn] = useState(false), [ended, setEnded] = useState(false), [editDates, setEditDates] = useState(false)
  const save = useSaveRec()
  const weights = useRecs('preg_weight').sort((a, b) => String(a.current_date_).localeCompare(String(b.current_date_)))
  const [w, setW] = useState('')
  if (!r.lmp || editDates) return <PregSetup initial={r} onSave={(lmp, due) => { setR({ lmp, due }); setEditDates(false) }} onCancel={r.lmp ? () => setEditDates(false) : undefined} />
  const g = gestation(r.lmp, today)
  const due = r.due || dueFromLmp(r.lmp)
  const bag: Record<string, boolean> = r.bag || {}
  const checks = PREG_CHECKS.filter(c => c.to >= g.weeks).slice(0, 3)
  return <div className="grid2">
    <Card className="preg-hero" title={t('pg_week', { w: g.weeks, d: g.rem })} icon="🤰">
      <p className="rm-big">{t('pg_trimester_' + g.trimester)}</p>
      <div className="fc-bar"><i style={{ width: `${Math.round(g.progress * 100)}%` }} /></div>
      <p>{t('pg_due_on')}: <b>{fmtDate(due, lang, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</b><br /><small className="muted">{hijriLabel(toHijri(due, Number(profile.hijri_offset || 0)), lang)} · {g.daysLeft > 0 ? t('in_days', { n: g.daysLeft }) : t('pg_term')}</small></p>
      <p className="muted small">{t('pg_due_note')} <button className="link" onClick={() => setEditDates(true)}>✎ {t('pg_edit_dates')}</button></p>
      <div className="row wrap"><Btn kind="primary" onClick={() => setBorn(true)}>👶 {t('pg_born')}</Btn><Btn kind="ghost" onClick={() => setEnded(true)}>{t('pg_ended')}</Btn></div>
    </Card>
    <Card title={t('pg_checks')} icon="🩺">
      <ul className="simple">{checks.map(c => <li key={c.k}><b>{t('pg_weeks_range', { a: c.from, b: c.to })}</b> — {t(c.k)} <Btn kind="ghost" onClick={() => setAppt({ title: t(c.k), current_date_: addDays(r.lmp, Math.max(g.days + 1, c.from * 7)), reason: t(c.k) })}>📅</Btn></li>)}</ul>
      <p className="muted small">{t('pg_checks_note')}</p>
    </Card>
    {g.weeks >= 24 && <KickCounter />}
    {g.weeks >= 34 && <ContractionTimer />}
    <Card title={t('pg_weight')} icon="⚖️">
      <div className="row"><input type="number" step={0.1} className="num" value={w} onChange={e => setW(e.target.value)} placeholder="kg" /><Btn onClick={() => { if (w) { save('preg_weight', { domain: 'health', title: 'weight', current_date_: today, value: Number(w) }); setW('') } }}>＋</Btn></div>
      <ul className="simple small">{[...weights].reverse().slice(0, 6).map(x => <li key={x.id}>{fmtDate(x.current_date_, lang, { day: 'numeric', month: 'short' })} — {x.value} kg{weights[0] ? ` (${(Number(x.value) - Number(weights[0].value) >= 0 ? '+' : '')}${Math.round((Number(x.value) - Number(weights[0].value)) * 10) / 10})` : ''}</li>)}</ul>
      <p className="muted small">{t('pg_weight_note')}</p>
    </Card>
    <Card title={t('pg_bag')} icon="👜">
      <ul className="simple">{BAG.map(k => <li key={k}><label className="check"><input type="checkbox" checked={!!bag[k]} onChange={() => setR({ bag: { ...bag, [k]: !bag[k] } })} />{t(k)}</label></li>)}</ul>
      <p className="muted small">{Object.values(bag).filter(Boolean).length}/{BAG.length}</p>
    </Card>
    <Card title={t('pg_notes')} icon="📝"><AutoText rows={4} value={r.preg_notes || ''} placeholder={t('pg_notes_ph')} onSave={v => setR({ preg_notes: v })} /></Card>
    <RedFlags kind="pregnant" />
    {appt && <AppointmentForm initial={appt} onClose={() => setAppt(null)} />}
    {born && <BornDialog onClose={() => setBorn(false)} onDone={(date, name) => {
      if (name) store.save('people', { name, relation: 'daughter', icon: '👶', birth: date, living: 'with_me' })
      setR({ birth: date, nifas_end: null, last_lmp: r.lmp, lmp: null, due: null, bag: {} }); setMode('postpartum'); setBorn(false)
    }} />}
    {ended && <Modal title="🤍" onClose={() => setEnded(false)}><p>{t('pg_end_text')}</p>
      <div className="row end"><Btn onClick={() => setEnded(false)}>{t('cancel')}</Btn><Btn kind="primary" onClick={() => { setR({ lmp: null, due: null, bag: {} }); setMode('cycle'); setEnded(false) }}>{t('pg_end_confirm')}</Btn></div></Modal>}
  </div>
}
function BornDialog({ onClose, onDone }: { onClose: () => void; onDone: (date: string, name: string) => void }) {
  const { t, today } = useApp()
  const [d, setD] = useState(today), [n, setN] = useState('')
  return <Modal title={'👶 ' + t('pg_born')} onClose={onClose}><div className="form">
    <p>{t('pg_born_text')}</p>
    <Field label={t('date')}><input type="date" max={today} value={d} onChange={e => setD(e.target.value)} /></Field>
    <Field label={t('pg_baby_name')}><input value={n} onChange={e => setN(e.target.value)} /></Field>
    <p className="muted small">{t('pg_born_hint')}</p>
    <Btn kind="primary" onClick={() => onDone(d, n.trim())}>{t('save')}</Btn>
  </div></Modal>
}
function KickCounter() {
  const { t, today, lang } = useApp()
  const save = useSaveRec()
  const sessions = useRecs('kicks').sort((a, b) => String(b.start).localeCompare(String(a.start)))
  const [run, setRun] = useState<{ start: number; n: number } | null>(null)
  const [, tick] = useState(0)
  useEffect(() => { if (!run) return; const h = setInterval(() => tick(x => x + 1), 1000); return () => clearInterval(h) }, [run])
  const mins = run ? Math.floor((Date.now() - run.start) / 60000) : 0
  const stop = () => { if (run && run.n > 0) save('kicks', { domain: 'health', title: 'kicks', current_date_: today, start: new Date(run.start).toISOString(), count: run.n, minutes: Math.max(1, mins) }); setRun(null) }
  return <Card title={t('pg_kicks')} icon="🦶">
    {run ? <><p className="rm-big center">{run.n} <small>· {mins} {t('min')}</small></p><div className="row center"><Btn kind="primary" onClick={() => { const n = run.n + 1; setRun({ ...run, n }); try { navigator.vibrate?.(30) } catch { /* */ } if (n >= 10) setTimeout(stop, 0) }}>👣 {t('pg_kick')}</Btn><Btn onClick={stop}>⏹</Btn></div></>
      : <Btn kind="primary" onClick={() => setRun({ start: Date.now(), n: 0 })}>▶ {t('pg_kicks_start')}</Btn>}
    <ul className="simple small">{sessions.slice(0, 5).map(s => <li key={s.id}>{fmtDate(s.current_date_, lang, { day: 'numeric', month: 'short' })} — {s.count} {t('pg_kicks_in')} {s.minutes} {t('min')}</li>)}</ul>
    <p className="muted small">{t('pg_kicks_note')}</p>
  </Card>
}
function ContractionTimer() {
  const { t } = useApp()
  const [list, setList] = useState<{ start: number; end: number }[]>(() => { try { return JSON.parse(localStorage.getItem('hamsa-contractions') || '[]') } catch { return [] } })
  const [on, setOn] = useState<number | null>(null)
  const [, tick] = useState(0)
  useEffect(() => { const h = setInterval(() => tick(x => x + 1), 1000); return () => clearInterval(h) }, [])
  useEffect(() => { try { localStorage.setItem('hamsa-contractions', JSON.stringify(list.slice(-40))) } catch { /* */ } }, [list])
  const st = contractionStats(list)
  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`
  return <Card title={t('pg_contractions')} icon="⏱️">
    {on ? <Btn kind="danger" onClick={() => { setList([...list, { start: on, end: Date.now() }]); setOn(null) }}>⏹ {t('pg_contraction_end')} ({fmt((Date.now() - on) / 1000)})</Btn>
      : <Btn kind="primary" onClick={() => setOn(Date.now())}>▶ {t('pg_contraction_start')}</Btn>}
    {st && <p>{t('pg_contraction_stats', { n: st.count, i: fmt(st.interval), d: fmt(st.duration) })}</p>}
    {st?.rule511 && <p className="warn-box small">🏥 {t('pg_511')}</p>}
    <ul className="simple small">{[...list].reverse().slice(0, 6).map((c, i) => <li key={i}>{new Date(c.start).toTimeString().slice(0, 5)} — {fmt((c.end - c.start) / 1000)}</li>)}</ul>
    {list.length > 0 && <button className="link small" onClick={() => setList([])}>{t('pg_contraction_clear')}</button>}
    <p className="muted small">{t('pg_contraction_note')}</p>
  </Card>
}

// ───────────── after birth ─────────────
function Postpartum() {
  const { t, today, lang, profile, setProfile, toast, store } = useApp()
  const { r, setR, setMode } = useRepro()
  const save = useSaveRec()
  const feeds = useRecs('feed').sort((a, b) => String(b.at).localeCompare(String(a.at)))
  const [appt, setAppt] = useState<any>(null), [editBirth, setEditBirth] = useState(false)
  if (!r.birth || editBirth) return <DateSetup title={t('rm2_postpartum')} icon="👶" label={t('pp_birth_date')} max={today} initial={r.birth || ''} onSave={d => { setR({ birth: d }); setEditBirth(false) }} onCancel={r.birth ? () => setEditBirth(false) : undefined} />
  const pp = postpartum(r.birth, today)
  const nifasDay = r.nifas_end ? null : pp.day <= NIFAS_MAX ? pp.day : null
  const side = nextSide(feeds)
  const last = feeds[0]
  const sinceMin = last ? Math.round((Date.now() - new Date(last.at).getTime()) / 60000) : null
  const todayFeeds = feeds.filter(f => String(f.at).slice(0, 10) === today).length
  const feed = (s: string) => { const id = crypto.randomUUID(); save('feed', { id, domain: 'health', title: s, side: s, at: new Date().toISOString(), current_date_: today }); toast('🍼 ' + t('side_' + s), () => store.remove('items', id)) }
  return <div className="grid2">
    <Card className="preg-hero" title={t('pp_day', { n: pp.day })} icon="👶">
      <p>{t('pp_born_on', { d: fmtDate(r.birth, lang, { day: 'numeric', month: 'long', year: 'numeric' }) })} <button className="link" onClick={() => setEditBirth(true)}>✎</button></p>
      {nifasDay ? <><p className="rm-big">{t('pp_nifas_day', { n: nifasDay, max: NIFAS_MAX })}</p>
        <Btn onClick={() => setR({ nifas_end: today })}>🤍 {t('pp_nifas_ended')}</Btn>
        <p className="muted small">{t('pp_nifas_note')}</p></> : r.nifas_end ? <p className="small">✓ {t('pp_nifas_done', { d: fmtDate(r.nifas_end, lang, { day: 'numeric', month: 'short' }) })} <button className="link" onClick={() => setR({ nifas_end: null })}>{t('undo')}</button></p> : null}
      <label className="check small"><input type="checkbox" checked={profile.cycle_worship_link === true} onChange={e => setProfile({ cycle_worship_link: e.target.checked })} />{t('pp_link_worship')}</label>
      {pp.weeks >= 4 && <Btn kind="ghost" onClick={() => setAppt({ title: t('pp_checkup'), reason: t('pp_checkup'), current_date_: addDays(r.birth, 42) < today ? addDays(today, 3) : addDays(r.birth, 42) })}>📅 {t('pp_checkup')}</Btn>}
      <Btn kind="ghost" onClick={() => setMode('cycle')}>🌙 {t('pp_back_cycle')}</Btn>
    </Card>
    <Card title={t('pp_feeding')} icon="🍼">
      <p>{last ? t('pp_last_feed', { m: sinceMin! < 60 ? `${sinceMin} ${t('min')}` : `${Math.floor(sinceMin! / 60)}h${String(sinceMin! % 60).padStart(2, '0')}` }) : t('pp_no_feed')}{side ? ' · ' + t('pp_next_side', { s: t('side_' + side) }) : ''}</p>
      <div className="row wrap"><Btn kind={side === 'left' ? 'primary' : undefined} onClick={() => feed('left')}>⬅️ {t('side_left')}</Btn><Btn kind={side === 'right' ? 'primary' : undefined} onClick={() => feed('right')}>{t('side_right')} ➡️</Btn><Btn onClick={() => feed('bottle')}>🍼 {t('side_bottle')}</Btn></div>
      <p className="small">{t('pp_feeds_today', { n: todayFeeds })}</p>
      <ul className="simple small">{feeds.slice(0, 6).map(f => <li key={f.id}>{new Date(f.at).toTimeString().slice(0, 5)} — {t('side_' + f.side)}</li>)}</ul>
    </Card>
    <Card title={t('pp_you')} icon="🤍">
      <p className="small">{t('pp_you_text')}</p>
      <ul className="simple small"><li>{t('pp_tip_rest')}</li><li>{t('pp_tip_help')}</li><li>{t('pp_tip_mood')}</li></ul>
    </Card>
    <RedFlags kind="postpartum" />
    {appt && <AppointmentForm initial={appt} onClose={() => setAppt(null)} />}
  </div>
}

/** Dates are confirmed with a button (iOS fills a date input as soon as the picker opens). */
function DateSetup({ title, icon, label, max, min, initial, onSave, onCancel }: { title: string; icon: string; label: string; max?: string; min?: string; initial: string; onSave: (d: string) => void; onCancel?: () => void }) {
  const { t } = useApp()
  const [d, setD] = useState(initial)
  return <Card title={title} icon={icon}>
    <Field label={label}><input type="date" max={max} min={min} value={d} onChange={e => setD(e.target.value)} /></Field>
    <div className="row end">{onCancel && <Btn onClick={onCancel}>{t('cancel')}</Btn>}<Btn kind="primary" disabled={!d} onClick={() => onSave(d)}>{t('save')}</Btn></div>
  </Card>
}
function PregSetup({ initial, onSave, onCancel }: { initial: Record<string, any>; onSave: (lmp: string, due: string) => void; onCancel?: () => void }) {
  const { t, today, lang } = useApp()
  const [lmp, setLmp] = useState<string>(initial.lmp || ''), [due, setDue] = useState<string>(initial.due || '')
  return <Card title={t('rm2_pregnant')} icon="🤰"><p>{t('pg_setup')}</p>
    <div className="row wrap">
      <Field label={t('pg_lmp')}><input type="date" max={today} value={lmp} onChange={e => { setLmp(e.target.value); if (e.target.value) setDue(dueFromLmp(e.target.value)) }} /></Field>
      <Field label={t('pg_due')}><input type="date" value={due} onChange={e => { setDue(e.target.value); if (e.target.value) setLmp(lmpFromDue(e.target.value)) }} /></Field>
    </div>
    {lmp && <p className="small">🤰 {t('pg_week', { w: gestation(lmp, today).weeks, d: gestation(lmp, today).rem })} · {t('pg_due_on')}: {fmtDate(due || dueFromLmp(lmp), lang, { day: 'numeric', month: 'long', year: 'numeric' })}</p>}
    <p className="muted small">{t('pg_setup_hint')}</p>
    <div className="row end">{onCancel && <Btn onClick={onCancel}>{t('cancel')}</Btn>}<Btn kind="primary" disabled={!lmp} onClick={() => onSave(lmp, due || dueFromLmp(lmp))}>{t('save')}</Btn></div>
  </Card>
}
