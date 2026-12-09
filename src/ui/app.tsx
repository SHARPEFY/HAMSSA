import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react'
const FamilyScreen = lazy(() => import('./family').then(m => ({ default: m.FamilyScreen })))
const GenericDomain = lazy(() => import('./paths').then(m => ({ default: m.GenericDomain })))
const YearView = lazy(() => import('./balance').then(m => ({ default: m.YearView })))
const LifeHub = lazy(() => import('./life').then(m => ({ default: m.LifeHub })))
const LifeLog = lazy(() => import('./lifelog').then(m => ({ default: m.LifeLog })))
const HeartScreen = lazy(() => import('./heart').then(m => ({ default: m.HeartScreen })))
const DreamsScreen = lazy(() => import('./dreams').then(m => ({ default: m.DreamsScreen })))
const AchievementsScreen = lazy(() => import('./pauses').then(m => ({ default: m.AchievementsScreen })))
const PausesScreen = lazy(() => import('./pauses').then(m => ({ default: m.PausesScreen })))
const MoneyScreen = lazy(() => import('./money').then(m => ({ default: m.MoneyScreen })))
const TagScreen = lazy(() => import('./web').then(m => ({ default: m.TagScreen })))
const WorldScreen = lazy(() => import('./life').then(m => ({ default: m.WorldScreen })))
const WorkStudyScreen = lazy(() => import('./work').then(m => ({ default: m.WorkStudyScreen })))
const KidsScreen = lazy(() => import('./kids').then(m => ({ default: m.KidsScreen })))
const Settings = lazy(() => import('./settings').then(m => ({ default: m.Settings })))
import { LocalTestBackend, SupabaseBackend } from '../lib/backend'
import { Store } from '../lib/store'
import { TABLE_NAMES } from '../lib/tables'
import { isEncryptedTable } from '../lib/codec'
import { forgetKeys } from '../lib/vault'
import { VaultGate, rememberTypedPassword } from './vaultgate'
import { setVaultKey, getVaultKey } from './keyref'
import { timesForProfile } from '../lib/prayer'
import { needsOnboarding, Onboarding } from './onboarding'
import { lifeForPush } from './lifepush'
import { cycleStats, phaseOf } from '../lib/repro'
import { needsWird, planPushes, syncPushJobs } from '../lib/push'
import { whisperData } from './hamasat'
import { whisperOfDay } from '../content/library'
import { WORLDS, worldOf } from '../lib/links'
import { PrivacyText } from './privacy'
import { MfaChallenge, needsSecondFactor } from './security'
import { Turnstile, resetTurnstile } from './turnstile'
import { occurrencesOn, setAnchorTimes } from '../lib/agenda'
import { nowTimeIn, toMin, todayIn } from '../lib/dates'
import { DOMAINS } from '../content/library'
import { AppCtx, Btn, Field, keyId, makeT, useStoreVersion, type Ctx, type Nav } from './core'
import type { Lang } from './i18n'
import { DayView, MonthView, WeekView } from './periods'
import { WorshipScreen } from './worship'
import { HealthScreen } from './health'
import { HomeScreen } from './home'
import { AgendaAll, Inbox, Tracker, Trash } from './views'
import { QuickAdd } from './quickadd'

import { getConfig, supabase } from '../lib/sb'

// ───────────── routing (hash) ─────────────
function parseHash(today: string): Nav {
  const p = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent)
  const view = (['life', 'log', 'year', 'month', 'week', 'day', 'agenda', 'tracker', 'inbox', 'settings', 'trash'].includes(p[0]) ? p[0] : 'day') as Nav['view']
  return { view, date: /^\d{4}-\d{2}-\d{2}$/.test(p[1] || '') ? p[1] : today, domain: p[2] || undefined, sub: p[3] || undefined, id: p[4] || undefined }
}
function toHash(n: Nav) { return '#/' + [n.view, n.date, n.domain, n.sub, n.id].filter((x, i, a) => x !== undefined || a.slice(i).some(Boolean)).map(x => encodeURIComponent(x || '')).join('/') }

