import { openDB, type IDBPDatabase } from 'idb'
import type { Backend } from './backend'
import { TABLE_NAMES, uuid, type Row, type TableName } from './tables'

export type SyncState = 'idle' | 'saving' | 'saved' | 'offline' | 'error'
type Op = 'insert' | 'update' | 'upload'
interface OutboxEntry {
  seq?: number
  mid: string                 // mutation id (idempotency key)
  table: TableName
  op: Op
  id: string
  row?: Row
  base: number                // server version the edit was based on (-1 = chained after a pending insert)
  path?: string               // for uploads
  attempts: number
  lastError?: string
}
export interface Conflict { cid: string; table: TableName; id: string; local: Row; server: Row | null; at: string }

const MARGIN_MS = 5 * 60 * 1000

function isNetworkError(e: unknown) {
  const m = String((e as any)?.message ?? e)
  return (typeof navigator !== 'undefined' && navigator.onLine === false) || /fetch|network|load failed|offline|timeout/i.test(m)
}

export class Store {
  private db!: IDBPDatabase
  private cache = new Map<TableName, Map<string, Row>>()
  private outbox: OutboxEntry[] = []
  private listeners = new Set<() => void>()
  private flushing = false
  private retryTimer: any = null
  state: SyncState = 'idle'
  lastError: string | null = null
  lastSyncedAt: string | null = null
  conflicts: Conflict[] = []
  private lastPull: Record<string, string | null> = {}
  version = 0                // bumps on every change; used by React

  constructor(public backend: Backend, private dbName: string) {
    for (const t of TABLE_NAMES) this.cache.set(t, new Map())
  }

  async open() {
    this.db = await openDB(this.dbName, 1, {
      upgrade(db) {
        db.createObjectStore('rows')
        db.createObjectStore('outbox', { keyPath: 'seq', autoIncrement: true })
        db.createObjectStore('meta')
        db.createObjectStore('blobs')
      },
    })
    for (const key of await this.db.getAllKeys('rows')) {
      const [t, id] = String(key).split('|') as [TableName, string]
      const r = await this.db.get('rows', key)
      this.cache.get(t)?.set(id, r)
    }
    this.outbox = await this.db.getAll('outbox')
    this.lastPull = (await this.db.get('meta', 'lastPull')) || {}
    this.conflicts = (await this.db.get('meta', 'conflicts')) || []
    this.lastSyncedAt = (await this.db.get('meta', 'lastSyncedAt')) || null
    this.state = this.outbox.length ? 'saving' : 'idle'
    this.emit()
  }

  // ───────────── reading ─────────────
  all(table: TableName, includeDeleted = false): Row[] {
    const rows = [...this.cache.get(table)!.values()]
    return includeDeleted ? rows : rows.filter(r => !r.deleted_at)
  }
  get(table: TableName, id: string): Row | undefined { return this.cache.get(table)!.get(id) }
  isPending(table: TableName, id: string) { return this.outbox.some(e => e.table === table && e.id === id) }
  get pendingCount() { return this.outbox.length }

  subscribe(fn: () => void) { this.listeners.add(fn); return () => { this.listeners.delete(fn) } }
  private emit() { this.version++; this.listeners.forEach(f => f()) }

  // ───────────── writing (optimistic + durable outbox) ─────────────
  async save(table: TableName, input: Partial<Row> & { id?: string }): Promise<Row> {
    const id = input.id || uuid()
    const existing = this.get(table, id)
    const row: Row = { ...(existing || {}), ...input, id }
    // «سجلّ حياتي»: every action carries its own moment — created, and when it was marked done (editable later)
    const nowIso = new Date().toISOString()
    if (!existing && !row.created_at_local) row.created_at_local = nowIso
    const isDone = (r: any) => r && (r.status === 'done' || r.event === 'done')
    if (isDone(row) && !row.done_at && !isDone(existing)) row.done_at = nowIso
    await this.putLocal(table, row)

    const queued = this.outbox.find(e => e.table === table && e.id === id && (e.op === 'insert' || e.op === 'update') && !this.inflight.has(e.mid))
    if (queued) {
      queued.row = row                                // coalesce: one pending write per row
      await this.db.put('outbox', queued)
    } else {
      const known = existing?.version
      const insertInFlight = this.outbox.some(e => e.table === table && e.id === id && e.op === 'insert')
      const entry: OutboxEntry = known
        ? { mid: uuid(), table, op: 'update', id, row, base: known, attempts: 0 }
        : insertInFlight
          ? { mid: uuid(), table, op: 'update', id, row, base: -1, attempts: 0 }
          : { mid: uuid(), table, op: 'insert', id, row, base: 0, attempts: 0 }
      entry.seq = (await this.db.add('outbox', entry)) as number
      this.outbox.push(entry)
    }
    this.state = 'saving'
    this.emit()
    this.flushSoon()
    return row
  }

  remove(table: TableName, id: string) { return this.save(table, { id, deleted_at: new Date().toISOString() }) }
  restore(table: TableName, id: string) { return this.save(table, { id, deleted_at: null }) }

  async saveFile(path: string, blob: Blob) {
    await this.db.put('blobs', blob, path)
    const entry: OutboxEntry = { mid: uuid(), table: 'attachments', op: 'upload', id: path, path, base: 0, attempts: 0 }
    entry.seq = (await this.db.add('outbox', entry)) as number
    this.outbox.push(entry)
    this.state = 'saving'; this.emit(); this.flushSoon()
  }
  async localBlob(path: string): Promise<Blob | undefined> { return this.db.get('blobs', path) }

  private async putLocal(table: TableName, row: Row) {
    this.cache.get(table)!.set(row.id, row)
    await this.db.put('rows', row, `${table}|${row.id}`)
  }

