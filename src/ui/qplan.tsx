// A Quran plan is a goal: intention, success criterion, deadline, linked to «أحلامي وأهدافي».
// Inside the plan: every surah of its range with its state (memorized before / memorizing / done)
// and the layers she chose — tajweed (rules found in the surah itself), understanding, tadabbur.
import { useEffect, useMemo, useState } from 'react'
import { addDays } from '../lib/dates'
import { markPages, pagesOf } from '../lib/hifzmap'
import { donePointer, planSequence, type Mushaf } from '../lib/quran'
import { detectSurah, RULE_LESSON, type Hit, type RuleKey } from '../lib/tajweedDetect'
import type { Row } from '../lib/tables'
import type { Store } from '../lib/store'
import { AutoText, Btn, Card, Empty, Modal, keyId, useApp, useRows } from './core'
import { memoId } from './quran2'

export const LAYERS = ['tajweed', 'fahm', 'tadabbur'] as const
export type Layer = typeof LAYERS[number]
const LAYER_ICON: Record<string, string> = { tajweed: '🎙️', fahm: '📘', tadabbur: '💭' }
export const seqKey = (p: Row) => JSON.stringify([p.direction, p.range || null, [...(p.skip_surahs || [])].sort((a: number, b: number) => a - b)])

/** Surahs of a plan, in reading order (skipped surahs included, flagged). */
export function planSurahs(m: Mushaf, plan: Row): number[] {
  const all = planSequence(m, { ...plan, skip_surahs: [] } as any)
  return [...new Set(all.map(i => m.surahOfAyah[i]))]
}

/**
 * Applies a change that alters the plan's sequence (range, direction, surahs memorized before) without losing anything:
 * surahs already fully memorized through the plan are kept as «done», their pages go to «محفوظي», and the progress is
 * re-expressed on the new sequence.
 */
export function rebasePlan(store: Store, m: Mushaf, plan: Row, progress: Row[], patch: Record<string, any>, today: string, memo: Row | undefined) {
  const oldSeq = planSequence(m, plan as any)
  const learnt = new Map<number, string>()
  for (const q of progress) if (!q.deleted_at && !q.review_page)
    for (let i = q.from_index; i < q.to_index && i < oldSeq.length; i++) { const a = oldSeq[i]; const d = learnt.get(a); if (!d || q.log_date < d) learnt.set(a, q.log_date) }
  const { segment, ...rest } = patch
  const next = { ...plan, ...rest }
  const skip = new Set<number>(next.skip_surahs || [])
  const meta: Record<string, any> = { ...(next.surah_meta || {}) }
  const bySurah = new Map<number, string[]>()
  for (const [a, d] of learnt) { const s = m.surahOfAyah[a]; if (!bySurah.has(s)) bySurah.set(s, []); bySurah.get(s)!.push(d) }
  for (const [s, ds] of bySurah) if (ds.length === m.surah(s).ayah_count) { skip.add(s); meta[s] = { ...meta[s], hifz_on: ds.sort().pop(), hifz_src: 'plan' } }
  if (learnt.size) {
    const pages: Record<number, string> = {}
    for (const [a, d] of learnt) { const p = m.pageOfAyah[a]; if (!pages[p] || d > pages[p]) pages[p] = d }
    let map = { ...(memo?.pages || {}) }
    for (const [p, d] of Object.entries(pages)) if (!map[p]) map = markPages(map, [Number(p)], 'solid', d, 'plan')
    store.save('items', { id: memoId(plan.owner_id, plan.riwaya), kind: 'note', rec: 'memo', domain: 'worship', owner_id: plan.owner_id || null, riwaya: plan.riwaya, pages: map, title: 'memo' })
  }
  const newSeq = planSequence(m, { ...next, skip_surahs: [...skip] } as any)
  let prefix = 0
  while (prefix < newSeq.length && learnt.has(newSeq[prefix])) prefix++
  for (const q of progress) if (!q.deleted_at && !q.review_page) store.remove('quran_progress', q.id)
  if (prefix) {
    const last = [...newSeq.slice(0, prefix).map(a => learnt.get(a)!)].sort().pop()!
    store.save('quran_progress', { plan_id: plan.id, log_date: last < today ? last : addDays(today, -1), from_index: 0, to_index: prefix })
  }
  const lastSeg = (plan.segments || []).slice(-1)[0] || {}
  const pace = segment || (lastSeg.target_date ? { target_date: lastSeg.target_date } : { unit: lastSeg.unit || { type: 'page', n: 1 } })
  return store.save('quran_plans', { id: plan.id, ...rest, skip_surahs: [...skip], surah_meta: meta, start_date: today, segments: [{ from_date: today, base_index: prefix, ...pace }] })
}

