import { ItemForm } from './items'
import { MemoScreen, memoId } from './quran2'
import { GoalCard, LAYERS, LayerSteps, MeansFields, PlanLog, SurahBoard, TodaySteps, rebasePlan, seqKey, useQuranGoals, type Means } from './qplan'
import { TajweedTab } from './tajweed'
import { JUZ_NAMES, pagesOf } from '../lib/hifzmap'
import { FAITH_HABITS, HabitStarters } from './quickadd'
import { PauseCard } from './pauses'
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react'
import { ADHKAR, DEFAULT_SUNAN, DHIKR_CATEGORIES, FARD, type Dhikr } from '../content/adhkar'
import { addDays, diffDays, weekday } from '../lib/dates'
import { FAST_TYPES, fastingInfo, hijriLabel, qadaBalance, toHijri, upcomingFasts } from '../lib/hijri'
import { LocationCard } from './location'
// opened on demand → loaded on demand (smaller first load)
const Misbaha = lazy(() => import('./misbaha').then(m => ({ default: m.Misbaha })))
const DuaJournal = lazy(() => import('./duas').then(m => ({ default: m.DuaJournal })))
const QiblaTab = lazy(() => import('./qibla').then(m => ({ default: m.QiblaTab })))
import { RamadanScreen } from './ramadan'
import { increment, markDone, reopen, setCount, type Counter } from '../lib/dhikr'
import { computeTimes, METHODS, PRAYERS, tzOffset } from '../lib/prayer'
import {
  changePace, chunkEnd, describeRange, estimateFinish, loadMushaf, planSequence, todayView, UNIT_PRESETS,
  type Mushaf, type PlanConfig, type Riwaya, type Track, type Unit,
} from '../lib/quran'
import type { Row } from '../lib/tables'
import { gradePage, hifzDay, memorizedPages } from '../lib/hifz'
import { AutoText, Btn, Card, Chips, Empty, Field, Modal, fmtDate, keyId, useApp, useRows } from './core'

export const arNum = (n: number) => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[+d])
// ───────────── excuse (cycle) ─────────────
export function useExcused(date: string) {
  const { profile } = useApp()
  const cycle = useRows('cycle_days', r => r.log_date === date)[0]
  const manual = (profile.excuse_days || []).includes(date)
  const linked = profile.cycle_worship_link === true && cycle?.flow === 'period'
  // nifas: from the birth until she marks it ended (at most 40 days), when linked to worship
  const r = profile.repro || {}
  const nifas = profile.cycle_worship_link === true && profile.repro_mode === 'postpartum' && !!r.birth && date >= r.birth
    && diffDays(r.birth, date) < 40 && (!r.nifas_end || date < r.nifas_end)
  return manual || linked || nifas
}

export function usePrayerTimes(date: string) {
  const { profile } = useApp()
  const loc = profile.prayer_location as { lat: number; lng: number; tz: string; name: string } | undefined
  if (!loc) return null
  const m = METHODS[profile.prayer_method || 'algeria'] || METHODS.algeria
  return computeTimes(date, loc.lat, loc.lng, tzOffset(loc.tz, date), m, profile.asr_factor || 1)
}

export function PrayerStrip({ date }: { date: string }) {
  const { t, store, go, profile } = useApp()
  const logs = useRows('prayer_logs', r => r.log_date === date)
  const excused = useExcused(date)
  const times = usePrayerTimes(date)
  const status = (k: string) => logs.find(l => l.prayer_key === k)?.status
  const toggle = (k: string) => {
    const cur = status(k)
    const next = cur === 'done' ? null : 'done'
    const id = keyId('prayer', date, k)
    if (next) store.save('prayer_logs', { id, log_date: date, prayer_key: k, status: 'done', deleted_at: null })
    else store.remove('prayer_logs', id)
  }
  return <Card title={t('prayers')} icon="🕌" action={<div className="row"><Btn kind="ghost" onClick={() => go({ domain: 'worship', sub: 'qibla' })} aria-label={t('w_qibla')}>🧭</Btn><Btn kind="ghost" onClick={() => go({ domain: 'worship', sub: 'misbaha' })} aria-label={t('w_misbaha')}>📿</Btn><Btn kind="ghost" onClick={() => go({ domain: 'worship', sub: 'prayers' })}>›</Btn></div>}>
    {excused && <p className="info-box">🌙 {t('excuse_active')}</p>}
    <div className="prayers">
      {FARD.map(p => {
        const st = excused ? 'excused' : status(p.key)
        return <button key={p.key} disabled={excused} className={`prayer ${st || ''}`} onClick={() => toggle(p.key)}>
          <b>{t('pr_' + p.key)}</b><small>{p.rakaat} {t('rakaat')}</small>{times && <small className="muted">{times[p.key as keyof typeof times]}</small>}
          <span className="pst">{st === 'done' ? '✓' : st === 'excused' ? '🌙' : ''}</span>
        </button>
      })}
    </div>
    {!profile.prayer_location && <p className="muted small link" onClick={() => go({ domain: 'worship', sub: 'settings' })}>{t('set_prayer_location')}</p>}
  </Card>
}

// ───────────── Worship screen ─────────────
const TABS = ['prayers', 'qibla', 'fasting', 'ramadan', 'quran', 'misbaha', 'adhkar', 'duas', 'sadaqat', 'lessons', 'tajweed', 'settings', 'myprojects', 'qmemo', 'qplans', 'qlog'] as const
type Tab = typeof TABS[number]
/** 5 sections instead of 12 tabs; sub-links (#/…/worship/<tab>) keep working. */
export const WORSHIP_GROUPS: { k: string; icon: string; tabs: Tab[] }[] = [
  { k: 'pray', icon: '🕌', tabs: ['prayers', 'qibla'] },
  { k: 'quran', icon: '📗', tabs: ['quran', 'qplans', 'qmemo', 'tajweed'] },
  { k: 'dhikr', icon: '📿', tabs: ['misbaha', 'adhkar', 'duas'] },
  { k: 'fast', icon: '🌙', tabs: ['fasting', 'ramadan'] },
  { k: 'more', icon: '✦', tabs: ['myprojects', 'sadaqat', 'lessons', 'settings'] },
]
export function WorshipScreen() {
  const { t, nav, go } = useApp()
  const tab = ((TABS as readonly string[]).includes(nav.sub || '') ? nav.sub : 'prayers') as Tab
  const group = WORSHIP_GROUPS.find(g => g.tabs.includes(tab))!
  return <div>
    <PauseCard part="worship" />
    <div className="seg">{WORSHIP_GROUPS.map(g => <button key={g.k} className={g === group ? 'on' : ''} onClick={() => g !== group && go({ sub: g.tabs[0], id: undefined }, true)}><span>{g.icon}</span><small>{t('wg_' + g.k)}</small></button>)}</div>
    {group.tabs.length > 1 && <Chips options={group.tabs} value={tab} onChange={v => go({ sub: v, id: undefined }, true)} render={o => t('w_' + o)} />}
    {group.k === 'quran' && nav.id && /^(plan|read|track):/.test(nav.id) ? <QuranDetail /> : <>
    {tab === 'prayers' && <PrayersTab />}
    {tab === 'fasting' && <FastingTab />}
    {tab === 'quran' && <QuranTab />}
    {(tab === 'qmemo' || tab === 'qlog') && <MemoScreen manualHifz={tab === 'qlog' && nav.id === 'manual-hifz'} />}
    {tab === 'qplans' && <QuranPlansTab />}
    <Suspense fallback={<p className="muted center">…</p>}>
    {tab === 'misbaha' && <Misbaha />}
    {tab === 'adhkar' && <AdhkarTab />}
    {tab === 'qibla' && <QiblaTab />}
    {tab === 'ramadan' && <RamadanScreen />}
    {tab === 'duas' && <DuaJournal />}
    </Suspense>
    {tab === 'sadaqat' && <SadaqatTab />}
    {tab === 'lessons' && <LessonsTab />}
    {tab === 'tajweed' && <TajweedTab />}
    {tab === 'settings' && <WorshipSettings />}
    {tab === 'myprojects' && <FaithProjects />}
    </>}
  </div>
}

function PrayersTab() {
  const { t, nav, store, profile, setProfile } = useApp()
  const date = nav.date
  const logs = useRows('prayer_logs', r => r.log_date === date)
  const excused = useExcused(date)
  const times = usePrayerTimes(date)
  const sunanCfg: typeof DEFAULT_SUNAN = profile.sunan || DEFAULT_SUNAN
  const enabled: string[] = profile.sunan_enabled || DEFAULT_SUNAN.map(s => s.key)
  const set = (k: string, status: string | null) => {
    const id = keyId('prayer', date, k)
    if (status) store.save('prayer_logs', { id, log_date: date, prayer_key: k, status, deleted_at: null }); else store.remove('prayer_logs', id)
  }
  const st = (k: string) => logs.find(l => l.prayer_key === k)?.status
  return <div className="grid2">
    <Card title={`${t('prayers')} — ${fmtDate(date, useApp().lang)}`} icon="🕌">
      {excused && <p className="info-box">🌙 {t('excuse_active_long')}</p>}
      {FARD.map(p => <div key={p.key} className="prayer-row">
        <div><b>{t('pr_' + p.key)}</b> <small>{p.rakaat} {t('rakaat')} {t('fard')}</small> {times && <small className="muted">· {times[p.key as keyof typeof times]}</small>}</div>
        {excused ? <span className="tag">🌙 {t('excused')}</span> : <div className="row">
          {(['done', 'late', 'missed'] as const).map(s => <button key={s} className={`sbtn s-${s} ${st(p.key) === s ? 'on' : ''}`} onClick={() => set(p.key, st(p.key) === s ? null : s)}>{t('ps_' + s)}</button>)}
        </div>}
      </div>)}
    </Card>
    <Card title={t('sunan')} icon="✨">
      {[...sunanCfg.filter(s => enabled.includes(s.key)), ...(fastingInfo(date, Number(profile.hijri_offset || 0)).some(r => r.key === 'ramadan') ? [{ key: 'tarawih', prayer: 'isha', when: 'after', rakaat: profile.tarawih_rakaat || 8 }] : [])].map(s => <div key={s.key} className="prayer-row">
        <div><b>{t('sn_' + s.key)}</b> <small>{s.rakaat} {t('rakaat')}</small></div>
        <button className={`sbtn s-done ${st(s.key) === 'done' ? 'on' : ''}`} onClick={() => set(s.key, st(s.key) === 'done' ? null : 'done')}>✓</button>
      </div>)}
      <details className="mt"><summary>{t('customize_sunan')}</summary>
        {sunanCfg.map(s => <div key={s.key} className="row">
          <label className="check"><input type="checkbox" checked={enabled.includes(s.key)} onChange={e => setProfile({ sunan_enabled: e.target.checked ? [...enabled, s.key] : enabled.filter(x => x !== s.key) })} />{t('sn_' + s.key)}</label>
          <input type="number" min={1} max={12} className="num" value={s.rakaat} onChange={e => setProfile({ sunan: sunanCfg.map(x => x.key === s.key ? { ...x, rakaat: Number(e.target.value) } : x) })} />
        </div>)}
        <p className="muted small">{t('sunan_note')}</p>
      </details>
    </Card>
    {times && <Card title={t('prayer_times')} icon="⏰">
      <ul className="simple">{PRAYERS.map(p => <li key={p}><b>{t('pr_' + p)}</b> {times[p]}</li>)}</ul>
      <p className="muted small">{profile.prayer_location?.name} · {t('method')}: {t('m_' + (profile.prayer_method || 'algeria'))}</p>
      <p className="muted small">{t('adhan_note')}</p>
    </Card>}
  </div>
}