// The unlocked data key lives in memory only (and as a non-extractable key in this device's IndexedDB).
let currentKey: CryptoKey | null = null
const getKey = () => currentKey
const setCurrentKey = (k: CryptoKey | null) => { currentKey = k; setVaultKey(k) }

/** Sign out = also erase every local copy (cache, outbox, unlocked key) from this device. */
async function wipeDevice(store: Store | null) {
  try { await store?.wipeLocal() } catch { /* ignore */ }
  await forgetKeys(); setCurrentKey(null)
  for (const k of ['sent_notifs', 'q_size', 'q_night']) localStorage.removeItem(k)
}

export function App() {
  const [lang0] = useState<Lang>(() => (localStorage.getItem('lang') as Lang) || 'ar')
  const [session, setSession] = useState<{ uid: string; email?: string } | null | undefined>(undefined)
  const [testMode, setTestMode] = useState(() => localStorage.getItem('test_mode') === '1')
  const [recovering, setRecovering] = useState(false)
  const [mfa, setMfa] = useState<'checking' | 'need' | 'ok'>('checking')
  const t = makeT(lang0)
  useEffect(() => {
    if (!session || testMode) { setMfa('ok'); return }
    setMfa('checking'); needsSecondFactor().then(n => setMfa(n ? 'need' : 'ok')).catch(() => setMfa('ok'))
  }, [session?.uid, testMode])

  useEffect(() => {
    if (testMode) { setSession({ uid: 'local-test-user' }); return }
    const sb = supabase(); if (!sb) { setSession(null); return }
    sb.auth.getSession().then(({ data }) => setSession(data.session ? { uid: data.session.user.id, email: data.session.user.email } : null))
    const { data: sub } = sb.auth.onAuthStateChange((e, s) => {
      if (e === 'PASSWORD_RECOVERY') setRecovering(true)
      setSession(s ? { uid: s.user.id, email: s.user.email } : null)
    })
    return () => sub.subscription.unsubscribe()
  }, [testMode])

  const signOut = async (store: Store | null) => {
    await wipeDevice(store)
    if (testMode) { localStorage.removeItem('test_mode'); setTestMode(false); setSession(null); return }
    await supabase()?.auth.signOut()
  }

  if (session === undefined) return <Splash />
  if (!session) return <AuthScreen t={t} lang={lang0} onTest={() => { localStorage.setItem('test_mode', '1'); setTestMode(true) }} />
  if (recovering) return <NewPasswordScreen t={t} onDone={() => setRecovering(false)} />
  if (mfa === 'checking') return <Splash />
  if (mfa === 'need') return <MfaChallenge t={t} onDone={() => setMfa('ok')} onSignOut={() => signOut(null)} />
  return <Authed key={session.uid} uid={session.uid} testMode={testMode} lang={lang0} signOut={signOut} />
}

function Authed({ uid, testMode, lang, signOut }: { uid: string; testMode: boolean; lang: Lang; signOut: (s: Store | null) => void }) {
  const backend = useMemo(() => {
    if (testMode) return new LocalTestBackend('local-test-user', 'hamsa-test-server', getKey)
    const b = new SupabaseBackend(supabase()!, getKey); b.setUser(uid); return b
  }, [uid, testMode])
  const [store, setStore] = useState<Store | null>(null)
  const [unlocked, setUnlocked] = useState(false)
  useEffect(() => {
    if (!unlocked) return
    let on = true
    ;(async () => {
      const s = new Store(backend, (testMode ? 'hamsa-test-' : 'hamsa-') + uid)
      await s.open()
      if (on) setStore(s)
      await s.sync()
      await migrateToEncrypted(s, uid)
    })()
    return () => { on = false }
  }, [unlocked])
  return <VaultGate uid={uid} backend={backend} lang={lang} testMode={testMode} setKey={k => { setCurrentKey(k); setUnlocked(true) }} onSignOut={() => signOut(null)}>
    {store ? <Shell store={store} uid={uid} testMode={testMode} signOut={() => signOut(store)} /> : <Splash />}
  </VaultGate>
}

