// «مالي» in five sections: summary & accounts · movements · commitments & debts · budget & saving · zakat & sadaqat.
// Every amount booked anywhere (a child, a project, a doctor, herbs, a dream) lands here once.
import { useMemo, useState } from 'react'
import { addDays, monthKey } from '../lib/dates'
import { ACCOUNT_TYPES, accountValue, fitr, hawl, netWorth, toBase, zakat } from '../lib/money'
import { livingOf } from '../lib/life'
import type { Row } from '../lib/tables'
import { Btn, Card, Empty, Field, Modal, fmtDate, fmtMoney, useApp, useRows } from './core'
import { ACC_ICON, Bills, CATEGORIES, CURRENCIES, Debts, Savings, Transactions, TxForm, billDues } from './budget'
import { useRecs, useSaveRec } from './records'
import { PauseCard } from './pauses'
import { SectionBar, pickTab, type Group } from './sections'
import { DeleteRec } from './home2'

const GROUPS: Group[] = [
  { k: 'summary', icon: '🏠', tabs: ['overview', 'accounts'] }, { k: 'tx', icon: '💳', tabs: ['transactions'] },
  { k: 'commit', icon: '📅', tabs: ['bills', 'debts'] }, { k: 'plan', icon: '🎯', tabs: ['budget', 'savings'] },
  { k: 'zakat', icon: '🤲', tabs: ['zakat', 'fitr', 'sadaqat'] },
]
function useMoney() {
  const { profile } = useApp()
  const accounts = useRecs('account', a => !a.archived)
  const txs = useRows('transactions', x => !x.deleted_at)
  const base = profile.base_currency || 'EUR'
  const rates: Record<string, number> = profile.fx || {}
  const goldPrice = Number(profile.gold_price || 0)
  return { accounts, txs, base, rates, goldPrice, nw: useMemo(() => netWorth(accounts, txs, goldPrice, base, rates), [accounts, txs, goldPrice, base, rates]) }
}

export function MoneyScreen() {
  const { nav, go } = useApp()
  const { tab } = pickTab(GROUPS, nav.sub, 'overview')
  return <div>
    <PauseCard part="budget" />
    <SectionBar groups={GROUPS} tab={tab} prefix="mng_" subPrefix="mnt_" onPick={k => go({ sub: k }, true)} />
    {tab === 'overview' && <Overview />}
    {tab === 'accounts' && <Accounts />}
    {tab === 'transactions' && <Transactions />}
    {tab === 'bills' && <Bills />}
    {tab === 'debts' && <Debts />}
    {tab === 'budget' && <BudgetPlan />}
    {tab === 'savings' && <><DreamSavings /><Savings /></>}
    {tab === 'zakat' && <Zakat />}
    {tab === 'fitr' && <Fitr />}
    {tab === 'sadaqat' && <Sadaqat />}
  </div>
}

function Overview() {
  const { t, lang, today, go, profile } = useApp()
  const { nw, txs, base, rates } = useMoney()
  const mk = monthKey(today)
  const month = txs.filter(x => String(x.tx_date || '').startsWith(mk) && x.direction !== 'transfer')
  const sum = (d: string) => month.filter(x => x.direction === d).reduce((a, x) => a + (toBase(Number(x.amount), x.currency || base, base, rates) || 0), 0)
  const inc = sum('in'), out = sum('out')
  const budget: Record<string, number> = profile.budget || {}
  const cap = Object.values(budget).reduce((a, b) => a + Number(b || 0), 0)
  const bills = useRows('bills')
  const soon = billDues(bills, today, addDays(today, 14))
  return <div className="grid2">
    <Card title={t('mn_worth')} icon="🏠">
      <p className="rm-big">{fmtMoney(nw.total, base, lang)}</p>
      <div className="row wrap">{[...nw.byCur.entries()].map(([c, v]) => <small key={c} className="tag">{fmtMoney(v, c, lang)}</small>)}</div>
      {nw.missing.length > 0 && <p className="warn small">{t('mn_missing_rate', { c: nw.missing.join('، ') })} <button className="link" onClick={() => go({ sub: 'accounts' })}>{t('mn_set_rates')}</button></p>}
      {!nw.byCur.size && <p className="muted small">{t('mn_no_accounts')} <button className="link" onClick={() => go({ sub: 'accounts' })}>＋ {t('mn_add_account')}</button></p>}
    </Card>
    <Card title={fmtDate(mk + '-01', lang, { month: 'long', year: 'numeric' })} icon="📊">
      <div className="row around"><div className="stat"><b className="pos">{fmtMoney(inc, base, lang)}</b><small>{t('income')}</small></div><div className="stat"><b className="neg">{fmtMoney(out, base, lang)}</b><small>{t('expenses')}</small></div><div className="stat"><b>{fmtMoney(inc - out, base, lang)}</b><small>{t('balance')}</small></div></div>
      {cap > 0 && <><p className="small">{t('mn_budget_left', { a: fmtMoney(Math.max(0, cap - out), base, lang) })}</p><div className="bar"><i style={{ width: `${Math.min(100, (out / cap) * 100)}%` }} className={out > cap ? 'over' : ''} /></div></>}
    </Card>
    <Card title={t('mn_soon')} icon="📅">{soon.length ? <ul className="simple small">{soon.slice(0, 6).map(({ bill, date }) => <li key={bill.id + date}><b>{fmtDate(date, lang, { day: 'numeric', month: 'short' })}</b> {bill.title} · {fmtMoney(Number(bill.planned_amount || 0), bill.currency || base, lang)}</li>)}</ul> : <p className="muted small">{t('no_dues')}</p>}</Card>
    <ZakatLine />
  </div>
}

