// Notifications when the app is closed (Web Push), without breaking end-to-end encryption:
// the app computes upcoming reminders, seals their text with the user's key, and uploads only ciphertext + time.
// The service worker opens the text on the device with the same key.
import type { SupabaseClient } from '@supabase/supabase-js'
import { occurrencesOn } from './agenda'
import { addDays, toMin } from './dates'
import { tzOffset } from './prayer'
import { seal } from './vault'
import type { Store } from './store'
import type { Row } from './tables'
import { eveningWhisper, morningWhisper, type WhisperData } from './whispers'

export const pushSupported = () => typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
export const isStandalone = () => matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true

function b64uToBytes(s: string) { const p = '='.repeat((4 - (s.length % 4)) % 4); const b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)) }

export async function enablePush(sb: SupabaseClient, vapidPublic: string) {
  if (!pushSupported()) throw new Error('unsupported')
  const perm = await Notification.requestPermission()
  if (perm !== 'granted') throw new Error('denied')
  const reg = await navigator.serviceWorker.register('/sw.js')
  await navigator.serviceWorker.ready
  const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uToBytes(vapidPublic) as BufferSource })
  const j = sub.toJSON() as any
  const { error } = await sb.from('push_subscriptions').upsert({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth }, { onConflict: 'endpoint' })
  if (error) throw error
}
export async function disablePush(sb: SupabaseClient) {
  const reg = await navigator.serviceWorker.getRegistration()
  const sub = await reg?.pushManager.getSubscription()
  if (sub) { await sb.from('push_subscriptions').delete().eq('endpoint', sub.endpoint); await sub.unsubscribe() }
  await sb.from('push_jobs').delete().is('sent_at', null)
}

/** Absolute UTC instant for a local date + time in an IANA zone (DST-aware). */
export function toInstant(date: string, time: string, tz: string) {
  const off = tzOffset(tz, date)
  const [h, m] = time.split(':').map(Number)
  const ms = Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10), h, m) - off * 3600_000
  return new Date(ms).toISOString()
}

export interface PlannedPush { id: string; fire_at: string; tag: string; title: string; body: string }

/** Pure: which reminders should exist for the next `days` days. */
export function planPushes(o: { items: Row[]; events: Row[]; plans: Row[]; progress: Row[]; profile: Row; today: string; now: Date; days?: number; idFor: (...p: string[]) => string; t: (k: string, v?: any) => string; wdata?: WhisperData; lang?: 'ar' | 'fr'; fallback?: (day: string) => string }): PlannedPush[] {
  const { items, events, plans, progress, profile, today, now, t } = o
  const tz = profile.timezone || 'Africa/Algiers'
  const out: PlannedPush[] = []
  const qf = toMin(profile.quiet_from || '22:00')!, qt = toMin(profile.quiet_to || '07:00')!
  const quiet = (min: number) => (qf > qt ? (min >= qf || min < qt) : (min >= qf && min < qt))
  for (let i = 0; i < (o.days ?? 7); i++) {
    const d = addDays(today, i)
    if (profile.notify_items !== false) {
      for (const occ of occurrencesOn(d, items, events, today, false)) {
        const it = occ.item
        if (occ.status !== 'open' || it.reminder === null || it.reminder === undefined || !it.start_time) continue
        let min = toMin(it.start_time)! - Number(it.reminder), day = d
        while (min < 0) { min += 1440; day = addDays(day, -1) }
        // explicit appointment reminders are sent even in quiet hours (the user asked for them)
        const fire = toInstant(day, `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`, tz)
        if (new Date(fire) <= now) continue
        out.push({ id: o.idFor('push', it.id, occ.occurrenceDate, d), fire_at: fire, tag: 'item-' + it.id.slice(0, 8), title: `${it.icon || '🌸'} ${it.title}`, body: `${it.start_time.slice(0, 5)}${it.location ? ' · ' + it.location : ''}` })
      }
    }
    if (profile.notify_wird !== false && plans.some(p => p.status === 'active' && p.track === 'wird' && !p.deleted_at)) {
      const time = profile.wird_reminder_time || '20:00'
      const done = progress.some(p => !p.deleted_at && p.log_date === d)
      const fire = toInstant(d, time, tz)
      if (!done && !quiet(toMin(time)!) && new Date(fire) > now) out.push({ id: o.idFor('push-wird', d), fire_at: fire, tag: 'wird-' + d, title: '📗 ' + t('wird_reminder_title'), body: t('wird_reminder_body') })
    }
    if (o.wdata && profile.notify_whispers !== false) {
      const lang = o.lang || 'ar'
      const mt = profile.whisper_time || '08:30', et = profile.evening_time || '21:00'
      const mFire = toInstant(d, mt, tz), eFire = toInstant(d, et, tz)
      if (!quiet(toMin(mt)!) && new Date(mFire) > now) {
        const w = morningWhisper(o.wdata, d, lang, o.fallback ? o.fallback(d) : '')
        if (w.text) out.push({ id: o.idFor('push-whisper', d), fire_at: mFire, tag: 'whisper-' + d, title: '🕊️ ' + t('whisper_today'), body: w.text })
      }
      if (profile.notify_evening !== false && !quiet(toMin(et)!) && new Date(eFire) > now) {
        const w = eveningWhisper(o.wdata, d, lang)
        out.push({ id: o.idFor('push-evening', d), fire_at: eFire, tag: 'evening-' + d, title: '🤍 ' + t('evening_title'), body: w.text })
      }
    }
  }
  return out
}

/** Replace this user's future, unsent jobs with the freshly planned set (idempotent, no duplicates). */
export async function syncPushJobs(sb: SupabaseClient, store: Store, dek: CryptoKey, plan: PlannedPush[]) {
  const { data: existing, error } = await sb.from('push_jobs').select('id').is('sent_at', null)
  if (error) throw error
  const keep = new Set(plan.map(p => p.id))
  const stale = (existing || []).map((r: any) => r.id).filter((id: string) => !keep.has(id))
  if (stale.length) await sb.from('push_jobs').delete().in('id', stale)
  if (!plan.length) return
  const rows = await Promise.all(plan.map(async p => ({ id: p.id, fire_at: p.fire_at, tag: p.tag, payload: await seal(dek, { title: p.title, body: p.body }, 'push:' + p.id) })))
  const { error: e2 } = await sb.from('push_jobs').upsert(rows, { onConflict: 'id' })
  if (e2) throw e2
  void store
}
