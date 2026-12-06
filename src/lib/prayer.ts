// Prayer times (standard astronomical method, after praytimes.org). Computation only — independent from
// notification permission and from the device's ability to play the adhan.
export interface PrayerMethod { id: string; fajr: number; isha: number | { minutes: number }; maghribMin?: number }
export const METHODS: Record<string, PrayerMethod> = {
  algeria: { id: 'algeria', fajr: 18, isha: 17 },            // Algerian Ministry of Religious Affairs
  mwl: { id: 'mwl', fajr: 18, isha: 17 },                    // Muslim World League
  ummalqura: { id: 'ummalqura', fajr: 18.5, isha: { minutes: 90 } },
  egypt: { id: 'egypt', fajr: 19.5, isha: 17.5 },
  france12: { id: 'france12', fajr: 12, isha: 12 },          // UOIF / Musulmans de France
  france15: { id: 'france15', fajr: 15, isha: 15 },
  isna: { id: 'isna', fajr: 15, isha: 15 },
  morocco: { id: 'morocco', fajr: 19, isha: 17 },
  tunisia: { id: 'tunisia', fajr: 18, isha: 18 },
}
export const PRAYERS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const
export type PrayerTimes = Record<typeof PRAYERS[number], string>

const rad = (d: number) => (d * Math.PI) / 180, deg = (r: number) => (r * 180) / Math.PI
const fix = (a: number, b: number) => { a = a - b * Math.floor(a / b); return a < 0 ? a + b : a }

function sunPosition(jd: number) {
  const D = jd - 2451545.0
  const g = fix(357.529 + 0.98560028 * D, 360), q = fix(280.459 + 0.98564736 * D, 360)
  const L = fix(q + 1.915 * Math.sin(rad(g)) + 0.02 * Math.sin(rad(2 * g)), 360)
  const e = 23.439 - 0.00000036 * D
  const RA = fix(deg(Math.atan2(Math.cos(rad(e)) * Math.sin(rad(L)), Math.cos(rad(L)))) / 15, 24)
  return { decl: deg(Math.asin(Math.sin(rad(e)) * Math.sin(rad(L)))), eqt: q / 15 - RA }
}

/** date "YYYY-MM-DD"; tzOffsetHours for that date (DST-aware offset should be passed by caller). asr: 1 = Shafi/Maliki/Hanbali, 2 = Hanafi */
export function computeTimes(date: string, lat: number, lng: number, tzOffsetHours: number, method: PrayerMethod, asrFactor = 1): PrayerTimes {
  const [y, m, d] = date.split('-').map(Number)
  let Y = y, M = m
  if (M <= 2) { Y -= 1; M += 12 }
  const A = Math.floor(Y / 100), B = 2 - A + Math.floor(A / 4)
  const jd0 = Math.floor(365.25 * (Y + 4716)) + Math.floor(30.6001 * (M + 1)) + d + B - 1524.5 - lng / (15 * 24)
  const midDay = (t: number) => fix(12 - sunPosition(jd0 + t).eqt, 24)
  const angleTime = (angle: number, t: number, ccw: boolean) => {
    const decl = sunPosition(jd0 + t).decl, noon = midDay(t)
    const v = (-Math.sin(rad(angle)) - Math.sin(rad(decl)) * Math.sin(rad(lat))) / (Math.cos(rad(decl)) * Math.cos(rad(lat)))
    const T = deg(Math.acos(Math.max(-1, Math.min(1, v)))) / 15
    return noon + (ccw ? -T : T)
  }
  const asrTime = (t: number) => {
    const decl = sunPosition(jd0 + t).decl
    const angle = -deg(Math.atan(1 / (asrFactor + Math.tan(rad(Math.abs(lat - decl))))))
    return angleTime(angle, t, false)
  }
  let fajr = angleTime(method.fajr, 5 / 24, true)
  const sunrise = angleTime(0.833, 6 / 24, true)
  const dhuhr = midDay(12 / 24)
  const asr = asrTime(13 / 24)
  const sunset = angleTime(0.833, 18 / 24, false)
  const maghrib = sunset + (method.maghribMin ?? 0) / 60
  let isha = typeof method.isha === 'number' ? angleTime(method.isha, 18 / 24, false) : maghrib + method.isha.minutes / 60
  // high-latitude safety (night middle method)
  const night = 24 - (sunset - sunrise)
  if (isNaN(fajr) || sunrise - fajr > night / 2) fajr = sunrise - night / 2
  if (isNaN(isha) || isha - sunset > night / 2) isha = sunset + night / 2
  const adj = (t: number) => t + tzOffsetHours - lng / 15
  const fmt = (t: number) => { t = fix(t + 0.5 / 60, 24); const h = Math.floor(t), mm = Math.floor((t - h) * 60); return `${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}` }
  return {
    fajr: fmt(adj(fajr)), sunrise: fmt(adj(sunrise)), dhuhr: fmt(adj(dhuhr) + 1 / 60), asr: fmt(adj(asr)),
    maghrib: fmt(adj(maghrib)), isha: fmt(adj(isha)),
  }
}

