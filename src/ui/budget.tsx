import { PauseCard } from './pauses'
import { useMemo, useState } from 'react'
import { addMonths, monthKey } from '../lib/dates'
import { firesOn } from '../lib/agenda'
import type { Row } from '../lib/tables'
import { Btn, Card, Chips, Empty, Field, Modal, fmtDate, fmtMoney, useApp, useRows } from './core'
import { Attachments } from './attachments'
import { useRecs } from './records'
import { SmartField } from './web'

export const CATEGORIES = ['home', 'family', 'kids', 'education', 'health', 'work', 'food', 'transport', 'bills', 'gifts', 'sadaqa', 'zakat', 'savings', 'other'] as const

/** Remaining = principal − actual payments (never a typed number). */
export function debtRemaining(d: Row, txs: Row[]) {
  const paid = txs.filter(t => t.debt_id === d.id && !t.deleted_at).reduce((s, t) => s + Number(t.amount), 0)
  return Math.max(0, Number(d.principal) - paid)
}

/** Bill occurrences in a date range (recurring bills computed, not copied). */
export function billDues(bills: Row[], from: string, to: string) {
  const out: { bill: Row; date: string }[] = []
  for (const b of bills) {
    if (!b.due_date) continue
    if (!b.recurrence) { if (b.due_date >= from && b.due_date <= to) out.push({ bill: b, date: b.due_date }); continue }
    for (let d = from; d <= to; d = addDay(d)) if (firesOn(b.recurrence, b.due_date, d)) out.push({ bill: b, date: d })
  }
  return out.sort((a, b) => a.date.localeCompare(b.date))
}
function addDay(d: string) { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10) }

export function DuesList({ from, to }: { from: string; to: string }) {
  const { t, lang, go } = useApp()
  const bills = useRows('bills')
  const debts = useRows('debts', d => !!d.due_date && d.due_date >= from && d.due_date <= to)
  const txs = useRows('transactions')
  const dues = billDues(bills, from, to)
  return <Card title={t('dues')} icon="💳" action={<Btn kind="ghost" onClick={() => go({ domain: 'budget', sub: 'bills' })}>›</Btn>}>
    {dues.length || debts.length ? <ul className="simple">
      {dues.map(({ bill, date }) => { const paid = isPaid(bill, date, txs); return <li key={bill.id + date} className={paid ? 'done' : ''}><b>{fmtDate(date, lang, { day: 'numeric', month: 'short' })}</b> {bill.title} — {fmtMoney(Number(bill.due_amount ?? bill.planned_amount ?? 0), bill.currency, lang)} <small className="tag">{paid ? t('bs_paid') : t('bs_due')}</small></li> })}
      {debts.map(d => <li key={d.id}><b>{fmtDate(d.due_date, lang, { day: 'numeric', month: 'short' })}</b> {t(d.direction)} {d.counterparty} — {fmtMoney(debtRemaining(d, txs), d.currency || 'EUR', lang)}</li>)}
    </ul> : <Empty>{t('no_dues')}</Empty>}
  </Card>
}
function isPaid(bill: Row, date: string, txs: Row[]) { return txs.some(t => t.bill_id === bill.id && t.for_date === date && !t.deleted_at) }

const TABS = ['overview', 'transactions', 'bills', 'debts', 'savings'] as const
export function BudgetScreen() {
  const { t, nav, go } = useApp()
  const tab = (nav.sub || 'overview') as typeof TABS[number]
  return <div>
    <PauseCard part="budget" />
    <Chips options={TABS} value={tab} onChange={v => go({ sub: v }, true)} render={o => t('b_' + o)} />
    {tab === 'overview' && <Overview />}
    {tab === 'transactions' && <Transactions />}
    {tab === 'bills' && <Bills />}
    {tab === 'debts' && <Debts />}
    {tab === 'savings' && <Savings />}
  </div>
}

