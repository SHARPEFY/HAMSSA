import { PauseCard } from './pauses'
import { SectionBar, pickTab, type Group } from './sections'
// 🧒 Kids — one space per child: today (timetable, homework in the agenda, prepare-tomorrow bag), growth
// (measures, firsts, sayings), stars & rewards, memorisation & skills, and a sealed letter for their 18th birthday.
import { useMemo, useState } from 'react'
import { addDays, weekday } from '../lib/dates'
import { ageOf, isChild, livingOf, stars, withMeOn } from '../lib/life'
import type { Row } from '../lib/tables'
import { AutoText, Btn, Card, Empty, fmtDate, keyId, useApp, useRows } from './core'
import { OccRow, ItemForm } from './items'
import { occurrencesOn } from '../lib/agenda'
import { useRecs, useSaveRec } from './records'
import { Directory, KIDS_CATS } from './care'
import { HifzReview, PlanForm } from './worship'

const KID_GROUPS: Group[] = [{ k: 'today', icon: '☀️', tabs: ['today'] }, { k: 'deen', icon: '🕌', tabs: ['deen', 'hifz'] }, { k: 'school', icon: '🏫', tabs: ['homework', 'timetable', 'school'] }, { k: 'growth', icon: '🌱', tabs: ['growth'] }, { k: 'stars', icon: '⭐', tabs: ['stars', 'letter'] }]
const JUZ_AMMA = ['النبأ', 'النازعات', 'عبس', 'التكوير', 'الانفطار', 'المطففين', 'الانشقاق', 'البروج', 'الطارق', 'الأعلى', 'الغاشية', 'الفجر', 'البلد', 'الشمس', 'الليل', 'الضحى', 'الشرح', 'التين', 'العلق', 'القدر', 'البينة', 'الزلزلة', 'العاديات', 'القارعة', 'التكاثر', 'العصر', 'الهمزة', 'الفيل', 'قريش', 'الماعون', 'الكوثر', 'الكافرون', 'النصر', 'المسد', 'الإخلاص', 'الفلق', 'الناس']

export function KidsScreen() {
  const { t, nav, go } = useApp()
  const kids = useRows('people', p => isChild(p.relation))
  const kid = kids.find(k => k.id === nav.id) || (kids.length === 1 ? kids[0] : null)
  if (!kids.length) return <Card title={t('d_kids')} icon="🧒"><Empty>{t('kids_empty')}</Empty><Btn onClick={() => go({ domain: 'family', sub: undefined, id: undefined })}>👨‍👩‍👧 {t('add_person')}</Btn></Card>
  if (!kid) return <div><PauseCard part="kids" /><div className="people">{kids.map(k => <KidCard key={k.id} k={k} />)}</div></div>
  return <><PauseCard part="kids" /><KidSpace k={kid} multi={kids.length > 1} /></>
}

function KidCard({ k }: { k: Row }) {
  const { t, go, today } = useApp()
  const a = ageOf(k.birth, today)
  const log = useRecs('star', r => r.person_id === k.id, [k.id])
  return <Card onClick={() => go({ id: k.id })} title={<>{k.icon || '🧒'} {k.name}</>}>
    <small className="muted">{a ? t('age_ym', { y: a.y, m: a.m }) : ''} · ⭐ {stars(log, k.id)}</small>
  </Card>
}

function KidSpace({ k, multi }: { k: Row; multi: boolean }) {
  const { t, nav, go, today } = useApp()
  const { tab } = pickTab(KID_GROUPS, nav.sub, 'today')
  const a = ageOf(k.birth, today)
  return <div>
    {multi && <Btn kind="ghost" onClick={() => go({ id: undefined, sub: undefined })}>‹ {t('d_kids')}</Btn>}
    <h2>{k.icon || '🧒'} {k.name} {a && <small className="muted">{t('age_ym', { y: a.y, m: a.m })}</small>}</h2>
    {livingOf(k) !== 'with_me' && <p className="info-box small">{withMeOn(k, weekday(today)) ? '🏠 ' + t('kid_with_me_today') : '🚗 ' + t('kid_away_today', { w: t('lv_' + livingOf(k)) })}</p>}
    <SectionBar groups={KID_GROUPS} tab={tab} prefix="kg_" subPrefix="kt_" onPick={x => go({ sub: x, id: k.id }, true)} />
    {tab === 'today' && <KidToday k={k} />}
    {tab === 'homework' && <Homework k={k} />}
    {tab === 'timetable' && <Timetable k={k} />}
    {tab === 'school' && <Directory cats={KIDS_CATS} title={t('kt_school')} icon="🏫" />}
    {tab === 'growth' && <Growth k={k} />}
    {tab === 'stars' && <Stars k={k} />}
    {tab === 'hifz' && <Hifz k={k} />}
    {tab === 'deen' && <KidDeen k={k} />}
    {tab === 'letter' && <Letter k={k} />}
  </div>
}

