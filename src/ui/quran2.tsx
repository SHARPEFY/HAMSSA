// «قرآني»: محفوظي (the mushaf map, prior memorization) · سجلّي وتطوّري (recitation log + progress).
// The map, the log and the hifz plans feed each other: a logged recitation updates the map; the map feeds the review engine.
import { useMemo, useState } from 'react'
import { JUZ_NAMES, coverage, divState, growth, markPages, pagesOf, type MemoMap, type PageState } from '../lib/hifzmap'
import { planSequence, type Mushaf, type Riwaya } from '../lib/quran'
import { addDays } from '../lib/dates'
import { clock, isoAt } from '../lib/lifelog'
import type { Row } from '../lib/tables'
import { Btn, Card, Chips, Empty, Field, Modal, fmtDate, keyId, useApp, useRows } from './core'
import { useMushaf } from './worship'

const STATES: (PageState | 'none')[] = ['solid', 'weak', 'learning', 'none']
const ST_ICON: Record<string, string> = { solid: '🟢', weak: '🟡', learning: '🔵', none: '⚪', partial: '◐' }
export const memoId = (owner: string | null | undefined, r: Riwaya) => keyId('memo', owner || 'me', r)

/** The stored map + pages memorized through hifz plans (with their date). */
export function useMemoMap(owner: string | null, riwaya: Riwaya, m: Mushaf | null) {
  const { store, today } = useApp()
  const rec = useRows('items', r => r.id === memoId(owner, riwaya), [owner, riwaya])[0]
  const plans = useRows('quran_plans', p => p.track === 'hifz' && (p.owner_id || null) === (owner || null) && p.riwaya === riwaya, [owner, riwaya])
  const progress = useRows('quran_progress')
  const map: MemoMap = useMemo(() => {
    const out: MemoMap = { ...(rec?.pages || {}) }
    if (!m) return out
    for (const p of plans) {
      let seq: number[] = []; try { seq = planSequence(m, p as any) } catch { continue }
      for (const q of progress) if (q.plan_id === p.id && !q.deleted_at && !q.review_page)
        for (let i = q.from_index; i < q.to_index && i < seq.length; i++) { const pg = m.pageOfAyah[seq[i]]; if (!out[pg]) out[pg] = { s: 'solid', since: q.log_date, src: 'plan' } }
      // the review log of the plan says how strong each page is now
      for (const [pg, st] of Object.entries((p.review || {}) as Record<string, any>)) if (out[pg] && out[pg].s !== 'learning')
        out[pg] = { ...out[pg], s: (st.lapses || 0) > 0 && st.last && (!st.reps || st.reps < 2) || (st.ease ?? 2.5) < 2.2 ? 'weak' : 'solid' }
    }
    return out
  }, [rec, plans, progress, m])
  // A juz fully memorized (her map or a child's) becomes an achievement, dated by its last memorized page.
  const save = (next: MemoMap) => {
    const juz_done: Record<string, string> = { ...(rec?.juz_done || {}) }
    if (m) {
      const merged: MemoMap = { ...map, ...next }
      for (const k of Object.keys(map)) if (!next[k] && stored[k]) delete merged[k]
      for (let n = 1; n <= 30; n++) {
        const pages = pagesOf(m, 'juz', n)
        if (pages.every(p => merged[p] && merged[p].s !== 'learning')) { if (!juz_done[n]) juz_done[n] = pages.map(p => merged[p].since || '').sort().pop() || today }
        else delete juz_done[n]
      }
    }
    return store.save('items', { id: memoId(owner, riwaya), kind: 'note', rec: 'memo', domain: 'worship', owner_id: owner || null, riwaya, pages: next, juz_done, title: 'memo' })
  }
  const stored = (rec?.pages || {}) as MemoMap
  return { map, stored, save }
}

