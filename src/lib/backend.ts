import type { SupabaseClient } from '@supabase/supabase-js'
import { deserialize, serialize, type Row, type TableName } from './tables'
import { decodeServerRow, encodeServerRow } from './codec'
import { openFile, sealFile, type WrappedKeys } from './vault'

export type KeyGetter = () => CryptoKey | null

export type UpdateResult = { ok: true; row: Row } | { ok: false; server: Row | null }

export interface Backend {
  kind: 'supabase' | 'local-test'
  userId(): string | null
  pull(table: TableName, since: string | null): Promise<Row[]>
  insert(table: TableName, row: Row, mutationId: string): Promise<Row>
  update(table: TableName, row: Row, baseVersion: number, mutationId: string): Promise<UpdateResult>
  upload(path: string, blob: Blob): Promise<void>
  fetchFile(path: string, mime?: string): Promise<Blob | null>
  getKeys(): Promise<WrappedKeys | null>
  putKeys(k: WrappedKeys, isNew: boolean): Promise<void>
  deleteAccount(): Promise<void>
}

const PAGE = 1000

export class SupabaseBackend implements Backend {
  kind = 'supabase' as const
  private uid: string | null = null
  constructor(private sb: SupabaseClient, private key: KeyGetter = () => null) {}
  private enc(t: TableName, r: Record<string, any>) { return encodeServerRow(t, r, this.key()) }
  private async dec(t: TableName, r: Record<string, any>) { return deserialize(await decodeServerRow(t, r, this.key())) }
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
      for (const r of data || []) out.push(await this.dec(table, r))
      if (!data || data.length < PAGE) break
      from += PAGE
    }
    return out
  }

  async insert(table: TableName, row: Row, mutationId: string): Promise<Row> {
    const payload = { ...(await this.enc(table, serialize(table, row))), last_mutation: mutationId }
    // Idempotent: a retried insert with the same id does nothing.
    const { error } = await this.sb.from(table).upsert(payload, { onConflict: 'id', ignoreDuplicates: true })
    if (error) throw error
    const { data, error: e2 } = await this.sb.from(table).select('*').eq('id', row.id).maybeSingle()
    if (e2) throw e2
    if (!data) throw new Error('insert not visible')
    return this.dec(table, data)
  }

  async update(table: TableName, row: Row, baseVersion: number, mutationId: string): Promise<UpdateResult> {
    const payload = { ...(await this.enc(table, serialize(table, row))), last_mutation: mutationId }
    delete (payload as any).id
    const { data, error } = await this.sb.from(table).update(payload).eq('id', row.id).eq('version', baseVersion).select('*')
    if (error) throw error
    if (data && data.length) return { ok: true, row: await this.dec(table, data[0]) }
    const { data: cur, error: e2 } = await this.sb.from(table).select('*').eq('id', row.id).maybeSingle()
    if (e2) throw e2
    if (cur && cur.last_mutation === mutationId) return { ok: true, row: await this.dec(table, cur) } // our write already landed
    return { ok: false, server: cur ? await this.dec(table, cur) : null }
  }

  async upload(path: string, blob: Blob) {
    const k = this.key(); if (!k) throw new Error('vault locked')
    const { error } = await this.sb.storage.from('attachments').upload(path, await sealFile(k, blob), { upsert: true, contentType: 'application/octet-stream' })
    if (error) throw error
  }
  async fetchFile(path: string, mime?: string) {
    const k = this.key(); if (!k) return null
    const { data, error } = await this.sb.storage.from('attachments').download(path)
    if (error || !data) return null
    return openFile(k, data, mime)
  }
  async getKeys() {
    const { data, error } = await this.sb.from('user_keys').select('*').eq('user_id', this.uid).maybeSingle()
    if (error) throw error
    return (data as any) || null
  }
  async putKeys(k: WrappedKeys, isNew: boolean) {
    const row = { user_id: this.uid, ...k }
    const { error } = isNew ? await this.sb.from('user_keys').insert(row) : await this.sb.from('user_keys').update(row).eq('user_id', this.uid)
    if (error) throw error
  }
  async deleteAccount() {
    // 1) files (Storage API — direct SQL deletes on storage are not allowed), 2) everything else cascades from auth.users
    const folder = this.uid!
    for (;;) {
      const { data, error } = await this.sb.storage.from('attachments').list(folder, { limit: 100 })
      if (error) throw error
      if (!data || !data.length) break
      const { error: e2 } = await this.sb.storage.from('attachments').remove(data.map(f => `${folder}/${f.name}`))
      if (e2) throw e2
      if (data.length < 100) break
    }
    const { error } = await this.sb.rpc('delete_my_account')
    if (error) throw error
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
  public keyStore: WrappedKeys | null = null
  constructor(private uid = 'local-test-user', private persistKey: string | null = null, private key: KeyGetter = () => null) {
    if (persistKey && typeof localStorage !== 'undefined') {
      try {
        const raw = localStorage.getItem(persistKey)
        if (raw) { const o = JSON.parse(raw); this.rows = new Map(o.rows); this.clock = o.clock; this.keyStore = o.keys || null }
      } catch { /* empty */ }
    }
  }
  private persist() {
    if (this.persistKey && typeof localStorage !== 'undefined') {
      try { localStorage.setItem(this.persistKey, JSON.stringify({ rows: [...this.rows], clock: this.clock, keys: this.keyStore })) } catch { /* quota */ }
    }
  }
  private now() { this.clock += 1; return new Date(Date.UTC(2026, 0, 1) + this.clock).toISOString() }
  private check() { if (this.offline) throw new TypeError('Failed to fetch (offline)') }
  userId() { return this.uid }

  private async dec(t: TableName, r: Row) { return deserialize(await decodeServerRow(t, r, this.key())) }
  /** raw server rows (as stored, possibly encrypted) — used by tests to prove the server sees ciphertext */
  raw(table: TableName) { return [...this.rows.entries()].filter(([k]) => k.startsWith(table + ':')).map(([, r]) => ({ ...r })) }
  async pull(table: TableName, since: string | null) {
    this.check()
    const out: Row[] = []
    for (const r of this.raw(table)) if (!since || r.updated_at! >= since) out.push(await this.dec(table, r))
    return out
  }
  async insert(table: TableName, row: Row, mutationId: string) {
    this.check()
    const key = `${table}:${row.id}`
    if (!this.rows.has(key)) {
      const srv = await encodeServerRow(table, serialize(table, row), this.key())
      this.rows.set(key, { ...srv, id: row.id, user_id: this.uid, version: 1, updated_at: this.now(), last_mutation: mutationId } as Row)
      this.persist()
    }
    return this.dec(table, this.rows.get(key)!)
  }
  async update(table: TableName, row: Row, baseVersion: number, mutationId: string): Promise<UpdateResult> {
    this.check()
    const key = `${table}:${row.id}`
    const cur = this.rows.get(key)
    if (cur && cur.version === baseVersion) {
      const srv = await encodeServerRow(table, serialize(table, row), this.key())
      const next = { ...srv, id: row.id, user_id: this.uid, version: baseVersion + 1, updated_at: this.now(), last_mutation: mutationId } as Row
      this.rows.set(key, next); this.persist()
      return { ok: true, row: await this.dec(table, next) }
    }
    if (cur && cur.last_mutation === mutationId) return { ok: true, row: await this.dec(table, cur) }
    return { ok: false, server: cur ? await this.dec(table, cur) : null }
  }
  /** test helper: simulate another device editing */
  async upload(path: string, blob: Blob) { this.check(); const k = this.key(); this.files.set(path, k ? await sealFile(k, blob) : blob) }
  rawFile(path: string) { return this.files.get(path) }
  async fetchFile(path: string, mime?: string) { const b = this.files.get(path); const k = this.key(); return b ? (k ? openFile(k, b, mime) : b) : null }
  async getKeys() { return this.keyStore }
  async putKeys(k: WrappedKeys) { this.keyStore = k; this.persist() }
  async deleteAccount() { this.rows.clear(); this.files.clear(); this.keyStore = null; this.persist() }
}
