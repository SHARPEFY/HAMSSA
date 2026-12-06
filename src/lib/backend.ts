import type { SupabaseClient } from '@supabase/supabase-js'
import { deserialize, serialize, type Row, type TableName } from './tables'

export type UpdateResult = { ok: true; row: Row } | { ok: false; server: Row | null }

export interface Backend {
  kind: 'supabase' | 'local-test'
  userId(): string | null
  pull(table: TableName, since: string | null): Promise<Row[]>
  insert(table: TableName, row: Row, mutationId: string): Promise<Row>
  update(table: TableName, row: Row, baseVersion: number, mutationId: string): Promise<UpdateResult>
  upload(path: string, blob: Blob): Promise<void>
  fileUrl(path: string): Promise<string | null>
}

const PAGE = 1000

export class SupabaseBackend implements Backend {
  kind = 'supabase' as const
  private uid: string | null = null
  constructor(private sb: SupabaseClient) {}
  setUser(uid: string | null) { this.uid = uid }
  userId() { return this.uid }

  async pull(table: TableName, since: string | null): Promise<Row[]> {
    const out: Row[] = []
    let from = 0
    for (;;) {
      let q = this.sb.from(table).select('*').order('updated_at', { ascending: true }).range(from, from + PAGE - 1)
      if (since) q = q.gte('updated_at', since)
      const { data, error } = await q
      if (error) throw error
      out.push(...(data || []).map(deserialize))
      if (!data || data.length < PAGE) break
      from += PAGE
    }
    return out
  }

  async insert(table: TableName, row: Row, mutationId: string): Promise<Row> {
    const payload = { ...serialize(table, row), last_mutation: mutationId }
    // Idempotent: a retried insert with the same id does nothing.
    const { error } = await this.sb.from(table).upsert(payload, { onConflict: 'id', ignoreDuplicates: true })
    if (error) throw error
    const { data, error: e2 } = await this.sb.from(table).select('*').eq('id', row.id).maybeSingle()
    if (e2) throw e2
    if (!data) throw new Error('insert not visible')
    return deserialize(data)
  }

  async update(table: TableName, row: Row, baseVersion: number, mutationId: string): Promise<UpdateResult> {
    const payload = { ...serialize(table, row), last_mutation: mutationId }
    delete (payload as any).id
    const { data, error } = await this.sb.from(table).update(payload).eq('id', row.id).eq('version', baseVersion).select('*')
    if (error) throw error
    if (data && data.length) return { ok: true, row: deserialize(data[0]) }
    const { data: cur, error: e2 } = await this.sb.from(table).select('*').eq('id', row.id).maybeSingle()
    if (e2) throw e2
    if (cur && cur.last_mutation === mutationId) return { ok: true, row: deserialize(cur) } // our write already landed
    return { ok: false, server: cur ? deserialize(cur) : null }
  }

  async upload(path: string, blob: Blob) {
    const { error } = await this.sb.storage.from('attachments').upload(path, blob, { upsert: true, contentType: blob.type })
    if (error) throw error
  }
  async fileUrl(path: string) {
    const { data } = await this.sb.storage.from('attachments').createSignedUrl(path, 3600)
    return data?.signedUrl ?? null
  }
}

/**
 * Local TEST backend: an in-browser fake server with the same version/conflict semantics.
 * Used for demos and automated tests only. The UI labels it clearly and never claims cloud saving.
 */
export class LocalTestBackend implements Backend {
  kind = 'local-test' as const
  private rows = new Map<string, Row>()   // key table:id
  private files = new Map<string, Blob>()
  private clock = 0
  public offline = false
  constructor(private uid = 'local-test-user', private persistKey: string | null = null) {
    if (persistKey && typeof localStorage !== 'undefined') {
      try {
        const raw = localStorage.getItem(persistKey)
        if (raw) { const o = JSON.parse(raw); this.rows = new Map(o.rows); this.clock = o.clock }
      } catch { /* empty */ }
    }
  }
  private persist() {
    if (this.persistKey && typeof localStorage !== 'undefined') {
      try { localStorage.setItem(this.persistKey, JSON.stringify({ rows: [...this.rows], clock: this.clock })) } catch { /* quota */ }
    }
  }
  private now() { this.clock += 1; return new Date(Date.UTC(2026, 0, 1) + this.clock).toISOString() }
  private check() { if (this.offline) throw new TypeError('Failed to fetch (offline)') }
  userId() { return this.uid }

  async pull(table: TableName, since: string | null) {
    this.check()
    return [...this.rows.entries()].filter(([k]) => k.startsWith(table + ':')).map(([, r]) => r)
      .filter(r => !since || r.updated_at! >= since).map(r => ({ ...r }))
  }
  async insert(table: TableName, row: Row, mutationId: string) {
    this.check()
    const key = `${table}:${row.id}`
    if (!this.rows.has(key)) {
      const flat = deserialize(serialize(table, row))
      this.rows.set(key, { ...flat, user_id: this.uid, version: 1, updated_at: this.now(), last_mutation: mutationId })
      this.persist()
    }
    return { ...this.rows.get(key)! }
  }
  async update(table: TableName, row: Row, baseVersion: number, mutationId: string): Promise<UpdateResult> {
    this.check()
    const key = `${table}:${row.id}`
    const cur = this.rows.get(key)
    if (cur && cur.version === baseVersion) {
      const flat = deserialize(serialize(table, row))
      const next = { ...flat, id: row.id, user_id: this.uid, version: baseVersion + 1, updated_at: this.now(), last_mutation: mutationId }
      this.rows.set(key, next); this.persist()
      return { ok: true, row: { ...next } }
    }
    if (cur && cur.last_mutation === mutationId) return { ok: true, row: { ...cur } }
    return { ok: false, server: cur ? { ...cur } : null }
  }
  /** test helper: simulate another device editing */
  async foreignUpdate(table: TableName, id: string, patch: Record<string, any>) {
    const key = `${table}:${id}`
    const cur = this.rows.get(key)!
    this.rows.set(key, { ...cur, ...patch, version: cur.version! + 1, updated_at: this.now(), last_mutation: 'other-device' })
    this.persist()
  }
  async upload(path: string, blob: Blob) { this.check(); this.files.set(path, blob) }
  async fileUrl(path: string) { const b = this.files.get(path); return b ? URL.createObjectURL(b) : null }
}