function Accounts() {
  const { t, lang, profile, setProfile } = useApp()
  const { accounts, txs, base, goldPrice } = useMoney()
  const [form, setForm] = useState<any>(null)
  const used = [...new Set(accounts.map(a => a.currency).filter(c => c && c !== base))]
  return <div className="grid2">
    <Card title={t('mnt_accounts')} icon="🏦" action={<Btn kind="ghost" onClick={() => setForm({ type: 'bank', currency: base, opening: 0 })}>＋</Btn>}>
      {accounts.length ? <ul className="simple">{accounts.map(a => <li key={a.id} onClick={() => setForm(a)}>{ACC_ICON[a.type] || '💳'} <b>{a.title}</b> <small className="muted">{t('at_' + a.type)}</small>
        <span className="grow" /> <b>{a.type === 'gold' ? `${a.grams || 0} g · ` : ''}{fmtMoney(accountValue(a, txs, goldPrice), a.currency || base, lang)}</b></li>)}</ul> : <Empty>{t('mn_no_accounts')}</Empty>}
      <p className="muted small">{t('mn_accounts_hint')}</p>
    </Card>
    <Card title={t('mn_settings')} icon="⚙️">
      <Field label={t('mn_base')}><select value={base} onChange={e => setProfile({ base_currency: e.target.value, currency: e.target.value })}>{CURRENCIES.map(c => <option key={c}>{c}</option>)}</select></Field>
      {used.map(c => <Field key={c} label={t('mn_rate', { c, b: base })}><input type="number" step="0.0001" className="num" value={(profile.fx || {})[c] ?? ''} onChange={e => setProfile({ fx: { ...(profile.fx || {}), [c]: Number(e.target.value) || undefined } })} /></Field>)}
      <Field label={t('mn_gold_price', { b: base })}><input type="number" step="0.01" className="num" value={profile.gold_price ?? ''} onChange={e => setProfile({ gold_price: Number(e.target.value) || null })} /></Field>
      <p className="muted small">{t('mn_rates_hint')}</p>
    </Card>
    {form && <AccountForm a={form} onClose={() => setForm(null)} />}
  </div>
}
function AccountForm({ a, onClose }: { a: Row; onClose: () => void }) {
  const { t } = useApp()
  const save = useSaveRec()
  const spaces = useRecs('space')
  const [f, setF] = useState<any>(a)
  const isNew = !a.id
  return <Modal title={isNew ? '＋ ' + t('mn_add_account') : '✎ ' + f.title} onClose={onClose}><div className="form">
    <Field label={t('title')}><input autoFocus={isNew} value={f.title || ''} onChange={e => setF({ ...f, title: e.target.value })} placeholder={t('mn_acc_ph')} /></Field>
    <div className="chips">{ACCOUNT_TYPES.map(k => <button key={k} type="button" className={`chip ${f.type === k ? 'on' : ''}`} onClick={() => setF({ ...f, type: k })}>{ACC_ICON[k]} {t('at_' + k)}</button>)}</div>
    <div className="row"><Field label={t('currency')}><select value={f.currency} onChange={e => setF({ ...f, currency: e.target.value })}>{CURRENCIES.map(c => <option key={c}>{c}</option>)}</select></Field>
      {f.type === 'gold' ? <Field label={t('mn_grams')}><input type="number" min={0} step="0.1" value={f.grams ?? ''} onChange={e => setF({ ...f, grams: Number(e.target.value) })} /></Field>
        : <Field label={t('mn_opening')}><input type="number" step="0.01" value={f.opening ?? ''} onChange={e => setF({ ...f, opening: Number(e.target.value) })} /></Field>}</div>
    {f.type === 'business' && spaces.length > 0 && <Field label={t('sp_space')}><select value={f.space_id || ''} onChange={e => setF({ ...f, space_id: e.target.value || null })}><option value="">—</option>{spaces.map(s => <option key={s.id} value={s.id}>{s.icon} {s.title}</option>)}</select></Field>}
    <label className="check"><input type="checkbox" checked={f.zakat !== false} onChange={e => setF({ ...f, zakat: e.target.checked })} /> {t('mn_in_zakat')}</label>
    <div className="row end">{!isNew && <DeleteRec id={f.id} onDone={onClose} />}<Btn onClick={onClose}>{t('cancel')}</Btn><Btn kind="primary" disabled={!f.title?.trim()} onClick={() => { save('account', { domain: 'budget', ...f, title: f.title.trim() }); onClose() }}>{t('save')}</Btn></div>
  </div></Modal>
}