/** Every plan is a goal in «أحلامي وأهدافي». Old plans get theirs once. */
export function goalFields(plan: Row, t: (k: string) => string) {
  const target = (plan.segments || []).slice(-1)[0]?.target_date || null
  return { kind: 'dream', title: plan.title, why: plan.why || '', success_criteria: plan.success_criteria || t('qg_default_crit_' + plan.track), target_date: target, dest: 'worship', icon: '📗' }
}
export function useQuranGoals() {
  const { store, t } = useApp()
  const orphans = useRows('quran_plans', p => !p.dream_id && p.status !== 'archived' && !p.deleted_at)
  useEffect(() => {
    for (const p of orphans) { const id = crypto.randomUUID(); store.save('paths', { id, stage: 'plan', ...goalFields(p, t) }); store.save('quran_plans', { id: p.id, dream_id: id }) }
  }, [orphans.length])
}

// ───────────── goal card on the plan page ─────────────
export function GoalCard({ plan, s, onEdit }: { plan: Row; s: any; onEdit: () => void }) {
  const { t, store, go, today, toast, lang } = useApp()
  const goal = useRows('paths', r => r.id === plan.dream_id, [plan.dream_id])[0]
  const deadline = (plan.segments || []).slice(-1)[0]?.target_date || goal?.target_date
  const layers: string[] = plan.layers || []
  const surahs = useMemo(() => planSurahs(s.m, plan), [s.m, plan])
  const meta = plan.surah_meta || {}
  const est = s.tv.finished ? null : (s.estimate as string | null)
  const late = deadline && est && est > deadline
  const achieve = () => {
    store.save('quran_plans', { id: plan.id, status: 'done', done_on: today })
    if (goal) store.save('paths', { id: goal.id, stage: 'done', achieved_on: today })
    toast('🏆 ' + t('qg_achieved'))
  }
  return <Card className="goal-card">
    <div className="row between"><b>🎯 {t('qg_title')}</b><Btn kind="ghost" onClick={onEdit}>✎ {t('edit')}</Btn></div>
    {(plan.why || goal?.why) && <p className="small">🤍 {plan.why || goal?.why}</p>}
    <p className="small">✔️ {t('dr_success')}: <b>{plan.success_criteria || goal?.success_criteria || t('qg_default_crit_' + plan.track)}</b></p>
    {deadline && <p className="small">⏳ {t('qg_deadline')}: <b>{new Date(deadline + 'T12:00:00').toLocaleDateString(lang === 'ar' ? 'ar' : 'fr', { day: 'numeric', month: 'long', year: 'numeric' })}</b>
      {est && <> · {late ? <span className="warn">{t('qg_late', { d: est })}</span> : <span className="ok-t">{t('qg_on_track')}</span>}</>}</p>}
    {layers.length > 0 && <div className="layer-sum">{layers.map(l => { const n = surahs.filter(x => meta[x]?.[l]).length; return <span key={l} className="tag">{LAYER_ICON[l]} {t('qly_' + l)} {n}/{surahs.length}</span> })}</div>}
    {goal && <button className="link small" onClick={() => go({ domain: 'paths', sub: undefined, id: goal.id })}>🕸️ {t('qg_open_goal')} ›</button>}
    {s.tv.finished && plan.status !== 'done' && <Btn kind="primary" className="wide" onClick={achieve}>🏆 {t('qg_achieve')}</Btn>}
  </Card>
}

