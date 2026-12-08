import { DayLayoutEditor, DomainsPicker } from './onboarding'
import { useState } from 'react'
import { occurrencesOn } from '../lib/agenda'
import { addDays, range } from '../lib/dates'
import { Btn, Card, Chips, Field, Modal, useApp, useRows } from './core'
import { open, rotateRecoveryKey, seal } from '../lib/vault'
import { PrivacyText } from './privacy'
import { ShowRecovery } from './vaultgate'
import { getVaultKey } from './keyref'
import { MfaSettings } from './security'
import { LocationCard } from './location'
import { supabase, getConfig } from '../lib/sb'
import { disablePush, enablePush, isStandalone, pushSupported } from '../lib/push'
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
  const [showPolicy, setShowPolicy] = useState(false); const [layout, setLayout] = useState(false); const [rotate, setRotate] = useState(false); const [del, setDel] = useState(false)
  const [perm, setPerm] = useState(typeof Notification !== 'undefined' ? Notification.permission : 'unsupported')
  const zones = (Intl as any).supportedValuesOf ? (Intl as any).supportedValuesOf('timeZone') as string[] : [tz]
  return <div className="grid2">
    <ConflictsPanel />
    <Card title={t('what_i_see')} icon="🧩">
      <p className="muted small">{t('what_i_see_hint')}</p>
      <DomainsPicker />
      <Btn onClick={() => setLayout(true)}>✏️ {t('day_layout')}</Btn>
      {layout && <DayLayoutEditor onClose={() => setLayout(false)} />}
    </Card>
    <Card title={t('language_display')} icon="🌐">
      <Field label={t('language')}><Chips options={['ar', 'fr'] as const} value={lang} onChange={v => setProfile({ language: v })} render={o => o === 'ar' ? 'العربية' : 'Français'} /></Field>
      <Field label={t('theme')}><Chips options={['auto', 'light', 'dark'] as const} value={profile.theme || 'auto'} onChange={v => setProfile({ theme: v })} render={o => t('th_' + o)} /></Field>
      <Field label={t('timezone')}><select value={profile.timezone} onChange={e => setProfile({ timezone: e.target.value })}>{zones.map(z => <option key={z}>{z}</option>)}</select></Field>
      <label className="check"><input type="checkbox" checked={profile.auto_carry !== false} onChange={e => setProfile({ auto_carry: e.target.checked })} />{t('auto_carry_setting')}</label>
    </Card>
    <LocationCard />
    <Card title={t('sync_status')} icon="☁️">
      <p>{t('sync_' + store.state)} · {t('pending_n', { n: store.pendingCount })}</p>
      {store.lastSyncedAt && <p className="muted small">{t('last_synced')}: {new Date(store.lastSyncedAt).toLocaleString(lang === 'ar' ? 'ar-DZ' : 'fr-FR')}</p>}
      {store.lastError && <p className="warn-box small">{store.lastError}</p>}
      <p className="muted small">{store.backend.kind === 'supabase' ? t('backend_cloud') : t('backend_test')}</p>
      <Btn onClick={() => store.sync()}>{t('sync_now')}</Btn>
    </Card>
    <Card title={t('notifications')} icon="🔔">
      <p className="small">{t('notif_in_app_explain')}</p>
      <PushToggle />
      <p className="small">{t('permission')}: <b>{perm}</b></p>
      {perm === 'default' && <Btn onClick={async () => setPerm(await Notification.requestPermission())}>{t('allow_notifications')}</Btn>}
      <Field label={t('quiet_hours')}><div className="row"><input type="time" value={profile.quiet_from || '22:00'} onChange={e => setProfile({ quiet_from: e.target.value })} /><input type="time" value={profile.quiet_to || '07:00'} onChange={e => setProfile({ quiet_to: e.target.value })} /></div></Field>
      <label className="check"><input type="checkbox" checked={profile.notify_wird !== false} onChange={e => setProfile({ notify_wird: e.target.checked })} />{t('notify_wird')}</label>
      <label className="check"><input type="checkbox" checked={profile.notify_items !== false} onChange={e => setProfile({ notify_items: e.target.checked })} />{t('notify_items')}</label>
      <label className="check"><input type="checkbox" checked={profile.notify_whispers !== false} onChange={e => setProfile({ notify_whispers: e.target.checked })} />🕊️ {t('notify_whispers')}</label>
      {profile.notify_whispers !== false && <Field label={t('whisper_time')}><input type="time" value={profile.whisper_time || '08:30'} onChange={e => setProfile({ whisper_time: e.target.value })} /></Field>}
      <label className="check"><input type="checkbox" checked={profile.notify_evening !== false} onChange={e => setProfile({ notify_evening: e.target.checked })} />🤍 {t('notify_evening')}</label>
      {profile.notify_evening !== false && <Field label={t('evening_time')}><input type="time" value={profile.evening_time || '21:00'} onChange={e => setProfile({ evening_time: e.target.value })} /></Field>}
      <label className="check"><input type="checkbox" checked={profile.notify_review !== false} onChange={e => setProfile({ notify_review: e.target.checked })} />🌿 {t('notify_review')}</label>
      {profile.notify_review !== false && <Field label={t('review_time')}><input type="time" value={profile.review_time || '20:00'} onChange={e => setProfile({ review_time: e.target.value })} /></Field>}
      <label className="check"><input type="checkbox" checked={profile.notify_duas !== false} onChange={e => setProfile({ notify_duas: e.target.checked })} />🤲 {t('notify_duas')}</label>
      <p className="muted small">{t('smart_whisper_explain')}</p>
      <Field label={t('wird_reminder_time')}><input type="time" value={profile.wird_reminder_time || '20:00'} onChange={e => setProfile({ wird_reminder_time: e.target.value })} /></Field>
    </Card>
    <Card title={t('calendar_integration')} icon="📆">
      <p className="small">{t('ics_explain')}</p>
      <Btn onClick={() => download(`hamsa-${today}.ics`, buildIcs(items, events, today, addDays(today, 90), profile.timezone), 'text/calendar')}>⬇ {t('export_ics_90')}</Btn>
      <p className="muted small">{t('ics_continuous_todo')}</p>
    </Card>
    <Card title={t('backup')} icon="💾">
      <p className="small">{t('backup_explain_enc')}</p>
      <div className="row wrap">
        <Btn onClick={async () => {
          const k = getVaultKey(); if (!k) return
          const payload = { app: 'hamsa-lidhati', encrypted: true, exported_at: new Date().toISOString(), data: await seal(k, store.exportAll(), 'backup') }
          download(`hamsa-backup-${today}.json`, JSON.stringify(payload), 'application/json')
        }}>⬇ {t('export_backup')}</Btn>
        <label className="btn soft">⬆ {t('import_backup')}<input type="file" accept="application/json" hidden onChange={async e => {
          const f = e.target.files?.[0]; if (!f) return
          try {
            const j = JSON.parse(await f.text())
            const dump = j.encrypted ? await open(getVaultKey()!, j.data, 'backup') : j
            const n = await store.importAll(dump); toast(t('restored_n', { n }))
          } catch { toast(t('invalid_file')) }
        }} /></label>
      </div>
      <p className="muted small">{t('import_safe')}</p>
    </Card>
    <MfaSettings />
    <Card title={t('privacy')} icon="🔒">
      <p className="small">✅ {t('e2ee_active')}</p>
      <div className="row wrap">
        <Btn onClick={() => setShowPolicy(true)}>{t('privacy_policy')}</Btn>
        {store.backend.kind === 'supabase' && <Btn onClick={() => setRotate(true)}>{t('new_recovery_key')}</Btn>}
      </div>
    </Card>
    <Card title={t('account')} icon="👤">
      <p className="small">{store.backend.kind === 'supabase' ? t('signed_in') : t('test_mode_label')}</p>
      <div className="row wrap"><Btn onClick={signOut}>{t('sign_out')}</Btn><Btn kind="danger" onClick={() => setDel(true)}>{t('delete_account')}</Btn></div>
      <p className="muted small">{t('sign_out_wipes')}</p>
    </Card>
    {showPolicy && <Modal title={t('privacy_policy')} onClose={() => setShowPolicy(false)} wide><PrivacyText lang={lang} /></Modal>}
    {rotate && <RotateDialog onClose={() => setRotate(false)} />}
    {del && <DeleteDialog onClose={() => setDel(false)} />}
    <Card title={t('about')} icon="🌸"><p className="small">{t('about_text')}</p><p className="muted small">{t('quran_attribution')}</p></Card>
  </div>
}

