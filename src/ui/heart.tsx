// «قلبي»: four clear parts — my journal (with mood, gratitude, one reflection a day) · my needs · what brings me back · my library.
import { useMemo, useState } from 'react'
import { REFLECTION_QUESTIONS_AR, whisperOfDay } from '../content/library'
import { HEART_LIBRARY, NEEDS, RESTORE_STARTERS, libraryFor, type LibItem } from '../content/heart'
import { diffDays } from '../lib/dates'
import { inPause } from '../lib/lifelog'
import { cycleStats, phaseOf } from '../lib/repro'
import type { Row } from '../lib/tables'
import { Btn, Card, Empty, Modal, fmtDate, keyId, useApp, useRows } from './core'
import { ItemForm } from './items'
import { JournalScreen } from './journal'
import { MoodQuick, GratitudeQuick } from './hamasat'
import { useRecs, useSaveRec } from './records'
import { SmartField, TagText } from './web'
import { PauseCard } from './pauses'
import { HEART_HABITS, HabitStarters } from './quickadd'

const PARTS = ['journal', 'needs', 'restore', 'library'] as const

export function HeartScreen() {
  const { t, nav, go, today, lang } = useApp()
  const part = (PARTS as readonly string[]).includes(nav.sub || '') ? nav.sub! : 'journal'
  return <div>
    <PauseCard part="hamasat" />
    <p className="muted small center">🕊️ «{whisperOfDay(today, lang).text}»</p>
    <div className="heart-tabs">{PARTS.map(p => <button key={p} className={p === part ? 'on' : ''} onClick={() => go({ sub: p, id: undefined }, true)}>
      <span>{{ journal: '✍️', needs: '🫶', restore: '🌱', library: '📚' }[p]}</span><small>{t('hp_' + p)}</small></button>)}</div>
    {part === 'journal' && <JournalPart />}
    {part === 'needs' && <NeedsPart />}
    {part === 'restore' && <RestorePart />}
    {part === 'library' && <LibraryPart />}
  </div>
}

function JournalPart() {
  const { t, today } = useApp()
  const day = Math.floor(Date.parse(today) / 864e5)
  const q = REFLECTION_QUESTIONS_AR[((day % REFLECTION_QUESTIONS_AR.length) + REFLECTION_QUESTIONS_AR.length) % REFLECTION_QUESTIONS_AR.length]
  const { store } = useApp()
  const id = keyId('reflect', today, 'daily')
  const e = useRows('journal_entries', r => r.id === id)[0]
  const [v, setV] = useState<string | null>(null)
  return <div>
    <div className="grid2">
      <MoodQuick date={today} />
      <Card title={t('hj_question')} icon="💭"><p className="small"><b>{q}</b></p>
        <SmartField multiline rows={2} value={v ?? e?.body ?? ''} onChange={x => { setV(x); store.save('journal_entries', { id, kind: 'reflection', question: q, body: x, entry_at: today + 'T12:00:00Z', day: today }) }} placeholder={t('hj_answer_ph')} />
      </Card>
      <GratitudeQuick date={today} />
    </div>
    <JournalScreen />
  </div>
}