function Overview() {
  const { t, nav, lang, profile, setProfile, go } = useApp()
  const mk = monthKey(nav.date)
  const txs = useRows('transactions', x => x.tx_date?.startsWith(mk), [mk])
  const cur = profile.base_currency || profile.currency || 'EUR'
  const inc = txs.filter(x => x.direction === 'in').reduce((s, x) => s + Number(x.amount), 0)
  const out = txs.filter(x => x.direction === 'out').reduce((s, x) => s + Number(x.amount), 0)
  const budget: Record<string, number> = profile.budget || {}
  const byCat = useMemo(() => { const m: Record<string, number> = {}; for (const x of txs) if (x.direction === 'out') m[x.category || 'other'] = (m[x.category || 'other'] || 0) + Number(x.amount); return m }, [txs])
  return <div className="grid2">
    <Card title={`${t('month')} ${fmtDate(mk + '-01', lang, { month: 'long', year: 'numeric' })}`} icon="📊">
      <div className="row around"><div className="stat"><b className="pos">{fmtMoney(inc, cur, lang)}</b><small>{t('income')}</small></div><div className="stat"><b className="neg">{fmtMoney(out, cur, lang)}</b><small>{t('expenses')}</small></div><div className="stat"><b>{fmtMoney(inc - out, cur, lang)}</b><small>{t('balance')}</small></div></div>
      <p className="muted small">{t('budget_from_records')}</p>
      <div className="row"><Btn kind="ghost" onClick={() => go({ date: addMonths(mk + '-01', -1) })}>‹</Btn><Btn kind="ghost" onClick={() => go({ date: addMonths(mk + '-01', 1) })}>›</Btn></div>
    </Card>
    <Card title={t('monthly_budget')} icon="🎯">
      {CATEGORIES.map(c => { const spent = byCat[c] || 0, cap = budget[c] || 0; return <div key={c} className="budget-row">
        <span>{t('cat_' + c)}</span><span className="muted small">{fmtMoney(spent, cur, lang)}</span>
        <input type="number" className="num" placeholder={t('cap')} value={cap || ''} onChange={e => setProfile({ budget: { ...budget, [c]: Number(e.target.value) } })} />
        {cap > 0 && <div className="bar"><i style={{ width: `${Math.min(100, (spent / cap) * 100)}%` }} className={spent > cap ? 'over' : ''} /></div>}
      </div> })}
    </Card>
    <DuesList from={mk + '-01'} to={mk + '-31'} />
  </div>
}