function KidToday({ k }: { k: Row }) {
  const { t, nav, today, store } = useApp()
  const d = nav.date
  const items = useRows('items', i => i.person_id === k.id && i.kind !== 'note', [k.id]), events = useRows('item_events')
  const occ = occurrencesOn(d, items, events, today)
  const tomorrow = addDays(d, 1)
  const subjects: string[] = (k.timetable?.[weekday(tomorrow)] || []).filter(Boolean)
  const dueTomorrow = items.filter(i => i.domain === 'kids' && i.current_date_ === tomorrow && i.status !== 'done')
  const prepId = keyId('prep', k.id, tomorrow)
  const prep = useRows('items', i => i.id === prepId, [prepId])[0]
  const checks: Record<string, boolean> = prep?.checked || {}
  const extra: string[] = k.bag_always || []
  const list = [...new Set([...subjects.map(s => '📘 ' + s), ...extra])]
  const toggle = (x: string) => store.save('items', { kind: 'note', rec: 'prep', domain: 'kids', title: 'prep', person_id: k.id, current_date_: tomorrow, ...(prep || {}), id: prepId, checked: { ...checks, [x]: !checks[x] } })
  const [bag, setBag] = useState('')
  return <div className="grid2">
    <Card title={t('kid_today')} icon="☀️">{occ.length ? <ul className="occs">{occ.map(o => <OccRow key={o.item.id + o.occurrenceDate} o={o} day={d} />)}</ul> : <Empty>{t('nothing_yet')}</Empty>}</Card>
    <Card title={t('kid_prepare_tomorrow')} icon="🎒">
      {dueTomorrow.length > 0 && <p className="warn-box small">📝 {t('kid_due_tomorrow')}: {dueTomorrow.map(i => i.title).join('، ')}</p>}
      {list.length ? <ul className="simple">{list.map(x => <li key={x}><label className="check"><input type="checkbox" checked={!!checks[x]} onChange={() => toggle(x)} />{x}</label></li>)}</ul> : <p className="muted small">{t('kid_prepare_hint')}</p>}
      <div className="row"><input value={bag} onChange={e => setBag(e.target.value)} placeholder={t('kid_bag_always_ph')} /><Btn onClick={() => { if (bag.trim()) { store.save('people', { ...k, bag_always: [...extra, bag.trim()] }); setBag('') } }}>＋</Btn></div>
      {extra.length > 0 && <p className="muted small">{t('kid_bag_always')}: {extra.map(x => <button key={x} className="link" onClick={() => store.save('people', { ...k, bag_always: extra.filter(y => y !== x) })}>{x} ✕ </button>)}</p>}
    </Card>
  </div>
}

function Homework({ k }: { k: Row }) {
  const { t, nav, lang } = useApp()
  const hw = useRows('items', i => i.person_id === k.id && i.domain === 'kids' && i.kind === 'task', [k.id]).sort((a, b) => String(a.current_date_).localeCompare(String(b.current_date_)))
  const [form, setForm] = useState<any>(null)
  const open = hw.filter(h => h.status !== 'done'), done = hw.filter(h => h.status === 'done')
  return <Card title={t('kt_homework')} icon="📝" action={<Btn kind="primary" onClick={() => setForm({ kind: 'task', domain: 'kids', person_id: k.id, icon: '📝', current_date_: addDays(nav.date, 1), priority: 'important' })}>＋</Btn>}>
    <p className="muted small">{t('kid_homework_hint')}</p>
    {open.length ? <ul className="simple">{open.map(h => <li key={h.id} onClick={() => setForm(h)}>📝 <b>{h.subject ? h.subject + ' — ' : ''}{h.title}</b> <small className="muted">{fmtDate(h.current_date_, lang, { weekday: 'short', day: 'numeric' })}</small></li>)}</ul> : <Empty>{t('kid_no_homework')}</Empty>}
    {done.length > 0 && <details><summary className="muted small">✓ {done.length}</summary><ul className="simple small">{done.slice(-10).map(h => <li key={h.id} className="done">{h.title}</li>)}</ul></details>}
    {form && <ItemForm initial={form} onClose={() => setForm(null)} />}
  </Card>
}