// ───────────── the surahs of the plan ─────────────
export function SurahBoard({ plan, s }: { plan: Row; s: any }) {
  const { t } = useApp()
  const m: Mushaf = s.m
  const surahs = useMemo(() => planSurahs(m, plan), [m, plan])
  const [open, setOpen] = useState<number | null>(null)
  const learnt = new Set<number>(s.seq.slice(0, donePointer(s.progress)))
  const cur = s.seq[s.tv.pointer] != null ? m.surahOfAyah[s.seq[s.tv.pointer]] : null
  const skip = new Set<number>(plan.skip_surahs || [])
  const meta = plan.surah_meta || {}
  const layers: string[] = plan.layers || []
  const state = (n: number) => {
    if (skip.has(n)) return meta[n]?.hifz_src === 'plan' ? 'done' : 'prior'
    const ay = s.seq.filter((a: number) => m.surahOfAyah[a] === n)
    const k = ay.filter((a: number) => learnt.has(a)).length
    return k === ay.length && ay.length ? 'done' : n === cur || k ? 'doing' : 'todo'
  }
  const icon: Record<string, string> = { prior: '✅', done: '✓', doing: '🔵', todo: '⚪' }
  const [all, setAll] = useState(false)
  const at = Math.max(0, surahs.indexOf(cur ?? -1))
  const shown = all || surahs.length <= 8 ? surahs : surahs.slice(Math.max(0, at - 1), Math.max(0, at - 1) + 6)
  return <Card title={t('qs_board')} icon="📚">
    <p className="muted small">{t(plan.track === 'hifz' ? 'qs_board_hint' : 'qs_board_hint_wird')}</p>
    <ul className="sb-list">{shown.map(n => { const st = state(n); return <li key={n} className={`sb-${st}`} onClick={() => setOpen(n)}>
      <span className="sb-ic">{icon[st]}</span>
      <span className="sb-name"><b>{m.surah(n).name_ar}</b><small className="muted">{t('qs_st_' + st + (plan.track === 'hifz' ? '' : '_w'))} · {m.surah(n).ayah_count} {t('ayahs')}</small></span>
      <span className="sb-layers">{layers.map(l => <i key={l} className={meta[n]?.[l] ? 'on' : ''} title={t('qly_' + l)}>{LAYER_ICON[l]}</i>)}</span>
    </li> })}</ul>
    {shown.length < surahs.length && <button className="link small" onClick={() => setAll(true)}>{t('qs_all', { n: surahs.length })} ▾</button>}
    {open != null && <SurahSheet plan={plan} s={s} n={open} state={state(open)} onClose={() => setOpen(null)} />}
  </Card>
}

function SurahSheet({ plan, s, n, state, onClose }: { plan: Row; s: any; n: number; state: string; onClose: () => void }) {
  const { t, store, today, go, toast } = useApp()
  const m: Mushaf = s.m
  const meta = plan.surah_meta || {}
  const memo = useRows('items', r => r.id === memoId(plan.owner_id, plan.riwaya), [plan.id])[0]
  const layers: string[] = plan.layers?.length ? plan.layers : []
  const setMeta = (patch: Record<string, any>) => store.save('quran_plans', { id: plan.id, surah_meta: { ...meta, [n]: { ...(meta[n] || {}), ...patch } } })
  const toggle = (l: string) => setMeta({ [l]: meta[n]?.[l] ? null : today })
  const pages = pagesOf(m, 'surah', n)
  const markPrior = (on: boolean) => {
    const skip = new Set<number>(plan.skip_surahs || [])
    if (on) skip.add(n); else skip.delete(n)
    rebasePlan(store, m, plan, s.progress, { skip_surahs: [...skip], surah_meta: { ...meta, [n]: { ...(meta[n] || {}), hifz_src: on ? 'prior' : null, hifz_on: null } } }, today, memo)
    if (on) store.save('items', { id: memoId(plan.owner_id, plan.riwaya), kind: 'note', rec: 'memo', domain: 'worship', owner_id: plan.owner_id || null, riwaya: plan.riwaya, title: 'memo', pages: markPages(memo?.pages || {}, pages.filter(p => !memo?.pages?.[p]), 'solid', null, 'prior') })
    toast('✓ ' + t(on ? 'qs_prior_saved' : 'qs_prior_removed')); onClose()
  }
  return <Modal title={`${m.surah(n).name_ar} · ${m.surah(n).ayah_count} ${t('ayahs')}`} onClose={onClose}><div className="form">
    <p className="small muted">{t('page')} {pages[0]}{pages.length > 1 ? '–' + pages[pages.length - 1] : ''}</p>
    {plan.track === 'hifz' && <Card className="ss-block">
      <b>🧠 {t('qs_hifz')}</b> <span className="tag">{t('qs_st_' + state)}</span>
      {state === 'prior' ? <Btn onClick={() => markPrior(false)}>↩ {t('qs_unprior')}</Btn>
        : state !== 'done' && <Btn onClick={() => markPrior(true)}>✅ {t('qs_mark_prior')}</Btn>}
      <p className="muted small">{t('qs_prior_hint')}</p>
    </Card>}
    {!layers.length && <p className="muted small">{t('qs_no_layers')}</p>}
    {layers.map(l => <Card key={l} className="ss-block">
      <div className="row between"><b>{LAYER_ICON[l]} {t('qly_' + l)}</b>
        <button className={`chip ${meta[n]?.[l] ? 'ok' : ''}`} onClick={() => toggle(l)}>{meta[n]?.[l] ? '✓ ' + t('qs_layer_done') : t('qs_layer_mark')}</button></div>
      {l === 'tajweed' && <SurahTajweed m={m} n={n} onLesson={id => { onClose(); go({ sub: 'tajweed', id: 'tj:' + id }) }} />}
      {l === 'fahm' && <>
        <a className="btn ghost" href={`https://quran.com/${n}:1/tafsirs/ar-tafsir-muyassar`} target="_blank" rel="noreferrer">📘 {t('qs_muyassar')} ↗</a>
        <AutoText rows={3} value={meta[n]?.fahm_note || ''} onSave={v => setMeta({ fahm_note: v })} placeholder={t('qs_fahm_ph')} />
      </>}
      {l === 'tadabbur' && <SurahTadabbur m={m} n={n} riwaya={plan.riwaya} />}
    </Card>)}
  </div></Modal>
}