function OwnerRiwaya({ owner, setOwner, riwaya, setRiwaya }: { owner: string | null; setOwner: (o: string | null) => void; riwaya: Riwaya; setRiwaya: (r: Riwaya) => void }) {
  const { t, setProfile } = useApp()
  const kids = useRows('people', p => ['son', 'daughter', 'child'].includes(p.relation))
  return <div className="row wrap">
    {kids.length > 0 && <div className="chips"><button className={`chip ${!owner ? 'on' : ''}`} onClick={() => setOwner(null)}>🤍 {t('hz_me')}</button>{kids.map(k => <button key={k.id} className={`chip ${owner === k.id ? 'on' : ''}`} onClick={() => setOwner(k.id)}>{k.icon || '🧒'} {k.name}</button>)}</div>}
    <Chips options={['hafs', 'warsh'] as const} value={riwaya} onChange={(r: Riwaya) => { setRiwaya(r); setProfile({ default_riwaya: r }) }} render={o => t('riwaya_' + o)} />
  </div>
}

// ───────────── محفوظي ─────────────
export function MemoScreen({ manualHifz = false }: { manualHifz?: boolean }) {
  const { t, profile } = useApp()
  const [owner, setOwner] = useState<string | null>(null)
  const [riwaya, setRiwaya] = useState<Riwaya>((profile.default_riwaya as Riwaya) || 'hafs')
  const { m } = useMushaf(riwaya)
  const { map, stored, save } = useMemoMap(owner, riwaya, m)
  const [juz, setJuz] = useState<number | null>(null)
  const [add, setAdd] = useState(false)
  const juzPages = useMemo(() => m ? Array.from({ length: 30 }, (_, i) => pagesOf(m, 'juz', i + 1)) : [], [m])
  if (!m) return <p className="muted">…</p>
  const all = coverage(map, Array.from({ length: 604 }, (_, i) => i + 1))
  const fullJuz = juzPages.filter(p => divState(map, p) === 'solid' || divState(map, p) === 'weak').length
  return <div>
    <OwnerRiwaya owner={owner} setOwner={setOwner} riwaya={riwaya} setRiwaya={setRiwaya} />
    <Card className="memo-head"><div className="row around q-stats">
      <div className="stat"><b className="rm-big">{all.memorized}</b><small>{t('qm_pages')} / 604</small></div>
      <div className="stat"><b className="rm-big">{fullJuz}</b><small>{t('qm_juz_done')}</small></div>
      <div className="stat"><b className="rm-big">{all.weak}</b><small>{t('qm_weak')}</small></div></div>
      <Btn kind="primary" className="wide" onClick={() => setAdd(true)}>＋ {t('qm_add_prior')}</Btn>
      <p className="muted small">{t('qm_intro')}</p>
    </Card>
    <div className="juz-grid">{juzPages.map((pages, i) => { const st = divState(map, pages), c = coverage(map, pages); return <button key={i} className={`juz j-${st}`} onClick={() => setJuz(i + 1)}>
      <small className="muted">{i + 1}</small><b>{JUZ_NAMES[i]}</b><span className="juz-bar"><i style={{ width: c.pct + '%' }} /></span></button> })}</div>
    <p className="row wrap center small">{STATES.map(s => <span key={s} className="tag">{ST_ICON[s]} {t('qs_' + s)}</span>)}</p>
    {juz && <JuzSheet m={m} n={juz} map={map} stored={stored} save={save} riwaya={riwaya} onClose={() => setJuz(null)} />}
    {add && <AddPrior m={m} stored={stored} save={save} onClose={() => setAdd(false)} />}
    <LogPart owner={owner} riwaya={riwaya} m={m} map={map} manualHifz={manualHifz} />
  </div>
}