function WorshipSettings() {
  const { t, lang, profile, setProfile, today } = useApp()
  const off = Number(profile.hijri_offset || 0)
  return <div className="grid2">
    <LocationCard />
    <Card title={t('calc_settings')} icon="🧭">
      <div className="form">
        <Field label={t('method')}><select value={profile.prayer_method || 'algeria'} onChange={e => setProfile({ prayer_method: e.target.value, prayer_method_manual: true })}>
          {Object.keys(METHODS).map(m => <option key={m} value={m}>{t('m_' + m)}</option>)}</select></Field>
        <Field label={t('asr_method')}><select value={profile.asr_factor || 1} onChange={e => setProfile({ asr_factor: Number(e.target.value) })}>
          <option value={1}>{t('asr_standard')}</option><option value={2}>{t('asr_hanafi')}</option></select></Field>
      </div>
    </Card>
    <Card title={t('hijri_calendar')} icon="🌙">
      <p>{t('today')}: <b>{hijriLabel(toHijri(today, off), lang)}</b></p>
      <Field label={t('hijri_offset')}><div className="row">{[-2, -1, 0, 1, 2].map(n => <button key={n} className={`chip ${off === n ? 'on' : ''}`} onClick={() => setProfile({ hijri_offset: n })}>{n > 0 ? '+' + n : n}</button>)}</div></Field>
      <p className="muted small">{t('hijri_offset_explain')}</p>
    </Card>
    <Card title={t('excuse_settings')} icon="🌸">
      <label className="check"><input type="checkbox" checked={profile.cycle_worship_link === true} onChange={e => setProfile({ cycle_worship_link: e.target.checked })} />{t('link_cycle_worship')}</label>
      <p className="muted small">{t('excuse_explain')}</p>
    </Card>
  </div>
}

// ───────────── Fasting ─────────────
const FAST_STATUSES = ['done', 'excused', 'missed'] as const
export function useFastLog(date: string) {
  const id = keyId('prayer', date, 'fast')
  const row = useRows('prayer_logs', r => r.id === id, [date])[0]
  return { id, row }
}
export function HijriBadge({ date }: { date: string }) {
  const { lang, profile } = useApp()
  return <span className="hijri">{hijriLabel(toHijri(date, Number(profile.hijri_offset || 0)), lang)}</span>
}
function FastPlanner({ date }: { date: string }) {
  const { t, lang, today, store, profile, go } = useApp()
  const plans = useRows('items', r => r.rec === 'fast-intention')
  const [day, choose] = useState(date < today ? today : date)
  const [type, setType] = useState<string>('qada')
  const existing = plans.find(p => p.current_date_ === day)
  const blocked = !day || day < today || fastingInfo(day, Number(profile.hijri_offset || 0)).some(r => r.kind === 'forbidden')
  const dates = useMemo(() => Array.from({length: 370}, (_,i) => {
    const d = addDays(today,i); return { d, reasons: fastingInfo(d,Number(profile.hijri_offset || 0)) }
  }),[today,profile.hijri_offset])
  const [occasion, selectOccasion] = useState('white_days')
  const candidates = dates.filter(x=>x.reasons.some(r=>r.key===occasion))
  return <Card icon="🗓️" title={t('fast_plan_action')}><p>{t('fast_plan_tip')}</p>
    <fieldset><legend>{lang === 'ar' ? 'اختاري مناسبة الصيام' : 'Choisir une occasion de jeûne'}</legend>
      <Chips options={['white_days','arafah','tasua','ashura','monday','thursday','shawwal_six','dhul_hijjah_10']} value={occasion} onChange={selectOccasion} render={v=>t('fr_'+v)} />
      <select aria-label={t('date')} value={candidates.some(x=>x.d===day)?day:''} onChange={e=>{if(e.target.value){choose(e.target.value);setType('nafl')}}}><option value="">{t('date')}</option>{candidates.map(x=><option key={x.d} value={x.d}>{hijriLabel(toHijri(x.d,Number(profile.hijri_offset||0)),lang)} · {fmtDate(x.d,lang)}</option>)}</select></fieldset>
    <Field label={t('date')}><input type="date" min={today} value={day} onChange={e => choose(e.target.value)} /></Field>
    <Chips options={FAST_TYPES} value={type as any} onChange={setType} render={v => t('ft_' + v)} />
    {day && fastingInfo(day, Number(profile.hijri_offset || 0)).some(r => r.kind === 'forbidden') && <p>{t('fast_forbidden_day')}</p>}
    <Btn disabled={blocked} onClick={() => store.save('items',{id:keyId('fast-intention',day),kind:'note',rec:'fast-intention',domain:'worship',current_date_:day,title:t('ft_'+type),fast_type:type,deleted_at:null})}>{existing ? t('edit') : '＋'} {t('fast_plan_action')}</Btn>
    <ul className="simple">{plans.filter(p=>p.current_date_>=today).sort((a,b)=>a.current_date_.localeCompare(b.current_date_)).map(p=><li key={p.id}><button className="link" onClick={()=>go({date:p.current_date_,domain:'worship',sub:'fasting'})}>{fmtDate(p.current_date_,lang)} · {t('ft_'+p.fast_type)}</button><Btn kind="ghost" onClick={()=>store.remove('items',p.id)}>{t('fast_unplan')}</Btn></li>)}</ul>
  </Card>
}
function FastLogger({ date }: { date: string }) {
  const { t, store, profile } = useApp()
  const { id, row } = useFastLog(date)
  const off = Number(profile.hijri_offset || 0)
  const reasons = fastingInfo(date, off)
  const forbidden = reasons.some(r => r.kind === 'forbidden')
  const ramadan = reasons.some(r => r.key === 'ramadan')
  const excusedByCycle = useExcused(date)
  const planned = useRows('items', r => r.id === keyId('fast-intention',date), [date])[0]
  const [picked, setType] = useState<string | null>(null)
  const type = picked || row?.fast_type || planned?.fast_type || (ramadan ? 'ramadan' : 'nafl')
  useEffect(() => setType(null), [date, planned?.fast_type])
  const set = (status: string | null) => {
    if (!status) return store.remove('prayer_logs', id)
    store.save('prayer_logs', { id, log_date: date, prayer_key: 'fast', status, fast_type: type, deleted_at: null })
  }
  if (forbidden && !row) return <p className="warn-box small">⛔ {t('fast_forbidden_day')}</p>
  return <div className="form">
    {excusedByCycle && !row && <p className="info-box small">🌸 {t('fast_cycle_hint')}</p>}
    <Chips options={FAST_TYPES} value={type as any} onChange={v => { setType(v); if (row) store.save('prayer_logs', { id, fast_type: v }) }} render={o => t('ft_' + o)} />
    <div className="row wrap">{FAST_STATUSES.map(st => <button key={st} className={`sbtn s-${st} ${row?.status === st && !row?.deleted_at ? 'on' : ''}`} onClick={() => set(row?.status === st && !row?.deleted_at ? null : st)}>{t('fs_' + st)}</button>)}</div>
  </div>
}
export function FastingTodayCard({ date }: { date: string }) {
  const { t, go, profile, today } = useApp()
  const off = Number(profile.hijri_offset || 0)
  const reasons = fastingInfo(date, off)
  const { row } = useFastLog(date)
  const times = usePrayerTimes(date)
  const planned = useRows('items', r => r.id === keyId('fast-intention',date), [date])[0]
  if (!reasons.length && !row && !planned) return <Card icon="🌙" title={t('fasting')}><Btn onClick={() => go({domain:'worship',sub:'fasting'})}>{t('fast_plan_action')}</Btn></Card>
  const ramadan = reasons.some(r => r.key === 'ramadan')
  return <Card title={t('fasting_today')} icon="🌙" action={<Btn kind="ghost" onClick={() => go({ domain: 'worship', sub: 'fasting' })}>›</Btn>}>
    <div className="chips">{reasons.map(r => <span key={r.key} className={`chip fast-${r.kind}`}>{t('fr_' + r.key)}</span>)}</div>
    {times && (ramadan || row?.status === 'done' || reasons.some(r => r.kind === 'sunnah')) && <p className="small">🌅 {t('suhoor_until')} <b>{times.fajr}</b> · 🌇 {t('iftar_at')} <b>{times.maghrib}</b></p>}
    {planned && <p>{t('fast_intention')}: {t('ft_'+planned.fast_type)}</p>}
    {date <= today ? <FastLogger date={date} /> : <p>{t('fast_plan_tip')}</p>}
  </Card>
}
function FastingTab() {
  const { t, lang, nav, today, profile, setProfile } = useApp()
  const off = Number(profile.hijri_offset || 0)
  const logs = useRows('prayer_logs', r => r.prayer_key === 'fast')
  const q = qadaBalance(logs as any, off, Number(profile.qada_carry || 0))
  const h = toHijri(nav.date, off)
  const up = upcomingFasts(today, 45, off)
  // Ramadan grid of the current/most recent Hijri year
  const ramadanDays: string[] = []
  if (h) { const Y = h.m >= 9 ? h.y : h.y - 1; const back = h.m >= 9 ? (h.m - 9) * 30 + h.d + 2 : (h.m + 3) * 30 + h.d + 2; for (let i = -back - 2; i <= -back + 34; i++) { const d = addDays(nav.date, i); const hh = toHijri(d, off); if (hh && hh.y === Y && hh.m === 9) ramadanDays.push(d) } }
  const monthDone = logs.filter(l => l.status === 'done' && l.log_date.slice(0, 7) === nav.date.slice(0, 7)).length
  return <div className="grid2">
    <FastPlanner key={nav.date} date={nav.date} />
    <Card title={`${t('fasting')} — ${fmtDate(nav.date, lang, { weekday: 'long', day: 'numeric', month: 'long' })}`} icon="🌙">
      <p><HijriBadge date={nav.date} /></p>
      <div className="chips">{fastingInfo(nav.date, off).map(r => <span key={r.key} className={`chip fast-${r.kind}`} title={r.ref}>{t('fr_' + r.key)}</span>)}</div>
      {nav.date <= today ? <FastLogger date={nav.date} /> : <p>{t('fast_plan_tip')}</p>}
    </Card>

    <Card title={t('qada')} icon="📿">
      <div className="row around"><div className="stat"><b>{q.owed}</b><small>{t('qada_owed')}</small></div><div className="stat"><b>{q.made}</b><small>{t('qada_made')}</small></div><div className="stat"><b className={q.remaining ? 'warn' : 'pos'}>{q.remaining}</b><small>{t('remaining')}</small></div></div>
      <Field label={t('qada_carry')}><input type="number" min={0} className="num" value={profile.qada_carry || 0} onChange={e => setProfile({ qada_carry: Math.max(0, Number(e.target.value)) })} /></Field>
      <p className="muted small">{t('qada_explain')}</p>
    </Card>
    <Card title={t('upcoming_fasts')} icon="🗓️">
      {up.length ? <ul className="simple">{up.map(u => <li key={u.date}><b>{fmtDate(u.date, lang, { weekday: 'short', day: 'numeric', month: 'short' })}</b> <small className="muted"><HijriBadge date={u.date} /></small>
        <span>{u.reasons.map(r => <small key={r.key} className={`tag fast-${r.kind}`}>{t('fr_' + r.key)}</small>)}</span></li>)}</ul> : <Empty>—</Empty>}
      <p className="muted small">{t('fast_weekly_note')}</p>
    </Card>
    {ramadanDays.length > 0 && <Card title={`${t('fr_ramadan')} ${toHijri(ramadanDays[0], off)?.y}`} icon="🌙">
      <div className="ramadan-grid">{ramadanDays.map((d, i) => { const l = logs.find(x => x.log_date === d); return <span key={d} className={`rd ${l?.status || ''} ${d === today ? 'today' : ''}`} title={d}>{i + 1}</span> })}</div>
      <p className="muted small">{t('ramadan_legend')}</p>
    </Card>}
    <Card title={t('fasting_this_month')} icon="📈"><p>{t('n_fast_days', { n: monthDone })}</p></Card>
  </div>
}
// ───────────── Adhkar ─────────────
export function useMushaf(r: Riwaya) {
  const [m, setM] = useState<Mushaf | null>(null)
  const [err, setErr] = useState(false)
  useEffect(() => { let on = true; loadMushaf(r).then(x => on && setM(x)).catch(() => on && setErr(true)); return () => { on = false } }, [r])
  return { m, err }
}
export function quranText(m: Mushaf | null, q: Dhikr['q']) {
  if (!m || !q) return '…'
  const out: string[] = []
  for (let a = q.a; a <= (q.to || q.a); a++) out.push(m.text(m.index(q.s, a)) + ` ﴿${arNum(a)}﴾`)
  return out.join(' ')
}