function BudgetPlan() {
  const { t, lang, today, profile, setProfile } = useApp()
  const { txs, base, rates } = useMoney()
  const mk = monthKey(today)
  const budget: Record<string, number> = profile.budget || {}
  const byCat = useMemo(() => { const m: Record<string, number> = {}; for (const x of txs) if (x.direction === 'out' && String(x.tx_date || '').startsWith(mk)) m[x.category || 'other'] = (m[x.category || 'other'] || 0) + (toBase(Number(x.amount), x.currency || base, base, rates) || 0); return m }, [txs, mk])
  return <Card title={t('monthly_budget')} icon="🎯">
    {CATEGORIES.map(c => { const spent = byCat[c] || 0, cap = budget[c] || 0; return <div key={c} className="budget-row">
      <span>{t('cat_' + c)}</span><span className="muted small">{fmtMoney(spent, base, lang)}</span>
      <input type="number" className="num" placeholder={t('cap')} value={cap || ''} onChange={e => setProfile({ budget: { ...budget, [c]: Number(e.target.value) } })} />
      {cap > 0 && <div className="bar"><i style={{ width: `${Math.min(100, (spent / cap) * 100)}%` }} className={spent > cap ? 'over' : spent > cap * 0.8 ? 'near' : ''} /></div>}
    </div> })}
    <p className="muted small">{t('mn_budget_hint')}</p>
  </Card>
}
function DreamSavings() {
  const { t, lang, go } = useApp()
  const save = useSaveRec()
  const list = useRecs('saving')
  if (!list.length) return null
  return <Card title={t('mn_dream_savings')} icon="🌟">{list.map(x => <div key={x.id} className="budget-row">
    <span onClick={() => x.dream_id && go({ domain: 'paths', id: x.dream_id })}>{x.title}</span>
    <span className="small">{fmtMoney(Number(x.saved || 0), x.currency, lang)} / {fmtMoney(Number(x.target_amount || 0), x.currency, lang)}</span>
    <input type="number" className="num" value={x.saved || 0} onChange={e => save('saving', { ...x, saved: Number(e.target.value) })} />
    <div className="bar"><i style={{ width: `${Math.min(100, (Number(x.saved || 0) / Number(x.target_amount || 1)) * 100)}%` }} /></div></div>)}
    <p className="muted small">{t('mn_dream_savings_hint')}</p></Card>
}

