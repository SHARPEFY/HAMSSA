import 'fake-indexeddb/auto'
import { describe, it, expect } from 'vitest'
import { LocalTestBackend } from '../src/lib/backend'
import { Store } from '../src/lib/store'
import { createKeys, unlockWithPassword, recoverAndRewrap, rotateRecoveryKey, seal, open, normalizeRecoveryKey } from '../src/lib/vault'

describe('end-to-end encryption', () => {
  it('server never sees journal text, feelings, amounts or photos; owner device reads them back', async () => {
    const { dek, keys } = await createKeys('motdepasse-solide')
    const server = new LocalTestBackend('u', null, () => dek)
    const s = new Store(server, 'e2ee-1'); await s.open()
    await s.save('journal_entries', { kind: 'journal', body: 'سري جدا: يومياتي الخاصة', tags: ['قلب'] })
    await s.save('moods', { log_date: '2026-12-06', feelings: ['anxious'], energy: 2 })
    await s.save('transactions', { tx_date: '2026-12-06', direction: 'out', amount: 4500, category: 'health', note: 'طبيبة' })
    await s.save('items', { kind: 'appointment', title: 'موعد طبيبة ابنتي', current_date_: '2026-12-10', original_date: '2026-12-10', location: 'عيادة' })
    await s.flush()
    const raw = JSON.stringify([...['journal_entries', 'moods', 'transactions', 'items'].flatMap(t => server.raw(t as any))])
    for (const secret of ['يومياتي', 'قلب', 'anxious', '4500', 'طبيبة', 'عيادة']) expect(raw).not.toContain(secret)
    expect(raw).toContain('__enc')
    expect(raw).toContain('2026-12-10')                 // structural date stays usable for sync
    // another device with the same key reads everything
    const s2 = new Store(server, 'e2ee-2'); await s2.open(); await s2.pullAll()
    expect(s2.all('journal_entries')[0].body).toBe('سري جدا: يومياتي الخاصة')
    expect(s2.all('transactions')[0].amount).toBe(4500)
    expect(s2.all('items')[0].location).toBe('عيادة')
    // and the password unlocks the same key
    expect(await unlockWithPassword(keys, 'motdepasse-solide')).not.toBeNull()
  })
  it('wrong password / wrong key cannot read; ciphertext cannot be moved to another row', async () => {
    const { keys } = await createKeys('pw-un-deux-trois')
    expect(await unlockWithPassword(keys, 'mauvais')).toBeNull()
    const a = await createKeys('a-password'), b = await createKeys('b-password')
    const sealed = await seal(a.dek, { body: 'x' }, 'journal_entries:1')
    await expect(open(b.dek, sealed, 'journal_entries:1')).rejects.toThrow()
    await expect(open(a.dek, sealed, 'journal_entries:2')).rejects.toThrow()
    expect(await open(a.dek, sealed, 'journal_entries:1')).toEqual({ body: 'x' })
  })
  it('forgot password → recovery key opens data and re-links it to the new password', async () => {
    const { keys, recoveryKey, dek } = await createKeys('ancien-mot')
    const sealed = await seal(dek, 'مرحبا', 't:1')
    expect(await recoverAndRewrap(keys, 'AAAA-BBBB', 'nouveau-mot')).toBeNull()
    const r = await recoverAndRewrap(keys, recoveryKey.toLowerCase().replace(/-/g, ' '), 'nouveau-mot')
    expect(r).not.toBeNull()
    const k2 = await unlockWithPassword(r!.keys, 'nouveau-mot')
    expect(await open(k2!, sealed, 't:1')).toBe('مرحبا')
    expect(await unlockWithPassword(r!.keys, 'ancien-mot')).toBeNull()
    expect(normalizeRecoveryKey(recoveryKey)).toBe(recoveryKey)
  })
  it('rotating the recovery key invalidates the old one', async () => {
    const c = await createKeys('mon-mot-de-passe')
    const r = await rotateRecoveryKey(c.keys, 'mon-mot-de-passe')
    expect(await recoverAndRewrap(r!.keys, c.recoveryKey, 'x-password')).toBeNull()
    expect(await recoverAndRewrap(r!.keys, r!.recoveryKey, 'x-password')).not.toBeNull()
  })
  it('attachments are encrypted before upload', async () => {
    const { dek } = await createKeys('pw-files-1')
    const server = new LocalTestBackend('u', null, () => dek)
    await server.upload('u/photo.jpg', new Blob(['JPEG-PRIVATE-PIXELS'], { type: 'image/jpeg' }))
    const stored = await server.rawFile('u/photo.jpg')!.text()
    expect(stored).not.toContain('JPEG-PRIVATE-PIXELS')
    expect(await (await server.fetchFile('u/photo.jpg', 'image/jpeg'))!.text()).toBe('JPEG-PRIVATE-PIXELS')
  })
  it('locked vault refuses to send sensitive data in clear', async () => {
    const server = new LocalTestBackend('u', null, () => null)
    await expect(server.insert('journal_entries', { id: 'x', body: 'secret' }, 'm')).rejects.toThrow('vault locked')
  })
})
