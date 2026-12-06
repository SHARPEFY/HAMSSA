import 'fake-indexeddb/auto'
import { describe, it, expect } from 'vitest'
import { LocalTestBackend } from '../src/lib/backend'
import { Store } from '../src/lib/store'
import { webcrypto } from 'node:crypto'
const KEY = await (webcrypto as any).subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
const key = () => KEY as CryptoKey
const mk = () => new LocalTestBackend('u', null, key)

let n = 0
async function device(server: LocalTestBackend) { const s = new Store(server, 'dev' + (n++)); await s.open(); return s }

describe('sync engine', () => {
  it('phone → iPad: a mood saved on one device appears on the other (acceptance 1)', async () => {
    const server = mk()
    const phone = await device(server), ipad = await device(server)
    await phone.save('moods', { log_date: '2026-12-06', feelings: ['calm'], energy: 4 })
    await phone.flush()
    expect(phone.state).toBe('saved')
    await ipad.pullAll()
    expect(ipad.all('moods').map(m => m.feelings)).toEqual([['calm']])
  })
  it('does not report saved while offline; queues and retries without duplicates (acceptance 16)', async () => {
    const server = mk()
    const s = await device(server)
    server.offline = true
    const r = await s.save('captures', { body: 'فكرة' })
    await s.flush()
    expect(s.state).toBe('offline'); expect(s.pendingCount).toBe(1)
    await s.save('captures', { id: r.id, body: 'فكرة معدلة' })   // coalesced into same pending write
    expect(s.pendingCount).toBe(1)
    server.offline = false
    await s.flush()
    expect(s.state).toBe('saved')
    expect((await server.pull('captures', null)).length).toBe(1)
    expect((await server.pull('captures', null))[0].body).toBe('فكرة معدلة')
  })
  it('a retried insert after a lost response creates no duplicate', async () => {
    const server = mk()
    await server.insert('people', { id: 'p1', name: 'بنتي' }, 'm1')
    await server.insert('people', { id: 'p1', name: 'بنتي' }, 'm1')
    expect((await server.pull('people', null)).length).toBe(1)
    const r = await server.update('people', { id: 'p1', name: 'x' }, 1, 'm2')
    expect(r.ok).toBe(true)
    const again = await server.update('people', { id: 'p1', name: 'x' }, 1, 'm2') // retry of same mutation
    expect(again.ok).toBe(true)
  })
  it('concurrent edits produce a visible conflict, never a silent overwrite', async () => {
    const server = mk()
    const a = await device(server), b = await device(server)
    const row = await a.save('items', { kind: 'appointment', title: 'طبيبة', current_date_: '2026-12-10' })
    await a.flush(); await b.pullAll()
    await a.save('items', { id: row.id, title: 'طبيبة الأسنان' }); await a.flush()
    await b.save('items', { id: row.id, title: 'طبيبة العيون' }); await b.flush()
    expect(b.conflicts.length).toBe(1)
    expect(b.get('items', row.id)!.title).toBe('طبيبة الأسنان')     // server copy kept
    await b.resolveConflict(b.conflicts[0].cid, 'mine'); await b.flush()
    expect((await server.pull('items', null))[0].title).toBe('طبيبة العيون')
    expect(b.conflicts.length).toBe(0)
  })
  it('edit from any view updates everywhere (single source)', async () => {
    const server = mk()
    const s = await device(server)
    const p = await s.save('people', { name: 'بنتي', relation: 'child' })
    const appt = await s.save('items', { kind: 'appointment', domain: 'family', title: 'طبيبة', person_id: p.id, current_date_: '2026-12-10', original_date: '2026-12-10' })
    await s.save('items', { id: appt.id, current_date_: '2026-12-11' })
    const all = s.all('items')
    expect(all.length).toBe(1)
    expect(all.filter(i => i.person_id === p.id)[0].current_date_).toBe('2026-12-11')
  })
  it('soft delete and restore', async () => {
    const server = mk()
    const s = await device(server)
    const r = await s.save('captures', { body: 'x' })
    await s.remove('captures', r.id); expect(s.all('captures').length).toBe(0)
    await s.restore('captures', r.id); expect(s.all('captures').length).toBe(1)
    await s.flush(); expect(s.state).toBe('saved')
  })
  it('survives reload: outbox persisted', async () => {
    const server = mk(); server.offline = true
    const name = 'reload-test'
    const s1 = new Store(server, name); await s1.open()
    await s1.save('journal_entries', { body: 'لا تضيع' }); await s1.flush()
    const s2 = new Store(server, name); await s2.open()
    expect(s2.pendingCount).toBe(1); expect(s2.all('journal_entries')[0].body).toBe('لا تضيع')
    server.offline = false; await s2.flush()
    expect((await server.pull('journal_entries', null)).length).toBe(1)
  })
})