// ───────────── needs: logged with a date, turned into action, met or not, and the monthly pattern ─────────────
function NeedsPart() {
  const { t, today, lang, profile, setProfile, go } = useApp()
  const save = useSaveRec()
  const needs = useRecs('need').sort((a, b) => String(b.current_date_).localeCompare(String(a.current_date_)))
  const cycle = useRows('cycle_days')
  const [kind, setKind] = useState<string | null>(null)
  const [text, setText] = useState('')
  const [task, setTask] = useState<any>(null)
  const old = useRows('journal_entries', r => r.id === keyId('needs'))[0]
  const open = needs.filter(n => !n.met_on)
  const month = needs.filter(n => String(n.current_date_).slice(0, 7) === today.slice(0, 7))
  const stats = useMemo(() => cycleStats(cycle), [cycle])
  const periodDays = new Set(cycle.filter(c => !c.deleted_at && c.flow === 'period').map(c => c.log_date as string))
  const byKind = NEEDS.map(([k, ic]) => ({ k, ic, n: month.filter(x => x.need === k).length })).filter(x => x.n).sort((a, b) => b.n - a.n)
  const onPeriod = month.filter(n => periodDays.has(n.current_date_) || phaseOf(n.current_date_, stats, periodDays).phase === 'predicted_period').length
  const met = month.filter(n => n.met_on).length
  const add = () => { if (!kind) return; const id = crypto.randomUUID(); save('need', { id, domain: 'hamasat', need: kind, title: t('nd_' + kind), notes: text.trim(), current_date_: today })
    if (kind === 'rest' || kind === 'sleep') setProfile({ minimal_mode: true })
    setKind(null); setText('') }
  const action = (n: Row) => {
    if (n.need === 'help_home') return <Btn kind="ghost" onClick={() => setTask({ kind: 'task', domain: 'home', title: n.notes || t('nd_help_home'), current_date_: today, need_id: n.id })}>🧺 {t('nd_make_task')}</Btn>
    if (n.need === 'talk' || n.need === 'hug') return <Btn kind="ghost" onClick={() => go({ domain: 'family', sub: undefined })}>📞 {t('nd_call')}</Btn>
    if (n.need === 'rest' || n.need === 'sleep' || n.need === 'me_time' || n.need === 'quiet') return <Btn kind="ghost" onClick={() => go({ sub: 'restore' })}>🌱 {t('nd_restore')}</Btn>
    if (n.need === 'faith') return <Btn kind="ghost" onClick={() => go({ domain: 'worship', sub: 'adhkar' })}>🤲 {t('nd_faith')}</Btn>
    return null
  }
  return <div className="grid2">
    <Card title={t('nd_today')} icon="🫶">
      <div className="need-grid">{NEEDS.map(([k, ic]) => <button key={k} className={`chip ${kind === k ? 'on' : ''}`} onClick={() => setKind(kind === k ? null : k)}>{ic} {t('nd_' + k)}</button>)}</div>
      {kind && <><SmartField multiline rows={2} value={text} onChange={setText} placeholder={t('nd_text_ph')} /><div className="row end"><Btn kind="primary" onClick={add}>{t('save')}</Btn></div></>}
      {(kind === 'rest' || kind === 'sleep') && <p className="muted small">{t('nd_rest_hint')}</p>}
    </Card>
    <Card title={t('nd_open')} icon="⏳">
      {open.length ? <ul className="simple">{open.map(n => <li key={n.id} className="need-row">
        <span>{NEEDS.find(x => x[0] === n.need)?.[1]} <b>{t('nd_' + n.need)}</b> <small className="muted">{fmtDate(n.current_date_, lang, { day: 'numeric', month: 'short' })}</small>{n.notes && <><br /><small><TagText text={n.notes} /></small></>}</span>
        <span className="row wrap">{action(n)}<Btn onClick={() => save('need', { ...n, met_on: today })}>✓ {t('nd_met')}</Btn></span>
      </li>)}</ul> : <p className="muted small">{t('nd_none_open')}</p>}
    </Card>
    <Card title={t('nd_pattern')} icon="🔎">
      {month.length ? <>
        <p className="small">{t('nd_month_summary', { n: month.length, m: met })}</p>
        <ul className="simple small">{byKind.map(x => <li key={x.k}>{x.ic} {t('nd_' + x.k)} × {x.n}</li>)}</ul>
        {onPeriod > 1 && <p className="small">🌸 {t('nd_on_period', { n: onPeriod })}</p>}
        {byKind[0] && byKind[0].n >= 3 && <p className="small">💡 {t('nd_insight', { k: t('nd_' + byKind[0].k), n: byKind[0].n })}</p>}
      </> : <p className="muted small">{t('nd_pattern_empty')}</p>}
    </Card>
    <Card title={t('nd_history')} icon="📜">
      {needs.filter(n => n.met_on).length ? <ul className="simple small">{needs.filter(n => n.met_on).slice(0, 12).map(n => <li key={n.id}>✓ {t('nd_' + n.need)} — {fmtDate(n.current_date_, lang, { day: 'numeric', month: 'short' })}{n.met_on !== n.current_date_ ? ` → ${t('nd_after', { n: diffDays(n.current_date_, n.met_on) })}` : ''}</li>)}</ul> : <Empty>{t('nd_history_empty')}</Empty>}
    </Card>
    {old?.body && <Card title={t('nd_old')} icon="📝"><p className="small" style={{ whiteSpace: 'pre-wrap' }}>{old.body}</p></Card>}
    {task && <ItemForm initial={task} onClose={() => setTask(null)} />}
    <span hidden>{String(profile.minimal_mode)}</span>
  </div>
}

