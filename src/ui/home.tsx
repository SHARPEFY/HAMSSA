import { PauseCard } from './pauses'
import { SectionBar, pickTab, type Group } from './sections'
import { useMemo, useState } from 'react'
import { HOME_TEMPLATES } from '../content/library'
import { RECIPES, UNIT_LABEL, shoppingFromMeals, type Recipe } from '../content/recipes'
import { occurrencesOn } from '../lib/agenda'
import { weekDays } from '../lib/dates'
import type { Row } from '../lib/tables'
import { Btn, Card, Chips, Empty, Field, Modal, fmtDate, keyId, useApp, useRows } from './core'
import { OccRow } from './items'
import { Assets, HomeInfo, Hosting, LowStockBar, Meters, Zones } from './home2'
import { Directory, HOME_CATS } from './care'

const SLOTS = ['breakfast', 'lunch', 'dinner', 'snack'] as const

export function useRecipes() {
  const custom = useRows('recipes')
  return useMemo(() => [
    ...RECIPES.map(r => ({ ...r, ref: 'builtin:' + r.id })),
    ...custom.map(c => ({ id: c.id, ref: 'custom:' + c.id, name: c.name, nameFr: c.name, origin: c.origin || '', servings: c.servings || 4, minutes: c.minutes || 0, tags: c.tags || [], ing: c.ing || [], steps: c.steps || [] })),
  ], [custom])
}

export function MealsDay({ date }: { date: string }) {
  const { t, go } = useApp()
  const meals = useRows('meal_plans', m => m.plan_date === date, [date])
  const recipes = useRecipes()
  const items = useRows('items', i => i.domain === 'home' && !!i.recurrence)
  const events = useRows('item_events')
  const { today } = useApp()
  const routine = occurrencesOn(date, items, events, today)
  return <Card title={t('meals_home')} icon="🍲" action={<Btn kind="ghost" onClick={() => go({ domain: 'home', sub: 'meals' })}>›</Btn>}>
    {meals.length ? <ul className="simple">{meals.map(m => <li key={m.id}><b>{t('slot_' + m.slot)}:</b> {recipes.find(r => r.ref === m.recipe_ref)?.name || m.text}</li>)}</ul> : <Empty>{t('no_meals_planned')}</Empty>}
    {routine.length > 0 && <ul className="occs compact">{routine.map(o => <OccRow key={o.item.id} o={o} day={date} />)}</ul>}
  </Card>
}

export function MealsWeek({ days }: { days: string[] }) {
  const { t, lang, go } = useApp()
  const meals = useRows('meal_plans', m => days.includes(m.plan_date), [days[0]])
  const recipes = useRecipes()
  const shop = useRows('shopping_items', s => !s.checked)
  return <Card title={t('meals_shopping')} icon="🛒" action={<Btn kind="ghost" onClick={() => go({ domain: 'home', sub: 'meals' })}>›</Btn>}>
    {meals.length ? <ul className="simple small">{days.map(d => { const ms = meals.filter(m => m.plan_date === d); return ms.length ? <li key={d}><b>{fmtDate(d, lang, { weekday: 'short' })}</b> {ms.map(m => recipes.find(r => r.ref === m.recipe_ref)?.name || m.text).join(' · ')}</li> : null })}</ul> : <Empty>{t('no_meals_planned')}</Empty>}
    <p className="small">🛒 {t('n_to_buy', { n: shop.length })}</p>
  </Card>
}

const HOME_GROUPS: Group[] = [{ k: 'clean', icon: '🧽', tabs: ['zones', 'routine'] }, { k: 'kitchen', icon: '🍲', tabs: ['meals', 'recipes', 'shopping', 'pantry'] }, { k: 'upkeep', icon: '🔧', tabs: ['maintenance', 'assets', 'meters', 'providers'] }, { k: 'hosting', icon: '🫖', tabs: ['hosting'] }, { k: 'info', icon: '📋', tabs: ['info'] }]
export function HomeScreen() {
  const { t, nav, go } = useApp()
  const { tab } = pickTab(HOME_GROUPS, nav.sub, 'zones')
  return <div>
    <PauseCard part="home" />
    <SectionBar groups={HOME_GROUPS} tab={tab} prefix="mg_" subPrefix="hm_" onPick={k => go({ sub: k }, true)} />
    {tab === 'zones' && <Zones />}
    {tab === 'assets' && <Assets />}
    {tab === 'hosting' && <Hosting />}
    {tab === 'providers' && <Directory cats={HOME_CATS} title={t('hm_providers')} icon="🧰" />}
    {tab === 'meters' && <Meters />}
    {tab === 'info' && <HomeInfo />}
    {tab === 'routine' && <HouseRoutine />}
    {tab === 'meals' && <MealPlanner />}
    {tab === 'recipes' && <Recipes />}
    {tab === 'shopping' && <Shopping />}
    {tab === 'pantry' && <Pantry />}
    {tab === 'maintenance' && <Maintenance />}
  </div>
}