export function DhikrCard({ dkey, text, target, refText, date, quran }: { dkey: string; text: string; target?: number | null; refText?: string; date: string; quran?: boolean }) {
  const { t, store } = useApp()
  const id = keyId('dhikr', dkey, date)
  const row = useRows('dhikr_counts', r => r.id === id)[0]
  const c: Counter = { count: row?.count || 0, target: row?.target ?? target ?? null, closed: !!row?.closed }
  const save = (n: Counter) => store.save('dhikr_counts', { id, dhikr_key: dkey, log_date: date, count: n.count, target: n.target, closed: n.closed })
  const [edit, setEdit] = useState(false)
  return <div className={`dhikr ${c.closed ? 'closed' : ''}`}>
    <p className={quran ? 'quran-text' : 'dhikr-text'}>{text}</p>
    {refText && <small className="ref">{refText}</small>}
    <div className="dhikr-bar">
      <button className="tap" disabled={c.closed} onClick={() => save(increment(c))} aria-label={t('increment')}>
        <span className="cnt">{c.count}</span>{c.target ? <small>/ {c.target}</small> : null}
      </button>
      {!c.closed ? <>
        <Btn onClick={() => save(markDone(c))}>{t('done')}</Btn>
        <Btn kind="ghost" onClick={() => setEdit(true)}>✎</Btn>
      </> : <Btn kind="ghost" onClick={() => save(reopen(c))}>{t('reopen_correct')}</Btn>}
    </div>
    {edit && <Modal title={t('edit_count')} onClose={() => setEdit(false)}>
      <CountEditor c={c} onSave={n => { save(n); setEdit(false) }} />
    </Modal>}
  </div>
}
function CountEditor({ c, onSave }: { c: Counter; onSave: (c: Counter) => void }) {
  const { t } = useApp()
  const [n, setN] = useState(c.count); const [tg, setTg] = useState<number | ''>(c.target ?? '')
  return <div className="form">
    <Field label={t('count')}><input type="number" min={0} value={n} onChange={e => setN(Number(e.target.value))} /></Field>
    <Field label={t('target_optional')}><input type="number" min={1} value={tg} onChange={e => setTg(e.target.value ? Number(e.target.value) : '')} /></Field>
    <Btn kind="primary" onClick={() => onSave(setCount({ ...c, target: tg || null }, n))}>{t('save')}</Btn>
  </div>
}

function AdhkarTab() {
  const { t, nav, go } = useApp()
  const cat = nav.id || 'morning'
  const { m } = useMushaf('hafs')
  const custom = useRows('dhikr_items')
  const list = cat === 'personal' ? [] : ADHKAR.filter(d => d.cat === cat)
  return <div>
    <Chips options={DHIKR_CATEGORIES} value={cat as any} onChange={v => go({ id: v }, true)} render={o => t('dc_' + o)} />
    <div className="dhikr-list">
      {list.map(d => <DhikrCard key={d.id} dkey={'builtin:' + d.id} date={nav.date} quran={!!d.q} text={d.q ? quranText(m, d.q) : d.text!} target={d.target} refText={d.ref} />)}
      {cat === 'personal' && <>{custom.length ? custom.map(d => <DhikrCard key={d.id} dkey={'custom:' + d.id} date={nav.date} text={d.text_ar} target={d.target} />) : <Empty>{t('add_personal_dhikr')}</Empty>}<AddDhikr /></>}
    </div>
    {list.some(d => d.q) && <p className="muted small">{t('quran_text_source')}</p>}
  </div>
}
function AddDhikr({ category = 'personal' }: { category?: string }) {
  const { t, store } = useApp()
  const [txt, setTxt] = useState(''); const [tg, setTg] = useState('')
  return <Card title={t('add_dhikr')} icon="＋">
    <div className="form">
      <textarea rows={2} value={txt} onChange={e => setTxt(e.target.value)} placeholder={t('dhikr_text')} />
      <input type="number" min={1} value={tg} onChange={e => setTg(e.target.value)} placeholder={t('target_optional')} />
      <Btn kind="primary" onClick={() => { if (!txt.trim()) return; store.save('dhikr_items', { category, text_ar: txt.trim(), target: tg ? Number(tg) : null }); setTxt(''); setTg('') }}>{t('add')}</Btn>
    </div>
  </Card>
}
function SadaqatTab() {
  const { t, store, nav, lang } = useApp()
  const rows = useRows('sadaqat').sort((a, b) => b.log_date.localeCompare(a.log_date))
  const [note, setNote] = useState('')
  return <Card title={t('w_sadaqat')} icon="🤲">
    <div className="row"><input value={note} onChange={e => setNote(e.target.value)} placeholder={t('sadaqa_note')} /><Btn kind="primary" onClick={() => { store.save('sadaqat', { log_date: nav.date, note }); setNote('') }}>{t('add')}</Btn></div>
    <p className="muted small">{t('sadaqa_private')}</p>
    <ul className="simple">{rows.map(r => <li key={r.id}>{fmtDate(r.log_date, lang, { day: 'numeric', month: 'short' })} — {r.note || '🤲'}</li>)}</ul>
  </Card>
}
function LessonsTab() {
  const { t, store, nav } = useApp()
  const rows = useRows('items', r => r.domain === 'worship' && r.kind === 'study')
  const [title, setTitle] = useState('')
  return <Card title={t('w_lessons')} icon="📖">
    <div className="row"><input value={title} onChange={e => setTitle(e.target.value)} placeholder={t('lesson_title')} /><Btn kind="primary" onClick={() => { if (!title) return; store.save('items', { kind: 'study', domain: 'worship', title, current_date_: nav.date, original_date: nav.date }); setTitle('') }}>{t('add')}</Btn></div>
    <ul className="simple">{rows.map(r => <li key={r.id}>{r.status === 'done' ? '✓' : '○'} {r.title} <small className="muted">{r.current_date_}</small></li>)}</ul>
  </Card>
}
// ───────────── Quran ─────────────
export const TRACKS: Track[] = ['wird', 'hifz', 'review', 'tadabbur']