function Timetable({ k }: { k: Row }) {
  const { t, store } = useApp()
  const tt: Record<string, string[]> = k.timetable || {}
  const set = (wd: string, list: string[]) => store.save('people', { ...k, timetable: { ...tt, [wd]: list } })
  return <Card title={t('kt_timetable')} icon="🗓️">
    <p className="muted small">{t('kid_timetable_hint')}</p>
    {['6', '0', '1', '2', '3', '4', '5'].map(wd => <div key={wd} className="tt-row"><b>{t('wd_' + wd)}</b>
      <AutoText rows={1} value={(tt[wd] || []).join('، ')} placeholder={t('kid_subjects_ph')} onSave={v => set(wd, v.split(/[،,]/).map(s => s.trim()).filter(Boolean))} /></div>)}
  </Card>
}

function Growth({ k }: { k: Row }) {
  const { t, today, lang, store } = useApp()
  const save = useSaveRec()
  const measures = useRecs('measure', r => r.person_id === k.id, [k.id]).sort((a, b) => String(a.current_date_).localeCompare(String(b.current_date_)))
  const firsts = useRecs('milestone', r => r.person_id === k.id, [k.id]).sort((a, b) => String(b.current_date_).localeCompare(String(a.current_date_)))
  const quotes = useRecs('quote', r => r.person_id === k.id, [k.id]).sort((a, b) => String(b.current_date_).localeCompare(String(a.current_date_)))
  const [m, setM] = useState({ h: '', w: '' }), [f, setF] = useState(''), [q, setQ] = useState('')
  const pts = measures.filter(x => x.height)
  const chart = useMemo(() => {
    if (pts.length < 2) return null
    const hs = pts.map(p => Number(p.height)), min = Math.min(...hs), max = Math.max(...hs) || 1
    return pts.map((p, i) => `${(i / (pts.length - 1)) * 280 + 10},${90 - ((Number(p.height) - min) / Math.max(1, max - min)) * 70}`).join(' ')
  }, [pts.length])
  return <div className="grid2">
    <Card title={t('kid_measures')} icon="📏">
      <div className="row"><input className="num" value={m.h} onChange={e => setM({ ...m, h: e.target.value })} placeholder={t('height_cm')} /><input className="num" value={m.w} onChange={e => setM({ ...m, w: e.target.value })} placeholder={t('weight_kg')} />
        <Btn onClick={() => { if (m.h || m.w) { save('measure', { domain: 'kids', person_id: k.id, current_date_: today, height: Number(m.h) || null, weight: Number(m.w) || null }); setM({ h: '', w: '' }) } }}>＋</Btn></div>
      {chart && <svg viewBox="0 0 300 100" className="growth-chart"><polyline points={chart} fill="none" stroke="var(--sage)" strokeWidth="3" strokeLinecap="round" /></svg>}
      <ul className="simple small">{[...measures].reverse().slice(0, 6).map(x => <li key={x.id}>{fmtDate(x.current_date_, lang, { day: 'numeric', month: 'short', year: 'numeric' })} — {x.height ? x.height + ' cm' : ''} {x.weight ? x.weight + ' kg' : ''} <button className="link" onClick={() => store.remove('items', x.id)}>✕</button></li>)}</ul>
    </Card>
    <Card title={t('kid_firsts')} icon="🌟">
      <div className="row"><input value={f} onChange={e => setF(e.target.value)} placeholder={t('kid_firsts_ph')} /><Btn onClick={() => { if (f.trim()) { save('milestone', { domain: 'kids', person_id: k.id, current_date_: today, title: f.trim() }); setF('') } }}>＋</Btn></div>
      {firsts.length ? <ul className="simple">{firsts.map(x => <li key={x.id}>🌟 {x.title} <small className="muted">{fmtDate(x.current_date_, lang, { day: 'numeric', month: 'short', year: 'numeric' })}</small></li>)}</ul> : <Empty>{t('nothing_yet')}</Empty>}
    </Card>
    <Card title={t('kid_sayings')} icon="💬">
      <div className="row"><input value={q} onChange={e => setQ(e.target.value)} placeholder={t('kid_sayings_ph')} /><Btn onClick={() => { if (q.trim()) { save('quote', { domain: 'kids', person_id: k.id, current_date_: today, title: q.trim() }); setQ('') } }}>＋</Btn></div>
      {quotes.map(x => <p key={x.id} className="kid-quote">«{x.title}» <small className="muted">{fmtDate(x.current_date_, lang, { day: 'numeric', month: 'short', year: 'numeric' })}</small></p>)}
    </Card>
  </div>
}

