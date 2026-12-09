// «مالي»: accounts in several currencies, transfers (incl. personal draw from a business), zakat (nisab, hawl), zakat al-fitr. Pure → testable.
import type { Row } from './tables'
import { diffDays } from './dates'

export const ACCOUNT_TYPES = ['cash', 'bank', 'card', 'saving', 'gold', 'business'] as const
export type Rates = Record<string, number>        // 1 unit of currency = x base (base itself = 1)

/** Balance of one account from its opening amount and every movement (in, out, transfers both ways). */
export function accountBalance(acc: Row, txs: Row[]): number {
  let b = Number(acc.opening || 0)
  for (const x of txs) {
    if (x.deleted_at) continue
    if (x.direction === 'transfer') {
      if (x.account_id === acc.id) b -= Number(x.amount || 0)
      if (x.to_account_id === acc.id) b += Number(x.to_amount ?? x.amount ?? 0)
    } else if (x.account_id === acc.id) b += (x.direction === 'in' ? 1 : -1) * Number(x.amount || 0)
  }
  return Math.round(b * 100) / 100
}
/** Gold accounts are counted in grams; their value = grams × price per gram (in the account's currency). */
export function accountValue(acc: Row, txs: Row[], goldPrice: number) {
  return acc.type === 'gold' ? Math.round(Number(acc.grams || 0) * goldPrice * 100) / 100 : accountBalance(acc, txs)
}
export function toBase(amount: number, cur: string, base: string, rates: Rates) {
  if (!cur || cur === base) return amount
  const r = rates[cur]; return r ? Math.round(amount * r * 100) / 100 : NaN
}
/** Totals per currency + net worth in the base currency (NaN parts are reported, never silently dropped). */
export function netWorth(accounts: Row[], txs: Row[], goldPrice: number, base: string, rates: Rates) {
  const byCur = new Map<string, number>(); const missing = new Set<string>(); let total = 0
  for (const a of accounts) if (!a.deleted_at && !a.archived) {
    const cur = a.currency || base, v = accountValue(a, txs, goldPrice)
    byCur.set(cur, (byCur.get(cur) || 0) + v)
    const b = toBase(v, cur, base, rates); if (isNaN(b)) missing.add(cur); else total += b
  }
  return { byCur, total: Math.round(total * 100) / 100, missing: [...missing] }
}

export const NISAB_GOLD_G = 85
export const LUNAR_YEAR = 354
/** Zakat on money: (cash + savings + gold + money owed to me − debts due now) ≥ nisab (85 g of gold) → 2.5 %. */
export function zakat(p: { liquid: number; gold: number; receivable: number; debtsDue: number; goldPricePerGram: number }) {
  const nisab = Math.round(NISAB_GOLD_G * p.goldPricePerGram * 100) / 100
  const wealth = Math.max(0, p.liquid + p.gold + p.receivable - p.debtsDue)
  const due = nisab > 0 && wealth >= nisab ? Math.round(wealth * 0.025 * 100) / 100 : 0
  return { nisab, wealth, due, reached: nisab > 0 && wealth >= nisab }
}
/** Days left until the lunar year (hawl) completes, counted from the day wealth first reached the nisab. */
export function hawl(start: string | null | undefined, today: string) {
  if (!start) return null
  const passed = diffDays(start, today)
  return { passed, left: Math.max(0, LUNAR_YEAR - passed), complete: passed >= LUNAR_YEAR }
}
/** Zakat al-fitr: one share for her and for everyone living with her. */
export const fitr = (household: number, perPerson: number) => ({ people: household, total: Math.round(household * perPerson * 100) / 100 })