// ───────────── zakat · fitr · sadaqat ─────────────
function useZakat() {
  const { profile, today } = useApp()
  const { accounts, txs, base, rates, goldPrice } = useMoney()
  const debts = useRows('debts', d => !d.deleted_at)
  const inBase = (v: number, c: string) => toBase(v, c || base, base, rates) || 0
  const zak = accounts.filter(a => a.zakat !== false)
  const liquid = zak.filter(a => a.type !== 'gold').reduce((s, a) => s + inBase(accountValue(a, txs, goldPrice), a.currency), 0)
  const gold = zak.filter(a => a.type === 'gold').reduce((s, a) => s + inBase(accountValue(a, txs, goldPrice), a.currency), 0)
  const paidOn = (d: Row) => txs.filter(x => x.debt_id === d.id).reduce((s, x) => s + Number(x.amount || 0), 0)
  const receivable = debts.filter(d => d.direction === 'owed_to_me').reduce((s, d) => s + inBase(Math.max(0, Number(d.principal) - paidOn(d)), d.currency), 0)
  const debtsDue = debts.filter(d => d.direction === 'i_owe' && (!d.due_date || d.due_date <= addDays(today, 30))).reduce((s, d) => s + inBase(Math.max(0, Number(d.principal) - paidOn(d)), d.currency), 0)
  const z = zakat({ liquid, gold, receivable, debtsDue, goldPricePerGram: goldPrice })
  const h = hawl(profile.hawl_start, today)
  const paidThisHawl = txs.filter(x => x.category === 'zakat' && x.direction === 'out' && (!profile.hawl_start || x.tx_date >= profile.hawl_start)).reduce((s, x) => s + inBase(Number(x.amount), x.currency), 0)
  return { z, h, liquid, gold, receivable, debtsDue, base, goldPrice, paidThisHawl }
}
export function ZakatLine() {
  const { t, lang, go } = useApp()
  const { z, h, base, goldPrice, paidThisHawl } = useZakat()
  return <Card title={t('mnt_zakat')} icon="🤲" onClick={() => go({ domain: 'budget', sub: 'zakat' })}>
    {!goldPrice ? <p className="muted small">{t('zk_need_gold')}</p> : !z.reached ? <p className="small">{t('zk_below', { n: fmtMoney(z.nisab, base, lang) })}</p>
      : <p className="small">{h?.complete ? (paidThisHawl >= z.due ? '✅ ' + t('zk_paid') : '⏰ ' + t('zk_due_now', { a: fmtMoney(z.due, base, lang) })) : t('zk_hawl_left', { n: h ? h.left : '—', a: fmtMoney(z.due, base, lang) })}</p>}
  </Card>
}
function Zakat() {
  const { t, lang, today, profile, setProfile } = useApp()
  const Z = useZakat()
  const [pay, setPay] = useState(false)
  return <div className="grid2">
    <Card title={t('mnt_zakat')} icon="🤲">
      {!Z.goldPrice && <p className="warn-box small">{t('zk_need_gold')}</p>}
      <table className="zk"><tbody>
        <tr><td>{t('zk_liquid')}</td><td>{fmtMoney(Z.liquid, Z.base, lang)}</td></tr>
        <tr><td>{t('zk_gold')}</td><td>{fmtMoney(Z.gold, Z.base, lang)}</td></tr>
        <tr><td>{t('zk_receivable')}</td><td>{fmtMoney(Z.receivable, Z.base, lang)}</td></tr>
        <tr><td>{t('zk_debts')}</td><td>− {fmtMoney(Z.debtsDue, Z.base, lang)}</td></tr>
        <tr className="tot"><td>{t('zk_wealth')}</td><td>{fmtMoney(Z.z.wealth, Z.base, lang)}</td></tr>
        <tr><td>{t('zk_nisab')}</td><td>{fmtMoney(Z.z.nisab, Z.base, lang)}</td></tr>
        <tr className="tot"><td>{t('zk_due')}</td><td>{fmtMoney(Z.z.due, Z.base, lang)}</td></tr>
      </tbody></table>
      <Field label={t('zk_hawl_start')}><input type="date" value={profile.hawl_start || ''} onChange={e => setProfile({ hawl_start: e.target.value || null })} /></Field>
      {Z.h && <p className="small">{Z.h.complete ? '⏰ ' + t('zk_hawl_done') : t('zk_hawl_days', { n: Z.h.left })}</p>}
      {Z.paidThisHawl > 0 && <p className="small">✅ {t('zk_paid_amount', { a: fmtMoney(Z.paidThisHawl, Z.base, lang) })}</p>}
      {Z.z.due > 0 && <Btn kind="primary" onClick={() => setPay(true)}>🤲 {t('zk_pay')}</Btn>}
      <p className="muted small">{t('zk_note')}</p>
    </Card>
    <Card title={t('zk_fidya')} icon="📜"><FidyaList /></Card>
    {pay && <TxForm initial={{ direction: 'out', category: 'zakat', amount: Z.z.due, currency: Z.base, note: t('mnt_zakat') + ' ' + today.slice(0, 4) }} onClose={() => setPay(false)} />}
  </div>
}
function Fitr() {
  const { t, lang, profile, setProfile } = useApp()
  const people = useRows('people')
  const household = 1 + people.filter(p => livingOf(p) === 'with_me').length
  const per = Number(profile.fitr_amount || 0)
  const f = fitr(household, per)
  const cur = profile.base_currency || 'EUR'
  const [pay, setPay] = useState(false)
  return <Card title={t('mnt_fitr')} icon="🌙">
    <p className="small">{t('fz_people', { n: f.people })}: {t('hz_me')}{people.filter(p => livingOf(p) === 'with_me').map(p => '، ' + p.name).join('')}</p>
    <Field label={t('fz_per', { c: cur })}><input type="number" step="0.01" className="num" value={profile.fitr_amount ?? ''} onChange={e => setProfile({ fitr_amount: Number(e.target.value) || null })} /></Field>
    {per > 0 && <p className="rm-big">{fmtMoney(f.total, cur, lang)}</p>}
    {per > 0 && <Btn kind="primary" onClick={() => setPay(true)}>🌙 {t('fz_pay')}</Btn>}
    <p className="muted small">{t('fz_note')}</p>
    {pay && <TxForm initial={{ direction: 'out', category: 'zakat', amount: f.total, currency: cur, note: t('mnt_fitr') }} onClose={() => setPay(false)} />}
  </Card>
}
function FidyaList() {
  const { t, lang } = useApp()
  const save = useSaveRec()
  const list = useRecs('fidya')
  const [f, setF] = useState({ kind: 'fidya', days: '', amount: '', note: '' })
  return <>
    {list.length ? <ul className="simple small">{list.map(x => <li key={x.id} className={x.paid ? 'done' : ''}><label className="check"><input type="checkbox" checked={!!x.paid} onChange={() => save('fidya', { ...x, paid: !x.paid })} />{t('fk_' + x.kind)}{x.days ? ` · ${x.days} ${t('days_word')}` : ''}{x.amount ? ` · ${fmtMoney(Number(x.amount), x.currency || 'EUR', lang)}` : ''}{x.note ? ' · ' + x.note : ''}</label></li>)}</ul> : <p className="muted small">{t('fk_empty')}</p>}
    <div className="row wrap"><select value={f.kind} onChange={e => setF({ ...f, kind: e.target.value })}>{['fidya', 'kaffara_yamin', 'kaffara_other'].map(k => <option key={k} value={k}>{t('fk_' + k)}</option>)}</select>
      <input type="number" className="num" placeholder={t('days_word')} value={f.days} onChange={e => setF({ ...f, days: e.target.value })} /><input type="number" className="num" placeholder={t('amount')} value={f.amount} onChange={e => setF({ ...f, amount: e.target.value })} />
      <Btn onClick={() => { save('fidya', { domain: 'budget', kind: f.kind, days: Number(f.days) || null, amount: Number(f.amount) || null, note: f.note, paid: false }); setF({ kind: 'fidya', days: '', amount: '', note: '' }) }}>＋</Btn></div>
  </>
}
function Sadaqat() {
  const { t, lang, today } = useApp()
  const { txs, base, rates } = useMoney()
  const [tx, setTx] = useState(false)
  const year = today.slice(0, 4)
  const list = txs.filter(x => x.category === 'sadaqa' && x.direction === 'out').sort((a, b) => String(b.tx_date).localeCompare(String(a.tx_date)))
  const total = list.filter(x => String(x.tx_date).startsWith(year)).reduce((s, x) => s + (toBase(Number(x.amount), x.currency || base, base, rates) || 0), 0)
  return <Card title={t('mnt_sadaqat')} icon="💝" action={<Btn kind="ghost" onClick={() => setTx(true)}>＋</Btn>}>
    <p className="small">{t('sd_year', { a: fmtMoney(total, base, lang), y: year })}</p>
    {list.length ? <ul className="simple small">{list.slice(0, 15).map(x => <li key={x.id}>{fmtDate(x.tx_date, lang, { day: 'numeric', month: 'short' })} · {fmtMoney(Number(x.amount), x.currency || base, lang)}{x.note ? ' · ' + x.note : ''}</li>)}</ul> : <p className="muted small">{t('sd_empty')}</p>}
    <p className="muted small">{t('sd_private')}</p>
    {tx && <TxForm initial={{ direction: 'out', category: 'sadaqa' }} onClose={() => setTx(false)} />}
  </Card>
}