function HouseRoutine() {
  const { t, store, nav, lang, today } = useApp()
  const items = useRows('items', i => i.domain === 'home' && !!i.recurrence)
  const events = useRows('item_events')
  const occ = occurrencesOn(nav.date, items, events, today)
  const add = (h: typeof HOME_TEMPLATES[number]) => store.save('items', {
    kind: 'routine', domain: 'home', icon: h.icon, title: lang === 'fr' ? h.titleFr : h.title, original_date: nav.date, current_date_: nav.date,
    recurrence: { freq: h.freq, interval: 1, ...(h.byweekday ? { byweekday: h.byweekday } : {}) },
  })
  return <div className="grid2">
    <Card title={t('today_routine')} icon="🏡">{occ.length ? <ul className="occs">{occ.map(o => <OccRow key={o.item.id} o={o} day={nav.date} />)}</ul> : <Empty>{t('add_from_templates')}</Empty>}</Card>
    {(['daily', 'weekly', 'monthly'] as const).map(fq => <Card key={fq} title={t('routine_' + fq)} icon="🧹">
      <ul className="simple">{items.filter(i => i.recurrence.freq === fq).map(i => <li key={i.id}>{i.icon} {i.title} <button className="link" onClick={() => store.remove('items', i.id)}>✕</button></li>)}</ul>
      <div className="chips">{HOME_TEMPLATES.filter(h => h.freq === fq && !items.some(i => i.title === h.title || i.title === h.titleFr)).map(h => <button key={h.title} className="chip" onClick={() => add(h)}>{h.icon} {lang === 'fr' ? h.titleFr : h.title} ＋</button>)}</div>
    </Card>)}
  </div>
}

function MealPlanner() {
  const { t, store, nav, lang, profile, setProfile } = useApp()
  const days = weekDays(nav.date)
  const meals = useRows('meal_plans', m => days.includes(m.plan_date), [days[0]])
  const recipes = useRecipes()
  const pantry = useRows('pantry_items')
  const [pick, setPick] = useState<{ d: string; slot: string } | null>(null)
  const family = profile.household_size || 4
  const genList = async () => {
    const list = shoppingFromMeals(meals.map(m => ({ recipe: recipes.find(r => r.ref === m.recipe_ref)!, servings: m.servings || family })).filter(x => x.recipe), pantry as any)
    const tag = 'meal:' + days[0]
    const existing = store.all('shopping_items').filter(s => s.source === tag)
    for (const e of existing) await store.remove('shopping_items', e.id)        // regenerate without duplicates
    for (const it of list) await store.save('shopping_items', { id: keyId('shop', tag, it.name, it.unit), name: it.name, qty: it.qty, unit: it.unit, checked: false, source: tag, deleted_at: null })
    alert(t('shopping_generated', { n: list.length }))
  }
  return <div>
    <div className="row"><span>{t('household_size')}</span><input type="number" min={1} className="num" value={family} onChange={e => setProfile({ household_size: Number(e.target.value) })} />
      <Btn kind="primary" onClick={genList}>🛒 {t('generate_shopping')}</Btn></div>
    <div className="week meals">{days.map(d => <Card key={d} title={fmtDate(d, lang, { weekday: 'short', day: 'numeric' })}>
      {SLOTS.map(s => { const m = meals.find(x => x.plan_date === d && x.slot === s); return <div key={s} className="meal-slot" onClick={() => setPick({ d, slot: s })}>
        <small>{t('slot_' + s)}</small> {m ? <b>{recipes.find(r => r.ref === m.recipe_ref)?.name || m.text}</b> : <span className="muted">＋</span>}</div> })}
    </Card>)}</div>
    {pick && <Modal title={`${t('slot_' + pick.slot)} — ${fmtDate(pick.d, lang)}`} onClose={() => setPick(null)}>
      <RecipePicker onPick={async (ref, text) => {
        const id = keyId('meal', pick.d, pick.slot)
        if (ref === null && !text) await store.remove('meal_plans', id)
        else await store.save('meal_plans', { id, plan_date: pick.d, slot: pick.slot, recipe_ref: ref, text, servings: family, deleted_at: null })
        setPick(null)
      }} />
    </Modal>}
  </div>
}
function RecipePicker({ onPick }: { onPick: (ref: string | null, text?: string) => void }) {
  const { t, lang } = useApp()
  const recipes = useRecipes(); const [q, setQ] = useState(''); const [free, setFree] = useState('')
  return <div className="form">
    <input placeholder={t('search')} value={q} onChange={e => setQ(e.target.value)} />
    <ul className="simple pick">{recipes.filter(r => !q || r.name.includes(q) || r.nameFr.toLowerCase().includes(q.toLowerCase())).map(r => <li key={r.ref} onClick={() => onPick(r.ref)}>{lang === 'fr' ? r.nameFr : r.name} <small className="muted">{r.origin} · {r.minutes}′</small></li>)}</ul>
    <div className="row"><input value={free} onChange={e => setFree(e.target.value)} placeholder={t('free_meal')} /><Btn onClick={() => onPick(null, free)}>{t('ok')}</Btn></div>
    <Btn kind="ghost" onClick={() => onPick(null)}>{t('clear_slot')}</Btn>
  </div>
}

