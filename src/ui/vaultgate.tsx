import { useEffect, useState, type ReactNode } from 'react'
import type { Backend } from '../lib/backend'
import { cacheKey, cachedKey, createKeys, recoverAndRewrap, unlockWithPassword, type WrappedKeys } from '../lib/vault'
import { Btn, Field } from './core'
import type { Lang } from './i18n'
import { tr } from './i18n'

/** Password typed at sign-in, kept in memory only (never stored) to open the vault right after login. */
let typedPassword: string | null = null
export function rememberTypedPassword(pw: string | null) { typedPassword = pw }

type Phase = { k: 'loading' } | { k: 'ask-password'; keys: WrappedKeys | null } | { k: 'ask-recovery'; keys: WrappedKeys; pw: string }
  | { k: 'show-recovery'; code: string; dek: CryptoKey } | { k: 'error'; msg: string } | { k: 'ready' }

export function VaultGate({ uid, backend, lang, setKey, testMode, children, onSignOut }: {
  uid: string; backend: Backend; lang: Lang; setKey: (k: CryptoKey) => void; testMode: boolean; children: ReactNode; onSignOut: () => void
}) {
  const t = (k: string, v?: any) => tr(lang, k, v)
  const [phase, setPhase] = useState<Phase>({ k: 'loading' })
  const finish = async (dek: CryptoKey) => { await cacheKey(uid, dek); setKey(dek); setPhase({ k: 'ready' }) }

  const withPassword = async (pw: string, keys: WrappedKeys | null, fromForm = false): Promise<boolean> => {
    if (!keys) {
      const c = await createKeys(pw)
      await backend.putKeys(c.keys, true)
      if (testMode) { await finish(c.dek); return true }
      await cacheKey(uid, c.dek); setKey(c.dek)
      setPhase({ k: 'show-recovery', code: c.recoveryKey, dek: c.dek })
      return true
    }
    const dek = await unlockWithPassword(keys, pw)
    if (dek) { await finish(dek); return true }
    if (fromForm) return false
    setPhase({ k: 'ask-recovery', keys, pw })
    return false
  }

  useEffect(() => {
    let on = true
    ;(async () => {
      try {
        const cached = await cachedKey(uid)
        if (cached) { setKey(cached); if (on) setPhase({ k: 'ready' }); return }
        const keys = await backend.getKeys()
        const pw = testMode ? 'local-test-mode' : typedPassword
        typedPassword = null
        if (pw) await withPassword(pw, keys)
        else if (on) setPhase({ k: 'ask-password', keys })
      } catch (e: any) {
        const m = String(e?.message || e)
        if (on) setPhase({ k: 'error', msg: /user_keys|relation|schema cache|404/i.test(m) ? t('vault_migration_needed') : m })
      }
    })()
    return () => { on = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid])

  if (phase.k === 'ready') return <>{children}</>
  return <div className="auth"><div className="auth-card">
    <div className="logo">🔐</div>
    {phase.k === 'loading' && <p>{t('vault_opening')}</p>}
    {phase.k === 'error' && <><p className="warn-box">{phase.msg}</p><Btn onClick={() => location.reload()}>{t('retry')}</Btn><Btn kind="ghost" onClick={onSignOut}>{t('sign_out')}</Btn></>}
    {phase.k === 'ask-password' && <PasswordForm t={t} creating={!phase.keys} onSubmit={pw => withPassword(pw, phase.keys, true)}
      onRecover={pw => phase.keys && setPhase({ k: 'ask-recovery', keys: phase.keys, pw })} onSignOut={onSignOut} />}
    {phase.k === 'ask-recovery' && <RecoveryForm t={t} onSubmit={async code => {
      const r = await recoverAndRewrap(phase.keys, code, phase.pw)
      if (!r) return false
      await backend.putKeys(r.keys, false)
      await finish(r.dek); return true
    }} onSignOut={onSignOut} />}
    {phase.k === 'show-recovery' && <ShowRecovery t={t} code={phase.code} onDone={() => setPhase({ k: 'ready' })} />}
  </div></div>
}

function PasswordForm({ t, creating, onSubmit, onRecover, onSignOut }: { t: any; creating: boolean; onSubmit: (pw: string) => Promise<boolean>; onRecover: (pw: string) => void; onSignOut: () => void }) {
  const [pw, setPw] = useState(''); const [pw2, setPw2] = useState(''); const [busy, setBusy] = useState(false); const [err, setErr] = useState('')
  const ok = creating ? pw.length >= 8 && pw === pw2 : !!pw
  const submit = async () => {
    setBusy(true); setErr('')
    try { const r = await onSubmit(pw); if (!r) setErr(t('vault_wrong_secret')) } finally { setBusy(false) }
  }
  return <div className="form">
    <h2>{t(creating ? 'vault_create_title' : 'vault_unlock_title')}</h2>
    <p className="muted small">{t(creating ? 'vault_create_text' : 'vault_unlock_text_any')}</p>
    <Field label={t(creating ? 'vault_secret_new' : 'vault_secret')}><input type="password" autoComplete={creating ? 'new-password' : 'current-password'} value={pw} onChange={e => setPw(e.target.value)} /></Field>
    {creating && <Field label={t('vault_secret_confirm')}><input type="password" autoComplete="new-password" value={pw2} onChange={e => setPw2(e.target.value)} /></Field>}
    {creating && pw2 && pw !== pw2 && <p className="warn-box small">{t('vault_mismatch')}</p>}
    {creating && <p className="muted small">{t('password_rules')}</p>}
    {err && <p className="warn-box small">{err} <button className="link" onClick={() => onRecover(pw)}>{t('use_recovery_key')}</button></p>}
    <Btn kind="primary" disabled={busy || !ok} onClick={submit}>{busy ? t('vault_opening') : t(creating ? 'continue' : 'vault_unlock')}</Btn>
    <button className="link small" onClick={onSignOut}>{t('sign_out')}</button>
  </div>
}
function RecoveryForm({ t, onSubmit, onSignOut }: { t: any; onSubmit: (code: string) => Promise<boolean>; onSignOut: () => void }) {
  const [code, setCode] = useState(''); const [err, setErr] = useState(false); const [busy, setBusy] = useState(false)
  return <div className="form">
    <h2>{t('vault_recovery_title')}</h2><p className="small">{t('vault_recovery_text')}</p>
    <Field label={t('recovery_key')}><input dir="ltr" autoCapitalize="characters" value={code} onChange={e => { setCode(e.target.value); setErr(false) }} placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX" /></Field>
    {err && <p className="warn-box small">{t('recovery_wrong')}</p>}
    <Btn kind="primary" disabled={busy || !code} onClick={async () => { setBusy(true); const ok = await onSubmit(code); setBusy(false); if (!ok) setErr(true) }}>{t('vault_unlock')}</Btn>
    <p className="muted small">{t('recovery_lost_explain')}</p>
    <button className="link small" onClick={onSignOut}>{t('sign_out')}</button>
  </div>
}
export function ShowRecovery({ t, code, onDone }: { t: any; code: string; onDone: () => void }) {
  const [ok, setOk] = useState(false); const [copied, setCopied] = useState(false)
  return <div className="form">
    <h2>{t('recovery_show_title')}</h2>
    <p className="small">{t('recovery_show_text')}</p>
    <div className="recovery-code" dir="ltr">{code}</div>
    <div className="row wrap">
      <Btn onClick={async () => { try { await navigator.clipboard.writeText(code); setCopied(true) } catch { /* ignore */ } }}>{copied ? '✓ ' + t('copied') : t('copy')}</Btn>
      <Btn onClick={() => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([`${t('recovery_key')} — صغني — SOGHENI\n\n${code}\n`], { type: 'text/plain' })); a.download = 'sogheni-recovery-key.txt'; a.click() }}>⬇ {t('download')}</Btn>
    </div>
    <p className="warn-box small">{t('recovery_warning')}</p>
    <label className="check"><input type="checkbox" checked={ok} onChange={e => setOk(e.target.checked)} />{t('recovery_saved_confirm')}</label>
    <Btn kind="primary" disabled={!ok} onClick={onDone}>{t('continue')}</Btn>
  </div>
}