function RotateDialog({ onClose }: { onClose: () => void }) {
  const { t, store } = useApp()
  const [pw, setPw] = useState(''); const [code, setCode] = useState<string | null>(null); const [err, setErr] = useState('')
  return <Modal title={t('new_recovery_key')} onClose={onClose}>
    {code ? <ShowRecovery t={t} code={code} onDone={onClose} /> : <div className="form">
      <p className="small">{t('rotate_explain')}</p>
      <Field label={t('password')}><input type="password" value={pw} onChange={e => setPw(e.target.value)} /></Field>
      {err && <p className="warn-box small">{err}</p>}
      <Btn kind="primary" disabled={!pw} onClick={async () => {
        const keys = await store.backend.getKeys(); if (!keys) return
        const r = await rotateRecoveryKey(keys, pw)
        if (!r) return setErr(t('wrong_password'))
        await store.backend.putKeys(r.keys, false); setCode(r.recoveryKey)
      }}>{t('confirm')}</Btn>
    </div>}
  </Modal>
}
function DeleteDialog({ onClose }: { onClose: () => void }) {
  const { t, store, signOut } = useApp()
  const [txt, setTxt] = useState(''); const [busy, setBusy] = useState(false); const [err, setErr] = useState('')
  const word = t('delete_word')
  return <Modal title={t('delete_account')} onClose={onClose}>
    <div className="form">
      <p className="warn-box">{t('delete_account_warning')}</p>
      <p className="small">{t('delete_type_word', { w: word })}</p>
      <input value={txt} onChange={e => setTxt(e.target.value)} />
      {err && <p className="warn-box small">{err}</p>}
      <div className="row end"><Btn onClick={onClose}>{t('cancel')}</Btn>
        <Btn kind="danger" disabled={busy || txt.trim() !== word} onClick={async () => {
          setBusy(true)
          try { await store.backend.deleteAccount(); await signOut() } catch (e: any) { setErr(String(e?.message || e)); setBusy(false) }
        }}>{busy ? '…' : t('delete_account_final')}</Btn></div>
    </div>
  </Modal>
}