function StatePick({ value, onPick }: { value: string; onPick: (s: PageState | null) => void }) {
  const { t } = useApp()
  return <span className="st-pick">{STATES.map(s => <button key={s} className={value === s ? 'on' : ''} title={t('qs_' + s)} onClick={() => onPick(s === 'none' ? null : s as PageState)}>{ST_ICON[s]}</button>)}</span>
}
function JuzSheet({ m, n, map, stored, save, riwaya, onClose }: { m: Mushaf; n: number; map: MemoMap; stored: MemoMap; save: (x: MemoMap) => void; riwaya: Riwaya; onClose: () => void }) {
  const { t, today } = useApp()
  const pages = pagesOf(m, 'juz', n)
  const set = (pg: number[], s: PageState | null) => save(markPages(stored, pg, s, s && s !== 'learning' ? today : null))
  const surahs = [...new Set(pages.flatMap(p => m.ayahsOnPage(p).map(i => m.surahOfAyah[i])))]
  const hizbs = [...new Set(pages.flatMap(p => m.ayahsOnPage(p).map(i => m.hizbOfAyah[i])))].filter(h => Math.ceil(h / 2) === n)
  const warsh = !!(m.d as any).thumn_starts
  const c = coverage(map, pages)
  return <Modal title={`${t('juz')} ${n} — ${JUZ_NAMES[n - 1]}`} onClose={onClose}><div className="form">
    <p className="small">{t('qm_juz_cov', { p: c.pct, a: c.memorized, b: c.total })} · {t('page')} {pages[0]}–{pages[pages.length - 1]}</p>
    <div className="row wrap"><small className="muted">{t('qm_whole_juz')}</small><StatePick value={divState(map, pages)} onPick={s => set(pages, s)} /></div>
    <h4 className="ps-h">📖 {t('qm_surahs')}</h4>
    <ul className="memo-list">{surahs.map(sn => { const sp = pagesOf(m, 'surah', sn).filter(p => pages.includes(p)); return <li key={sn}><span>{sn}. {m.surah(sn).name_ar} <small className="muted">{t('page')} {sp[0]}{sp.length > 1 ? '–' + sp[sp.length - 1] : ''}</small></span><StatePick value={divState(map, sp)} onPick={s => set(sp, s)} /></li> })}</ul>
    <h4 className="ps-h">🔖 {t('qm_hizbs')}</h4>
    <ul className="memo-list">{hizbs.map(h => { const hp = pagesOf(m, 'hizb', h); return <li key={h}><span>{t('hizb')} {h}</span><StatePick value={divState(map, hp)} onPick={s => set(hp, s)} />
      <div className="thumns">{Array.from({ length: warsh ? 8 : 4 }, (_, k) => { const tn = (h - 1) * (warsh ? 8 : 4) + k + 1; const tp = pagesOf(m, 'thumn', tn); const st = divState(map, tp); return <button key={k} className={`thumn j-${st}`} title={`${warsh ? t('thumn') : t('quarter')} ${k + 1}`} onClick={() => set(tp, st === 'solid' ? 'weak' : st === 'weak' ? null : 'solid')}>{k + 1}</button> })}</div></li> })}</ul>
    <p className="muted small">{warsh ? t('qm_thumn_hint') : t('qm_quarter_hint')}</p>
    <h4 className="ps-h">📄 {t('pages')}</h4>
    <div className="page-dots">{pages.map(p => <button key={p} className={`pd j-${map[p]?.s || 'none'}`} onClick={() => set([p], map[p]?.s === 'solid' ? 'weak' : map[p]?.s === 'weak' ? 'learning' : map[p]?.s === 'learning' ? null : 'solid')}>{p}</button>)}</div>
    {riwaya === 'hafs' && <a className="btn ghost" href={`https://quran.com/juz/${n}`} target="_blank" rel="noreferrer">🎧 {t('qm_listen')}</a>}
  </div></Modal>
}