/** One-time: re-save rows created before encryption existed, so the server copy becomes ciphertext. */
async function migrateToEncrypted(store: Store, uid: string) {
  const pid = keyId('profile', uid)
  if (store.get('profiles', pid)?.e2ee_v1) return
  for (const t of TABLE_NAMES) {
    if (!isEncryptedTable(t) || t === 'profiles') continue
    for (const r of store.all(t, true)) { const { version: _v, updated_at: _u, ...rest } = r; await store.save(t, { ...rest, id: r.id }) }
  }
  const p = store.get('profiles', pid)
  await store.save('profiles', { ...(p || { id: pid, language: localStorage.getItem('lang') || 'ar', timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Algiers', theme: 'auto' }), e2ee_v1: true })
}

function NewPasswordScreen({ t, onDone }: { t: (k: string, v?: any) => string; onDone: () => void }) {
  const [pw, setPw] = useState(''); const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false)
  return <div className="auth"><div className="auth-card"><div className="logo">🔑</div>
    <h2>{t('new_password_title')}</h2>
    <div className="form">
      <Field label={t('new_password')}><input type="password" autoComplete="new-password" value={pw} onChange={e => setPw(e.target.value)} /></Field>
      <Btn kind="primary" disabled={busy || pw.length < 8} onClick={async () => {
        setBusy(true); setMsg('')
        const { error } = await supabase()!.auth.updateUser({ password: pw })
        setBusy(false)
        if (error) return setMsg(error.message)
        rememberTypedPassword(pw); onDone()
      }}>{t('save')}</Btn>
      <p className="muted small">{t('password_rules')}</p>
      {msg && <p className="warn-box small">{msg}</p>}
    </div>
  </div></div>
}

function Splash() { return <div className="splash"><div className="logo">🌸</div><p>صغني — SOGHENI</p></div> }

function AuthScreen({ t, lang, onTest }: { t: (k: string, v?: any) => string; lang: Lang; onTest: () => void }) {
  const cfg = getConfig()
  const [mode, setMode] = useState<'in' | 'up' | 'reset'>('in')
  const [email, setEmail] = useState(''); const [pw, setPw] = useState(''); const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false)
  const [policy, setPolicy] = useState(false)
  const [url, setUrl] = useState(cfg.url); const [key, setKey] = useState(cfg.key)
  useEffect(() => { document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr' }, [lang])
  const sb = supabase()
  const [token, setToken] = useState('')
  const captcha = () => (cfg.turnstile ? { captchaToken: token } : {})
  const submit = async () => {
    if (!sb) return
    setBusy(true); setMsg('')
    try {
      if (mode === 'in') { rememberTypedPassword(pw); const { error } = await sb.auth.signInWithPassword({ email, password: pw, options: captcha() }); if (error) { rememberTypedPassword(null); throw error } }
      else if (mode === 'up') { if (pw.length < 8) throw new Error(t('password_rules')); rememberTypedPassword(pw); const { error, data } = await sb.auth.signUp({ email, password: pw, options: { emailRedirectTo: location.origin, ...captcha() } }); if (error) throw error; if (!data.session) { rememberTypedPassword(null); setMsg(t('check_email_confirm')) } }
      else { const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin, ...captcha() }); if (error) throw error; setMsg(t('reset_sent')) }
    } catch (e: any) { setMsg(e.message || String(e)) } finally { setBusy(false); setToken(''); resetTurnstile() }
  }
  return <div className="auth">
    <div className="auth-card">
      <div className="logo">🌸</div>
      <h1>صغني — SOGHENI</h1>
      <p className="muted">{t('tagline')}</p>
      <div className="row center"><button className="link" onClick={() => { localStorage.setItem('lang', lang === 'ar' ? 'fr' : 'ar'); location.reload() }}>{lang === 'ar' ? 'Français' : 'العربية'}</button></div>
      {sb && <OAuthButtons t={t} lang={lang} />}
      {sb ? <div className="form">
        <Field label={t('email')}><input type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} /></Field>
        {mode !== 'reset' && <Field label={t('password')}><input type="password" autoComplete={mode === 'up' ? 'new-password' : 'current-password'} value={pw} onChange={e => setPw(e.target.value)} /></Field>}
        {cfg.turnstile && <Turnstile siteKey={cfg.turnstile} lang={lang} onToken={setToken} />}
        <Btn kind="primary" disabled={busy || (!!cfg.turnstile && !token)} onClick={submit}>{t(mode === 'in' ? 'sign_in' : mode === 'up' ? 'sign_up' : 'send_reset')}</Btn>
        {msg && <p className="info-box">{msg}</p>}
        <div className="row between small">
          <button className="link" onClick={() => setMode(mode === 'up' ? 'in' : 'up')}>{t(mode === 'up' ? 'have_account' : 'create_account')}</button>
          <button className="link" onClick={() => setMode('reset')}>{t('forgot_password')}</button>
        </div>
      </div> : <div className="form">
        <p className="warn-box small">{t('backend_not_configured')}</p>
        <Field label="Supabase URL"><input dir="ltr" value={url} onChange={e => setUrl(e.target.value)} placeholder="https://xxxx.supabase.co" /></Field>
        <Field label="Anon / publishable key"><input dir="ltr" value={key} onChange={e => setKey(e.target.value)} /></Field>
        <Btn kind="primary" onClick={() => { localStorage.setItem('sb_url', url.trim()); localStorage.setItem('sb_key', key.trim()); location.reload() }}>{t('save')}</Btn>
      </div>}
      <button className="link small" onClick={() => setPolicy(true)}>🔒 {t('privacy_policy')}</button>
      {policy && <div className="modal-bg" onClick={() => setPolicy(false)}><div className="modal wide" onClick={e => e.stopPropagation()}><header className="modal-h"><h2>{t('privacy_policy')}</h2><button className="x" onClick={() => setPolicy(false)}>✕</button></header><div className="modal-b"><PrivacyText lang={lang} /></div></div></div>}
      <hr />
      <Btn kind="ghost" onClick={onTest}>🧪 {t('try_test_mode')}</Btn>
      <p className="muted small">{t('test_mode_explain')}</p>
    </div>
  </div>
}

function Shell({ store, uid, testMode, signOut }: { store: Store; uid: string; testMode: boolean; signOut: () => void }) {
  const v = useStoreVersion(store)
  const profileId = keyId('profile', uid)
  const profile = useMemo(() => store.get('profiles', profileId) || { id: profileId, language: localStorage.getItem('lang') || 'ar', timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Algiers', theme: 'auto' }, [v])
  const lang = (profile.language || 'ar') as Lang
  const tz = profile.timezone || 'Africa/Algiers'
  const [today, setToday] = useState(() => todayIn(tz))
  const [nav, setNav] = useState<Nav>(() => parseHash(todayIn(tz)))
  const [toastMsg, setToastMsg] = useState<{ m: string; undo?: () => void } | null>(null)
  const t = useMemo(() => makeT(lang), [lang])

  useEffect(() => { localStorage.setItem('lang', lang); document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr' }, [lang])
  useEffect(() => { document.documentElement.dataset.theme = profile.theme || 'auto' }, [profile.theme])
  useEffect(() => { const i = setInterval(() => setToday(todayIn(tz)), 60000); return () => clearInterval(i) }, [tz])
  useEffect(() => { const f = () => setNav(parseHash(todayIn(tz))); window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f) }, [tz])
  // background sync: on focus, online, and every 45 s while visible
  useEffect(() => {
    const s = () => { if (document.visibilityState === 'visible') store.sync() }
    window.addEventListener('focus', s); window.addEventListener('online', s); document.addEventListener('visibilitychange', s)
    const i = setInterval(s, 45000)
    const unload = (e: BeforeUnloadEvent) => { if (store.pendingCount) { e.preventDefault(); e.returnValue = '' } }
    window.addEventListener('beforeunload', unload)
    return () => { window.removeEventListener('focus', s); window.removeEventListener('online', s); document.removeEventListener('visibilitychange', s); clearInterval(i); window.removeEventListener('beforeunload', unload) }
  }, [store])
  // ensure profile row exists (deterministic id → no duplicates across devices)
  useEffect(() => { if (!store.get('profiles', profileId) && store.state !== 'idle') store.save('profiles', profile) }, [store.state])

  const go = useCallback((n: Partial<Nav>, replace = false) => {
    setNav(prev => {
      const next = { ...prev, ...n } as Nav
      if ('view' in n && !('domain' in n)) { next.domain = undefined; next.sub = undefined; next.id = undefined }
      if ('domain' in n && !('sub' in n)) { next.sub = undefined; next.id = undefined }
      if ('sub' in n && !('id' in n)) next.id = undefined
      const h = toHash(next)
      if (replace) history.replaceState(null, '', h); else history.pushState(null, '', h)
      return next
    })
    window.scrollTo({ top: 0 })
  }, [])
  const ctx: Ctx = {
    store, profile, lang, t, today, tz, nav, go, back: () => history.back(),
    setProfile: patch => store.save('profiles', { ...profile, ...patch }),
    signOut, toast: (m, undo) => { setToastMsg({ m, undo }); clearTimeout((window as any).__toastT); (window as any).__toastT = setTimeout(() => setToastMsg(null), undo ? 5000 : 2600) },
  }
  // prayer-anchored tasks: every view resolves their clock time from the saved location
  setAnchorTimes(profile.prayer_location ? (d: string) => timesForProfile(profile, d) : null)
  useReminders(ctx)
  usePushSync(ctx)
  const [obClosed, setObClosed] = useState(false)
  const showOnboarding = !obClosed && needsOnboarding(profile, store)
  // existing accounts (data already there) never see the welcome
  useEffect(() => { if (!profile.onboarded && store.state !== 'idle' && !needsOnboarding(profile, store) && store.get('profiles', profileId)) store.save('profiles', { ...profile, onboarded: true }) }, [store.state, v])

  const wk = worldOf(nav.domain)
  const part = wk ? WORLDS.find(w => w.k === wk)!.parts.find(p => p.domain === nav.domain && (!p.sub || p.sub === nav.sub)) || WORLDS.find(w => w.k === wk)!.parts.find(p => p.domain === nav.domain) : null
  const crumbPart = nav.domain === 'tag' ? '🕸️ ' + String(nav.sub || '').replace(/_/g, ' ') : nav.domain && WORLDS.some(w => w.k === nav.domain) ? t('wl_' + nav.domain) : part ? part.icon + ' ' + t('wp_' + part.k) : nav.domain ? (DOMAINS.find(d => d.k === nav.domain)?.icon || '') + ' ' + t('d_' + nav.domain) : ''
  return <AppCtx.Provider value={ctx}>
    <div className="app">
      <header className="top">
        <div className="crumbs">
          {(nav.domain || ['life', 'log', 'agenda', 'tracker', 'inbox', 'settings', 'trash'].includes(nav.view)) && <button className="back" onClick={() => history.length > 1 ? history.back() : go({ domain: undefined })} aria-label={t('back')}>{lang === 'ar' ? '→' : '←'}</button>}
          {nav.domain ? <>
            <button className="crumb" onClick={() => go({ view: 'life', domain: undefined })}>🌿 {t('nav_life')}</button>
            {wk && wk !== nav.domain && WORLDS.find(w => w.k === wk)!.parts.length > 1 && <>›<button className="crumb" onClick={() => go({ view: 'life', domain: wk })}>{t('wl_' + wk)}</button></>}
            ›<b>{crumbPart}</b>
          </> : <>
            <button className="crumb" onClick={() => go({ view: 'month', domain: undefined })}>{t('month_short')}</button>›
            <button className="crumb" onClick={() => go({ view: 'week', domain: undefined })}>{t('week_short')}</button>›
            <button className="crumb" onClick={() => go({ view: 'day', domain: undefined })}>{nav.date === today ? t('today') : nav.date}</button>
          </>}
        </div>
        <div className="top-actions">
          <SyncPill />
          <button className="icon-btn" onClick={() => go({ view: 'settings' })} title={t('settings')}>⚙️</button>
        </div>
      </header>
      {testMode && <div className="test-banner">🧪 {t('test_mode_banner')}</div>}
      {store.conflicts.length > 0 && <div className="test-banner warn" onClick={() => go({ view: 'settings' })}>⚠️ {t('conflicts_banner', { n: store.conflicts.length })}</div>}
      <main className="main"><Suspense fallback={<p className="muted center">…</p>}>
        {showOnboarding ? <Onboarding onDone={() => { setObClosed(true); go({ view: 'day', date: today }) }} /> : nav.domain ? <DomainRouter domain={nav.domain} /> :
          nav.view === 'life' ? <LifeHub /> : nav.view === 'log' ? <LifeLog /> : nav.view === 'year' ? <YearView /> : nav.view === 'month' ? <MonthView /> : nav.view === 'week' ? <WeekView /> : nav.view === 'agenda' ? <AgendaAll /> :
          nav.view === 'tracker' ? <Tracker /> : nav.view === 'inbox' ? <Inbox /> : nav.view === 'settings' ? <><Settings /><p className="center"><button className="link" onClick={() => go({ view: 'trash' })}>🗑️ {t('trash')}</button></p></> :
          nav.view === 'trash' ? <Trash /> : <DayView />}
      </Suspense></main>
      {!showOnboarding && <QuickAdd />}
      <nav className="bottom">
        {([['day', '◎', 'today'], ['week', '📅', 'nav_week'], ['month', '🗓️', 'nav_month']] as const).map(([vw, ic, lb]) => <button key={vw} className={nav.view === vw && !nav.domain ? 'on' : ''} onClick={() => go({ view: vw, date: vw === 'day' ? (nav.view === 'day' && !nav.domain ? today : nav.date) : nav.date })}>
          <span>{ic}</span><small>{t(lb)}</small></button>)}
        <button className={`life-btn ${['life', 'log', 'tracker', 'agenda', 'inbox'].includes(nav.view) || nav.domain ? 'on' : ''}`} onClick={() => go({ view: 'life', domain: undefined })}><span>🌿</span><small>{t('nav_life')}</small></button>
      </nav>
      {toastMsg && <div className="toast">{toastMsg.m}{toastMsg.undo && <button className="toast-undo" onClick={() => { toastMsg.undo!(); setToastMsg(null) }}>{t('undo')}</button>}</div>}
    </div>
  </AppCtx.Provider>
}

function DomainRouter({ domain }: { domain: string }) {
  switch (domain) {
    case 'worship': return <WorshipScreen />
    case 'hamasat': return <HeartScreen />
    case 'health': return <HealthScreen />
    case 'home': return <HomeScreen />
    case 'family': return <FamilyScreen />
    case 'budget': return <MoneyScreen />
    case 'paths': return <DreamsScreen />
    case 'work': case 'learning': return <WorkStudyScreen domain={domain} />
    case 'kids': return <KidsScreen />
    case 'me': case 'bayti': case 'projects': return <WorldScreen world={domain} />
    case 'tag': return <TagScreen />
    case 'achievements': return <AchievementsScreen />
    case 'pauses': return <PausesScreen />
    case 'money': return <MoneyScreen />
    case 'habits': return <GenericDomain domain={domain} />
    default: return <DayView />
  }
}

function SyncPill() {
  const { store, t } = useAppStore()
  const s = store.state
  const label = s === 'saving' ? t('sync_saving') : s === 'saved' || s === 'idle' ? (store.pendingCount ? t('sync_saving') : t('sync_saved')) : s === 'offline' ? t('sync_offline') : t('sync_error')
  return <button className={`sync ${s}`} onClick={() => store.sync()} title={store.lastError || ''}>{s === 'saving' ? '⏳' : s === 'offline' ? '📴' : s === 'error' ? '⚠️' : '✓'} {label}{store.pendingCount ? ` (${store.pendingCount})` : ''}</button>
}
import { useApp as useAppStore } from './core'

/** In-app reminders while the app is open (no duplicates; respects quiet hours). Closed-app push is NOT implemented. */
function useReminders(ctx: Ctx) {
  const { store, profile, today, tz, t } = ctx
  useEffect(() => {
    const tick = () => {
      if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return
      if (profile.push_enabled === true) return            // server push already covers it → no duplicates
      const now = nowTimeIn(tz); const nm = toMin(now)!
      const qf = toMin(profile.quiet_from || '22:00')!, qt = toMin(profile.quiet_to || '07:00')!
      const quiet = qf > qt ? (nm >= qf || nm < qt) : (nm >= qf && nm < qt)
      if (quiet) return
      const sent: string[] = JSON.parse(localStorage.getItem('sent_notifs') || '[]')
      const send = (key: string, title: string, body: string) => {
        if (sent.includes(key)) return
        sent.push(key); localStorage.setItem('sent_notifs', JSON.stringify(sent.slice(-300)))
        try { new Notification(title, { body, tag: key, icon: import.meta.env.BASE_URL + 'icon-192.png' }) } catch { /* ignore */ }
      }
      if (profile.notify_items !== false) {
        for (const o of occurrencesOn(today, store.all('items'), store.all('item_events'), today, false)) {
          if (o.status !== 'open' || o.item.reminder === null || o.item.reminder === undefined || !o.item.start_time) continue
          const at = toMin(o.item.start_time)! - Number(o.item.reminder)
          if (nm >= at && nm <= at + 10) send(`item:${o.item.id}:${today}`, '🌸 ' + o.item.title, o.item.start_time.slice(0, 5))
        }
      }
      if (profile.notify_wird !== false && nm >= toMin(profile.wird_reminder_time || '20:00')!) {
        const plans = store.all('quran_plans').filter(p => p.status === 'active' && p.track === 'wird')
        const doneToday = !needsWird(plans, store.all('quran_progress'), today)
        if (plans.length && !doneToday) send(`wird:${today}`, '📗 ' + t('wird_reminder_title'), t('wird_reminder_body'))
      }
    }
    tick(); const i = setInterval(tick, 60000); return () => clearInterval(i)
  }, [store, profile, today, tz])
}

/** Keep the encrypted reminder queue on the server in step with the agenda (debounced, idempotent). */
function usePushSync(ctx: Ctx) {
  const { store, profile, today, t } = ctx
  const v = store.version
  useEffect(() => {
    if (profile.push_enabled !== true || store.backend.kind !== 'supabase') return
    const h = setTimeout(async () => {
      const sb = supabase(); const dek = getVaultKey()
      if (!sb || !dek || !navigator.onLine) return
      try {
        const plan = planPushes({ items: store.all('items'), events: store.all('item_events'), plans: store.all('quran_plans'), progress: store.all('quran_progress'), profile, today, now: new Date(), idFor: keyId, t,
          wdata: whisperData(store, profile, t), lang: ctx.lang, fallback: d => whisperOfDay(d, ctx.lang).text,
          duas: store.all('dhikr_items'), prayerTimes: d => timesForProfile(profile, d),
          ramadan: { hasLetter: y => !!store.get('journal_entries', keyId('ramadan-letter', String(y)))?.body?.trim(), zakatPaid: y => !!store.get('period_notes', keyId('period', 'month', 'R' + y))?.zakat?.paid_on },
          capsules: store.all('journal_entries').filter((e: any) => e.template === 'capsule'),
          life: lifeForPush(store, today), repro: { nextPeriod: phaseOf(today, cycleStats(store.all('cycle_days'), Number(profile.repro?.cycle_len || 0) || undefined), new Set(store.all('cycle_days').filter((c: any) => c.flow === 'period').map((c: any) => c.log_date))).nextPeriod } })
        await syncPushJobs(sb, store, dek, plan)
      } catch { /* retried on next change */ }
    }, 4000)
    return () => clearTimeout(h)
  }, [v, profile.push_enabled, today])
}

/** Google / Apple sign-in through Supabase. Buttons appear only for providers enabled in Supabase. */
function OAuthButtons({ t, lang }: { t: (k: string) => string; lang: Lang }) {
  const [enabled, setEnabled] = useState<{ google?: boolean; apple?: boolean }>({})
  const [err, setErr] = useState('')
  useEffect(() => {
    const c = getConfig()
    fetch(`${c.url}/auth/v1/settings`, { headers: { apikey: c.key } }).then(r => r.json()).then(j => setEnabled(j.external || {})).catch(() => setEnabled({}))
  }, [])
  const go = async (provider: 'google' | 'apple') => {
    setErr('')
    rememberTypedPassword(null)
    const { error } = await supabase()!.auth.signInWithOAuth({ provider, options: { redirectTo: location.origin + '/', queryParams: provider === 'google' ? { prompt: 'select_account' } : undefined } })
    if (error) setErr(error.message)
  }
  if (!enabled.google && !enabled.apple) return null
  return <div className="oauth">
    {enabled.apple && <button className="oauth-btn apple" onClick={() => go('apple')}><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden><path fill="currentColor" d="M16.4 12.6c0-2.4 2-3.6 2.1-3.7-1.2-1.7-3-1.9-3.6-2-1.5-.2-3 .9-3.8.9-.8 0-2-.9-3.3-.9-1.7 0-3.3 1-4.2 2.6-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6 1.3-.1 1.8-.8 3.3-.8 1.6 0 2 .8 3.4.8 1.4 0 2.3-1.3 3.1-2.5 1-1.4 1.4-2.8 1.4-2.9-.1 0-2.9-1.1-2.9-4.3zM13.9 5.3c.7-.9 1.2-2 1-3.2-1 .1-2.3.7-3 1.6-.7.8-1.3 2-1.1 3.1 1.1.1 2.3-.6 3.1-1.5z"/></svg>{t('continue_apple')}</button>}
    {enabled.google && <button className="oauth-btn google" onClick={() => go('google')}><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5c-.3 1.5-1.1 2.7-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.7z"/><path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1C3.3 21.3 7.3 24 12 24z"/><path fill="#FBBC05" d="M5.3 14.3c-.2-.7-.4-1.5-.4-2.3s.1-1.6.4-2.3V6.6H1.3C.5 8.2 0 10 0 12s.5 3.8 1.3 5.4l4-3.1z"/><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4C17.9 1.2 15.2 0 12 0 7.3 0 3.3 2.7 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9z"/></svg>{t('continue_google')}</button>}
    {err && <p className="warn-box small">{err}</p>}
    <div className="or"><span>{lang === 'fr' ? 'ou' : 'أو'}</span></div>
  </div>
}