function planCfg(p: Row): PlanConfig { return { direction: p.direction, range: p.range, practice_days: p.practice_days, start_date: p.start_date, segments: p.segments } }

function QuranDetail() {
  const { nav } = useApp()
  const id = nav.id || ''
  if (id.startsWith('plan:')) return <PlanScreen planId={id.slice(5)} />
  if (id.startsWith('read:')) return <Reader riwaya={id.slice(5) as Riwaya} scope={'free:' + id.slice(5)} />
  return <TrackScreen track={id.slice(6) as Track} />
}
/** «اليوم»: what is due today — new memorization, review by mastery, wird — and the family circle. */
function QuranTab() {
  const { t, lang, nav, go } = useApp()
  const ar = lang === 'ar'
  const plans = useRows('quran_plans', p=>p.status==='active' && !p.owner_id)
  const hifz = plans.filter(p=>p.track==='hifz')
  const positions = useRows('quran_positions')
  const [adding,setAdding] = useState<Track|null>(null)
  const [challenge,setChallenge] = useState(false)
  const challenges = useRows('items',r=>r.quran_challenge && r.challenge_days>0)
  useQuranGoals()
  return <div className="grid2">
    {TRACKS.map(track=><Card key={track} title={t('tr_'+track)} icon={{wird:'📗',hifz:'🧠',review:'🔄',tadabbur:'💭'}[track]}>
      {plans.filter(p=>p.track===track).map(p=>{const pos=positions.find(x=>x.scope_key==='plan:'+p.id && x.riwaya===p.riwaya);return <div key={p.id}><MiniPlan plan={p} date={nav.date}/>{pos && <Btn onClick={()=>go({id:'plan:'+p.id})}>🔖 {t('continue')} · {t('page')} {pos.page} · {t('ayah')} {pos.ayah}</Btn>}</div>})}
      <div className="row wrap"><Btn onClick={()=>setAdding(track)}>＋ {t('add_plan')} · {t('tr_'+track)}</Btn>
      {track==='hifz' && <Btn onClick={()=>go({sub:'qlog',id:'manual-hifz'})}>✍️ {ar?'تسجيل حفظ يدوي':'Saisir une mémorisation'}</Btn>}</div>
      {track==='hifz' && <p className="small muted">{ar?'للمتابعة من المصحف، افتحي خطة الحفظ وحدّدي آخر آية حفظتِها.':'Dans ton plan, touche le dernier verset mémorisé et confirme ta progression.'}</p>}
    </Card>)}
    {adding && <PlanForm track={adding} onClose={()=>setAdding(null)} />}
    <Card title={ar?'مساري مع القرآن':'Mon parcours avec le Coran'} icon="🌱">
      <div className="row wrap"><Btn onClick={()=>go({domain:'paths',sub:undefined,id:undefined})}>{ar?'أحلامي وأهدافي':'Mes rêves et objectifs'}</Btn>
      <Btn onClick={()=>setChallenge(true)}>＋ {ar?'تحدٍّ قرآني':'Défi coranique'}</Btn></div>
      {challenges.map(c=><p key={c.id}>{c.title} · {t('ch_days',{n:c.challenge_days})}</p>)}
    </Card>
    {challenge && <ItemForm initial={{domain:'worship',kind:'habit',title:ar?'موعدي مع القرآن':'Mon rendez-vous avec le Coran',quran_challenge:true,current_date_:nav.date,recurrence:{freq:'daily'},challenge_days:7}} onClose={()=>setChallenge(false)}/>}
    <LayerSteps />
    {hifz.map(p => <HifzReview key={p.id} plan={p} compact />)}
    <FamilyCircle />
    <Card title={t('ql_add')} icon="📜" onClick={() => go({ sub: 'qlog' })}><p className="muted small">{t('qt_log_hint')}</p></Card>
    <Card title={t('free_reading')} icon="📖">
      <div className="row"><Btn onClick={() => go({ id: 'read:hafs' })}>{t('riwaya_hafs')}</Btn><Btn onClick={() => go({ id: 'read:warsh' })}>{t('riwaya_warsh')}</Btn></div>
    </Card>
  </div>
}
const PLAN_TEMPLATES: { k: string; icon: string; track: Track; preset: PlanPreset }[] = [
  { k: 'amma3', icon: '🌱', track: 'hifz', preset: { direction: 'backward_surahs', by: 'juz', a: 30, b: 30, targetDays: 90 } },
  { k: 'tabarak', icon: '🌿', track: 'hifz', preset: { direction: 'backward_surahs', by: 'juz', a: 29, b: 29, targetDays: 120 } },
  { k: 'khatma30', icon: '📗', track: 'wird', preset: { direction: 'forward', by: 'all', unitKey: 'juz' } },
  { k: 'khatma60', icon: '📖', track: 'wird', preset: { direction: 'forward', by: 'all', unitKey: 'hizb' } },
  { k: 'thabit', icon: '🔄', track: 'review', preset: { direction: 'forward', by: 'juz', a: 30, b: 30, unitKey: 'page2' } },
]
const TRACK_ICON: Record<string, string> = { wird: '📗', hifz: '🧠', review: '🔄', tadabbur: '💭' }
function QuranPlansTab() {
  const { t, nav, go } = useApp()
  const [tpl, setTpl] = useState<typeof PLAN_TEMPLATES[number] | null>(null)
  const [pick, setPick] = useState(false), [track, setTrack] = useState<Track | null>(null)
  const plans = useRows('quran_plans', p => p.status !== 'archived' && !p.deleted_at)
  const archived = useRows('quran_plans', p => p.status === 'archived' && !p.deleted_at)
  const people = useRows('people')
  const [showArch, setShowArch] = useState(false)
  useQuranGoals()
  const groups = [...new Set(plans.map(p => p.owner_id || ''))]
  return <div>
    <Btn kind="primary" className="wide" onClick={() => setPick(true)}>＋ {t('qp_new')}</Btn>
    {!plans.length && <Empty>{t('add_quran_plan_hint')}</Empty>}
    {groups.map(g => { const who = people.find(x => x.id === g); return <Card key={g || 'me'} title={who ? who.name : t('hz_me')} icon={who ? who.icon || '🧒' : '🤍'}>
      {plans.filter(p => (p.owner_id || '') === g).map(p => <MiniPlan key={p.id} plan={p} date={nav.date} />)}
    </Card> })}
    <Card title={t('qp_templates')} icon="✨">
      <div className="tpl-row">{PLAN_TEMPLATES.map(x => <button key={x.k} className="tpl" onClick={() => setTpl(x)}><span>{x.icon}</span><b>{t('qpt_' + x.k)}</b><small className="muted">{t('qpt_' + x.k + '_d')}</small></button>)}</div>
    </Card>
    {archived.length > 0 && <button className="link small" onClick={() => setShowArch(!showArch)}>🗄️ {t('archived')} ({archived.length})</button>}
    {showArch && <ul className="simple">{archived.map(p => <li key={p.id} onClick={() => go({ id: 'plan:' + p.id })}>{p.title}</li>)}</ul>}
    {pick && <Modal title={t('qp_new')} onClose={() => setPick(false)}><div className="type-pick">{TRACKS.map(tr => <button key={tr} className="life-tile" onClick={() => { setPick(false); setTrack(tr) }}><span className="lt-ic">{TRACK_ICON[tr]}</span><b>{t('tr_' + tr)}</b><small className="muted">{t('trd_' + tr)}</small></button>)}</div></Modal>}
    {track && <PlanForm track={track} onClose={() => setTrack(null)} />}
    {tpl && <PlanForm track={tpl.track} preset={{ ...tpl.preset, title: t('qpt_' + tpl.k) }} onClose={() => setTpl(null)} />}
  </div>
}
export function TrackCard({ track }: { track: Track }) {
  const { t, go } = useApp()
  const plans = useRows('quran_plans', p => p.track === track && p.status !== 'archived')
  return <Card title={t('tr_' + track)} icon={{ wird: '📗', hifz: '🧠', review: '🔄', tadabbur: '💭' }[track]} onClick={() => go({ id: 'track:' + track })}>
    <p className="muted">{plans.length ? t('n_plans', { n: plans.length }) : t('no_plans_yet')}</p>
  </Card>
}
export function TrackScreen({ track }: { track: Track }) {
  const { t, go, nav } = useApp()
  const plans = useRows('quran_plans', p => p.track === track)
  const [add, setAdd] = useState(false)
  return <div>
    <Btn kind="ghost" onClick={() => go({ id: undefined })}>‹ {t('wg_quran')}</Btn>
    <h2>{t('tr_' + track)}</h2>
    <div className="grid2">
      {plans.map(p => <PlanSummary key={p.id} plan={p} date={nav.date} />)}
      <Card className="add-card" onClick={() => setAdd(true)}><p>＋ {t('add_plan')}</p></Card>
    </div>
    {add && <PlanForm track={track} onClose={() => setAdd(false)} />}
  </div>
}

function usePlanState(plan: Row | undefined, date: string) {
  const { m } = useMushaf((plan?.riwaya || 'hafs') as Riwaya)
  const progress = useRows('quran_progress', r => r.plan_id === plan?.id, [plan?.id])
  return useMemo(() => {
    if (!m || !plan) return null
    const seq = planSequence(m, plan as any)
    const cfg = planCfg(plan)
    const tv = todayView(m, seq, cfg, progress, date)
    const estimate = estimateFinish(m, seq, cfg, date)
    return { m, seq, cfg, tv, progress, estimate }
  }, [m, plan, progress, date])
}