function AddPrior({ m, stored, save, onClose }: { m: Mushaf; stored: MemoMap; save: (x: MemoMap) => void; onClose: () => void }) {
  const { t, toast } = useApp()
  const [by, setBy] = useState<'juz' | 'surah' | 'hizb' | 'page'>('juz')
  const [from, setFrom] = useState(30), [to, setTo] = useState(30)
  const [st, setSt] = useState<PageState>('solid')
  const [when, setWhen] = useState('')
  const max = by === 'juz' ? 30 : by === 'surah' ? 114 : by === 'hizb' ? 60 : 604
  const label = (i: number) => by === 'juz' ? `${i}. ${JUZ_NAMES[i - 1]}` : by === 'surah' ? `${i}. ${m.surah(i).name_ar}` : String(i)
  const pages = pagesOf(m, by, Math.min(from, max), Math.min(to, max))
  return <Modal title={'＋ ' + t('qm_add_prior')} onClose={onClose}><div className="form">
    <Field label={t('qm_by')}><Chips options={['juz', 'surah', 'hizb', 'page'] as const} value={by} onChange={v => { setBy(v); const d = v === 'juz' ? 30 : v === 'surah' ? 114 : v === 'hizb' ? 60 : 582; setFrom(d); setTo(v === 'page' ? 604 : d) }} render={o => t('qb_' + o)} /></Field>
    <div className="row"><Field label={t('from')}>{by === 'page' ? <input type="number" min={1} max={604} value={from} onChange={e => setFrom(Number(e.target.value))} /> : <select value={from} onChange={e => setFrom(Number(e.target.value))}>{Array.from({ length: max }, (_, i) => <option key={i} value={i + 1}>{label(i + 1)}</option>)}</select>}</Field>
      <Field label={t('to')}>{by === 'page' ? <input type="number" min={1} max={604} value={to} onChange={e => setTo(Number(e.target.value))} /> : <select value={to} onChange={e => setTo(Number(e.target.value))}>{Array.from({ length: max }, (_, i) => <option key={i} value={i + 1}>{label(i + 1)}</option>)}</select>}</Field></div>
    <Field label={t('qm_level')}><div className="chips">{(['solid', 'weak', 'learning'] as const).map(s => <button key={s} type="button" className={`chip ${st === s ? 'on' : ''}`} onClick={() => setSt(s)}>{ST_ICON[s]} {t('qs_' + s)}</button>)}</div></Field>
    <Field label={t('qm_when')}><input type="month" value={when} onChange={e => setWhen(e.target.value)} /></Field>
    <p className="small">{t('qm_will_mark', { n: pages.length })}</p>
    <p className="muted small">{t('qm_prior_hint')}</p>
    <div className="row end"><Btn onClick={onClose}>{t('cancel')}</Btn><Btn kind="primary" disabled={!pages.length} onClick={() => { save(markPages(stored, pages, st, when ? when + '-01' : null, 'prior')); toast('✓ ' + t('qm_saved', { n: pages.length })); onClose() }}>{t('save')}</Btn></div>
  </div></Modal>
}