function Stars({ k }: { k: Row }) {
  const { t, store, today, toast, lang } = useApp()
  const save = useSaveRec()
  const log = useRecs('star', r => r.person_id === k.id, [k.id]).sort((a, b) => String(b.current_date_).localeCompare(String(a.current_date_)))
  const total = stars(log, k.id)
  const behaviours: { t: string; p: number }[] = k.behaviours || [{ t: t('kb_prayer'), p: 2 }, { t: t('kb_tidy'), p: 1 }, { t: t('kb_homework'), p: 2 }, { t: t('kb_kind'), p: 1 }]
  const rewards: { t: string; c: number }[] = k.rewards || [{ t: t('kr_park'), c: 20 }, { t: t('kr_story'), c: 5 }]
  const [nb, setNb] = useState({ t: '', p: 1 }), [nr, setNr] = useState({ t: '', c: 10 })
  return <div className="grid2">
    <Card title={t('kt_stars')} icon="⭐"><p className="rm-big center">⭐ {total}</p>
      <div className="chips">{behaviours.map(b => <button key={b.t} className="chip" onClick={() => { const id = crypto.randomUUID(); save('star', { id, domain: 'kids', person_id: k.id, current_date_: today, title: b.t, points: b.p }); toast(`+${b.p} ⭐ ${b.t}`, () => store.remove('items', id)) }}>{b.t} +{b.p}</button>)}</div>
      <details><summary className="muted small">{t('kid_edit_behaviours')}</summary>
        <ul className="simple small">{behaviours.map((b, i) => <li key={i}>{b.t} (+{b.p}) <button className="link" onClick={() => store.save('people', { ...k, behaviours: behaviours.filter((_, j) => j !== i) })}>✕</button></li>)}</ul>
        <div className="row"><input value={nb.t} onChange={e => setNb({ ...nb, t: e.target.value })} placeholder={t('kid_behaviour_ph')} /><input type="number" className="num" min={1} value={nb.p} onChange={e => setNb({ ...nb, p: Number(e.target.value) })} /><Btn onClick={() => { if (nb.t) { store.save('people', { ...k, behaviours: [...behaviours, nb] }); setNb({ t: '', p: 1 }) } }}>＋</Btn></div>
      </details>
    </Card>
    <Card title={t('kid_rewards')} icon="🎁">
      <ul className="simple">{rewards.map((r, i) => <li key={i}>{r.t} — {r.c} ⭐ <Btn kind="ghost" disabled={total < r.c} onClick={() => { save('star', { domain: 'kids', person_id: k.id, current_date_: today, title: '🎁 ' + r.t, points: -r.c }); toast('🎉') }}>{t('kid_redeem')}</Btn> <button className="link" onClick={() => store.save('people', { ...k, rewards: rewards.filter((_, j) => j !== i) })}>✕</button></li>)}</ul>
      <div className="row"><input value={nr.t} onChange={e => setNr({ ...nr, t: e.target.value })} placeholder={t('kid_reward_ph')} /><input type="number" className="num" min={1} value={nr.c} onChange={e => setNr({ ...nr, c: Number(e.target.value) })} /><Btn onClick={() => { if (nr.t) { store.save('people', { ...k, rewards: [...rewards, nr] }); setNr({ t: '', c: 10 }) } }}>＋</Btn></div>
      <p className="muted small">{t('kid_stars_hint')}</p>
    </Card>
    <Card title={t('kid_star_log')} icon="📜"><ul className="simple small">{log.slice(0, 15).map(x => <li key={x.id}>{x.points > 0 ? '+' : ''}{x.points} — {x.title} <small className="muted">{fmtDate(x.current_date_, lang, { day: 'numeric', month: 'short' })}</small> <button className="link" onClick={() => store.remove('items', x.id)}>✕</button></li>)}</ul></Card>
  </div>
}

