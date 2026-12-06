// 🧭 Qibla compass: bearing computed on the device from the saved location; live heading from the phone's sensors.
// No network, no location sent anywhere.
import { useEffect, useRef, useState } from 'react'
import { angleDiff, compassPoint, distanceToKaaba, headingFromEvent, qiblaBearing } from '../lib/qibla'
import { Btn, Card, useApp } from './core'
import { LocationCard } from './location'

type Phase = 'idle' | 'live' | 'denied' | 'nosensor'

export function QiblaTab() {
  const { t, lang, profile } = useApp()
  const loc = profile.prayer_location as { lat: number; lng: number; name?: string } | undefined
  const [phase, setPhase] = useState<Phase>('idle')
  const [heading, setHeading] = useState<number | null>(null)
  const aligned = useRef(false)
  const stop = useRef<() => void>(() => {})
  useEffect(() => () => stop.current(), [])
  if (!loc) return <div className="grid2"><p className="info-box">🧭 {t('qibla_need_location')}</p><LocationCard /></div>

  const qibla = qiblaBearing(loc.lat, loc.lng)
  const km = Math.round(distanceToKaaba(loc.lat, loc.lng))
  const diff = heading === null ? null : angleDiff(qibla, heading)
  const isAligned = diff !== null && Math.abs(diff) <= 5
  if (isAligned && !aligned.current) { aligned.current = true; try { navigator.vibrate?.(60) } catch { /* */ } }
  if (!isAligned && diff !== null && Math.abs(diff) > 10) aligned.current = false

  const start = async () => {
    const DOE = (window as any).DeviceOrientationEvent
    if (!DOE) { setPhase('nosensor'); return }
    try { if (typeof DOE.requestPermission === 'function' && (await DOE.requestPermission()) !== 'granted') { setPhase('denied'); return } }
    catch { setPhase('denied'); return }
    let got = false
    const onEv = (e: any) => {
      const angle = (screen.orientation?.angle ?? (window as any).orientation ?? 0) as number
      const h = headingFromEvent({ alpha: e.alpha, absolute: e.absolute || e.type === 'deviceorientationabsolute', webkitCompassHeading: e.webkitCompassHeading }, angle)
      if (h !== null) { got = true; setHeading(h) }
    }
    const evName = 'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation'
    window.addEventListener(evName, onEv, true)
    stop.current = () => window.removeEventListener(evName, onEv, true)
    setPhase('live')
    setTimeout(() => { if (!got) { stop.current(); setPhase('nosensor') } }, 3000)
  }

  // dial rotates so north points to real north; the Kaaba marker sits at the qibla bearing on the dial
  const dialRot = heading === null ? 0 : -heading
  return <div className="grid2">
    <Card title={t('w_qibla')} icon="🧭" className="qibla-card">
      <div className={`compass ${isAligned ? 'aligned' : ''}`}>
        <div className="dial" style={{ transform: `rotate(${dialRot}deg)` }}>
          {['n', 'e', 's', 'w'].map((p, i) => <span key={p} className={`cp cp-${p}`} style={{ transform: `rotate(${i * 90}deg) translateY(-118px) rotate(${-i * 90 - dialRot}deg)` }}>{t('cp_' + p)}</span>)}
          <div className="qibla-ray" style={{ transform: `rotate(${qibla}deg)` }}><span className="kaaba" style={{ transform: `rotate(${-qibla - dialRot}deg)` }}>🕋</span></div>
        </div>
        <div className="phone-arrow">▲</div>
      </div>
      <p className="center qibla-deg"><b>{Math.round(qibla)}°</b> {t('from_north')} · {t('cp_' + compassPoint(qibla))}</p>
      {phase === 'live' && heading !== null && <p className={`center ${isAligned ? 'pos' : ''}`}>{isAligned ? '✓ ' + t('qibla_aligned') : (diff! > 0 ? t('turn_right') : t('turn_left')) + ` ${Math.abs(Math.round(diff!))}°`}</p>}
      {phase !== 'live' && <p className="center"><Btn kind="primary" onClick={start}>🧭 {t('start_compass')}</Btn></p>}
      {phase === 'denied' && <p className="info-box">{t('compass_denied')}</p>}
      {phase === 'nosensor' && <p className="info-box">{t('compass_nosensor')}</p>}
    </Card>
    <Card title={t('qibla_info')} icon="📍">
      <p>{loc.name || `${loc.lat.toFixed(3)}, ${loc.lng.toFixed(3)}`}</p>
      <p className="muted">{t('distance_to_kaaba', { n: km.toLocaleString(lang === 'ar' ? 'ar' : 'fr') })}</p>
      <ul className="simple small">
        <li>{t('compass_tip_flat')}</li>
        <li>{t('compass_tip_metal')}</li>
        <li>{t('compass_tip_calibrate')}</li>
      </ul>
    </Card>
  </div>
}