// ───────────── سجلّي وتطوّري ─────────────
const RTYPES = ['new', 'near', 'far', 'tilawa'] as const
const GRADES = ['solid', 'slips', 'forgot'] as const
/** All recitations of one person in one riwaya: free recitations + every session of their plans (each opens its plan). */
function LogPart({ owner, riwaya, m, map, manualHifz = false }: { owner: string | null; riwaya: Riwaya; m: Mushaf | null; map: MemoMap; manualHifz?: boolean }) {
  const { t, lang, profile, store, go } = useApp()
  const all = useRows('quran_progress', q => !q.deleted_at)
  const plans = useRows('quran_plans', p => (p.owner_id || null) === (owner || null) && p.riwaya === riwaya, [owner, riwaya])
  const free = useRows('items', q => q.kind === 'note' && q.rec === 'recital' && !q.deleted_at && (q.owner_id || null) === (owner || null) && q.riwaya === riwaya, [owner, riwaya])
  const [form, setForm] = useState<any>(manualHifz ? { rtype: 'new' } : null)
  const tz = profile.timezone || 'Europe/Paris'
  const seqs = useMemo(() => { const o: Record<string, number[]> = {}; if (m) for (const p of plans) { try { o[p.id] = planSequence(m, p as any) } catch { o[p.id] = [] } } return o }, [m, plans])
  const seqLabel = (p: Row, q: Row) => { const sq = seqs[p.id]; if (!m || !sq?.[q.from_index]) return p.title; const x = m.keyOf(sq[q.from_index]), y = m.keyOf(sq[Math.max(q.from_index, q.to_index - 1)] ?? sq[q.from_index]); return x.surah === y.surah ? `${m.surah(x.surah).name_ar} ${x.ayah}–${y.ayah}` : `${m.surah(x.surah).name_ar} ${x.ayah} ← ${m.surah(y.surah).name_ar} ${y.ayah}` }
  const planRows = all.filter(q => plans.some(p => p.id === q.plan_id) && (q.review_page || q.to_index > q.from_index))
  const rows: any[] = [
    ...free.map(q => ({ id: q.id, d: String(q.log_date), at: q.recited_at || q.created_at_local, label: q.range_label, kind: t('qt_' + q.rtype), q, grade: q.grade, mistakes: q.mistakes, listener: q.listener, note: q.note })),
    ...planRows.map(q => { const p = plans.find(x => x.id === q.plan_id)!; return { id: q.id, d: String(q.log_date), at: q.at || q.created_at_local, label: q.review_page ? `${t('page')} ${q.review_page}` : seqLabel(p, q), kind: (q.review_page ? t('qt_review') : t(p.track === 'hifz' ? 'qt_new' : 'qt_read')) + ' · ' + p.title, plan: p.id, grade: q.grade, mistakes: q.mistakes, listener: q.listener, note: q.note } }),
  ].sort((a, b) => (b.d + String(b.at)).localeCompare(a.d + String(a.at)))
  return <>
    <Progress map={map} log={free} all={all} owner={owner} />
    <Card title={t('ql_title')} icon="📜" action={<Btn kind="primary" onClick={() => setForm({})}>＋ {t('ql_add')}</Btn>}>
      {rows.length ? <div className="ql-table">{rows.slice(0, 80).map(r => <div key={r.id} className="ql-row" onClick={() => r.plan ? go({ sub: 'quran', id: 'plan:' + r.plan }) : setForm((r as any).q)}>
        <span className="ql-d">{fmtDate(r.d, lang, { day: 'numeric', month: 'short' })}<small>{r.at ? clock(r.at, tz) : ''}</small></span>
        <span className="ql-w"><b>{r.label}</b><small className="muted">{r.kind}{r.listener ? ' · 👂 ' + (String(r.listener).startsWith('l_') ? t(r.listener) : r.listener) : ''}{r.note ? ' · ' + r.note : ''}</small></span>
        <span className="ql-g">{r.grade === 'solid' ? '✅' : r.grade === 'slips' ? '〰️' : r.grade === 'forgot' ? '🔁' : '•'}{r.mistakes ? <small> {r.mistakes}</small> : null}</span></div>)}</div>
        : <Empty>{t('ql_empty')}</Empty>}
      <p className="muted small">{t('ql_hint2')}</p>
    </Card>
    {form && m && <RecitalForm m={m} q={form} owner={owner} riwaya={riwaya} onClose={() => setForm(null)} onDelete={form.id ? () => { store.remove('items', form.id); setForm(null) } : undefined} />}
  </>
}

