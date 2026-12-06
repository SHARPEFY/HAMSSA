import { useEffect, useRef } from 'react'

// Cloudflare Turnstile: privacy-friendly bot check (no image puzzles, no ad tracking).
// Active only when VITE_TURNSTILE_SITE_KEY is set; Supabase verifies the token server-side (Auth → Bot protection).
declare global { interface Window { turnstile?: any; __tsLoaded?: Promise<void> } }
let widgetId: string | null = null

function load(): Promise<void> {
  return (window.__tsLoaded ??= new Promise((res, rej) => {
    const s = document.createElement('script')
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    s.async = true; s.onload = () => res(); s.onerror = () => rej(new Error('turnstile'))
    document.head.appendChild(s)
  }))
}
export function resetTurnstile() { try { if (widgetId !== null) window.turnstile?.reset(widgetId) } catch { /* ignore */ } }

export function Turnstile({ siteKey, lang, onToken }: { siteKey: string; lang: string; onToken: (t: string) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let on = true
    load().then(() => {
      if (!on || !ref.current || !window.turnstile) return
      widgetId = window.turnstile.render(ref.current, {
        sitekey: siteKey, language: lang, theme: 'auto', appearance: 'interaction-only',
        callback: (t: string) => onToken(t), 'expired-callback': () => onToken(''), 'error-callback': () => onToken(''),
      })
    }).catch(() => onToken(''))
    return () => { on = false; try { if (widgetId !== null) window.turnstile?.remove(widgetId) } catch { /* ignore */ } widgetId = null }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [siteKey])
  return <div ref={ref} className="turnstile" />
}
