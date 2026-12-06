// Qibla direction: great-circle initial bearing from the user's position to the Kaaba. Pure, works offline.
export const KAABA = { lat: 21.422487, lng: 39.826206 }
const rad = (d: number) => (d * Math.PI) / 180
const deg = (r: number) => (r * 180) / Math.PI

/** Degrees clockwise from true north (0..360). */
export function qiblaBearing(lat: number, lng: number): number {
  const φ1 = rad(lat), φ2 = rad(KAABA.lat), Δλ = rad(KAABA.lng - lng)
  const y = Math.sin(Δλ) * Math.cos(φ2)
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ)
  return (deg(Math.atan2(y, x)) + 360) % 360
}

/** Distance to the Kaaba in km (haversine). */
export function distanceToKaaba(lat: number, lng: number): number {
  const R = 6371, dφ = rad(KAABA.lat - lat), dλ = rad(KAABA.lng - lng)
  const a = Math.sin(dφ / 2) ** 2 + Math.cos(rad(lat)) * Math.cos(rad(KAABA.lat)) * Math.sin(dλ / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(a))
}

/** 8-point compass key for a bearing (n, ne, e, se, s, sw, w, nw). */
export function compassPoint(b: number) { return ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'][Math.round(((b % 360) + 360) % 360 / 45) % 8] }

/** Signed smallest angle from heading to target, in (-180, 180]. */
export function angleDiff(target: number, heading: number) { let d = ((target - heading) % 360 + 360) % 360; if (d > 180) d -= 360; return d }

/** Compass heading (deg from north) from a DeviceOrientation event, or null if the event has no absolute reference. */
export function headingFromEvent(e: { alpha: number | null; absolute?: boolean; webkitCompassHeading?: number }, screenAngle = 0): number | null {
  if (typeof e.webkitCompassHeading === 'number' && !isNaN(e.webkitCompassHeading)) return (e.webkitCompassHeading + screenAngle + 360) % 360  // iOS: already clockwise from north
  if (e.alpha == null || !e.absolute) return null
  return (360 - e.alpha + screenAngle + 360) % 360  // alpha is counter-clockwise
}