function RecitalForm({ m, q, owner, riwaya, onClose, onDelete }: { m: Mushaf; q: Row; owner: string | null; riwaya: Riwaya; onClose: () => void; onDelete?: () => void }) {
  const { t, store, today, profile, setProfile, toast } = useApp()
  const tz = profile.timezone || 'Europe/Paris'
  const { stored, save } = useMemoMap(owner, riwaya, m)
  const now = new Date().toISOString()
  const [f, setF] = useState<any>({ rtype: 'near', grade: 'solid', mistakes: 0, listener: 'l_alone', note: '', by: 'surah', s1: 78, a1: 1, s2: 78, a2: 40, p1: 582, p2: 582, date: today, time: clock(now, tz), ...q, ...(q.recited_at ? { date: String(q.log_date), time: clock(q.recited_at, tz) } : {}) })
  const set = (patch: any) => setF({ ...f, ...patch })
  const listeners: string[] = ['l_alone', 'l_teacher', 'l_mother', ...(profile.listeners || [])]
  const [newL, setNewL] = useState('')
  const pages = (() => { try { if (f.by === 'page') return pagesOf(m, 'page', f.p1, f.p2); const a = m.index(f.s1, Math.max(1, f.a1)), b = m.index(f.s2, Math.min(m.surah(f.s2).ayah_count, f.a2)); return [...new Set(Array.from({ length: Math.abs(b - a) + 1 }, (_, k) => m.pageOfAyah[Math.min(a, b) + k]))] } catch { return [] } })()
  const label = f.by === 'page' ? `${t('page')} ${f.p1}${f.p2 !== f.p1 ? '–' + f.p2 : ''}` : `${m.surah(f.s1).name_ar} ${f.a1} ← ${m.surah(f.s2).name_ar} ${f.a2}`
  const submit = () => {
    store.save('items', { id: q.id, kind: 'note', rec: 'recital', domain: 'worship', title: label, current_date_: f.date, owner_id: owner || null, riwaya, rtype: f.rtype, grade: f.grade, mistakes: Number(f.mistakes) || 0, listener: f.listener, note: String(f.note || '').trim(), by: f.by, s1: f.s1, a1: f.a1, s2: f.s2, a2: f.a2, p1: f.p1, p2: f.p2, pages, range_label: label, log_date: f.date, recited_at: isoAt(f.date, f.time || '12:00', tz) })
    if (f.rtype !== 'tilawa' && pages.length) save(markPages(stored, pages, f.grade === 'solid' ? 'solid' : f.grade === 'slips' ? 'weak' : (f.rtype === 'new' ? 'learning' : 'weak'), f.rtype === 'new' ? f.date : null, 'manual'))
    toast('✓ ' + t('ql_saved')); onClose()
  }
  return <Modal title={(q.id ? '✎ ' : '＋ ') + t('ql_add')} onClose={onClose}><div className="form">
    <Field label={t('ql_type')}><div className="chips">{RTYPES.map(k => <button key={k} type="button" className={`chip ${f.rtype === k ? 'on' : ''}`} onClick={() => set({ rtype: k })}>{t('qt_' + k)}</button>)}</div></Field>
    <Chips options={['surah', 'page'] as const} value={f.by} onChange={v => set({ by: v })} render={o => t('qb_' + o)} />
    {f.by === 'page' ? <div className="row"><Field label={t('from')}><input type="number" min={1} max={604} value={f.p1} onChange={e => set({ p1: Number(e.target.value) })} /></Field><Field label={t('to')}><input type="number" min={1} max={604} value={f.p2} onChange={e => set({ p2: Number(e.target.value) })} /></Field></div>
      : <><div className="row"><Field label={t('from')}><select value={f.s1} onChange={e => set({ s1: Number(e.target.value), a1: 1 })}>{m.d.surahs.map(x => <option key={x.number} value={x.number}>{x.number}. {x.name_ar}</option>)}</select></Field><Field label={t('ayah')}><input type="number" min={1} max={m.surah(f.s1).ayah_count} value={f.a1} onChange={e => set({ a1: Number(e.target.value) })} /></Field></div>
        <div className="row"><Field label={t('to')}><select value={f.s2} onChange={e => set({ s2: Number(e.target.value), a2: m.surah(Number(e.target.value)).ayah_count })}>{m.d.surahs.map(x => <option key={x.number} value={x.number}>{x.number}. {x.name_ar}</option>)}</select></Field><Field label={t('ayah')}><input type="number" min={1} max={m.surah(f.s2).ayah_count} value={f.a2} onChange={e => set({ a2: Number(e.target.value) })} /></Field></div></>}
    <p className="muted small">{label} · {pages.length} {t('pages')}</p>
    <Field label={t('ql_grade')}><div className="chips">{GRADES.map(g => <button key={g} type="button" className={`chip ${f.grade === g ? 'on' : ''}`} onClick={() => set({ grade: g })}>{g === 'solid' ? '✅' : g === 'slips' ? '〰️' : '🔁'} {t('hz_' + g)}</button>)}</div></Field>
    <Field label={t('ql_mistakes')}><input type="number" min={0} className="num" value={f.mistakes} onChange={e => set({ mistakes: e.target.value })} /></Field>
    <Field label={t('ql_listener')}><div className="chips">{listeners.map(l => <button key={l} type="button" className={`chip ${f.listener === l ? 'on' : ''}`} onClick={() => set({ listener: l })}>{l.startsWith('l_') ? t(l) : l}</button>)}</div>
      <div className="row"><input value={newL} onChange={e => setNewL(e.target.value)} placeholder={t('ql_add_listener')} /><Btn onClick={() => { if (newL.trim()) { setProfile({ listeners: [...(profile.listeners || []), newL.trim()] }); set({ listener: newL.trim() }); setNewL('') } }}>＋</Btn></div></Field>
    <div className="row"><Field label={t('date')}><input type="date" value={f.date} onChange={e => set({ date: e.target.value })} /></Field><Field label={t('lg_time')}><input type="time" value={f.time} onChange={e => set({ time: e.target.value })} /></Field></div>
    <Field label={t('note')}><input value={f.note} onChange={e => set({ note: e.target.value })} /></Field>
    <p className="muted small">{t('ql_map_hint')}</p>
    <div className="row end">{onDelete && <Btn onClick={onDelete}>🗑️</Btn>}<Btn onClick={onClose}>{t('cancel')}</Btn><Btn kind="primary" disabled={!pages.length} onClick={submit}>{t('save')}</Btn></div>
  </div></Modal>
}

