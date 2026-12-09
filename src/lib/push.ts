// Notifications when the app is closed (Web Push), without breaking end-to-end encryption:
// the app computes upcoming reminders, seals their text with the user's key, and uploads only ciphertext + time.
// The service worker opens the text on the device with the same key.
import type { SupabaseClient } from '@supabase/supabase-js'
import { occurrencesOn } from './agenda'
import { addDays, toMin, weekday } from './dates'
import { fastingInfo } from './hijri'
import { oddNights, ramadanInfo } from './ramadan'
import { nextOccurrence, type YearlyDate } from './life'
import { tzOffset, type PrayerTimes } from './prayer'
import { seal } from './vault'
import type { Store } from './store'
import type { Row } from './tables'
import { eveningWhisper, morningWhisper, type WhisperData } from './whispers'

export function needsWird(plans: Row[], progress: Row[], date: string) {
  return plans.some(p => !p.deleted_at && p.track === 'wird' && p.status === 'active' && (!p.start_date || p.start_date <= date)
    && !progress.some(r => !r.deleted_at && r.plan_id === p.id && r.log_date === date && r.day_complete === true))
}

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

export interface PlannedPush { id: string; fire_at: string; tag: string; title: string; body: string; url?: string }

const hhmm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`
const hashStr = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h }

/** Moments of answered prayer we remind about (only when the user has open duas): Friday's last hour, Arafah afternoon, iftar in Ramadan. */
export function duaMoment(d: string, hijriOffset: number): 'friday' | 'arafah' | 'iftar' | null {
  const f = fastingInfo(d, hijriOffset)
  if (f.some(r => r.key === 'arafah')) return 'arafah'
  if (f.some(r => r.key === 'ramadan')) return 'iftar'
  if (weekday(d) === 5) return 'friday'
  return null
}

/** Pure: which reminders should exist for the next `days` days. */
export function planPushes(o: { items: Row[]; events: Row[]; plans: Row[]; progress: Row[]; profile: Row; today: string; now: Date; days?: number; idFor: (...p: string[]) => string; t: (k: string, v?: any) => string; wdata?: WhisperData; lang?: 'ar' | 'fr'; fallback?: (day: string) => string; duas?: Row[]; prayerTimes?: (date: string) => PrayerTimes | null; weekStartDay?: number; ramadan?: { hasLetter: (hYear: number) => boolean; zakatPaid: (hYear: number) => boolean }; capsules?: Row[]; repro?: { nextPeriod: string | null }; life?: { dates: (YearlyDate & { personName?: string })[]; overdue: string[]; homework: Row[] } }): PlannedPush[] {
  const { items, events, plans, progress, profile, today, now, t } = o
  const tz = profile.timezone || 'Africa/Algiers'
  const out: PlannedPush[] = []
  const qf = toMin(profile.quiet_from || '22:00')!, qt = toMin(profile.quiet_to || '07:00')!
  const quiet = (min: number) => (qf > qt ? (min >= qf || min < qt) : (min >= qf && min < qt))
  for (let i = 0; i < (o.days ?? 7); i++) {
    const d = addDays(today, i)
    if (profile.notify_items !== false) {
      for (const occ of occurrencesOn(d, items, events, today, false, o.prayerTimes || null)) {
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
      const done = !needsWird(plans, progress, d)
      const fire = toInstant(d, time, tz)
      if (!done && !quiet(toMin(time)!) && new Date(fire) > now) out.push({ id: o.idFor('push-wird', d), fire_at: fire, tag: 'wird-' + d, title: '📗 ' + t('wird_reminder_title'), body: t('wird_reminder_body') })
    }
    // 🤲 dua journal: remind at a moment of answer, with one of the user's own open duas (rotating)
    const open = (o.duas || []).filter(x => !x.deleted_at && x.category === 'dua' && !x.answered_at && x.remind !== false)
    const moment = open.length && profile.notify_duas !== false ? duaMoment(d, Number(profile.hijri_offset || 0)) : null
    if (moment) {
      const pt = o.prayerTimes?.(d)
      const maghrib = toMin(pt?.maghrib) ?? toMin('18:00')!
      const min = Math.max(0, maghrib - (moment === 'iftar' ? 10 : 60))
      const fire = toInstant(d, hhmm(min), tz)
      if (!quiet(min) && new Date(fire) > now) {
        const dua = open[hashStr(d) % open.length]
        out.push({ id: o.idFor('push-dua', d), fire_at: fire, tag: 'dua-' + d, title: '🤲 ' + t('dua_time_' + moment), body: String(dua.text_ar).slice(0, 160), url: '/#/day/' + d + '/worship/duas' })
      }
    }
    // 🌙 Ramadan: suhoor (opt-in, explicit so allowed in quiet hours), odd nights of the last ten, zakat al-fitr, Eid letter
    const ri = ramadanInfo(d, Number(profile.hijri_offset || 0))
    if (ri) {
      const pt = o.prayerTimes?.(d)
      const at = (min: number, id: string, title: string, body: string, url: string, respectQuiet = true) => {
        const fire = toInstant(d, hhmm(Math.max(0, min)), tz)
        if ((!respectQuiet || !quiet(min)) && new Date(fire) > now) out.push({ id: o.idFor(id, d), fire_at: fire, tag: id + '-' + d, title, body, url })
      }
      const url = '/#/day/' + d + '/worship/ramadan'
      if (ri.phase === 'ramadan' && profile.notify_suhoor === true && pt?.fajr) at(toMin(pt.fajr)! - Number(profile.suhoor_before ?? 40), 'push-suhoor', '🌙 ' + t('rm_suhoor_title'), t('rm_suhoor_body'), url, false)
      const night = oddNights(ri.days).find(x => x.eve === d)
      if (night && profile.notify_qadr !== false) at(toMin(pt?.isha) ?? toMin('20:30')!, 'push-qadr', '✨ ' + t('rm_qadr_title', { n: night.n }), t('rm_qadr_body'), url)
      if (ri.phase === 'ramadan' && ri.day === 27 && profile.notify_zakat !== false && !o.ramadan?.zakatPaid(ri.hYear)) at(toMin('12:00')!, 'push-zakat', '🌾 ' + t('rm_zakat_title'), t('rm_zakat_body'), url)
      if (d === ri.eid && o.ramadan?.hasLetter(ri.hYear)) at(toMin('09:00')!, 'push-letter', '💌 ' + t('rm_letter_push_title'), t('rm_letter_push_body'), url)
    }
    // 🎈 family dates (Gregorian or Hijri): the evening before and the morning of
    if (o.life && profile.notify_family !== false) {
      const hoff = Number(profile.hijri_offset || 0)
      for (const y of o.life.dates) {
        const next = nextOccurrence(y, d, hoff)
        const who = y.personName ? y.personName + ' — ' : ''
        if (next === d) { const f = toInstant(d, '09:00', tz); if (new Date(f) > now) out.push({ id: o.idFor('push-ydate', y.id, d), fire_at: f, tag: 'ydate-' + y.id.slice(0, 8), title: '🎈 ' + t('fam_today_is'), body: who + y.title, url: '/#/day/' + d + '/family' }) }
        if (next === addDays(d, 1)) { const f = toInstant(d, '19:00', tz); if (!quiet(toMin('19:00')!) && new Date(f) > now) out.push({ id: o.idFor('push-ydate-eve', y.id, d), fire_at: f, tag: 'ydate-' + y.id.slice(0, 8), title: '🎈 ' + t('fam_tomorrow_is'), body: who + y.title, url: '/#/day/' + d + '/family' }) }
      }
      // 🤍 who is waiting for your call (today only — it changes as soon as you log a contact)
      if (d === today && o.life.overdue.length) { const f = toInstant(d, '18:30', tz); if (!quiet(toMin('18:30')!) && new Date(f) > now) out.push({ id: o.idFor('push-silah', d), fire_at: f, tag: 'silah-' + d, title: '🤍 ' + t('fam_waiting'), body: o.life.overdue.slice(0, 4).join('، '), url: '/#/day/' + d + '/family' }) }
    }
    // 🎒 homework due tomorrow
    if (o.life && profile.notify_homework !== false) {
      const hw = o.life.homework.filter(h => h.current_date_ === addDays(d, 1))
      if (hw.length) { const f = toInstant(d, '18:00', tz); if (!quiet(toMin('18:00')!) && new Date(f) > now) out.push({ id: o.idFor('push-hw', d), fire_at: f, tag: 'hw-' + d, title: '🎒 ' + t('kid_due_tomorrow'), body: hw.map(h => h.title).slice(0, 4).join('، '), url: '/#/day/' + d + '/kids' }) }
    }
    // 🌸 period expected tomorrow (opt-in, discreet wording on the lock screen)
    if (o.repro?.nextPeriod && profile.notify_period === true && d === addDays(o.repro.nextPeriod, -1)) {
      const f = toInstant(d, '20:00', tz); if (!quiet(toMin('20:00')!) && new Date(f) > now) out.push({ id: o.idFor('push-period', d), fire_at: f, tag: 'period-' + d, title: '🌸 ' + t('wh_push_title'), body: t('wh_push_body'), url: '/#/day/' + d + '/health/cycle' })
    }
    // 💌 time capsules open on their day
    for (const c of (o.capsules || []).filter(c => !c.deleted_at && c.template === 'capsule' && c.unlock_on === d)) {
      const fire = toInstant(d, '09:00', tz)
      if (new Date(fire) > now) out.push({ id: o.idFor('push-capsule', c.id), fire_at: fire, tag: 'capsule-' + c.id.slice(0, 8), title: '💌 ' + t('capsule_push_title'), body: t('capsule_push_body'), url: '/#/day/' + d + '/hamasat/journal' })
    }
    // 🌿 weekly / monthly review, at the end of the period
    if (profile.notify_review !== false) {
      const rt = profile.review_time || '20:00'
      const fire = toInstant(d, rt, tz)
      const monthEnd = addDays(d, 1).slice(0, 7) !== d.slice(0, 7)
      const weekEnd = weekday(d) === ((o.weekStartDay ?? 6) + 6) % 7
      if ((monthEnd || weekEnd) && !quiet(toMin(rt)!) && new Date(fire) > now) {
        out.push(monthEnd
          ? { id: o.idFor('push-review', 'month', d), fire_at: fire, tag: 'review-' + d, title: '🌿 ' + t('review_push_month'), body: t('review_push_body'), url: '/#/month/' + d }
          : { id: o.idFor('push-review', 'week', d), fire_at: fire, tag: 'review-' + d, title: '🌿 ' + t('review_push_week'), body: t('review_push_body'), url: '/#/week/' + d })
      }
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
  const { data: existing, error } = await sb.from('push_jobs').select('id, tag').is('sent_at', null)
  if (error) throw error
  const keep = new Set(plan.map(p => p.id))
  const stale = (existing || []).filter((r: any) => r.tag !== 'test').map((r: any) => r.id).filter((id: string) => !keep.has(id))
  if (stale.length) await sb.from('push_jobs').delete().in('id', stale)
  if (!plan.length) return
  const rows = await Promise.all(plan.map(async p => ({ id: p.id, fire_at: p.fire_at, tag: p.tag, payload: await seal(dek, { title: p.title, body: p.body, url: p.url }, 'push:' + p.id) })))
  const { error: e2 } = await sb.from('push_jobs').upsert(rows, { onConflict: 'id' })
  if (e2) throw e2
  void store
}

/** Full-path test: a sealed job due now → the server dispatcher (every minute) → this device's service worker. */
export async function sendTestPush(sb: SupabaseClient, vapidPublic: string, dek: CryptoKey, title: string, body: string) {
  await enablePush(sb, vapidPublic)            // refresh this device's subscription (no prompt if already allowed)
  const id = crypto.randomUUID()
  const payload = await seal(dek, { title, body, url: '/#/day' }, 'push:' + id)
  const { error } = await sb.from('push_jobs').insert({ id, fire_at: new Date(Date.now() + 5000).toISOString(), tag: 'test', payload })
  if (error) throw error
}