export function PlanSummary({ plan, date }: { plan: Row; date: string }) {
  const { t, go } = useApp()
  const s = usePlanState(plan, date)
  return <Card title={plan.title} icon={plan.riwaya === 'warsh' ? '🟢' : '🔵'} onClick={() => go({ id: 'plan:' + plan.id })}>
    <small className="tag">{t('riwaya_' + plan.riwaya)}</small>
    {s ? <PlanNumbers s={s} /> : <p className="muted">…</p>}
  </Card>
}
function rangeText(t: any, m: Mushaf, seq: number[], a: number, b: number) {
  const r = describeRange(m, seq, a, b)
  if (!r) return '—'
  return `${m.surah(r.from.surah).name_ar} ${r.from.ayah} ← ${m.surah(r.to.surah).name_ar} ${r.to.ayah} · ${r.ayahs} ${t('ayahs')} · ${t('page')} ${r.pageFrom}${r.pageTo !== r.pageFrom ? '–' + r.pageTo : ''}`
}
function PlanNumbers({ s }: { s: NonNullable<ReturnType<typeof usePlanState>> }) {
  const { t } = useApp()
  const { m, seq, tv } = s
  const pct = seq.length ? tv.pointer / seq.length : 0
  return <div className="plan-nums">
    <div className="bar"><i style={{ width: `${pct * 100}%` }} /></div>
    <small>{Math.round(pct * 100)}% · {tv.pointer}/{seq.length} {t('ayahs')}</small>
    {tv.finished ? <p>🎉 {t('plan_finished')}</p> : <>
      <p><b>{t('required_today')}:</b> {tv.isPracticeDay ? rangeText(t, m, seq, tv.requiredFrom, tv.requiredTo) : t('not_practice_day')}</p>
      <p><b>{t('done_today')}:</b> {tv.doneToday} · <b>{t('remaining')}:</b> {tv.remaining}{tv.overdue > 0 && <> · <span className="warn">{t('overdue')}: {tv.overdue}</span></>}</p>
      {seq[tv.pointer] !== undefined && tv.pointer > 0 && <p className="muted small">{t('last_position')}: {m.surah(m.keyOf(seq[Math.max(0, tv.pointer - 1)]).surah).name_ar} {m.keyOf(seq[Math.max(0, tv.pointer - 1)]).ayah}</p>}
    </>}
  </div>
}

export function QuranTodayCard({ date, weekDays }: { date: string; weekDays?: string[] }) {
  const { t, go } = useApp()
  const plans = useRows('quran_plans', p => p.status === 'active')
  return <Card title={weekDays ? t('quran_week') : t('quran_today')} icon="📗" action={<Btn kind="ghost" onClick={() => go({ domain: 'worship', sub: 'quran' })}>›</Btn>}>
    {plans.length ? plans.map(p => <MiniPlan key={p.id} plan={p} date={date} week={weekDays} />) : <Empty>{t('add_quran_plan_hint')}</Empty>}
  </Card>
}
function MiniPlan({ plan, date, week }: { plan: Row; date: string; week?: string[] }) {
  const { t, go } = useApp()
  const s = usePlanState(plan, date)
  if (!s) return <p className="muted">…</p>
  if (week) {
    return <div className="mini-plan" onClick={() => go({ domain: 'worship', sub: 'quran', id: 'plan:' + plan.id })}>
      <b>{plan.title}</b> <small className="muted">({t('tr_' + plan.track)})</small>
      <ul className="simple small">{week.map(d => { const tv = todayView(s.m, s.seq, s.cfg, s.progress, d); return tv.isPracticeDay ? <li key={d}>{fmtDate(d, useApp().lang, { weekday: 'short' })}: {rangeText(t, s.m, s.seq, tv.requiredFrom, tv.requiredTo)}</li> : null })}</ul>
    </div>
  }
  return <div className="mini-plan" onClick={() => go({ domain: 'worship', sub: 'quran', id: 'plan:' + plan.id })}>
    <b>{plan.title}</b> <small className="muted">· {t('tr_' + plan.track)} · {t('riwaya_' + plan.riwaya)}</small>
    <PlanNumbers s={s} />
    <TodaySteps plan={plan} s={s} date={date} />
    {s.tv.remaining > 0 && <Btn kind="primary">{t('continue')}</Btn>}
  </div>
}