function Hifz({ k }: { k: Row }) {
  const { t, store, profile } = useApp()
  const st: Record<string, 'learning' | 'done'> = k.hifz || {}
  const skills: { t: string; done?: boolean }[] = k.skills || []
  const [s, setS] = useState('')
  const cycle = (name: string) => { const cur = st[name]; const next = !cur ? 'learning' : cur === 'learning' ? 'done' : undefined; const n = { ...st }; if (next) n[name] = next; else delete n[name]; store.save('people', { ...k, hifz: n }) }
  const done = Object.values(st).filter(v => v === 'done').length
  return <div className="grid2">
    <KidHifzPlans k={k} />
    {profile.domains_enabled?.includes?.('worship') !== false && <Card title={t('kid_hifz')} icon="📗">
      <p className="muted small">{t('kid_hifz_hint', { n: done, of: JUZ_AMMA.length })}</p>
      <div className="hifz-grid">{[...JUZ_AMMA].reverse().map(n => <button key={n} className={`hz ${st[n] || ''}`} onClick={() => cycle(n)}>{n}</button>)}</div>
    </Card>}
    <Card title={t('kid_skills')} icon="🧩">
      <p className="muted small">{t('kid_skills_hint')}</p>
      <ul className="simple">{skills.map((x, i) => <li key={i}><label className="check"><input type="checkbox" checked={!!x.done} onChange={() => store.save('people', { ...k, skills: skills.map((y, j) => j === i ? { ...y, done: !y.done } : y) })} />{x.t}</label></li>)}</ul>
      <div className="row"><input value={s} onChange={e => setS(e.target.value)} placeholder={t('kid_skill_ph')} /><Btn onClick={() => { if (s.trim()) { store.save('people', { ...k, skills: [...skills, { t: s.trim() }] }); setS('') } }}>＋</Btn></div>
    </Card>
  </div>
}

function Letter({ k }: { k: Row }) {
  const { t, store, today, lang, go } = useApp()
  const id = keyId('letter18', k.id)
  const letter = useRows('journal_entries', r => r.id === id, [id])[0]
  const unlock = k.birth ? `${Number(k.birth.slice(0, 4)) + 18}${k.birth.slice(4)}` : null
  const [edit, setEdit] = useState(false)
  if (!unlock) return <Card title={t('kt_letter')} icon="💌"><p>{t('kid_letter_need_birth')}</p><Btn onClick={() => go({ domain: 'family', sub: undefined, id: k.id })}>✎ {k.name}</Btn></Card>
  const opened = today >= unlock
  return <Card title={t('kt_letter')} icon="💌" className="letter">
    <p className="muted small">{t('kid_letter_hint', { n: k.name, d: fmtDate(unlock, lang, { day: 'numeric', month: 'long', year: 'numeric' }) })}</p>
    {opened ? <p className="letter-body">{letter?.body || '—'}</p>
      : letter?.body && !edit ? <div className="sealed"><p>✉️ {t('capsule_sealed_until', { d: fmtDate(unlock, lang, { day: 'numeric', month: 'long', year: 'numeric' }) })}</p><Btn kind="ghost" onClick={() => setEdit(true)}>✏️ {t('kid_letter_add')}</Btn></div>
      : <AutoText rows={8} value={letter?.body || ''} placeholder={t('kid_letter_ph', { n: k.name })} onSave={v => store.save('journal_entries', { id, kind: 'journal', template: 'capsule', body: v, day: letter?.day || today, entry_at: letter?.entry_at || new Date().toISOString(), unlock_on: unlock, mentions: [k.id], tags: [] })} />}
  </Card>
}

