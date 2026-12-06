// Column map: which fields are real SQL columns per table. Everything else is stored in `data` jsonb.
export const COMMON = ['id', 'user_id', 'version', 'created_at', 'updated_at', 'deleted_at', 'last_mutation'] as const

export const TABLES = {
  profiles: ['language', 'timezone', 'theme'],
  people: ['name', 'relation', 'icon'],
  paths: ['title', 'icon', 'domain', 'status', 'progress_method'],
  path_plans: ['path_id', 'label', 'is_active', 'archived'],
  path_events: ['path_id', 'event', 'at_date'],
  items: ['kind', 'domain', 'title', 'icon', 'person_id', 'path_id', 'parent_id', 'original_date', 'current_date_',
    'start_time', 'end_time', 'priority', 'postponable', 'flexible', 'recurrence', 'status', 'postpone_count'],
  item_events: ['item_id', 'occurrence_date', 'event', 'at_date'],
  captures: ['kind', 'body', 'processed_to'],
  attachments: ['owner_table', 'owner_id', 'storage_path', 'mime', 'size_bytes'],
  period_notes: ['period_type', 'period_key'],
  prayer_logs: ['log_date', 'prayer_key', 'status'],
  dhikr_items: ['category', 'text_ar', 'target'],
  dhikr_counts: ['dhikr_key', 'log_date', 'count', 'target', 'closed'],
  quran_plans: ['riwaya', 'track', 'title', 'status'],
  quran_progress: ['plan_id', 'log_date', 'from_index', 'to_index'],
  quran_positions: ['scope_key', 'riwaya', 'surah', 'ayah', 'page'],
  tadabbur_notes: ['riwaya', 'surah', 'ayah', 'body'],
  sadaqat: ['log_date'],
  moods: ['log_date', 'feelings', 'energy'],
  journal_entries: ['entry_at', 'kind', 'body', 'tags'],
  health_logs: ['log_date', 'kind', 'value'],
  medications: ['name', 'dose_as_prescribed', 'times', 'active'],
  med_doses: ['medication_id', 'log_date', 'slot', 'taken'],
  cycle_days: ['log_date', 'flow'],
  recipes: ['name', 'origin'],
  meal_plans: ['plan_date', 'slot', 'recipe_ref', 'servings'],
  shopping_items: ['name', 'qty', 'unit', 'checked', 'source'],
  pantry_items: ['name', 'qty', 'unit'],
  transactions: ['tx_date', 'direction', 'amount', 'category', 'currency', 'bill_id', 'debt_id'],
  bills: ['title', 'kind', 'planned_amount', 'due_amount', 'due_date', 'recurrence', 'status'],
  debts: ['direction', 'counterparty', 'principal', 'due_date'],
  savings_goals: ['title', 'target'],
} as const

export type TableName = keyof typeof TABLES
export const TABLE_NAMES = Object.keys(TABLES) as TableName[]

// A row as the app sees it: flat object (columns + data fields merged).
export type Row = { id: string; version?: number; updated_at?: string; deleted_at?: string | null; [k: string]: any }

/** Flat app row → { columns..., data } for the server. */
export function serialize(table: TableName, row: Row): Record<string, any> {
  const cols = new Set<string>([...COMMON, ...TABLES[table]])
  const out: Record<string, any> = { data: {} }
  for (const [k, v] of Object.entries(row)) {
    if (k === 'data' || k.startsWith('_')) continue
    if (cols.has(k)) out[k] = v
    else out.data[k] = v
  }
  // never send server-managed fields
  delete out.version; delete out.updated_at; delete out.created_at; delete out.user_id
  return out
}

/** Server row → flat app row. */
export function deserialize(server: Record<string, any>): Row {
  const { data, ...rest } = server
  return { ...(data || {}), ...rest } as Row
}

export function uuid(): string {
  return crypto.randomUUID()
}

/** Deterministic UUID from a string (for idempotent auto-events: same input → same id → no duplicates). */
export async function stableUuid(input: string): Promise<string> {
  const buf = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input)))
  const b = buf.slice(0, 16)
  b[6] = (b[6] & 0x0f) | 0x50
  b[8] = (b[8] & 0x3f) | 0x80
  const h = [...b].map(x => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}