function Recipes() {
  const { t, lang } = useApp()
  const recipes = useRecipes()
  const [open, setOpen] = useState<(Recipe & { ref: string }) | null>(null)
  const [add, setAdd] = useState(false)
  const [tag, setTag] = useState<string>('all')
  const tags = ['all', ...new Set(recipes.flatMap(r => r.tags))]
  return <div>
    <div className="row"><Chips options={tags} value={tag} onChange={setTag} render={o => t('rt_' + o)} /><Btn kind="primary" onClick={() => setAdd(true)}>＋ {t('add_recipe')}</Btn></div>
    <div className="grid3">{recipes.filter(r => tag === 'all' || r.tags.includes(tag)).map(r => <Card key={r.ref} onClick={() => setOpen(r as any)} title={lang === 'fr' ? r.nameFr : r.name}>
      <small className="muted">{r.origin} · {r.minutes}′ · {r.servings} {t('servings')}</small></Card>)}</div>
    {open && <RecipeView r={open} onClose={() => setOpen(null)} />}
    {add && <RecipeForm onClose={() => setAdd(false)} />}
  </div>
}
function RecipeView({ r, onClose }: { r: Recipe & { ref: string }; onClose: () => void }) {
  const { t, lang } = useApp()
  const [n, setN] = useState(r.servings)
  const f = n / r.servings
  return <Modal title={lang === 'fr' ? r.nameFr : r.name} onClose={onClose}>
    <p className="muted">{r.origin} · {r.minutes}′</p>
    <div className="row"><span>{t('servings')}</span><input type="number" min={1} className="num" value={n} onChange={e => setN(Number(e.target.value))} /></div>
    <h4>{t('ingredients')}</h4><ul>{r.ing.map((i, k) => <li key={k}>{Math.round(i.q * f * 10) / 10} {UNIT_LABEL[i.u] || i.u} — {i.n}</li>)}</ul>
    <h4>{t('method_steps')}</h4><ol>{r.steps.map((s, k) => <li key={k}>{s}</li>)}</ol>
  </Modal>
}
function RecipeForm({ onClose }: { onClose: () => void }) {
  const { t, store } = useApp()
  const [f, setF] = useState({ name: '', origin: '', servings: 4, minutes: 30, ing: '', steps: '' })
  return <Modal title={t('add_recipe')} onClose={onClose}><div className="form">
    <Field label={t('title')}><input value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></Field>
    <div className="row"><Field label={t('origin')}><input value={f.origin} onChange={e => setF({ ...f, origin: e.target.value })} /></Field>
      <Field label={t('servings')}><input type="number" className="num" value={f.servings} onChange={e => setF({ ...f, servings: Number(e.target.value) })} /></Field>
      <Field label={t('minutes')}><input type="number" className="num" value={f.minutes} onChange={e => setF({ ...f, minutes: Number(e.target.value) })} /></Field></div>
    <Field label={t('ingredients_lines')}><textarea rows={5} value={f.ing} placeholder={'500 g دقيق\n2 pc بيض'} onChange={e => setF({ ...f, ing: e.target.value })} /></Field>
    <Field label={t('steps_lines')}><textarea rows={5} value={f.steps} onChange={e => setF({ ...f, steps: e.target.value })} /></Field>
    <Btn kind="primary" onClick={() => {
      if (!f.name) return
      const ing = f.ing.split('\n').map(l => l.trim()).filter(Boolean).map(l => { const m = l.match(/^([\d.,]+)\s*(\S+)\s+(.+)$/); return m ? { q: Number(m[1].replace(',', '.')), u: m[2], n: m[3] } : { q: 1, u: 'pc', n: l } })
      store.save('recipes', { name: f.name, origin: f.origin, servings: f.servings, minutes: f.minutes, ing, steps: f.steps.split('\n').filter(Boolean), tags: [] }); onClose()
    }}>{t('save')}</Btn>
  </div></Modal>
}