export function PushToggle() {
  const { t, profile, setProfile, store, toast } = useApp()
  const [busy, setBusy] = useState(false)
  const vapid = getConfig().vapid
  if (store.backend.kind !== 'supabase' || !vapid) return <p className="small warn-box">{t('notif_closed_explain')}</p>
  const iosNeedsInstall = /iPhone|iPad|iPod/.test(navigator.userAgent) && !isStandalone()
  return <div className="push-box">
    <label className="check"><input type="checkbox" disabled={busy || iosNeedsInstall || !pushSupported()} checked={profile.push_enabled === true} onChange={async e => {
      setBusy(true)
      try {
        if (e.target.checked) { await enablePush(supabase()!, vapid); setProfile({ push_enabled: true }); toast(t('push_on')) }
        else { await disablePush(supabase()!); setProfile({ push_enabled: false }) }
      } catch (err: any) { toast(String(err?.message) === 'denied' ? t('push_denied') : t('push_failed') + ' — ' + String(err?.message || err)) }
      setBusy(false)
    }} /><b>{t('push_closed_label')}</b></label>
    <p className="muted small">{iosNeedsInstall ? t('push_ios_install') : !pushSupported() ? t('push_unsupported') : t('push_explain')}</p>
    <PushWizard vapid={vapid} />
  </div>
}

