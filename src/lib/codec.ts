// Row codec: which fields are encrypted per table, and what neutral placeholder the plain column keeps.
// Everything in `data` (notes, locations, extra fields) is always encrypted for these tables.
// Plain on the server (needed for sync / structure, no personal content): ids, foreign keys, dates, statuses, versions.
import { open, seal } from './vault'
import type { Row, TableName } from './tables'

type Placeholders = Record<string, any>
const LOCK = '🔒'

export const ENCRYPTED: Partial<Record<TableName, Placeholders>> = {
  profiles: {},
  people: { name: LOCK, relation: null, icon: null },
  paths: { title: LOCK, icon: null },
  path_plans: {},
  path_events: {},
  items: { title: LOCK, icon: null },
  item_events: {},
  captures: { body: null },
  attachments: { mime: null },
  period_notes: {},
  dhikr_items: { text_ar: LOCK },
  quran_plans: { title: LOCK },
  tadabbur_notes: { body: LOCK },
  sadaqat: {},
  moods: { feelings: [], energy: null },
  journal_entries: { body: null, tags: [] },
  health_logs: { kind: 'enc', value: null },
  medications: { name: LOCK, dose_as_prescribed: null, times: [] },
  med_doses: {},
  cycle_days: { flow: null },
  recipes: { name: LOCK, origin: null },
  meal_plans: {},
  shopping_items: { name: LOCK, qty: null, unit: null },
  pantry_items: { name: LOCK, qty: null, unit: null },
  transactions: { amount: 0, category: null },
  bills: { title: LOCK, planned_amount: null, due_amount: null },
  debts: { counterparty: LOCK, principal: 0 },
  savings_goals: { title: LOCK, target: 0 },
}

export const isEncryptedTable = (t: TableName) => t in ENCRYPTED

/** server-shaped row ({cols..., data}) → same shape with secrets sealed into data.__enc */
export async function encodeServerRow(table: TableName, srv: Record<string, any>, dek: CryptoKey | null): Promise<Record<string, any>> {
  const ph = ENCRYPTED[table]
  if (!ph) return srv
  if (!dek) throw new Error('vault locked')
  const secret: Record<string, any> = { ...(srv.data || {}) }
  const out: Record<string, any> = { ...srv }
  for (const [col, placeholder] of Object.entries(ph)) {
    if (col in srv) { secret['__col_' + col] = srv[col]; out[col] = placeholder }
  }
  out.data = { __enc: await seal(dek, secret, `${table}:${srv.id}`) }
  return out
}

/** server row → server row with secrets restored (columns back in place, data decrypted). */
export async function decodeServerRow(table: TableName, srv: Record<string, any>, dek: CryptoKey | null): Promise<Record<string, any>> {
  const enc = srv?.data?.__enc
  if (!enc) return srv
  if (!dek) throw new Error('vault locked')
  const secret = await open<Record<string, any>>(dek, enc, `${table}:${srv.id}`)
  const out: Record<string, any> = { ...srv, data: {} }
  for (const [k, v] of Object.entries(secret)) {
    if (k.startsWith('__col_')) out[k.slice(6)] = v
    else out.data[k] = v
  }
  return out
}
export type { Row }