export function TxForm({ onClose, initial }: { onClose: () => void; initial?: Partial<Row> }) {
  const { t, store, nav, profile, toast } = useApp()
  const accounts = useRecs('account', a => !a.archived && a.type !== 'gold')
  const people = useRows('people')
  const [f, setF] = useState<Row>({ id: crypto.randomUUID(), direction: 'out', amount: '', category: 'other', tx_date: nav.date, currency: profile.currency || 'EUR', ...initial } as Row)
  const acc = accounts.find(a => a.id === f.account_id), to = accounts.find(a => a.id === f.to_account_id)
  const set = (patch: any) => setF({ ...f, ...patch })
  const pickAcc = (id: string) => { const a = accounts.find(x => x.id === id); set({ account_id: id || null, currency: a?.currency || f.currency }) }
  const cross = f.direction === 'transfer' && acc && to && acc.currency !== to.currency
  return <Modal title={t('add_transaction')} onClose={onClose}><div className="form">
    <div className="seg3">{(['out', 'in', 'transfer'] as const).map(d => <button key={d} type="button" className={f.direction === d ? 'on' : ''} onClick={() => set({ direction: d })}>{t('dir_tx_' + d)}</button>)}</div>
    <div className="row"><Field label={t('amount')}><input type="number" min={0} step="0.01" value={f.amount} onChange={e => set({ amount: e.target.value })} /></Field>
      <Field label={t('currency')}><select value={f.currency} onChange={e => set({ currency: e.target.value })}>{CURRENCIES.map(c => <option key={c}>{c}</option>)}</select></Field></div>
    {accounts.length > 0 && <Field label={f.direction === 'transfer' ? t('mn_from') : t('mn_account')}><select value={f.account_id || ''} onChange={e => pickAcc(e.target.value)}><option value="">—</option>{accounts.map(a => <option key={a.id} value={a.id}>{ACC_ICON[a.type] || '💳'} {a.title} · {a.currency}</option>)}</select></Field>}
    {f.direction === 'transfer' && <Field label={t('mn_to')}><select value={f.to_account_id || ''} onChange={e => set({ to_account_id: e.target.value || null })}><option value="">—</option>{accounts.filter(a => a.id !== f.account_id).map(a => <option key={a.id} value={a.id}>{ACC_ICON[a.type] || '💳'} {a.title} · {a.currency}</option>)}</select></Field>}
    {cross && <Field label={t('mn_to_amount', { c: to!.currency })}><input type="number" min={0} value={f.to_amount ?? ''} onChange={e => set({ to_amount: e.target.value })} /></Field>}
    {f.direction === 'transfer' && acc?.type === 'business' && to && to.type !== 'business' && <p className="info-box small">{t('mn_personal_draw')}</p>}
    {f.direction !== 'transfer' && <Field label={t('category')}><select value={f.category} onChange={e => set({ category: e.target.value })}>{CATEGORIES.map(c => <option key={c} value={c}>{t('cat_' + c)}</option>)}</select></Field>}
    {f.direction !== 'transfer' && people.length > 0 && <Field label={t('mn_for_whom')}><select value={f.person_id || ''} onChange={e => set({ person_id: e.target.value || null })}><option value="">—</option>{people.map(p => <option key={p.id} value={p.id}>{p.icon || '👤'} {p.name}</option>)}</select></Field>}
    <Field label={t('date')}><input type="date" value={f.tx_date} onChange={e => set({ tx_date: e.target.value })} /></Field>
    <Field label={t('note')}><SmartField value={f.note || ''} onChange={v => set({ note: v })} placeholder={t('web_tx_ph')} /></Field>
    <Attachments ownerTable="transactions" ownerId={f.id} />
    <div className="row end"><Btn onClick={onClose}>{t('cancel')}</Btn><Btn kind="primary" disabled={!(Number(f.amount) > 0) || (f.direction === 'transfer' && (!f.account_id || !f.to_account_id))} onClick={() => {
      store.save('transactions', { ...f, amount: Number(f.amount), to_amount: f.to_amount != null && f.to_amount !== '' ? Number(f.to_amount) : null, personal_draw: f.direction === 'transfer' && acc?.type === 'business' && to?.type !== 'business' })
      toast(t('saved')); onClose() }}>{t('save')}</Btn></div>
  </div></Modal>
}
export const CURRENCIES = ['EUR', 'DZD', 'USD', 'GBP', 'MAD', 'TND', 'SAR', 'AED', 'CAD', 'CHF']
export const ACC_ICON: Record<string, string> = { cash: '💵', bank: '🏦', card: '💳', saving: '🐷', gold: '🪙', business: '🏢' }
export function Transactions() {
  const { t, lang, nav } = useApp()
  const mk = monthKey(nav.date)
  const txs = useRows('transactions', x => x.tx_date?.startsWith(mk), [mk]).sort((a, b) => b.tx_date.localeCompare(a.tx_date))
  const [add, setAdd] = useState(false)
  return <Card title={t('b_transactions')} icon="🧾" action={<Btn kind="primary" onClick={() => setAdd(true)}>＋</Btn>}>
    {txs.length ? <ul className="simple">{txs.map(x => <li key={x.id}><b className={x.direction === 'in' ? 'pos' : 'neg'}>{x.direction === 'in' ? '+' : '−'}{fmtMoney(Number(x.amount), x.currency, lang)}</b> {t('cat_' + (x.category || 'other'))} <small className="muted">{x.tx_date} {x.note}</small></li>)}</ul> : <Empty>{t('nothing_yet')}</Empty>}
    {add && <TxForm onClose={() => setAdd(false)} />}
  </Card>
}