// ───────────── what brings me back ─────────────
export function useRestoreList(): { icon: string; t: string }[] {
  const { profile, t } = useApp()
  return profile.restore_list || RESTORE_STARTERS.map(([icon, k]) => ({ icon, t: t(k) }))
}
function RestorePart() {
  const { t, today, lang, profile, setProfile, toast } = useApp()
  const list = useRestoreList()
  const save = useSaveRec()
  const done = useRecs('restore').sort((a, b) => String(b.current_date_).localeCompare(String(a.current_date_)))
  const [n, setN] = useState({ icon: '🌿', t: '' })
  const setList = (l: { icon: string; t: string }[]) => setProfile({ restore_list: l })
  const count = (x: string) => done.filter(d => d.title === x).length
  return <div className="grid2">
    <Card title={t('rs_title')} icon="🌱">
      <p className="muted small">{t('rs_intro')}</p>
      <ul className="restore-list">{list.map((x, i) => <li key={i}>
        <span>{x.icon} {x.t} {count(x.t) > 0 && <small className="muted">×{count(x.t)}</small>}</span>
        <span><Btn kind="ghost" onClick={() => { save('restore', { domain: 'hamasat', title: x.t, icon: x.icon, current_date_: today }); toast('🌱 ' + t('rs_done')) }}>✓ {t('rs_did_it')}</Btn>
          <button className="link" onClick={() => setList(list.filter((_, j) => j !== i))}>✕</button></span></li>)}</ul>
      <div className="row"><input className="icon-in" value={n.icon} onChange={e => setN({ ...n, icon: e.target.value })} /><input value={n.t} onChange={e => setN({ ...n, t: e.target.value })} placeholder={t('rs_add_ph')} /><Btn onClick={() => { if (n.t.trim()) { setList([...list, { icon: n.icon || '🌿', t: n.t.trim() }]); setN({ icon: '🌿', t: '' }) } }}>＋</Btn></div>
      <p className="muted small">{t('rs_where')}</p>
    </Card>
    <Card title={t('hb_heart')} icon="🔥"><HabitStarters list={HEART_HABITS} domain="hamasat" /></Card>
    <Card title={t('rs_history')} icon="📜">
      {done.length ? <ul className="simple small">{done.slice(0, 15).map(d => <li key={d.id}>{d.icon} {d.title} — {fmtDate(d.current_date_, lang, { day: 'numeric', month: 'short' })}</li>)}</ul> : <Empty>{t('rs_history_empty')}</Empty>}
    </Card>
    <span hidden>{String(profile.restore_list?.length)}</span>
  </div>
}

