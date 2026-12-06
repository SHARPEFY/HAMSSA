import { useState } from 'react'
import { CITIES, METHODS, computeTimes, tzOffset } from '../lib/prayer'
import { Btn, Card, Chips, Field, useApp } from './core'

export interface Place { name: string; lat: number; lng: number; tz: string; country?: string; source: 'gps' | 'search' | 'manual' }

/** Calculation method suggested by country (the user can always change it). */
export function methodForCountry(cc?: string) {
  switch ((cc || '').toUpperCase()) {
    case 'DZ': return 'algeria'
    case 'MA': return 'morocco'
    case 'TN': return 'tunisia'
    case 'FR': case 'BE': case 'CH': case 'LU': return 'france12'
    case 'SA': case 'AE': case 'QA': case 'KW': case 'BH': case 'OM': case 'YE': return 'ummalqura'
    case 'EG': case 'SD': case 'LY': return 'egypt'
    case 'US': case 'CA': return 'isna'
    default: return 'mwl'
  }
}

/** Search any city worldwide (Open-Meteo geocoding: free, no key, no tracking). Only the typed city name is sent. */
async function searchCity(q: string, lang: string): Promise<(Place & { label: string })[]> {
  const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=8&language=${lang}&format=json`)
  if (!r.ok) throw new Error('search')
  const j = await r.json()
  return (j.results || []).map((x: any) => ({
    name: x.name, lat: +(+x.latitude).toFixed(4), lng: +(+x.longitude).toFixed(4), tz: x.timezone || 'UTC', country: x.country_code,
    source: 'search' as const, label: [x.name, x.admin1, x.country].filter(Boolean).join('، '),
  }))
}

export function LocationCard() {
  const { t, lang, profile, setProfile, toast, today } = useApp()
  const loc: Place | undefined = profile.prayer_location
  const [mode, setMode] = useState<'gps' | 'search' | 'manual'>(loc?.source || 'gps')
  const [q, setQ] = useState(''); const [res, setRes] = useState<(Place & { label: string })[]>([]); const [busy, setBusy] = useState(false)
  const [man, setMan] = useState({ name: loc?.name || '', lat: loc?.lat?.toString() || '', lng: loc?.lng?.toString() || '', tz: loc?.tz || Intl.DateTimeFormat().resolvedOptions().timeZone })
  const [alsoTz, setAlsoTz] = useState(true)

  const apply = (p: Place) => {
    const patch: Record<string, any> = { prayer_location: p, prayer_method: profile.prayer_method_manual ? profile.prayer_method : methodForCountry(p.country) }
    if (alsoTz && p.tz) patch.timezone = p.tz
    setProfile(patch); toast(t('location_saved'))
  }
  const gps = () => {
    if (!navigator.geolocation) return toast(t('geo_unavailable'))
    setBusy(true)
    navigator.geolocation.getCurrentPosition(async pos => {
      const lat = +pos.coords.latitude.toFixed(4), lng = +pos.coords.longitude.toFixed(4)
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
      // nearest known city name for display (computed on the device, nothing is sent)
      const near = [...CITIES].sort((a, b) => Math.hypot(a.lat - lat, a.lng - lng) - Math.hypot(b.lat - lat, b.lng - lng))[0]
      const close = near && Math.hypot(near.lat - lat, near.lng - lng) < 0.6
      apply({ name: close ? near.name : t('my_location'), lat, lng, tz, country: close ? ({ algeria: 'DZ', france12: 'FR', morocco: 'MA', tunisia: 'TN', ummalqura: 'SA', egypt: 'EG' } as any)[near.method] : undefined, source: 'gps' })
      setBusy(false)
    }, () => { setBusy(false); toast(t('geo_denied')) }, { enableHighAccuracy: false, timeout: 15000, maximumAge: 3600_000 })
  }
  const times = loc ? computeTimes(today, loc.lat, loc.lng, tzOffset(loc.tz, today), METHODS[profile.prayer_method || 'algeria'] || METHODS.mwl, profile.asr_factor || 1) : null

  return <Card title={t('location')} icon="📍">
    {loc ? <p className="info-box small">📍 <b>{loc.name}</b> · {loc.lat}, {loc.lng} · {loc.tz}<br />{times && `${t('pr_fajr')} ${times.fajr} · ${t('pr_maghrib')} ${times.maghrib}`}</p>
      : <p className="warn-box small">{t('location_needed')}</p>}
    <Chips options={['gps', 'search', 'manual'] as const} value={mode} onChange={setMode} render={o => t('loc_' + o)} />
    {mode === 'gps' && <div className="form">
      <p className="muted small">{t('loc_gps_explain')}</p>
      <Btn kind="primary" disabled={busy} onClick={gps}>{busy ? '…' : '📡 ' + t('use_my_location')}</Btn>
    </div>}
    {mode === 'search' && <div className="form">
      <div className="row"><input value={q} onChange={e => setQ(e.target.value)} placeholder={t('city_search_placeholder')} onKeyDown={async e => { if (e.key === 'Enter' && q.trim()) { setBusy(true); try { setRes(await searchCity(q.trim(), lang)) } catch { toast(t('search_failed')) } setBusy(false) } }} />
        <Btn disabled={busy || !q.trim()} onClick={async () => { setBusy(true); try { setRes(await searchCity(q.trim(), lang)) } catch { toast(t('search_failed')) } setBusy(false) }}>🔎</Btn></div>
      {res.length > 0 && <ul className="simple pick">{res.map((r, i) => <li key={i} onClick={() => { apply(r); setRes([]) }}>{r.label} <small className="muted">{r.tz}</small></li>)}</ul>}
      <details><summary className="small">{t('quick_cities')}</summary>
        <div className="chips">{CITIES.map(c => <button key={c.name} className="chip" onClick={() => apply({ name: c.name, lat: c.lat, lng: c.lng, tz: c.tz, country: ({ algeria: 'DZ', france12: 'FR', morocco: 'MA', tunisia: 'TN', ummalqura: 'SA', egypt: 'EG' } as any)[c.method], source: 'search' })}>{c.name}</button>)}</div>
      </details>
      <p className="muted small">{t('loc_search_privacy')}</p>
    </div>}
    {mode === 'manual' && <div className="form">
      <Field label={t('place_name')}><input value={man.name} onChange={e => setMan({ ...man, name: e.target.value })} /></Field>
      <div className="row">
        <Field label={t('latitude')}><input inputMode="decimal" dir="ltr" value={man.lat} onChange={e => setMan({ ...man, lat: e.target.value })} placeholder="36.75" /></Field>
        <Field label={t('longitude')}><input inputMode="decimal" dir="ltr" value={man.lng} onChange={e => setMan({ ...man, lng: e.target.value })} placeholder="3.06" /></Field>
      </div>
      <Field label={t('timezone')}><input dir="ltr" value={man.tz} onChange={e => setMan({ ...man, tz: e.target.value })} /></Field>
      <Btn kind="primary" onClick={() => {
        const lat = Number(man.lat.replace(',', '.')), lng = Number(man.lng.replace(',', '.'))
        if (!(Math.abs(lat) <= 90 && Math.abs(lng) <= 180) || isNaN(lat) || isNaN(lng)) return toast(t('coords_invalid'))
        try { new Intl.DateTimeFormat('en', { timeZone: man.tz }) } catch { return toast(t('tz_invalid')) }
        apply({ name: man.name || t('my_location'), lat, lng, tz: man.tz, source: 'manual' })
      }}>{t('save')}</Btn>
    </div>}
    <label className="check small"><input type="checkbox" checked={alsoTz} onChange={e => setAlsoTz(e.target.checked)} />{t('loc_also_tz')}</label>
    <p className="muted small">🔒 {t('location_privacy_e2ee')}</p>
  </Card>
}