function KidHifzPlans({ k }: { k: Row }) {
  const { t, go } = useApp()
  const plans = useRows('quran_plans', p => p.owner_id === k.id && p.status !== 'archived', [k.id])
  const [add, setAdd] = useState(false)
  return <>
    {plans.map(p => <div key={p.id} className="kid-plan"><HifzReview plan={p} compact /><p className="center"><button className="link small" onClick={() => go({ domain: 'worship', sub: 'quran', id: 'plan:' + p.id })}>📗 {p.title} ›</button></p></div>)}
    <Card title={t('hz_kid_plan')} icon="🧠"><p className="muted small">{t('hz_kid_plan_hint', { n: k.name })}</p><Btn kind="primary" onClick={() => setAdd(true)}>＋ {t('hz_kid_plan_btn', { n: k.name })}</Btn></Card>
    {add && <PlanForm track="hifz" owner={k.id} onClose={() => setAdd(false)} onSaved={() => setAdd(false)} />}
  </>
}

// ───────────── «ديني الصغير»: the child's prayers and lessons (each one earns stars) ─────────────
const KID_PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']
const KID_LESSONS = Array.from({ length: 14 }, (_, i) => 'kl_' + (i + 1))
function KidDeen({ k }: { k: Row }) {
  const { t, today, store, toast, lang } = useApp()
  const save = useSaveRec()
  const age = ageOf(k.birth, today)
  const logs = useRecs('kprayer', r => r.person_id === k.id, [k.id])
  const done = (d: string, pk: string) => logs.find(r => r.current_date_ === d && r.prayer_key === pk)
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6))
  const lessons: Record<string, string> = k.lessons || {}
  const custom: string[] = k.custom_lessons || []
  const [nl, setNl] = useState('')
  const toggle = (pk: string) => {
    const ex = done(today, pk)
    if (ex) { store.remove('items', ex.id); return }
    const id = crypto.randomUUID(), sid = crypto.randomUUID()
    save('kprayer', { id, domain: 'kids', person_id: k.id, current_date_: today, prayer_key: pk, title: t('pr_' + pk) })
    save('star', { id: sid, domain: 'kids', person_id: k.id, current_date_: today, title: '🕌 ' + t('pr_' + pk), points: 1 })
    toast(`+1 ⭐ ${t('pr_' + pk)}`, () => { store.remove('items', id); store.remove('items', sid) })
  }
  const learn = (key: string, label: string) => {
    if (lessons[key]) { const n = { ...lessons }; delete n[key]; store.save('people', { ...k, lessons: n }); return }
    store.save('people', { ...k, lessons: { ...lessons, [key]: today } })
    save('star', { domain: 'kids', person_id: k.id, current_date_: today, title: '📖 ' + label, points: 2 }); toast(`+2 ⭐ ${label}`)
  }
  const stage = !age ? '' : age.y < 7 ? t('kd_stage_little') : age.y < 10 ? t('kd_stage_7') : t('kd_stage_10')
  return <div className="grid2">
    <Card title={t('kd_prayers')} icon="🕌">
      {stage && <p className="muted small">{stage}</p>}
      <div className="kd-prayers">{KID_PRAYERS.map(pk => <button key={pk} className={`chip ${done(today, pk) ? 'on' : ''}`} onClick={() => toggle(pk)}>{done(today, pk) ? '✓ ' : ''}{t('pr_' + pk)}</button>)}</div>
      <div className="kd-week">{week.map(d => { const n = KID_PRAYERS.filter(pk => done(d, pk)).length; return <div key={d} className="kd-day"><i style={{ height: `${n * 20}%` }} /><small>{fmtDate(d, lang, { weekday: 'narrow' })}</small></div> })}</div>
      <p className="muted small">{t('kd_prayers_hint')}</p>
    </Card>
    <Card title={t('kd_lessons')} icon="📖">
      <ul className="simple">{[...KID_LESSONS.map(key => ({ key, label: t(key) })), ...custom.map((c, i) => ({ key: 'c' + i, label: c }))].map(({ key, label }) => <li key={key}>
        <label className="check"><input type="checkbox" checked={!!lessons[key]} onChange={() => learn(key, label)} />{label}</label>
        {lessons[key] && <small className="muted">{fmtDate(lessons[key], lang, { day: 'numeric', month: 'short' })}</small>}</li>)}</ul>
      <div className="row"><input value={nl} onChange={e => setNl(e.target.value)} placeholder={t('kd_lesson_ph')} /><Btn onClick={() => { if (nl.trim()) { store.save('people', { ...k, custom_lessons: [...custom, nl.trim()] }); setNl('') } }}>＋</Btn></div>
      <p className="muted small">{t('kd_lessons_hint')}</p>
    </Card>
  </div>
}
