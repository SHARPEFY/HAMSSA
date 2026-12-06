// End-to-end encryption ("zero-knowledge"): data is encrypted on the device before it leaves it.
//
//  DEK  = random AES-GCM-256 data key, one per user. Never leaves the device unencrypted.
//  KEK  = key derived (PBKDF2-SHA256, 600k iterations) from a secret: the login password, or the recovery key.
//  The server stores only the DEK wrapped twice: once with the password KEK, once with the recovery KEK.
//  → Neither the server, the app owner, nor the hosting providers can read encrypted content.
//  → Forgetting BOTH the password and the recovery key makes the encrypted data unrecoverable (by design).

const ITER = 600_000
const te = new TextEncoder(), td = new TextDecoder()

export function b64(u: Uint8Array | ArrayBuffer): string {
  const a = u instanceof Uint8Array ? u : new Uint8Array(u)
  let s = ''; for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode(...a.subarray(i, i + 0x8000))
  return btoa(s)
}
export function unb64(s: string): Uint8Array { const bin = atob(s); const a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return a }
const rand = (n: number) => crypto.getRandomValues(new Uint8Array(n))

export interface WrappedKeys {
  kdf: { alg: 'PBKDF2-SHA256'; iter: number }
  salt_pw: string; iv_pw: string; wrapped_pw: string
  salt_rk: string; iv_rk: string; wrapped_rk: string
}

async function deriveKek(secret: string, salt: Uint8Array, iter = ITER) {
  const base = await crypto.subtle.importKey('raw', te.encode(secret.normalize('NFKC')), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations: iter }, base, { name: 'AES-GCM', length: 256 }, false, ['wrapKey', 'unwrapKey'])
}
async function wrap(dek: CryptoKey, secret: string) {
  const salt = rand(16), iv = rand(12)
  const kek = await deriveKek(secret, salt)
  const w = await crypto.subtle.wrapKey('raw', dek, kek, { name: 'AES-GCM', iv: iv as BufferSource })
  return { salt: b64(salt), iv: b64(iv), wrapped: b64(w) }
}
async function unwrap(secret: string, salt: string, iv: string, wrapped: string, iter: number, extractable: boolean) {
  const kek = await deriveKek(secret, unb64(salt), iter)
  return crypto.subtle.unwrapKey('raw', unb64(wrapped) as BufferSource, kek, { name: 'AES-GCM', iv: unb64(iv) as BufferSource }, { name: 'AES-GCM', length: 256 }, extractable, ['encrypt', 'decrypt'])
}

/** Human-friendly recovery key: 32 random chars (160 bits) in groups of 4, Crockford base32 (no I/L/O/U). */
export function makeRecoveryKey(): string {
  const A = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
  const bytes = rand(20)
  let bits = '', out = ''
  for (const b of bytes) bits += b.toString(2).padStart(8, '0')
  for (let i = 0; i + 5 <= bits.length; i += 5) out += A[parseInt(bits.slice(i, i + 5), 2)]
  return out.match(/.{4}/g)!.join('-')
}
export function normalizeRecoveryKey(s: string) {
  return s.toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1').match(/.{1,4}/g)?.join('-') || ''
}

/** New user: create the data key and wrap it with password + recovery key. */
export async function createKeys(password: string): Promise<{ keys: WrappedKeys; recoveryKey: string; dek: CryptoKey }> {
  const dek = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt'])
  const recoveryKey = makeRecoveryKey()
  const p = await wrap(dek, password), r = await wrap(dek, recoveryKey)
  return {
    keys: { kdf: { alg: 'PBKDF2-SHA256', iter: ITER }, salt_pw: p.salt, iv_pw: p.iv, wrapped_pw: p.wrapped, salt_rk: r.salt, iv_rk: r.iv, wrapped_rk: r.wrapped },
    recoveryKey, dek: await toNonExtractable(dek),
  }
}
async function toNonExtractable(dek: CryptoKey) {
  const raw = await crypto.subtle.exportKey('raw', dek)
  return crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt'])
}
export async function unlockWithPassword(k: WrappedKeys, password: string): Promise<CryptoKey | null> {
  try { return await unwrap(password, k.salt_pw, k.iv_pw, k.wrapped_pw, k.kdf.iter, false) } catch { return null }
}
/** Recovery: open with the recovery key and re-wrap for the (new) password. */
export async function recoverAndRewrap(k: WrappedKeys, recoveryKey: string, newPassword: string): Promise<{ dek: CryptoKey; keys: WrappedKeys } | null> {
  let dek: CryptoKey
  try { dek = await unwrap(normalizeRecoveryKey(recoveryKey), k.salt_rk, k.iv_rk, k.wrapped_rk, k.kdf.iter, true) } catch { return null }
  const p = await wrap(dek, newPassword)
  return { dek: await toNonExtractable(dek), keys: { ...k, salt_pw: p.salt, iv_pw: p.iv, wrapped_pw: p.wrapped } }
}