export interface PlanPreset { title?: string; direction?: 'forward' | 'backward_surahs'; by?: RangeBy; a?: number; b?: number; unitKey?: string; targetDays?: number }
export type RangeBy = 'all' | 'juz' | 'surah' | 'page' | 'ayah'
/** Converts a «من… إلى…» choice by juz / surah / page into an ayah range. */
export function rangeOf(m: Mushaf, by: RangeBy, a: number, b: number) {
  const lo = Math.min(a, b), hi = Math.max(a, b), last = m.ayahCount - 1
  let i = 0, j = last
  if (by === 'juz') { i = m.firstAyahOf('juz', lo); j = hi >= 30 ? last : m.firstAyahOf('juz', hi + 1) - 1 }
  else if (by === 'surah') { i = m.index(lo, 1); j = m.index(hi, m.surah(hi).ayah_count) }
  else if (by === 'page') { i = m.firstAyahOfPage(lo); j = hi >= m.pageCount ? last : m.firstAyahOfPage(hi + 1) - 1 }
  return { from: m.keyOf(i), to: m.keyOf(j) }
}
export function PlanForm({ track, onClose, plan, owner, onSaved, preset, dreamId }: { track: Track; onClose: () => void; plan?: Row; owner?: string | null; onSaved?: (id: string) => void; preset?: PlanPreset; dreamId?: string }) {
  const { t, store, today, go, profile, toast } = useApp()
  const kids = useRows('people', p => p.relation === 'son' || p.relation === 'daughter' || p.relation === 'child')
  const lastSeg = (plan?.segments || []).slice(-1)[0] || {}
  const [ownerId, setOwnerId] = useState<string>(plan?.owner_id || owner || '')
  const [farPerDay, setFarPerDay] = useState(Number(plan?.far_per_day) || (owner ? 2 : 5))
  const [means, setMeans] = useState<Means>(plan?.means || { methods: track === 'hifz' ? { listen: 3, repeat: 10 } : {}, listener: 'l_alone', near_days: 7 })
  const [riwaya, setRiwaya] = useState<Riwaya>(plan?.riwaya || profile.default_riwaya || 'hafs')
  const { m } = useMushaf(riwaya)
  const [title, setTitle] = useState(plan?.title || preset?.title || t('tr_' + track))
  const [why, setWhy] = useState(plan?.why || '')
  const [crit, setCrit] = useState(plan?.success_criteria || t('qg_default_crit_' + track))
  const [layers, setLayers] = useState<string[]>(plan?.layers || (track === 'hifz' ? ['tajweed', 'tadabbur'] : track === 'tadabbur' ? ['fahm', 'tadabbur'] : []))
  const [direction, setDirection] = useState<'forward' | 'backward_surahs'>(plan ? (plan.direction === 'backward_surahs' ? 'backward_surahs' : 'forward') : preset?.direction || (track === 'hifz' ? 'backward_surahs' : 'forward'))
  const [by, setBy] = useState<RangeBy>(plan?.scope?.by || (plan?.range ? 'ayah' : preset?.by || 'all'))
  const [ra, setRa] = useState(plan?.scope?.a ?? preset?.a ?? 30), [rb, setRb] = useState(plan?.scope?.b ?? preset?.b ?? 30)
  const [mode, setMode] = useState<'pace' | 'target'>(plan ? (lastSeg.target_date ? 'target' : 'pace') : preset?.targetDays ? 'target' : 'pace')
  const presetKey = (u: any) => Object.keys(UNIT_PRESETS).find(k => UNIT_PRESETS[k].type === u?.type && UNIT_PRESETS[k].n === u?.n)
  const [unitKey, setUnitKey] = useState(plan ? (presetKey(lastSeg.unit) || (lastSeg.unit ? 'custom' : 'page1')) : preset?.unitKey || 'page1')
  const [customType, setCustomType] = useState<'ayah' | 'page'>(lastSeg.unit?.type === 'page' ? 'page' : 'ayah')
  const [customN, setCustomN] = useState(lastSeg.unit?.n || 3)
  const [target, setTarget] = useState(lastSeg.target_date || addDays(today, preset?.targetDays || 90))
  const [days, setDays] = useState<string[]>(plan ? (plan.practice_days || []).map(String) : ['0', '1', '2', '3', '4', '5', '6'])
  const [start, setStart] = useState(today)
  const [rFrom, setRFrom] = useState(plan?.range?.from || { surah: 1, ayah: 1 }); const [rTo, setRTo] = useState(plan?.range?.to || { surah: 114, ayah: 6 })
  const memo = useRows('items', r => r.id === memoId(ownerId || null, riwaya), [ownerId, riwaya])[0]
  const progress = useRows('quran_progress', r => !!plan && r.plan_id === plan.id, [plan?.id])
  const [skip, setSkip] = useState<number[] | null>(plan ? (plan.skip_surahs || []) : null)
  const unit: Unit = unitKey === 'custom' ? { type: customType, n: customN } : UNIT_PRESETS[unitKey]
  const range = useMemo(() => { if (!m) return undefined; try { return by === 'all' ? undefined : by === 'ayah' ? { from: rFrom, to: rTo } : rangeOf(m, by, ra, rb) } catch { return undefined } }, [m, by, ra, rb, rFrom, rTo])
  // For a new hifz plan, surahs already fully memorized in «محفوظي» are skipped (they go to review, not new memorization).
  const autoSkip = useMemo(() => {
    if (!m || track !== 'hifz') return []
    const pages = (memo?.pages || {}) as Record<string, { s: string }>
    const surahs = [...new Set(planSequence(m, { direction, range }).map(i => m.surahOfAyah[i]))]
    return surahs.filter(n => pagesOf(m, 'surah', n).every(p => pages[p] && pages[p].s !== 'learning'))
  }, [m, memo, direction, range, track])
  const skipList = skip ?? autoSkip
  const preview = useMemo(() => {
    if (!m) return null
    try {
      const seq = planSequence(m, { direction, range, skip_surahs: skipList })
      if (!seq.length) return null
      const cfg: PlanConfig = { direction, range, practice_days: days.map(Number), start_date: start, segments: [{ from_date: start, base_index: 0, ...(mode === 'pace' ? { unit } : { target_date: target }) }] }
      const first = chunkEnd(m, seq, 0, mode === 'pace' ? unit : { type: 'ayah', n: 1 })
      const a = m.keyOf(seq[0]), b = m.keyOf(seq[seq.length - 1])
      return { seq, cfg, first, finish: estimateFinish(m, seq, cfg, start), a, b, surahs: new Set(seq.map(i => m.surahOfAyah[i])).size }
    } catch { return null }
  }, [m, direction, range, skipList, days, start, mode, unitKey, customType, customN, target])
  const save = async () => {
    if (!preview || !m) return
    const goalPatch = { title, why: why.trim(), success_criteria: crit.trim(), layers, means, practice_days: days.map(Number), owner_id: ownerId || null, scope: { by, a: ra, b: rb }, ...(track === 'hifz' ? { far_per_day: farPerDay } : {}) }
    const pace = mode === 'pace' ? { unit } : { target_date: target }
    let id = plan?.id
    if (plan) {
      const seqPatch = { direction, range: range ?? null, skip_surahs: skipList }
      if (seqKey({ ...plan }) !== seqKey({ ...plan, ...seqPatch })) rebasePlan(store, m, plan, progress, { ...goalPatch, ...seqPatch, segment: pace }, today, memo)
      else {
        const paceChanged = JSON.stringify(lastSeg.unit || null) !== JSON.stringify(mode === 'pace' ? unit : null) || (lastSeg.target_date || null) !== (mode === 'target' ? target : null)
        const cfg: PlanConfig = { direction: plan.direction, range: plan.range, practice_days: days.map(Number), start_date: plan.start_date, segments: plan.segments }
        const segments = paceChanged ? changePace(m, planSequence(m, plan as any), cfg, progress, today, pace).config.segments : plan.segments
        store.save('quran_plans', { id: plan.id, ...goalPatch, segments })
      }
      if (plan.dream_id) store.save('paths', { id: plan.dream_id, title, why: why.trim(), success_criteria: crit.trim(), target_date: mode === 'target' ? target : null })
      toast('✓ ' + t('qg_saved')); onClose(); return
    }
    let goal = dreamId
    if (!goal) { goal = crypto.randomUUID(); await store.save('paths', { id: goal, stage: 'plan', kind: 'dream', title, why: why.trim(), success_criteria: crit.trim(), target_date: mode === 'target' ? target : null, dest: 'worship', icon: '📗' }) }
    const row = await store.save('quran_plans', { riwaya, track, status: 'active', ...preview.cfg, ...goalPatch, direction, range: range ?? null, skip_surahs: skipList, dream_id: goal, ...(track === 'hifz' ? { review: {} } : {}) })
    id = row.id
    onClose(); if (onSaved) onSaved(id!); else go({ id: 'plan:' + id })
  }
  const nm = (k: { surah: number; ayah: number }) => m ? `${m.surah(k.surah).name_ar}${k.ayah > 1 && k.ayah < m.surah(k.surah).ayah_count ? ' ' + k.ayah : ''}` : ''
  return <Modal title={(plan ? '✎ ' : '＋ ') + t('tr_' + track)} onClose={onClose}>
    <div className="form">
      <Field label={t('title')}><input value={title} onChange={e => setTitle(e.target.value)} /></Field>
      {kids.length > 0 && <Field label={t('hz_for')}><div className="chips"><button type="button" className={`chip ${!ownerId ? 'on' : ''}`} onClick={() => { setOwnerId(''); setFarPerDay(5) }}>🤍 {t('hz_me')}</button>{kids.map(k => <button type="button" key={k.id} className={`chip ${ownerId === k.id ? 'on' : ''}`} onClick={() => { setOwnerId(k.id); setFarPerDay(2); if (title === t('tr_' + track)) setTitle(t('tr_' + track) + ' — ' + k.name) }}>{k.icon || '🧒'} {k.name}</button>)}</div></Field>}
      {!plan && <Field label={t('riwaya')}><Chips options={['hafs', 'warsh'] as const} value={riwaya} onChange={setRiwaya} render={o => t('riwaya_' + o)} /></Field>}

      <h4 className="pf-h">📍 {t('qp_what')}</h4>
      <Chips options={['all', 'juz', 'surah', 'page', 'ayah'] as const} value={by} onChange={v => { setBy(v); setSkip(plan ? skip : null); if (v === 'juz') { setRa(30); setRb(30) } else if (v === 'surah') { setRa(78); setRb(114) } else if (v === 'page') { setRa(1); setRb(20) } }} render={o => t('qb_' + o)} />
      {m && (by === 'juz' || by === 'surah') && <div className="row">{[[ra, setRa, 'from'], [rb, setRb, 'to']].map(([v, set, k]: any) => <Field key={k} label={t(k)}><select value={v} onChange={e => set(Number(e.target.value))}>
        {by === 'juz' ? JUZ_NAMES.map((n, i) => <option key={i} value={i + 1}>{i + 1}. {n}</option>) : m.d.surahs.map(x => <option key={x.number} value={x.number}>{x.number}. {x.name_ar}</option>)}</select></Field>)}</div>}
      {by === 'page' && <div className="row"><Field label={t('from')}><input type="number" min={1} max={604} value={ra} onChange={e => setRa(Math.max(1, Math.min(604, Number(e.target.value) || 1)))} /></Field><Field label={t('to')}><input type="number" min={1} max={604} value={rb} onChange={e => setRb(Math.max(1, Math.min(604, Number(e.target.value) || 1)))} /></Field></div>}
      {by === 'ayah' && m && <div className="row"><AyahPicker m={m} v={rFrom} onChange={setRFrom} label={t('from')} /><AyahPicker m={m} v={rTo} onChange={setRTo} label={t('to')} /></div>}
      {preview && <div className="swap-box">
        <div className="swap-end"><small className="muted">{t('qp_starts')}</small><b>{nm(preview.a)}</b></div>
        <button type="button" className="swap-btn" aria-label={t('qp_swap')} onClick={() => setDirection(direction === 'forward' ? 'backward_surahs' : 'forward')}>⇄</button>
        <div className="swap-end"><small className="muted">{t('qp_ends')}</small><b>{nm(preview.b)}</b></div>
      </div>}
      {preview && <p className="muted small center">{t('qp_size', { s: preview.surahs, a: preview.seq.length })} · {t('dir_' + direction)}</p>}
      {track === 'hifz' && m && skipList.length > 0 && <div className="info-box small">✅ {t('qp_skip', { n: skipList.length })}: {skipList.map(n => m.surah(n).name_ar).join('، ')}
        <button type="button" className="link small" onClick={() => setSkip([])}>{t('qp_skip_none')}</button></div>}

      <h4 className="pf-h">🎯 {t('qg_title')}</h4>
      <Field label={t('qg_why')}><input value={why} onChange={e => setWhy(e.target.value)} placeholder={t('qg_why_ph')} /></Field>
      <Field label={t('dr_success')}><input value={crit} onChange={e => setCrit(e.target.value)} /></Field>
      <Chips options={['target', 'pace'] as const} value={mode} onChange={setMode} render={o => t('qg_mode_' + o)} />
      {mode === 'target' ? <Field label={t('qg_deadline')}><input type="date" value={target} onChange={e => setTarget(e.target.value)} /></Field> : <>
        <Chips options={[...Object.keys(UNIT_PRESETS), 'custom'] as any} value={unitKey as any} onChange={setUnitKey} render={(o: string) => t('u_' + o)} />
        {unitKey === 'custom' && <div className="row"><input type="number" min={1} value={customN} onChange={e => setCustomN(Number(e.target.value))} className="num" />
          <select value={customType} onChange={e => setCustomType(e.target.value as any)}><option value="ayah">{t('ayahs')}</option><option value="page">{t('pages')}</option></select></div>}
        {riwaya === 'warsh' && unitKey === 'quarter' && <p className="muted small">{t('warsh_quarter_note')}</p>}
      </>}
      <Field label={t('practice_days')}><Chips multi options={['6', '0', '1', '2', '3', '4', '5'] as const} value={days as any} onChange={setDays} render={o => t('wd_' + o)} /></Field>
      {!plan && <Field label={t('start_date')}><input type="date" value={start} onChange={e => setStart(e.target.value)} /></Field>}

      <h4 className="pf-h">🧩 {t('qp_layers')}</h4>
      <p className="muted small">{t('qp_layers_hint')}</p>
      <Chips multi options={LAYERS} value={layers as any} onChange={setLayers} render={o => (layers.includes(o) ? layers.indexOf(o) + 1 + '. ' : '') + t('qly_' + o)} />

      <h4 className="pf-h">🧰 {t('qm2_title')}</h4>
      <p className="muted small">{t('qm2_hint')}</p>
      <MeansFields means={means} set={setMeans} track={track} farPerDay={farPerDay} setFarPerDay={setFarPerDay} />
      {preview && m && <div className="info-box">
        {!plan && <p><b>{t('first_session')}:</b> {rangeText(t, m, preview.seq, 0, preview.first)}</p>}
        <p><b>{t('expected_finish')}:</b> {preview.finish || '—'}</p>
        {plan && <p className="small">{t('qp_edit_keeps')}</p>}
      </div>}
      <div className="row end">
        {plan && <Btn kind="ghost" onClick={() => { store.save('quran_plans', { id: plan.id, status: plan.status === 'archived' ? 'active' : 'archived' }); onClose() }}>{plan.status === 'archived' ? t('unarchive') : t('archive')}</Btn>}
        <Btn onClick={onClose}>{t('cancel')}</Btn><Btn kind="primary" onClick={save} disabled={!preview}>{t('save')}</Btn></div>
    </div>
  </Modal>
}
function AyahPicker({ m, v, onChange, label }: { m: Mushaf; v: { surah: number; ayah: number }; onChange: (v: { surah: number; ayah: number }) => void; label: string }) {
  return <Field label={label}><div className="row">
    <select value={v.surah} onChange={e => onChange({ surah: Number(e.target.value), ayah: 1 })}>{m.d.surahs.map(s => <option key={s.number} value={s.number}>{s.number}. {s.name_ar}</option>)}</select>
    <input type="number" className="num" min={1} max={m.surah(v.surah).ayah_count} value={v.ayah} onChange={e => onChange({ ...v, ayah: Math.min(m.surah(v.surah).ayah_count, Math.max(1, Number(e.target.value))) })} />
  </div></Field>
}