// ───────────── my library: what fits now, with a "try it" action ─────────────
function LibraryPart() {
  const { t, lang, today, profile, setProfile } = useApp()
  const mood = useRows('moods', r => r.log_date === today, [today])[0]
  const cycle = useRows('cycle_days')
  const items = useRows('items')
  const stats = useMemo(() => cycleStats(cycle), [cycle])
  const logged = new Set(cycle.filter(c => !c.deleted_at && c.flow === 'period').map(c => c.log_date as string))
  const ph = phaseOf(today, stats, logged).phase
  const r = profile.repro || {}
  const state = {
    feelings: mood?.feelings || [], energy: mood?.energy, period: ph === 'period' || ph === 'predicted_period',
    postpartum: profile.repro_mode === 'postpartum' && !!r.birth && diffDays(r.birth, today) < 120,
    pause: inPause(today, (profile.pauses || []).map((p: any) => ({ from: p.from, to: p.to || today, days: 0 }))),
    heavy: items.filter(i => i.kind === 'task' && i.current_date_ === today && i.status !== 'done').length >= 8,
  }
  const now = libraryFor(state)
  const favs: string[] = profile.lib_favs || []
  const [act, setAct] = useState<LibItem | null>(null)
  const card = (x: LibItem) => <Card key={x.id} title={x[lang].t} icon={x.icon} action={<button className="link" onClick={() => setProfile({ lib_favs: favs.includes(x.id) ? favs.filter(f => f !== x.id) : [...favs, x.id] })}>{favs.includes(x.id) ? '💜' : '🤍'}</button>}>
    <p className="small">{x[lang].b}</p>{x.act !== 'none' && <Btn onClick={() => setAct(x)}>▶ {t('lb_try_' + x.act)}</Btn>}</Card>
  return <div>
    {now.length > 0 && <><h3 className="sec">✨ {t('lb_now')}</h3><div className="grid2">{now.map(card)}</div></>}
    {favs.length > 0 && <><h3 className="sec">💜 {t('lb_favs')}</h3><div className="grid2">{HEART_LIBRARY.filter(x => favs.includes(x.id)).map(card)}</div></>}
    <h3 className="sec">📚 {t('lb_all')}</h3>
    <div className="grid2">{HEART_LIBRARY.filter(x => !now.includes(x)).map(card)}</div>
    <p className="muted small center">{t('lb_note')}</p>
    {act && <TryIt x={act} onClose={() => setAct(null)} />}
  </div>
}
function TryIt({ x, onClose }: { x: LibItem; onClose: () => void }) {
  const { t, lang, go, today } = useApp()
  const [step, setStep] = useState(0)
  const [habit, setHabit] = useState<any>(null)
  if (habit) return <ItemForm initial={habit} onClose={onClose} />
  if (x.act === 'breath') return <Modal title={'🌬️ ' + x[lang].t} onClose={onClose}><BreathGuide onDone={onClose} /></Modal>
  if (x.act === 'ground') { const steps = ['lb_g5', 'lb_g4', 'lb_g3', 'lb_g2', 'lb_g1']; return <Modal title={'🖐️ ' + x[lang].t} onClose={onClose}><div className="center"><p className="rm-big">{5 - step}</p><p>{t(steps[step])}</p>
    <Btn kind="primary" onClick={() => step < 4 ? setStep(step + 1) : onClose()}>{step < 4 ? t('next') : t('done')}</Btn></div></Modal> }
  if (x.act === 'journal') { onClose(); go({ domain: 'hamasat', sub: 'journal' }); return null }
  if (x.act === 'restore') { onClose(); go({ domain: 'hamasat', sub: 'restore' }); return null }
  if (x.act === 'habit') { setHabit({ kind: 'habit', domain: 'hamasat', title: x[lang].t, current_date_: today, recurrence: { freq: 'daily', interval: 1 } }); return null }
  return null
}
function BreathGuide({ onDone }: { onDone: () => void }) {
  const { t } = useApp()
  const [i, setI] = useState(0)
  const phases = [['lb_in', 4], ['lb_hold', 4], ['lb_out', 6]] as const
  const round = Math.floor(i / 3) + 1, ph = phases[i % 3]
  return <div className="center breath">
    <div className={`breath-ball b-${i % 3}`} style={{ animationDuration: ph[1] + 's' }} key={i} onAnimationEnd={() => i < 14 ? setI(i + 1) : onDone()} />
    <p><b>{t(ph[0])}</b> · {ph[1]}s</p><p className="muted small">{t('lb_round', { n: Math.min(round, 5) })}</p>
    <Btn onClick={onDone}>{t('done')}</Btn>
  </div>
}