/** Step-by-step notification test: each step shows ✅/❌ with what to do, then waits for the server to send. */
type Step = { k: string; ok: boolean | null; v?: string }
function PushWizard({ vapid }: { vapid: string }) {
  const { t, profile, setProfile } = useApp()
  const [steps, setSteps] = useState<Step[] | null>(null)
  const [busy, setBusy] = useState(false)
  const run = async () => {
    setBusy(true)
    const out: Step[] = []
    const push = (st: Step) => { out.push(st); setSteps([...out]) }
    const fail = (k: string, v?: string) => { push({ k, ok: false, v }); setBusy(false) }
    try {
      const ios = /iPhone|iPad|iPod/.test(navigator.userAgent)
      if (ios && !isStandalone()) return fail('pw_standalone')
      push({ k: 'pw_standalone', ok: true })
      if (!pushSupported()) return fail('pw_supported')
      let perm = Notification.permission
      if (perm === 'default') perm = await Notification.requestPermission()
      if (perm !== 'granted') return fail('pw_permission', perm)
      push({ k: 'pw_permission', ok: true })
      const reg = await navigator.serviceWorker.register('/sw.js'); await navigator.serviceWorker.ready
      push({ k: 'pw_sw', ok: true })
      let sub = await reg.pushManager.getSubscription()
      if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(vapid) as BufferSource })
      const j = sub.toJSON() as any
      push({ k: 'pw_sub', ok: true, v: new URL(j.endpoint).host })
      const sb = supabase()!
      const up = await sb.from('push_subscriptions').upsert({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth }, { onConflict: 'endpoint' })
      if (up.error) return fail('pw_server_sub', up.error.message)
      const chk = await sb.from('push_subscriptions').select('endpoint').eq('endpoint', j.endpoint)
      if (chk.error || !chk.data?.length) return fail('pw_server_sub', chk.error?.message || 'not visible')
      push({ k: 'pw_server_sub', ok: true })
      if (profile.push_enabled !== true) setProfile({ push_enabled: true })
      const dek = getVaultKey(); if (!dek) return fail('pw_vault')
      const id = crypto.randomUUID()
      const payload = await seal(dek, { title: '🕊️ ' + t('test_push_title'), body: t('test_push_body'), url: '/#/day' }, 'push:' + id)
      const ins = await sb.from('push_jobs').insert({ id, fire_at: new Date().toISOString(), tag: 'test', payload })
      if (ins.error) return fail('pw_job', ins.error.message)
      push({ k: 'pw_job', ok: true })
      push({ k: 'pw_wait', ok: null })
      for (let i = 0; i < 18; i++) {
        await new Promise(r => setTimeout(r, 5000))
        const q = await sb.from('push_jobs').select('sent_at').eq('id', id).maybeSingle()
        if (q.data?.sent_at) { out.pop(); push({ k: 'pw_sent', ok: true }); setBusy(false); return }
      }
      out.pop(); fail('pw_sent', 'timeout')
    } catch (e: any) { fail('pw_error', String(e?.message || e)) }
  }
  const last = steps?.[steps.length - 1]
  return <div className="pw">
    <Btn kind="primary" disabled={busy} onClick={run}>🔔 {t('pw_start')}</Btn>
    {steps && <ul className="simple small pw-steps">{steps.map((s, i) => <li key={i}>{s.ok === null ? '⏳' : s.ok ? '✅' : '❌'} {t(s.k + (s.ok === false ? '_fail' : ''))}{s.v ? <small className="muted"> ({s.v})</small> : null}</li>)}</ul>}
    {last?.ok === true && last.k === 'pw_sent' && <p className="info-box small">{t('pw_done_hint')}</p>}
    {last?.ok === false && <p className="warn-box small">{t(last.k + '_fix')}</p>}
    <Btn kind="ghost" onClick={async () => { try { const reg = await navigator.serviceWorker.ready; await reg.showNotification('🕊️ ' + t('test_push_title'), { body: t('dg_local_body'), icon: '/icon-192.png' }) } catch (e: any) { alert(String(e?.message || e)) } }}>📳 {t('dg_local')}</Btn>
  </div>
}
const b64 = (s: string) => { const p = '='.repeat((4 - (s.length % 4)) % 4); const r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(r, c => c.charCodeAt(0)) }