// ───────────── payload encryption ─────────────
/** Encrypt JSON-able value; AAD binds the ciphertext to its row so it cannot be moved to another record. */
export async function seal(dek: CryptoKey, value: unknown, aad: string): Promise<string> {
  const iv = rand(12)
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv as BufferSource, additionalData: te.encode(aad) }, dek, te.encode(JSON.stringify(value)))
  return `v1.${b64(iv)}.${b64(ct)}`
}
export async function open<T = any>(dek: CryptoKey, sealed: string, aad: string): Promise<T> {
  const [v, iv, ct] = sealed.split('.')
  if (v !== 'v1') throw new Error('unknown cipher version')
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv) as BufferSource, additionalData: te.encode(aad) }, dek, unb64(ct) as BufferSource)
  return JSON.parse(td.decode(pt))
}
const FILE_MAGIC = te.encode('HMS1')
export async function sealFile(dek: CryptoKey, blob: Blob): Promise<Blob> {
  const iv = rand(12)
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv as BufferSource }, dek, await blob.arrayBuffer())
  return new Blob([FILE_MAGIC, iv, ct], { type: 'application/octet-stream' })
}
export async function openFile(dek: CryptoKey, blob: Blob, mime?: string): Promise<Blob> {
  const buf = new Uint8Array(await blob.arrayBuffer())
  const magic = td.decode(buf.subarray(0, 4))
  if (magic !== 'HMS1') return new Blob([buf], { type: mime })     // legacy unencrypted file
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.subarray(4, 16) as BufferSource }, dek, buf.subarray(16) as BufferSource)
  return new Blob([pt], { type: mime })
}

// ───────────── device cache of the unlocked key (non-extractable CryptoKey in IndexedDB) ─────────────
const DB = 'hamsa-vault'
function idb(): Promise<IDBDatabase> {
  return new Promise((res, rej) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore('k'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error) })
}
export async function cacheKey(uid: string, dek: CryptoKey) {
  const db = await idb(); await new Promise<void>((res, rej) => { const tx = db.transaction('k', 'readwrite'); tx.objectStore('k').put(dek, uid); tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error) })
}
export async function cachedKey(uid: string): Promise<CryptoKey | null> {
  try { const db = await idb(); return await new Promise(res => { const r = db.transaction('k').objectStore('k').get(uid); r.onsuccess = () => res(r.result || null); r.onerror = () => res(null) }) } catch { return null }
}
export async function forgetKeys() {
  try { const db = await idb(); await new Promise<void>(res => { const tx = db.transaction('k', 'readwrite'); tx.objectStore('k').clear(); tx.oncomplete = () => res(); tx.onerror = () => res() }) } catch { /* ignore */ }
}

/** New recovery key (old one stops working). Needs the password to open the data key. */
export async function rotateRecoveryKey(k: WrappedKeys, password: string): Promise<{ keys: WrappedKeys; recoveryKey: string } | null> {
  let dek: CryptoKey
  try { dek = await unwrap(password, k.salt_pw, k.iv_pw, k.wrapped_pw, k.kdf.iter, true) } catch { return null }
  const recoveryKey = makeRecoveryKey()
  const r = await wrap(dek, recoveryKey)
  return { recoveryKey, keys: { ...k, salt_rk: r.salt, iv_rk: r.iv, wrapped_rk: r.wrapped } }
}
/** Password changed while logged in: re-wrap with the new password (needs the old one). */
export async function changePasswordWrap(k: WrappedKeys, oldPw: string, newPw: string): Promise<WrappedKeys | null> {
  let dek: CryptoKey
  try { dek = await unwrap(oldPw, k.salt_pw, k.iv_pw, k.wrapped_pw, k.kdf.iter, true) } catch { return null }
  const p = await wrap(dek, newPw)
  return { ...k, salt_pw: p.salt, iv_pw: p.iv, wrapped_pw: p.wrapped }
}
