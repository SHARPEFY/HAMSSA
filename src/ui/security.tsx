import { useEffect, useState } from 'react'
import { supabase } from '../lib/sb'
import { Btn, Card, Field, useApp } from './core'

/** Returns true when this session still needs the second factor (user has TOTP but signed in with password only). */
export async function needsSecondFactor(): Promise<boolean> {
  const sb = supabase(); if (!sb) return false
  const { data } = await sb.auth.mfa.getAuthenticatorAssuranceLevel()
  return !!data && data.nextLevel === 'aal2' && data.currentLevel !== 'aal2'
}

export function MfaChallenge({ t, onDone, onSignOut }: { t: (k: string) => string; onDone: () => void; onSignOut: () => void }) {
  const [code, setCode] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false)
  const verify = async () => {
    const sb = supabase()!; setBusy(true); setErr('')
    const { data: f } = await sb.auth.mfa.listFactors()
    const factor = f?.totp?.[0]
    if (!factor) { setBusy(false); return onDone() }
    const { error } = await sb.auth.mfa.challengeAndVerify({ factorId: factor.id, code: code.trim() })
    setBusy(false)
    if (error) return setErr(t('mfa_wrong_code'))
    onDone()
  }
  return <div className="auth"><div className="auth-card"><div className="logo">🛡️</div>
    <h2>{t('mfa_title')}</h2><p className="muted small">{t('mfa_enter_code')}</p>
    <div className="form">
      <input inputMode="numeric" autoComplete="one-time-code" maxLength={6} dir="ltr" className="otp" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} onKeyDown={e => e.key === 'Enter' && code.length === 6 && verify()} />
      {err && <p className="warn-box small">{err}</p>}
      <Btn kind="primary" disabled={busy || code.length !== 6} onClick={verify}>{t('confirm')}</Btn>
      <button className="link small" onClick={onSignOut}>{t('sign_out')}</button>
    </div>
  </div></div>
}

export function MfaSettings() {
  const { t, store, toast } = useApp()
  const sb = supabase()
  const [factors, setFactors] = useState<any[] | null>(null)
  const [enroll, setEnroll] = useState<{ id: string; qr: string; secret: string } | null>(null)
  const [code, setCode] = useState(''); const [err, setErr] = useState('')
  const load = async () => { if (!sb) return; const { data } = await sb.auth.mfa.listFactors(); setFactors(data?.totp || []) }
  useEffect(() => { load() }, [])
  if (store.backend.kind !== 'supabase' || !sb) return null
  const start = async () => {
    setErr('')
    // clean up unverified leftovers from an abandoned attempt
    const { data } = await sb.auth.mfa.listFactors()
    for (const f of (data?.all || []).filter((x: any) => x.status !== 'verified')) await sb.auth.mfa.unenroll({ factorId: f.id })
    const { data: e, error } = await sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'SOGHENI ' + new Date().toISOString().slice(0, 10) })
    if (error || !e) return setErr(error?.message || 'error')
    setEnroll({ id: e.id, qr: e.totp.qr_code, secret: e.totp.secret })
  }
  const confirm = async () => {
    if (!enroll) return
    const { error } = await sb.auth.mfa.challengeAndVerify({ factorId: enroll.id, code: code.trim() })
    if (error) return setErr(t('mfa_wrong_code'))
    setEnroll(null); setCode(''); toast(t('mfa_enabled')); load()
  }
  const disable = async (id: string) => {
    if (!confirmDisable(t)) return
    const { error } = await sb.auth.mfa.unenroll({ factorId: id })
    if (error) return setErr(error.message)
    await sb.auth.refreshSession(); load()
  }
  const active = (factors || []).filter(f => f.status === 'verified')
  return <Card title={t('mfa_title')} icon="🛡️">
    {active.length ? <>
      <p className="small">✅ {t('mfa_is_on')}</p>
      <Btn kind="danger" onClick={() => disable(active[0].id)}>{t('mfa_disable')}</Btn>
    </> : enroll ? <div className="form">
      <p className="small">{t('mfa_scan')}</p>
      <img src={enroll.qr} alt="QR" className="qr" />
      <details><summary className="small">{t('mfa_manual')}</summary><code dir="ltr" className="recovery-code">{enroll.secret}</code></details>
      <Field label={t('mfa_code_6')}><input inputMode="numeric" maxLength={6} dir="ltr" className="otp" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} /></Field>
      <Btn kind="primary" disabled={code.length !== 6} onClick={confirm}>{t('confirm')}</Btn>
    </div> : <>
      <p className="small">{t('mfa_explain')}</p>
      <Btn kind="primary" onClick={start}>{t('mfa_enable')}</Btn>
    </>}
    {err && <p className="warn-box small">{err}</p>}
  </Card>
}
function confirmDisable(t: (k: string) => string) { try { return window.confirm(t('mfa_disable_confirm')) } catch { return true } }