export function PlanScreen({ planId }: { planId: string }) {
  const { t, nav, go, today } = useApp()
  const plan = useRows('quran_plans', p => p.id === planId)[0]
  const s = usePlanState(plan, nav.date > today ? today : nav.date)
  const [settings, setSettings] = useState(false)
  if (!plan) return <Empty>…</Empty>
  return <div>
    <div className="row between">
      <Btn kind="ghost" onClick={() => go({ sub: 'qplans', id: undefined })}>‹ {t('w_qplans')}</Btn>
      <Btn kind="ghost" onClick={() => setSettings(true)}>✎ {t('edit')}</Btn>
    </div>
    <h2>{plan.title} <small className="tag">{t('riwaya_' + plan.riwaya)}</small>{plan.status === 'done' && <small className="tag">🏆</small>}</h2>
    {s && plan.track === 'wird' && <Card icon="📗" title={t('required_today')}><b>{s.tv.finished ? t('plan_finished') : s.tv.isPracticeDay ? rangeText(t,s.m,s.seq,s.tv.requiredFrom,s.tv.requiredTo) : t('not_practice_day')}</b><p>{t('wird_read_tip')}</p></Card>}
    {s && plan.track === 'wird' && <Reader riwaya={plan.riwaya} scope={'plan:' + plan.id} plan={plan} planState={s} />}
    <details open={plan.track !== 'wird'}><summary>{t('plan_details_history')}</summary>
    {s && <GoalCard plan={plan} s={s} onEdit={() => setSettings(true)} />}
    {s && <Card title={t('qpl_today')} icon="☀️"><PlanNumbers s={s} /><TodaySteps plan={plan} s={s} date={nav.date > today ? today : nav.date} /></Card>}
    {s && plan.track === 'hifz' && <HifzReview plan={plan} s={s} />}
    {s && <SurahBoard plan={plan} s={s} />}
    {s && <PlanLog plan={plan} s={s} />}
    {s && plan.track !== 'wird' && <Reader riwaya={plan.riwaya} scope={'plan:' + plan.id} plan={plan} planState={s} />}
    </details>
    {settings && <PlanForm track={plan.track} plan={plan} onClose={() => setSettings(false)} />}
  </div>
}
/** Mushaf reader: page navigation by surah/ayah/page/juz/hizb/quarter, font size, night mode, auto-saved position. */
export function Reader({ riwaya, scope, plan, planState }: { riwaya: Riwaya; scope: string; plan?: Row; planState?: any }) {
  const { t, store, nav } = useApp()
  const { m, err } = useMushaf(riwaya)
  const posId = keyId('qpos', scope)
  const pos = useRows('quran_positions', r => r.id === posId)[0]
  const [page, setPage] = useState<number | null>(null)
  const [size, setSize] = useState<number>(() => Number(localStorage.getItem('q_size') || 26))
  const [night, setNight] = useState(() => localStorage.getItem('q_night') === '1')
  const [sel, setSel] = useState<number | null>(null)
  const [jump, setJump] = useState(false)
  const restored = useRef(false)
  useEffect(() => {
    if (!m || restored.current) return
    if (pos) { setPage(pos.page); restored.current = true; return }
    if (plan && planState) { const i = planState.seq[Math.min(planState.tv.pointer, planState.seq.length - 1)]; setPage(m.pageOfAyah[i]); restored.current = true; return }
    setPage(1); restored.current = true
  }, [m, pos, plan, planState])
  const savePos = (p: number, ayahIdx?: number) => {
    if (!m) return
    const i = ayahIdx ?? m.firstAyahOfPage(p)
    const k = m.keyOf(i)
    store.save('quran_positions', { id: posId, scope_key: scope, riwaya, surah: k.surah, ayah: k.ayah, page: p })
  }
  const goPage = (p: number) => { if (!m) return; const q = Math.max(1, Math.min(m.pageCount, p)); setPage(q); savePos(q) }
  useEffect(() => { localStorage.setItem('q_size', String(size)) }, [size])
  useEffect(() => { localStorage.setItem('q_night', night ? '1' : '0') }, [night])
  if (err) return <p className="warn-box">{t('quran_load_error')}</p>
  if (!m || page === null) return <p className="muted">{t('loading_mushaf')}</p>
  const ayahs = m.ayahsOnPage(page)
  const inPlan = planState ? new Set<number>(planState.seq) : null
  const required = planState ? new Set<number>(planState.seq.slice(planState.tv.requiredFrom, planState.tv.requiredTo)) : null
  const doneSet = planState ? new Set<number>(planState.seq.slice(0, planState.tv.pointer)) : null
  const fontFamily = riwaya === 'warsh' ? 'KFGQPC Warsh' : 'KFGQPC Hafs'
  const completeUntil = (i: number) => {
    if (!planState || !plan) return
    const at = planState.seq.indexOf(i)
    const ptr = planState.tv.pointer
    if (at < ptr) return alert(t('already_completed'))
    store.save('quran_progress', { plan_id: plan.id, log_date: nav.date, from_index: ptr, to_index: at + 1, day_complete: at + 1 >= planState.tv.requiredTo, at: new Date().toISOString(), listener: plan.means?.listener || 'l_alone', methods: plan.steps?.date === nav.date ? plan.steps.done : [] })
    savePos(page, i); setSel(null)
  }
  return <div className={`reader ${night ? 'night' : ''}`}>
    <div className="reader-bar">
      <Btn kind="ghost" onClick={() => goPage(page + 1)} aria-label={t('next_page')}>›</Btn>
      <button className="link" onClick={() => setJump(true)}>{t('page')} {page} · {t('juz')} {m.juzOfAyah[ayahs[0]]} · {m.surah(m.surahOfAyah[ayahs[0]]).name_ar}</button>
      <Btn kind="ghost" onClick={() => goPage(page - 1)} aria-label={t('prev_page')}>‹</Btn>
      <span className="spacer" />
      <Btn kind="ghost" onClick={() => setSize(s => Math.max(16, s - 2))}>A−</Btn>
      <Btn kind="ghost" onClick={() => setSize(s => Math.min(48, s + 2))}>A+</Btn>
      <Btn kind="ghost" onClick={() => setNight(n => !n)} aria-label={t('night_mode')}>{night ? '☀️' : '🌙'}</Btn>
    </div>
    <div className="mushaf" style={{ fontSize: size, fontFamily }} dir="rtl" lang="ar">
      {ayahs.map(i => {
        const k = m.keyOf(i); const s = m.surah(k.surah)
        const head = s.first_ayah === i
        const basm = m.basmalahBefore(i)
        return <span key={i}>
          {head && <span className="surah-head">سُورَةُ {s.name_ar}</span>}
          {head && basm && <span className="basmala">{basm}</span>}
          <span className={`ayah ${required?.has(i) ? 'req' : ''} ${doneSet?.has(i) ? 'done' : ''} ${inPlan && !inPlan.has(i) ? 'out' : ''} ${pos && pos.surah === k.surah && pos.ayah === k.ayah ? 'bookmark' : ''} ${sel === i ? 'sel' : ''}`}
            onClick={() => setSel(sel === i ? null : i)}>{m.text(i)} <span className="ayah-no">﴿{arNum(k.ayah)}﴾</span> </span>
        </span>
      })}
    </div>
    {sel !== null && <div className="ayah-menu">
      <b>{m.surah(m.keyOf(sel).surah).name_ar} {m.keyOf(sel).ayah}</b>
      <Btn onClick={() => { savePos(page, sel); setSel(null) }}>🔖 {t('stopped_here')}</Btn>
      {planState && inPlan?.has(sel) && <Btn kind="primary" onClick={() => completeUntil(sel)}>✓ {t('completed_until_here')}</Btn>}
      <TadabburBtn riwaya={riwaya} idx={sel} m={m} />
    </div>}
    <div className="row between"><Btn onClick={() => goPage(page + 1)}>› {t('next_page')}</Btn><small className="muted">{t('position_autosaved')}{store.isPending('quran_positions', posId) ? ' ⏳' : ' ✓'}</small><Btn onClick={() => goPage(page - 1)}>{t('prev_page')} ‹</Btn></div>
    {jump && <JumpDialog m={m} onClose={() => setJump(false)} onGo={p => { goPage(p); setJump(false) }} />}
  </div>
}
function TadabburBtn({ riwaya, idx, m }: { riwaya: Riwaya; idx: number; m: Mushaf }) {
  const { t, store } = useApp()
  const k = m.keyOf(idx)
  const notes = useRows('tadabbur_notes', r => r.riwaya === riwaya && r.surah === k.surah && r.ayah === k.ayah, [idx])
  const [open, setOpen] = useState(false)
  const id = notes[0]?.id || keyId('tadabbur', riwaya, String(k.surah), String(k.ayah))
  return <>
    <Btn onClick={() => setOpen(true)}>💭 {t('tadabbur_note')}{notes.length ? ' •' : ''}</Btn>
    {open && <Modal title={`💭 ${m.surah(k.surah).name_ar} ${k.ayah}`} onClose={() => setOpen(false)}>
      <p className="quran-text">{m.text(idx)}</p>
      <AutoText rows={6} value={notes[0]?.body || ''} onSave={v => store.save('tadabbur_notes', { id, riwaya, surah: k.surah, ayah: k.ayah, body: v })} placeholder={t('tadabbur_placeholder')} />
    </Modal>}
  </>
}
function JumpDialog({ m, onClose, onGo }: { m: Mushaf; onClose: () => void; onGo: (p: number) => void }) {
  const { t } = useApp()
  const [s, setS] = useState(1); const [a, setA] = useState(1); const [p, setP] = useState(1)
  const [j, setJ] = useState(1); const [h, setH] = useState(1); const [q, setQ] = useState(1)
  return <Modal title={t('go_to')} onClose={onClose}>
    <div className="form">
      <div className="row"><select value={s} onChange={e => { setS(Number(e.target.value)); setA(1) }}>{m.d.surahs.map(x => <option key={x.number} value={x.number}>{x.number}. {x.name_ar}</option>)}</select>
        <input type="number" className="num" min={1} max={m.surah(s).ayah_count} value={a} onChange={e => setA(Number(e.target.value))} />
        <Btn onClick={() => onGo(m.pageOfAyah[m.index(s, Math.min(a, m.surah(s).ayah_count))])}>{t('surah_ayah')}</Btn></div>
      <div className="row"><input type="number" className="num" min={1} max={m.pageCount} value={p} onChange={e => setP(Number(e.target.value))} /><Btn onClick={() => onGo(p)}>{t('page')}</Btn></div>
      <div className="row"><input type="number" className="num" min={1} max={30} value={j} onChange={e => setJ(Number(e.target.value))} /><Btn onClick={() => onGo(m.pageOfAyah[m.firstAyahOf('juz', j)])}>{t('juz')}</Btn></div>
      <div className="row"><input type="number" className="num" min={1} max={60} value={h} onChange={e => setH(Number(e.target.value))} /><Btn onClick={() => onGo(m.pageOfAyah[m.firstAyahOf('hizb', h)])}>{t('hizb')}</Btn></div>
      <div className="row"><input type="number" className="num" min={1} max={240} value={q} onChange={e => setQ(Number(e.target.value))} /><Btn onClick={() => onGo(m.pageOfAyah[m.firstAyahOf('quarter', q)])}>{t('quarter')}</Btn></div>
      <details><summary>{t('surah_index')}</summary><ul className="surah-index">{m.d.surahs.map(x => <li key={x.number} onClick={() => onGo(m.pageOfAyah[x.first_ayah])}><span>{x.number}</span> {x.name_ar} <small className="muted">{x.ayah_count} · {t('page')} {m.pageOfAyah[x.first_ayah]}</small></li>)}</ul></details>
    </div>
  </Modal>
}
export { weekday }

