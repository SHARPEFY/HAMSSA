import { useState } from 'react'
import { occurrencesOn } from '../lib/agenda'
import { addDays, range } from '../lib/dates'
import { Btn, Card, Chips, Field, useApp, useRows } from './core'
import { ConflictsPanel } from './views'

/** ICS export (one-time file). Continuous Apple Calendar sync needs a subscribed feed URL — not implemented yet (see docs). */
export function buildIcs(items: any[], events: any[], from: string, to: string, tz: string) {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Hamsa Lidhati//AR', 'CALSCALE:GREGORIAN', `X-WR-TIMEZONE:${tz}`]
  const esc = (s: string) => (s || '').replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n')
  const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z'
  for (const d of range(from, to)) for (const o of occurrencesOn(d, items, events, d, false)) {
    const day = d.replace(/-/g, '')
    lines.push('BEGIN:VEVENT', `UID:${o.item.id}-${day}@hamsa`, `DTSTAMP:${stamp}`, `SUMMARY:${esc((o.item.icon ? o.item.icon + ' ' : '') + o.item.title)}`)
    if (o.item.start_time) {
      const s = o.item.start_time.replace(':', '').slice(0, 4) + '00'
      const e = (o.item.end_time || o.item.start_time).replace(':', '').slice(0, 4) + '00'
      lines.push(`DTSTART;TZID=${tz}:${day}T${s}`, `DTEND;TZID=${tz}:${day}T${e}`)
    } else lines.push(`DTSTART;VALUE=DATE:${day}`)
    if (o.item.location) lines.push(`LOCATION:${esc(o.item.location)}`)
    if (o.item.notes) lines.push(`DESCRIPTION:${esc(o.item.notes)}`)
    lines.push('END:VEVENT')
  }
  lines.push('END:VCALENDAR')
  return lines.join('\r\n')
}
function download(name: string, text: string, type: string) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click()
}

export function Settings() {
  const { t, lang, profile, setProfile, store, signOut, today, toast, tz } = useApp()
  const items = useRows('items'); const events = useRows('item_events')
  const [perm, setPerm] = useState(typeof Notification !== 'undefined' ? Notification.permission : 'unsupported')
  const zones = (Intl as any).supportedValuesOf ? (Intl as any).supportedValuesOf('timeZone') as string[] : [tz]
  return <div className="grid2">
    <ConflictsPanel />
    <Card title={t('language_display')} icon="🌐">
      <Field label={t('language')}><Chips options={['ar', 'fr'] as const} value={lang} onChange={v => setProfile({ language: v })} render={o => o === 'ar' ? 'العربية' : 'Français'} /></Field>
      <Field label={t('theme')}><Chips options={['auto', 'light', 'dark'] as const} value={profile.theme || 'auto'} onChange={v => setProfile({ theme: v })} render={o => t('th_' + o)} /></Field>
      <Field label={t('timezone')}><select value={profile.timezone} onChange={e => setProfile({ timezone: e.target.value })}>{zones.map(z => <option key={z}>{z}</option>)}</select></Field>
      <label className="check"><input type="checkbox" checked={profile.auto_carry !== false} onChange={e => setProfile({ auto_carry: e.target.checked })} />{t('auto_carry_setting')}</label>
    </Card>
    <Card title={t('sync_status')} icon="☁️">
      <p>{t('sync_' + store.state)} · {t('pending_n', { n: store.pendingCount })}</p>
      {store.lastSyncedAt && <p className="muted small">{t('last_synced')}: {new Date(store.lastSyncedAt).toLocaleString(lang === 'ar' ? 'ar-DZ' : 'fr-FR')}</p>}
      {store.lastError && <p className="warn-box small">{store.lastError}</p>}
      <p className="muted small">{store.backend.kind === 'supabase' ? t('backend_cloud') : t('backend_test')}</p>
      <Btn onClick={() => store.sync()}>{t('sync_now')}</Btn>
    </Card>
    <Card title={t('notifications')} icon="🔔">
      <p className="small">{t('notif_in_app_explain')}</p>
      <p className="small warn-box">{t('notif_closed_explain')}</p>
      <p className="small">{t('permission')}: <b>{perm}</b></p>
      {perm === 'default' && <Btn onClick={async () => setPerm(await Notification.requestPermission())}>{t('allow_notifications')}</Btn>}
      <Field label={t('quiet_hours')}><div className="row"><input type="time" value={profile.quiet_from || '22:00'} onChange={e => setProfile({ quiet_from: e.target.value })} /><input type="time" value={profile.quiet_to || '07:00'} onChange={e => setProfile({ quiet_to: e.target.value })} /></div></Field>
      <label className="check"><input type="checkbox" checked={profile.notify_wird !== false} onChange={e => setProfile({ notify_wird: e.target.checked })} />{t('notify_wird')}</label>
      <label className="check"><input type="checkbox" checked={profile.notify_items !== false} onChange={e => setProfile({ notify_items: e.target.checked })} />{t('notify_items')}</label>
    </Card>
    <Card title={t('calendar_integration')} icon="📆">
      <p className="small">{t('ics_explain')}</p>
      <Btn onClick={() => download(`hamsa-${today}.ics`, buildIcs(items, events, today, addDays(today, 90), profile.timezone), 'text/calendar')}>⬇ {t('export_ics_90')}</Btn>
      <p className="muted small">{t('ics_continuous_todo')}</p>
    </Card>
    <Card title={t('backup')} icon="💾">
      <p className="small">{t('backup_explain')}</p>
      <div className="row wrap">
        <Btn onClick={() => download(`hamsa-backup-${today}.json`, JSON.stringify(store.exportAll()), 'application/json')}>⬇ {t('export_backup')}</Btn>
        <label className="btn soft">⬆ {t('import_backup')}<input type="file" accept="application/json" hidden onChange={async e => {
          const f = e.target.files?.[0]; if (!f) return
          try { const n = await store.importAll(JSON.parse(await f.text())); toast(t('restored_n', { n })) } catch { toast(t('invalid_file')) }
        }} /></label>
      </div>
      <p className="muted small">{t('import_safe')}</p>
    </Card>
    <Card title={t('privacy')} icon="🔒"><p className="small">{t('privacy_text')}</p></Card>
    <Card title={t('account')} icon="👤">
      <p className="small">{store.backend.kind === 'supabase' ? t('signed_in') : t('test_mode_label')}</p>
      <Btn kind="danger" onClick={signOut}>{t('sign_out')}</Btn>
    </Card>
    <Card title={t('about')} icon="🌸"><p className="small">{t('about_text')}</p><p className="muted small">{t('quran_attribution')}</p></Card>
  </div>
}