function Shopping() {
  const { t, store } = useApp()
  const items = useRows('shopping_items').sort((a, b) => Number(a.checked) - Number(b.checked))
  const [n, setN] = useState('')
  return <Card title={t('hm_shopping')} icon="🛒">
    <LowStockBar />
    <div className="row"><input value={n} onChange={e => setN(e.target.value)} placeholder={t('item_name')} onKeyDown={e => { if (e.key === 'Enter' && n) { store.save('shopping_items', { name: n, checked: false, source: 'manual' }); setN('') } }} />
      <Btn kind="primary" onClick={() => { if (n) store.save('shopping_items', { name: n, checked: false, source: 'manual' }); setN('') }}>{t('add')}</Btn></div>
    {items.length ? <ul className="simple">{items.map(i => <li key={i.id} className={i.checked ? 'done' : ''}>
      <label className="check"><input type="checkbox" checked={!!i.checked} onChange={e => store.save('shopping_items', { id: i.id, checked: e.target.checked })} />{i.qty ? `${i.qty} ${UNIT_LABEL[i.unit] || i.unit || ''} ` : ''}{i.name}</label>
      <button className="link" onClick={() => store.remove('shopping_items', i.id)}>✕</button></li>)}</ul> : <Empty>{t('list_empty')}</Empty>}
    {items.some(i => i.checked) && <Btn kind="ghost" onClick={() => items.filter(i => i.checked).forEach(i => store.remove('shopping_items', i.id))}>{t('clear_checked')}</Btn>}
  </Card>
}
function Pantry() {
  const { t, store } = useApp()
  const items = useRows('pantry_items')
  const [f, setF] = useState({ name: '', qty: '', unit: 'g' })
  return <Card title={t('hm_pantry')} icon="🫙">
    <LowStockBar />
    <div className="row"><input value={f.name} onChange={e => setF({ ...f, name: e.target.value })} placeholder={t('item_name')} /><input className="num" value={f.qty} onChange={e => setF({ ...f, qty: e.target.value })} placeholder="0" />
      <select value={f.unit} onChange={e => setF({ ...f, unit: e.target.value })}>{Object.keys(UNIT_LABEL).map(u => <option key={u} value={u}>{UNIT_LABEL[u]}</option>)}</select>
      <Btn onClick={() => { if (f.name) store.save('pantry_items', { name: f.name, qty: Number(f.qty) || 0, unit: f.unit }); setF({ name: '', qty: '', unit: 'g' }) }}>{t('add')}</Btn></div>
    <ul className="simple">{items.map((i: Row) => <li key={i.id}>{i.name} — <input className="num" type="number" value={i.qty ?? 0} onChange={e => store.save('pantry_items', { id: i.id, qty: Number(e.target.value) })} /> {UNIT_LABEL[i.unit] || i.unit} <small className="muted">{t('min_qty')}</small><input className="num" type="number" value={i.min_qty ?? ''} onChange={e => store.save('pantry_items', { ...i, min_qty: e.target.value === '' ? null : Number(e.target.value) })} /> <button className="link" onClick={() => store.remove('pantry_items', i.id)}>✕</button></li>)}</ul>
    <p className="muted small">{t('pantry_note')}</p>
  </Card>
}
function Maintenance() {
  const { t, store, nav } = useApp()
  const items = useRows('items', i => i.domain === 'home' && !i.recurrence && i.kind !== 'note')
  const [title, setTitle] = useState('')
  return <Card title={t('hm_maintenance')} icon="🔧">
    <div className="row"><input value={title} onChange={e => setTitle(e.target.value)} placeholder={t('maintenance_task')} /><Btn kind="primary" onClick={() => { if (title) store.save('items', { kind: 'task', domain: 'home', title, current_date_: nav.date, original_date: nav.date }); setTitle('') }}>{t('add')}</Btn></div>
    <ul className="simple">{items.map(i => <li key={i.id} className={i.status === 'done' ? 'done' : ''}>{i.status === 'done' ? '✓' : '○'} {i.title} <small className="muted">{i.current_date_}</small></li>)}</ul>
  </Card>
}