export function Bills() {
  const { t, store, lang, nav, profile } = useApp()
  const bills = useRows('bills')
  const txs = useRows('transactions')
  const [f, setF] = useState({ title: '', kind: 'bill', planned_amount: '', due_date: nav.date, freq: '' })
  const [pay, setPay] = useState<{ bill: Row; date: string } | null>(null)
  const dues = billDues(bills, nav.date.slice(0, 7) + '-01', addMonths(nav.date.slice(0, 7) + '-01', 2))
  return <div className="grid2">
    <Card title={t('upcoming_dues')} icon="📅">
      {dues.length ? <ul className="simple">{dues.map(({ bill, date }) => { const paid = isPaid(bill, date, txs); return <li key={bill.id + date} className={paid ? 'done' : ''}>
        <b>{fmtDate(date, lang, { day: 'numeric', month: 'short' })}</b> {bill.title} · {t('planned')}: {fmtMoney(Number(bill.planned_amount || 0), profile.base_currency || profile.currency || 'EUR', lang)}
        {paid ? <small className="tag">✓ {t('bs_paid')}</small> : <Btn kind="ghost" onClick={() => setPay({ bill, date })}>{t('confirm_payment')}</Btn>}
      </li> })}</ul> : <Empty>{t('no_dues')}</Empty>}
      <p className="muted small">{t('bill_not_paid_until_confirmed')}</p>
    </Card>
    <Card title={t('add_bill')} icon="＋"><div className="form">
      <input value={f.title} onChange={e => setF({ ...f, title: e.target.value })} placeholder={t('title')} />
      <select value={f.kind} onChange={e => setF({ ...f, kind: e.target.value })}><option value="bill">{t('bk_bill')}</option><option value="subscription">{t('bk_subscription')}</option><option value="installment">{t('bk_installment')}</option></select>
      <div className="row"><input type="number" value={f.planned_amount} onChange={e => setF({ ...f, planned_amount: e.target.value })} placeholder={t('planned_amount')} /><input type="date" value={f.due_date} onChange={e => setF({ ...f, due_date: e.target.value })} /></div>
      <select value={f.freq} onChange={e => setF({ ...f, freq: e.target.value })}><option value="">{t('no_repeat')}</option><option value="monthly">{t('monthly')}</option><option value="weekly">{t('weekly')}</option></select>
      <Btn kind="primary" onClick={() => { if (!f.title) return; store.save('bills', { title: f.title, kind: f.kind, planned_amount: Number(f.planned_amount) || null, due_date: f.due_date, recurrence: f.freq ? { freq: f.freq, interval: 1 } : null, status: 'planned' }); setF({ ...f, title: '', planned_amount: '' }) }}>{t('add')}</Btn>
    </div></Card>
    <Card title={t('b_bills')} icon="📃"><ul className="simple">{bills.map(b => <li key={b.id}>{b.title} <small className="muted">{t('bk_' + b.kind)} {b.recurrence ? '🔁' : ''}</small> <button className="link" onClick={() => store.remove('bills', b.id)}>✕</button></li>)}</ul></Card>
    {pay && <PayDialog bill={pay.bill} date={pay.date} onClose={() => setPay(null)} />}
  </div>
}
function PayDialog({ bill, date, onClose }: { bill: Row; date: string; onClose: () => void }) {
  const { t, store, lang } = useApp()
  const [amt, setAmt] = useState(String(bill.due_amount ?? bill.planned_amount ?? ''))
  return <Modal title={`${t('confirm_payment')} — ${bill.title}`} onClose={onClose}><div className="form">
    <p>{fmtDate(date, lang)}</p>
    <Field label={t('paid_amount')}><input type="number" value={amt} onChange={e => setAmt(e.target.value)} /></Field>
    <Btn kind="primary" onClick={async () => {
      await store.save('transactions', { direction: 'out', amount: Number(amt), category: 'bills', tx_date: date, bill_id: bill.id, for_date: date, note: bill.title })
      if (!bill.recurrence) await store.save('bills', { id: bill.id, status: 'paid', due_amount: Number(amt) })
      onClose()
    }}>{t('confirm')}</Btn>
  </div></Modal>
}