function HitLine({ h }: { h: Hit }) {
  return <span className="tj-ex"><span className="ayah-text">{h.words.map((w, i) => <span key={i}>{i === h.focus ? <mark>{w}</mark> : w}{' '}</span>)}</span><small className="muted"> ({h.ayah})</small></span>
}
function SurahTajweed({ m, n, onLesson }: { m: Mushaf; n: number; onLesson: (id: string) => void }) {
  const { t } = useApp()
  const found = useMemo(() => detectSurah(m, n, 2), [m, n])
  const keys = Object.keys(found) as RuleKey[]
  if (!keys.length) return <Empty>{t('qs_tj_none')}</Empty>
  return <div className="ss-tj">
    <p className="muted small">{t('qs_tj_hint')}</p>
    {keys.map(k => <div key={k} className="ss-rule">
      <div className="row between"><b>{t('tr_rule_' + k)}</b><button className="link small" onClick={() => onLesson(RULE_LESSON[k])}>{t('qs_lesson')} ›</button></div>
      {found[k]!.map((h, i) => <HitLine key={i} h={h} />)}
    </div>)}
  </div>
}
function SurahTadabbur({ m, n, riwaya }: { m: Mushaf; n: number; riwaya: string }) {
  const { t, store } = useApp()
  const notes = useRows('tadabbur_notes', r => r.riwaya === riwaya && r.surah === n && !r.deleted_at, [n, riwaya]).sort((a, b) => a.ayah - b.ayah)
  const [ayah, setAyah] = useState(1)
  const id = keyId('tadabbur', riwaya, String(n), String(ayah))
  const cur = notes.find(x => x.ayah === ayah)
  return <div>
    {notes.length > 0 && <ul className="simple small">{notes.map(x => <li key={x.id} onClick={() => setAyah(x.ayah)}><b>{x.ayah}:</b> {String(x.body || '').slice(0, 90)}</li>)}</ul>}
    <div className="row"><small className="muted">{t('ayah')}</small><input type="number" className="num" min={1} max={m.surah(n).ayah_count} value={ayah} onChange={e => setAyah(Math.max(1, Math.min(m.surah(n).ayah_count, Number(e.target.value) || 1)))} /></div>
    <p className="quran-text small-q">{m.text(m.index(n, ayah))}</p>
    <AutoText key={id} rows={3} value={cur?.body || ''} onSave={v => store.save('tadabbur_notes', { id: cur?.id || id, riwaya, surah: n, ayah, body: v })} placeholder={t('tadabbur_placeholder')} />
  </div>
}

/** «اليوم»: for each active plan with layers, the next surah that still needs one (tajweed, understanding, tadabbur). */
export function LayerSteps() {
  const { t, go } = useApp()
  const plans = useRows('quran_plans', p => p.status === 'active' && (p.layers || []).length > 0)
  if (!plans.length) return null
  return <Card title={t('qs_steps')} icon="🪜">{plans.map(p => <PlanStep key={p.id} plan={p} onOpen={() => go({ domain: 'worship', sub: 'quran', id: 'plan:' + p.id })} />)}</Card>
}
function PlanStep({ plan, onOpen }: { plan: Row; onOpen: () => void }) {
  const { t } = useApp()
  const [m, setM] = useState<Mushaf | null>(null)
  useEffect(() => { let on = true; import('../lib/quran').then(q => q.loadMushaf(plan.riwaya)).then(x => on && setM(x)); return () => { on = false } }, [plan.riwaya])
  const progress = useRows('quran_progress', r => r.plan_id === plan.id, [plan.id])
  if (!m) return null
  const seq = planSequence(m, plan as any)
  const done = new Set(seq.slice(0, donePointer(progress as any)).map(a => m.surahOfAyah[a]))
  const meta = plan.surah_meta || {}
  const ready = planSurahs(m, plan).filter(n => plan.track !== 'hifz' || done.has(n) || (plan.skip_surahs || []).includes(n) || n === m.surahOfAyah[seq[donePointer(progress as any)]])
  for (const n of ready) for (const l of plan.layers as string[]) if (!meta[n]?.[l]) return <p className="mini-plan" onClick={onOpen}>{LAYER_ICON[l]} <b>{t('qly_' + l)}</b> · {m.surah(n).name_ar} <small className="muted">— {plan.title}</small></p>
  return null
}
