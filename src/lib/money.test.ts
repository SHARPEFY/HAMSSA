import { describe, expect, it } from 'vitest'
import { accountBalance, accountValue, fitr, hawl, netWorth, toBase, zakat } from './money'
const bank: any = { id: 'b', currency: 'EUR', opening: 1000 }, biz: any = { id: 'z', currency: 'EUR', opening: 0, type: 'business' }, dz: any = { id: 'd', currency: 'DZD', opening: 50000 }
const txs: any[] = [
  { account_id: 'b', direction: 'out', amount: 200 }, { account_id: 'z', direction: 'in', amount: 3000 },
  { account_id: 'z', direction: 'transfer', to_account_id: 'b', amount: 500 },          // personal draw from the business
  { account_id: 'b', direction: 'transfer', to_account_id: 'd', amount: 100, to_amount: 14500 },
  { account_id: 'b', direction: 'in', amount: 10, deleted_at: 'x' },
]
describe('money', () => {
  it('balances with transfers (also between currencies) and ignores deleted', () => {
    expect(accountBalance(bank, txs)).toBe(1200); expect(accountBalance(biz, txs)).toBe(2500); expect(accountBalance(dz, txs)).toBe(64500)
  })
  it('gold is grams × price', () => expect(accountValue({ id: 'g', type: 'gold', grams: 20 }, [], 70)).toBe(1400))
  it('net worth in the base currency, reporting missing rates', () => {
    const r = netWorth([bank, biz, dz], txs, 70, 'EUR', { DZD: 0.0068 }); expect(r.total).toBe(Math.round((1200 + 2500 + 64500 * 0.0068) * 100) / 100)
    expect(netWorth([dz], [], 70, 'EUR', {}).missing).toEqual(['DZD']); expect(toBase(10, 'EUR', 'EUR', {})).toBe(10)
  })
  it('zakat: 2.5 % above the nisab of 85 g gold, nothing below', () => {
    expect(zakat({ liquid: 8000, gold: 0, receivable: 0, debtsDue: 0, goldPricePerGram: 70 })).toMatchObject({ nisab: 5950, due: 200, reached: true })
    expect(zakat({ liquid: 5000, gold: 0, receivable: 0, debtsDue: 0, goldPricePerGram: 70 }).due).toBe(0)
    expect(zakat({ liquid: 8000, gold: 0, receivable: 0, debtsDue: 3000, goldPricePerGram: 70 }).due).toBe(0)
  })
  it('hawl of 354 days and zakat al-fitr per person', () => {
    expect(hawl('2026-01-01', '2026-12-21')).toMatchObject({ complete: true }); expect(hawl('2026-06-01', '2026-12-09')!.left).toBe(354 - 191)
    expect(fitr(3, 9)).toEqual({ people: 3, total: 27 })
  })
})