/** UTC offset (hours) of an IANA zone on a given date — handles DST. */
export function tzOffset(tz: string, date: string): number {
  try {
    const d = new Date(date + 'T12:00:00Z')
    const s = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'shortOffset' }).formatToParts(d).find(p => p.type === 'timeZoneName')?.value || 'GMT'
    const m = s.match(/GMT([+-]\d+)(?::(\d+))?/)
    return m ? Number(m[1]) + (Number(m[2] || 0) / 60) * Math.sign(Number(m[1]) || 1) : 0
  } catch { return 0 }
}

export const CITIES: { name: string; lat: number; lng: number; tz: string; method: string }[] = [
  { name: 'الجزائر العاصمة', lat: 36.7538, lng: 3.0588, tz: 'Africa/Algiers', method: 'algeria' },
  { name: 'وهران', lat: 35.6971, lng: -0.6308, tz: 'Africa/Algiers', method: 'algeria' },
  { name: 'قسنطينة', lat: 36.365, lng: 6.6147, tz: 'Africa/Algiers', method: 'algeria' },
  { name: 'غرداية', lat: 32.4909, lng: 3.6735, tz: 'Africa/Algiers', method: 'algeria' },
  { name: 'متليلي', lat: 32.2667, lng: 3.6333, tz: 'Africa/Algiers', method: 'algeria' },
  { name: 'باريس', lat: 48.8566, lng: 2.3522, tz: 'Europe/Paris', method: 'france12' },
  { name: 'ليون', lat: 45.764, lng: 4.8357, tz: 'Europe/Paris', method: 'france12' },
  { name: 'مرسيليا', lat: 43.2965, lng: 5.3698, tz: 'Europe/Paris', method: 'france12' },
  { name: 'الدار البيضاء', lat: 33.5731, lng: -7.5898, tz: 'Africa/Casablanca', method: 'morocco' },
  { name: 'تونس', lat: 36.8065, lng: 10.1815, tz: 'Africa/Tunis', method: 'tunisia' },
  { name: 'مكة المكرمة', lat: 21.3891, lng: 39.8579, tz: 'Asia/Riyadh', method: 'ummalqura' },
  { name: 'القاهرة', lat: 30.0444, lng: 31.2357, tz: 'Africa/Cairo', method: 'egypt' },
]

/** Prayer times for the user's saved location/method, or null if no location is set. */
export function timesForProfile(profile: Record<string, any>, date: string): PrayerTimes | null {
  const loc = profile.prayer_location as { lat: number; lng: number; tz: string } | undefined
  if (!loc) return null
  const m = METHODS[profile.prayer_method || 'algeria'] || METHODS.algeria
  return computeTimes(date, loc.lat, loc.lng, tzOffset(loc.tz, date), m, profile.asr_factor || 1)
}