function Progress({ map, log, all, owner }: { map: MemoMap; log: Row[]; all: Row[]; owner: string | null }) {
  const { t, today, lang } = useApp()
  const g = growth(map)
  const memorized = Object.values(map).filter(v => v.s !== 'learning').length
  const weak = Object.entries(map).filter(([, v]) => v.s === 'weak').map(([p]) => Number(p)).sort((a, b) => a - b)
  const plansOf = new Set(useRows('quran_plans', p => (p.owner_id || null) === (owner || null)).map(p => p.id))
  const days = new Set([...log.map(q => String(q.log_date)), ...all.filter(q => plansOf.has(q.plan_id)).map(q => String(q.log_date))])
  let streak = 0; for (let d = today; days.has(d); d = addDays(d, -1)) streak++
  const from30 = addDays(today, -30)
  const rate = Object.values(map).filter(v => v.s !== 'learning' && v.since && v.since > from30 && v.src !== 'prior').length / 30
  const eta = rate > 0 ? addDays(today, Math.ceil((604 - memorized) / rate)) : null
  const W = 320, H = 110
  const pts = g.length ? [...g, { date: today, pages: memorized }] : []
  const x0 = pts.length ? Date.parse(pts[0].date) : 0, x1 = pts.length ? Math.max(Date.parse(today), x0 + 864e5) : 1
  const px = (d: string) => 10 + ((Date.parse(d) - x0) / (x1 - x0)) * (W - 20), py = (v: number) => H - 14 - (v / 604) * (H - 28)
  return <Card title={t('ql_progress')} icon="📈">
    <div className="row around q-stats">
      <div className="stat"><b className="rm-big">{memorized}</b><small>{t('qm_pages')}</small></div>
      <div className="stat"><b className="rm-big">{Math.round((memorized / 604) * 100)}%</b><small>{t('ql_of_quran')}</small></div>
      <div className="stat"><b className="rm-big">{streak}</b><small>{t('ws_streak')}</small></div></div>
    {pts.length > 1 ? <svg viewBox={`0 0 ${W} ${H}`} className="growth" role="img" aria-label={t('ql_progress')}>
      <line x1={10} y1={py(604)} x2={W - 10} y2={py(604)} className="g-top" /><text x={W - 12} y={py(604) - 3} textAnchor="end" className="g-lbl">604</text>
      <polyline points={pts.map(p => `${px(p.date)},${py(p.pages)}`).join(' ')} className="g-line" />
      {pts.map((p, i) => <circle key={i} cx={px(p.date)} cy={py(p.pages)} r={2.5} className="g-dot" />)}
      <text x={10} y={H - 2} className="g-lbl">{fmtDate(pts[0].date, lang, { month: 'short', year: 'numeric' })}</text><text x={W - 10} y={H - 2} textAnchor="end" className="g-lbl">{fmtDate(today, lang, { month: 'short', year: 'numeric' })}</text>
    </svg> : <p className="muted small">{t('ql_growth_empty')}</p>}
    {rate > 0 && <p className="small">{t('ql_rate', { n: Math.round(rate * 7 * 10) / 10 })}{eta ? ' · ' + t('ql_eta', { d: fmtDate(eta, lang, { month: 'long', year: 'numeric' }) }) : ''}</p>}
    {weak.length > 0 && <p className="small">🟡 {t('ql_weak_pages')}: {weak.slice(0, 20).join('، ')}{weak.length > 20 ? '…' : ''}</p>}
  </Card>
}
