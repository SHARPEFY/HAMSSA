// «الشبكة»: write @person #project ~habit or an amount anywhere → it links, suggests, and opens a page of everything connected.
import { Fragment, useMemo } from 'react'
import { asToken, entities, hitsFor, neighbours, norm, parseAmount, suggest, textOf, typingToken, type Entity, type Hit, type Sym } from '../lib/tags'
import { WORLDS, worldOf } from '../lib/links'
import type { Row } from '../lib/tables'
import { Btn, Card, Empty, fmtDate, useApp, useRows } from './core'

export function useEntities() {
  const people = useRows('people'), items = useRows('items'), paths = useRows('paths')
  return useMemo(() => entities({ people, items, paths }), [people, items, paths])
}
const tagHref = (key: string) => ({ domain: 'tag', sub: key, id: undefined })

/** Text with its @ # ~ turned into links. */
export function TagText({ text }: { text: string }) {
  const { go } = useApp()
  const parts = String(text || '').split(/([@#~][\p{L}\p{N}_]+)/u)
  return <>{parts.map((p, i) => /^[@#~][\p{L}\p{N}_]+$/u.test(p)
    ? <button key={i} className={`tagchip t-${p[0] === '@' ? 'p' : p[0] === '#' ? 'h' : 'w'}`} onClick={e => { e.stopPropagation(); go(tagHref(p[0] + norm(p.slice(1)))) }}>{p.replace(/_/g, ' ')}</button>
    : <Fragment key={i}>{p}</Fragment>)}</>
}

/** An input / textarea that suggests people, projects, dreams and habits as soon as she types @ # or ~. */
export function SmartField({ value, onChange, multiline, rows = 2, placeholder, autoFocus, className }: { value: string; onChange: (v: string) => void; multiline?: boolean; rows?: number; placeholder?: string; autoFocus?: boolean; className?: string }) {
  const { t, store, toast } = useApp()
  const ents = useEntities()
  const tok = typingToken(value || '')
  const list = tok ? suggest(ents, tok.sym, tok.q) : []
  const pick = (name: string) => { if (!tok) return; onChange(value.slice(0, tok.start) + tok.sym + asToken(name) + ' ') }
  const addPerson = async () => { if (!tok?.q) return; await store.save('people', { name: tok.q.replace(/_/g, ' '), relation: 'other', icon: '👤' }); toast(t('web_person_added')); pick(tok.q) }
  const props = { value: value || '', onChange: (e: any) => onChange(e.target.value), placeholder, autoFocus, className }
  return <div className="smart">
    {multiline ? <textarea rows={rows} {...props} /> : <input {...props} />}
    {tok && <div className="sugg">
      {list.map(e => <button key={e.key} type="button" onClick={() => pick(e.name)}>{e.icon} {e.name} <small className="muted">{t('web_k_' + e.kind)}</small></button>)}
      {tok.sym === '@' && tok.q && !list.some(e => norm(e.name) === norm(tok.q)) && <button type="button" onClick={addPerson}>＋ {t('web_new_person', { n: tok.q.replace(/_/g, ' ') })}</button>}
      {tok.sym !== '@' && tok.q && !list.some(e => norm(e.name) === norm(tok.q)) && <small className="muted sugg-hint">{t('web_free_tag')}</small>}
      {!tok.q && !list.length && <small className="muted sugg-hint">{t('web_hint_' + (tok.sym === '@' ? 'p' : tok.sym === '#' ? 'h' : 'w'))}</small>}
    </div>}
  </div>
}

/** If the text holds an amount, offer to book it in «مالي» with the same people and tags. */
export function AmountHint({ text, onUse }: { text: string; onUse: (a: { value: number; currency: string }) => void }) {
  const { t } = useApp()
  const a = parseAmount(text)
  if (!a) return null
  return <button type="button" className="amount-hint" onClick={() => onUse(a)}>💳 {t('web_book_amount', { a: a.value, c: a.currency })}</button>
}

const TABLES = ['items', 'transactions', 'journal_entries', 'captures', 'paths', 'dhikr_items'] as const
const HIT_ICON: Record<string, string> = { transactions: '💳', journal_entries: '✍️', captures: '💡', paths: '💭', dhikr_items: '🤲' }
const domainOfHit = (h: Hit) => h.table === 'transactions' ? 'budget' : h.table === 'journal_entries' ? 'hamasat' : h.table === 'captures' || h.table === 'paths' ? 'paths' : h.table === 'dhikr_items' ? 'worship' : (h.row.domain || 'general')

/** The page of a name: what it is, everything connected to it across the worlds, and its web of neighbours. */
export function TagScreen() {
  const { t, go, lang, nav } = useApp()
  const k = nav.sub || '#'
  const ents = useEntities()
  const all = Object.fromEntries(TABLES.map(tb => [tb, useRows(tb)])) as Record<string, Row[]>
  const sym = k[0] as Sym, key = k[0] + norm(k.slice(1))
  const ent: Entity | undefined = ents.find(e => e.key === key)
  const hits = useMemo(() => hitsFor(key, ent, all), [key, ent, ...Object.values(all)])
  const nb = useMemo(() => neighbours(key, hits), [key, hits])
  const byWorld = WORLDS.map(w => ({ w, n: hits.filter(h => worldOf(domainOfHit(h)) === w.k).length })).filter(x => x.n)
  const name = ent?.name || k.slice(1).replace(/_/g, ' ')
  const open = () => { if (!ent) return; if (ent.kind === 'person') go({ domain: ent.domain, sub: undefined, id: ent.id }); else if (ent.kind === 'dream') go({ domain: 'paths', sub: undefined, id: ent.id }); else go({ domain: ent.domain, sub: ent.sub, id: ent.kind === 'space' || ent.kind === 'habit' ? undefined : ent.id }) }
  const openHit = (h: Hit) => { const d = domainOfHit(h); go({ domain: d === 'general' ? 'habits' : d, sub: undefined, id: undefined }) }
  return <div className="tagpage">
    <Card className="tag-head">
      <h2>{ent?.icon || (sym === '@' ? '👤' : sym === '#' ? '🏷️' : '🔁')} {name}</h2>
      <p className="muted small">{ent ? t('web_k_' + ent.kind) : t('web_free')} · {t('web_n_links', { n: hits.length })}</p>
      {byWorld.length > 0 && <div className="row wrap">{byWorld.map(({ w, n }) => <small key={w.k} className="tag">{w.icon} {t('wl_' + w.k)} {n}</small>)}</div>}
      {ent && <div className="action-row"><Btn kind="primary" onClick={open}>{t('web_open_page')}</Btn></div>}
    </Card>
    <Card title={t('web_map')} icon="🕸️"><WebMap center={name} icon={ent?.icon} nb={nb} worlds={byWorld.map(x => ({ icon: x.w.icon, n: x.n }))} onPick={kk => go(tagHref(kk))} />
      <p className="muted small">{nb.length ? t('web_map_hint') : t('web_map_empty')}</p></Card>
    <Card title={t('web_timeline')} icon="🧵">
      {hits.length ? <ul className="log-list">{hits.slice(0, 80).map(h => <li key={h.table + h.row.id} onClick={() => openHit(h)}>
        <span className="lg-time">{h.date ? fmtDate(h.date, lang, { day: 'numeric', month: 'short' }) : ''}</span>
        <span className="lg-ic">{h.row.icon || HIT_ICON[h.table] || '•'}</span>
        <span className="lg-tx">{h.table === 'transactions' ? `${h.row.amount} ${h.row.currency || ''} · ` : ''}<TagText text={textOf(h.row).slice(0, 160)} /></span>
        <small className="lg-w">{WORLDS.find(w => w.k === worldOf(domainOfHit(h)))?.icon}</small>
      </li>)}</ul> : <Empty>{t('web_none')}</Empty>}
      <p className="muted small">{t('web_how', { s: sym + asToken(name) })}</p>
    </Card>
  </div>
}

/** A real spider web: the name in the middle, its neighbours around (line = how often together), the worlds it touches. */
function WebMap({ center, icon, nb, worlds, onPick }: { center: string; icon?: string; nb: { key: string; tag: { sym: string; name: string }; count: number }[]; worlds: { icon: string; n: number }[]; onPick: (k: string) => void }) {
  const W = 340, H = 300, cx = W / 2, cy = H / 2
  const max = Math.max(1, ...nb.map(x => x.count))
  const ring = nb.map((x, i) => { const a = (i / Math.max(1, nb.length)) * Math.PI * 2 - Math.PI / 2; return { ...x, x: cx + Math.cos(a) * 118, y: cy + Math.sin(a) * 108 } })
  return <svg viewBox={`0 0 ${W} ${H}`} className="webmap" role="img" aria-label={center}>
    {[40, 80, 120].map(r => <circle key={r} cx={cx} cy={cy} r={r} className="wm-ring" />)}
    {ring.map(n => <line key={'l' + n.key} x1={cx} y1={cy} x2={n.x} y2={n.y} className="wm-edge" strokeWidth={1 + 3 * n.count / max} />)}
    {ring.map(n => <g key={n.key} className="wm-node" onClick={() => onPick(n.key)}>
      <circle cx={n.x} cy={n.y} r={20} className={`wm-dot s${n.tag.sym === '@' ? 'p' : n.tag.sym === '#' ? 'h' : 'w'}`} />
      <text x={n.x} y={n.y + 4} textAnchor="middle" className="wm-sym">{n.tag.sym}</text>
      <text x={n.x} y={n.y + 34} textAnchor="middle" className="wm-label">{n.tag.name.replace(/_/g, ' ').slice(0, 14)}</text></g>)}
    <circle cx={cx} cy={cy} r={34} className="wm-center" />
    <text x={cx} y={cy - 2} textAnchor="middle" className="wm-ic">{icon || '✦'}</text>
    <text x={cx} y={cy + 16} textAnchor="middle" className="wm-cl">{center.slice(0, 12)}</text>
    {worlds.map((w, i) => <text key={i} x={14 + i * 34} y={H - 10} className="wm-world">{w.icon}{w.n}</text>)}
  </svg>
}

/** Small helper for screens that want a "everything about this" button. */
export function WebButton({ sym, name }: { sym: Sym; name: string }) {
  const { t, go } = useApp()
  return <Btn onClick={() => go(tagHref(sym + norm(asToken(name))))}>🕸️ {t('web_all_about')}</Btn>
}