export function Debts() {
  const { t, store, lang, nav, profile } = useApp()
  const B = profile.base_currency || profile.currency || 'EUR'
  const debts = useRows('debts')
  const txs = useRows('transactions')
  const [f, setF] = useState({ direction: 'i_owe', counterparty: '', principal: '', due_date: '' })
  const [pay, setPay] = useState<Row | null>(null)
  return <div className="grid2">
    {(['i_owe', 'owed_to_me'] as const).map(dir => <Card key={dir} title={t(dir)} icon={dir === 'i_owe' ? '📤' : '📥'}>
      {debts.filter(d => d.direction === dir).map(d => { const rem = debtRemaining(d, txs); return <div key={d.id} className="debt">
        <b>{d.counterparty}</b> · {t('remaining')}: {fmtMoney(rem, B, lang)} / {fmtMoney(Number(d.principal), B, lang)}
        <div className="bar"><i style={{ width: `${(1 - rem / Number(d.principal)) * 100}%` }} /></div>
        <ul className="simple small">{txs.filter(x => x.debt_id === d.id).map(x => <li key={x.id}>{x.tx_date}: {fmtMoney(Number(x.amount), B, lang)}</li>)}</ul>
        {rem > 0 && <Btn kind="ghost" onClick={() => setPay(d)}>{t(dir === 'i_owe' ? 'record_payment' : 'record_collection')}</Btn>}
      </div> })}
    </Card>)}
    <Card title={t('add_debt')} icon="＋"><div className="form">
      <Chips options={['i_owe', 'owed_to_me'] as const} value={f.direction as any} onChange={v => setF({ ...f, direction: v })} render={o => t(o)} />
      <input value={f.counterparty} onChange={e => setF({ ...f, counterparty: e.target.value })} placeholder={t('counterparty')} />
      <div className="row"><input type="number" value={f.principal} onChange={e => setF({ ...f, principal: e.target.value })} placeholder={t('amount')} /><input type="date" value={f.due_date} onChange={e => setF({ ...f, due_date: e.target.value })} /></div>
      <Btn kind="primary" onClick={() => { if (!f.counterparty || !Number(f.principal)) return; store.save('debts', { ...f, principal: Number(f.principal), due_date: f.due_date || null }); setF({ ...f, counterparty: '', principal: '' }) }}>{t('add')}</Btn>
    </div></Card>
    {pay && <TxForm onClose={() => setPay(null)} initial={{ direction: pay.direction === 'i_owe' ? 'out' : 'in', debt_id: pay.id, category: 'other', note: pay.counterparty, tx_date: nav.date }} />}
  </div>
}
export function Savings() {
  const { t, store, lang, profile } = useApp()
  const B = profile.base_currency || profile.currency || 'EUR'
  const goals = useRows('savings_goals')
  const txs = useRows('transactions', x => !!x.goal_id)
  const [f, setF] = useState({ title: '', target: '' })
  const [dep, setDep] = useState<Row | null>(null)
  return <div className="grid2">
    {goals.map(g => { const saved = txs.filter(x => x.goal_id === g.id).reduce((s, x) => s + Number(x.amount), 0); return <Card key={g.id} title={g.title} icon="🐷">
      <p>{fmtMoney(saved, B, lang)} / {fmtMoney(Number(g.target), B, lang)}</p><div className="bar"><i style={{ width: `${Math.min(100, (saved / Number(g.target)) * 100)}%` }} /></div>
      <Btn kind="ghost" onClick={() => setDep(g)}>＋ {t('deposit')}</Btn>
    </Card> })}
    <Card title={t('add_goal')} icon="＋"><div className="form">
      <input value={f.title} onChange={e => setF({ ...f, title: e.target.value })} placeholder={t('title')} /><input type="number" value={f.target} onChange={e => setF({ ...f, target: e.target.value })} placeholder={t('target')} />
      <Btn kind="primary" onClick={() => { if (f.title && Number(f.target)) store.save('savings_goals', { title: f.title, target: Number(f.target) }); setF({ title: '', target: '' }) }}>{t('add')}</Btn>
    </div></Card>
    {dep && <TxForm onClose={() => setDep(null)} initial={{ direction: 'out', category: 'savings', goal_id: dep.id, note: dep.title }} />}
  </div>
}