// ───────────── hifz review (near + far) and the family circle ─────────────
export function useHifz(plan: Row | undefined, date: string) {
  const s = usePlanState(plan, date)
  // The «محفوظي» map of the same person and riwaya: pages already memorized before the plan go straight into far review; weak ones come first.
  const memo = useRows('items', r => !!plan && r.id === memoId(plan.owner_id, plan.riwaya), [plan?.owner_id, plan?.riwaya])[0]
  return useMemo(() => {
    if (!s || !plan) return null
    const { m, seq, progress } = s
    const learnt = progress.filter((p: Row) => !p.review_page)
    const prior: number[] = []
    if (plan.prior_surahs) { const [a, b] = plan.prior_surahs; const set = new Set<number>(); for (let i = 0; i < m.ayahCount; i++) { const su = m.surahOfAyah[i]; if (su >= a && su <= b) set.add(m.pageOfAyah[i]) } prior.push(...set) }
    const state: Record<string, any> = { ...(plan.review || {}) }
    for (const [pg, v] of Object.entries((memo?.pages || {}) as Record<string, { s: string }>)) {
      if (v.s === 'learning') continue
      prior.push(Number(pg))
      if (v.s === 'weak' && !state[pg]) state[pg] = { lapses: 1, ease: 2.0 }
    }
    const mem = memorizedPages(learnt as any, i => m.pageOfAyah[seq[i]], [...new Set(prior)])
    const day = hifzDay(mem, state, date, Number(plan.far_per_day || 5), Number(plan.means?.near_days || 7))
    const doneToday = new Set(progress.filter((p: Row) => p.review_page && p.log_date === date && !p.deleted_at).map((p: Row) => Number(p.review_page)))
    return { s, mem, day, doneToday, surahOfPage: (pg: number) => { for (let i = 0; i < m.ayahCount; i++) if (m.pageOfAyah[i] === pg) return m.surah(m.surahOfAyah[i]).name_ar; return '' } }
  }, [s, plan, date])
}
export function HifzReview({ plan, s: _s, compact }: { plan: Row; s?: any; compact?: boolean }) {
  const { t, store, nav, today, toast } = useApp()
  const date = nav.date > today ? today : nav.date
  const h = useHifz(plan, date)
  if (!h) return null
  const { day, doneToday } = h
  const all = [...day.near.map(p => ({ p, layer: 'near' })), ...day.far.map(p => ({ p, layer: 'far' }))]
  const left = all.filter(x => !doneToday.has(x.p))
  const grade = (p: number, g: 'solid' | 'slips' | 'forgot') => {
    store.save('quran_plans', { id: plan.id, review: { ...(plan.review || {}), [p]: gradePage((plan.review || {})[p], g, date) } })
    store.save('quran_progress', { plan_id: plan.id, log_date: date, from_index: 0, to_index: 0, review_page: p, grade: g })
    toast(g === 'solid' ? '✓ ' + t('hz_solid') : g === 'slips' ? t('hz_slips') : t('hz_forgot_toast'))
  }
  return <Card title={t('hz_review_today')} icon="🔁">
    {!all.length ? <p className="muted small">{h.mem.size ? t('hz_nothing_due') : t('hz_start_first')}</p> : <>
      <p className="small">{t('hz_counts', { near: day.near.length, far: day.far.length, left: left.length })}</p>
      {(compact ? left.slice(0, 3) : all).map(({ p, layer }) => <div key={p} className={`hz-row ${doneToday.has(p) ? 'done' : ''}`}>
        <span className="hz-pg">{layer === 'near' ? '🆕' : '🔄'} {t('page')} {p} <small className="muted">{h.surahOfPage(p)}</small></span>
        {doneToday.has(p) ? <small className="muted">✓</small> : <span className="hz-btns">
          <button onClick={() => grade(p, 'solid')} title={t('hz_solid')}>✓</button>
          <button onClick={() => grade(p, 'slips')} title={t('hz_slips')}>〰</button>
          <button onClick={() => grade(p, 'forgot')} title={t('hz_forgot')}>✗</button></span>}
      </div>)}
      {day.weak.length > 0 && !compact && <p className="warn small">⚠ {t('hz_weak', { p: day.weak.join('، ') })}</p>}
      {!compact && <p className="muted small">{t('hz_legend')}</p>}
    </>}
  </Card>
}
export function FamilyCircle() {
  const { t, go } = useApp()
  const plans = useRows('quran_plans', p => p.track === 'hifz' && p.status === 'active')
  const people = useRows('people')
  if (plans.length < 2 && !plans.some(p => p.owner_id)) return null
  return <Card title={t('hz_circle')} icon="👨‍👩‍👧" className="circle-card">
    <ul className="simple">{plans.map(p => { const who = people.find(x => x.id === p.owner_id); return <li key={p.id} onClick={() => go({ id: 'plan:' + p.id })}>
      <b>{who ? (who.icon || '🧒') + ' ' + who.name : '🤍 ' + t('hz_me')}</b> — <CircleLine plan={p} /></li> })}</ul>
    <p className="muted small">{t('hz_circle_hint')}</p>
  </Card>
}
function CircleLine({ plan }: { plan: Row }) {
  const { t, today } = useApp()
  const h = useHifz(plan, today)
  if (!h) return <small>…</small>
  const total = h.day.near.length + h.day.far.length, done = [...h.doneToday].length
  return <small className="muted">{h.s.tv.remaining > 0 ? t('hz_new_left') + ' · ' : '🆕✓ · '}{t('hz_rev_progress', { d: Math.min(done, total), n: total })}</small>
}

/** Everything religious she is building, wherever it lives: faith projects, Quran plans, religious learning, challenges. */
function FaithProjects() {
  const { t, go } = useApp()
  const projects = useRows('items', r => r.kind === 'note' && r.rec === 'project' && r.ptype === 'faith' && !r.deleted_at)
  const plans = useRows('quran_plans', p => p.status !== 'archived')
  const tracks = useRows('items', r => r.kind === 'note' && r.rec === 'subject' && r.ltype === 'religious' && r.status !== 'done')
  const habits = useRows('items', r => r.domain === 'worship' && !!r.recurrence && r.kind !== 'note' && !r.deleted_at)
  return <div className="grid2">
    <Card title={t('fp_title')} icon="🎯" action={<Btn kind="ghost" onClick={() => go({ domain: 'work', sub: 'projects-faith', id: undefined })}>＋</Btn>}>
      {projects.length ? <ul className="simple">{projects.map(p => <li key={p.id} onClick={() => go({ domain: 'work', sub: 'projects-faith', id: p.id })}>{p.icon || '🕌'} {p.title} <small className="muted">{t('ps_' + (p.status || 'active'))}</small></li>)}</ul> : <p className="muted small">{t('fp_empty')}</p>}
    </Card>
    <Card title={t('fp_quran')} icon="📗">{plans.length ? <ul className="simple">{plans.map(p => <li key={p.id} onClick={() => go({ sub: 'quran', id: 'plan:' + p.id })}>{p.title} <small className="muted">{t('tr_' + p.track)}</small></li>)}</ul> : <p className="muted small">{t('add_quran_plan_hint')}</p>}</Card>
    <Card title={t('fp_learning')} icon="🎓">{tracks.length ? <ul className="simple">{tracks.map(x => <li key={x.id} onClick={() => go({ domain: 'learning', sub: 'study', id: x.id })}>{x.icon || '📿'} {x.title}</li>)}</ul> : <p className="muted small">{t('fp_learning_empty')}</p>}</Card>
    <Card title={t('fp_habits')} icon="🔁"><HabitStarters list={FAITH_HABITS} domain="worship" />{habits.length ? <ul className="simple">{habits.map(h => <li key={h.id}>🔁 {h.title}{h.challenge_days ? <small className="muted"> · 🎯 {t('ch_days', { n: h.challenge_days })}</small> : null}</li>)}</ul> : <p className="muted small">{t('fp_habits_empty')}</p>}</Card>
  </div>
}