  // ───────────── pushing ─────────────
  private inflight = new Set<string>()
  private flushSoon(delay = 50) {
    clearTimeout(this.retryTimer)
    this.retryTimer = setTimeout(() => { this.flush() }, delay)
  }

  async flush(): Promise<void> {
    if (this.flushing) return
    this.flushing = true
    try {
      while (this.outbox.length) {
        const e = this.outbox[0]
        this.inflight.add(e.mid)
        try {
          await this.send(e)
          this.outbox.shift()
          await this.db.delete('outbox', e.seq!)
        } catch (err) {
          e.attempts++; e.lastError = String((err as any)?.message ?? err)
          await this.db.put('outbox', e)
          this.lastError = e.lastError
          this.state = isNetworkError(err) ? 'offline' : 'error'
          this.emit()
          const wait = Math.min(60000, 1000 * 2 ** Math.min(e.attempts, 6))
          this.flushSoon(wait)
          return
        } finally {
          this.inflight.delete(e.mid)
        }
      }
      this.state = 'saved'
      this.lastError = null
      this.lastSyncedAt = new Date().toISOString()
      await this.db.put('meta', this.lastSyncedAt, 'lastSyncedAt')
      this.emit()
    } finally {
      this.flushing = false
    }
  }

  private async send(e: OutboxEntry) {
    if (e.op === 'upload') {
      const blob = await this.db.get('blobs', e.path!)
      if (blob) await this.backend.upload(e.path!, blob)
      await this.db.delete('blobs', e.path!)
      return
    }
    if (e.op === 'insert') {
      const server = await this.backend.insert(e.table, e.row!, e.mid)
      this.ack(e, 0, server)
      return
    }
    const res = await this.backend.update(e.table, e.row!, e.base, e.mid)
    if (res.ok) { this.ack(e, e.base, res.row); return }
    // Conflict: never overwrite silently. Keep server copy locally, park ours for the user to decide.
    const c: Conflict = { cid: uuid(), table: e.table, id: e.id, local: e.row!, server: res.server, at: new Date().toISOString() }
    this.conflicts.push(c)
    await this.db.put('meta', this.conflicts, 'conflicts')
    if (res.server) await this.putLocal(e.table, res.server)
    this.emit()
  }

  private ack(e: OutboxEntry, oldBase: number, server: Row) {
    // chained edits made while this one was in flight now build on the new server version
    for (const later of this.outbox) {
      if (later !== e && later.table === e.table && later.id === e.id && (later.base === oldBase || later.base === -1)) {
        later.base = server.version!
        this.db.put('outbox', later)
      }
    }
    const stillPending = this.outbox.some(x => x !== e && x.table === e.table && x.id === e.id)
    const local = this.get(e.table, e.id)
    // keep newer local edits visible; just record the server version
    const merged = stillPending && local ? { ...local, version: server.version, updated_at: server.updated_at } : server
    this.putLocal(e.table, merged)
  }

  async resolveConflict(cid: string, choice: 'mine' | 'server') {
    const c = this.conflicts.find(x => x.cid === cid)
    if (!c) return
    this.conflicts = this.conflicts.filter(x => x.cid !== cid)
    await this.db.put('meta', this.conflicts, 'conflicts')
    if (choice === 'mine') {
      const server = this.get(c.table, c.id)
      const { version: _v, updated_at: _u, ...mine } = c.local
      if (server) await this.save(c.table, { ...mine, id: c.id })
    }
    this.emit()
  }

  // ───────────── pulling ─────────────
  async pullAll(tables: TableName[] = TABLE_NAMES) {
    try {
      for (const t of tables) {
        const last = this.lastPull[t]
        const since = last ? new Date(new Date(last).getTime() - MARGIN_MS).toISOString() : null
        const rows = await this.backend.pull(t, since)
        let max = last
        for (const r of rows) {
          if (!max || r.updated_at! > max) max = r.updated_at!
          const local = this.get(t, r.id)
          if (this.isPending(t, r.id)) continue        // local unsent edit wins locally; conflict check happens on push
          if (!local || (local.version ?? 0) <= (r.version ?? 0)) await this.putLocal(t, r)
        }
        this.lastPull[t] = max ?? null
      }
      await this.db.put('meta', this.lastPull, 'lastPull')
      if (!this.outbox.length) { this.state = 'saved'; this.lastSyncedAt = new Date().toISOString() }
      this.emit()
    } catch (err) {
      this.state = isNetworkError(err) ? 'offline' : 'error'
      this.lastError = String((err as any)?.message ?? err)
      this.emit()
    }
  }

  async sync() { await this.flush(); await this.pullAll() }

  /** Full export of the user's data (backup). */
  exportAll() {
    const out: Record<string, Row[]> = {}
    for (const t of TABLE_NAMES) out[t] = this.all(t, true)
    return { app: 'hamsa-lidhati', exported_at: new Date().toISOString(), tables: out }
  }
  /** Restore from a backup: re-saves rows that are missing or older locally (no blind overwrite). */
  async importAll(dump: { tables: Record<string, Row[]> }) {
    let n = 0
    for (const [t, rows] of Object.entries(dump.tables || {})) {
      if (!TABLE_NAMES.includes(t as TableName)) continue
      for (const r of rows) {
        const cur = this.get(t as TableName, r.id)
        if (!cur) { const { version: _v, updated_at: _u, user_id: _uid, ...rest } = r; await this.save(t as TableName, rest as Row); n++ }
      }
    }
    return n
  }

  async wipeLocal() {
    await this.db.clear('rows'); await this.db.clear('outbox'); await this.db.clear('meta'); await this.db.clear('blobs')
  }
}
