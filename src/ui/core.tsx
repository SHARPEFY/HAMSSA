import { createContext, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import type { Store } from '../lib/store'
import type { Row, TableName } from '../lib/tables'
import { todayIn } from '../lib/dates'
import { tr, type Lang } from './i18n'

export interface Nav { view: 'life' | 'log' | 'year' | 'month' | 'week' | 'day' | 'agenda' | 'tracker' | 'inbox' | 'settings' | 'trash'; date: string; domain?: string; sub?: string; id?: string }

export interface Ctx {
  store: Store
  profile: Row
  lang: Lang
  t: (k: string, vars?: Record<string, any>) => string
  today: string
  tz: string
  nav: Nav
  go: (n: Partial<Nav>, replace?: boolean) => void
  back: () => void
  setProfile: (patch: Record<string, any>) => void
  signOut: () => void
  toast: (msg: string, undo?: () => void) => void
}
export const AppCtx = createContext<Ctx>(null as any)
export const useApp = () => useContext(AppCtx)

export function useStoreVersion(store: Store) {
  return useSyncExternalStore(cb => store.subscribe(cb), () => store.version)
}
export function useRows(table: TableName, filter?: (r: Row) => boolean, deps: any[] = []) {
  const { store } = useApp()
  const v = useStoreVersion(store)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => { const rows = store.all(table); return filter ? rows.filter(filter) : rows }, [v, table, ...deps])
}

/** Deterministic id (sync) so singleton-per-key rows are identical on every device → idempotent, no duplicates. */
export function keyId(...parts: string[]): string {
  const s = parts.join('|')
  let h1 = 1779033703, h2 = 3144134277, h3 = 1013904242, h4 = 2773480762
  for (let i = 0; i < s.length; i++) {
    const k = s.charCodeAt(i)
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067); h2 = h3 ^ Math.imul(h2 ^ k, 2869860233)
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213); h4 = h1 ^ Math.imul(h4 ^ k, 2716044179)
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067); h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233)
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213); h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179)
  const hex = [h1 ^ h2 ^ h3 ^ h4, h2 ^ h1, h3 ^ h1, h4 ^ h1].map(x => (x >>> 0).toString(16).padStart(8, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`
}

export function useT() { return useApp().t }
export function makeT(lang: Lang) { return (k: string, vars?: Record<string, any>) => tr(lang, k, vars) }
export function currentToday(tz: string) { return todayIn(tz) }

// ───────────── small UI kit ─────────────
export function Card({ title, icon, action, children, onClick, className = '' }: { title?: ReactNode; icon?: string; action?: ReactNode; children?: ReactNode; onClick?: () => void; className?: string }) {
  return (
    <section className={`card ${onClick ? 'clickable' : ''} ${className}`} onClick={onClick}>
      {(title || action) && <header className="card-h"><h3>{icon && <span className="ic">{icon}</span>}{title}</h3>{action}</header>}
      {children}
    </section>
  )
}
export function Btn({ children, kind = 'soft', ...p }: { children: ReactNode; kind?: 'soft' | 'primary' | 'ghost' | 'danger' } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button {...p} className={`btn ${kind} ${p.className || ''}`}>{children}</button>
}
export function Modal({ title, onClose, children, wide }: { title: ReactNode; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const { t } = useApp()
  useEffect(() => { const f = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f) }, [onClose])
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className={`modal ${wide ? 'wide' : ''}`} onClick={e => e.stopPropagation()} role="dialog" aria-modal>
        <header className="modal-h"><h2>{title}</h2><button className="x" onClick={onClose} aria-label={t('close')}>✕</button></header>
        <div className="modal-b">{children}</div>
      </div>
    </div>
  )
}
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="field"><span>{label}</span>{children}</label>
}
export function Empty({ children }: { children: ReactNode }) { return <p className="empty">{children}</p> }
export function Chips<T extends string>({ options, value, onChange, multi, render }: { options: readonly T[]; value: T | T[]; onChange: (v: any) => void; multi?: boolean; render?: (o: T) => ReactNode }) {
  const sel = (o: T) => multi ? (value as T[]).includes(o) : value === o
  return <div className="chips">{options.map(o => (
    <button key={o} type="button" className={`chip ${sel(o) ? 'on' : ''}`} onClick={() => {
      if (!multi) return onChange(o)
      const v = value as T[]; onChange(v.includes(o) ? v.filter(x => x !== o) : [...v, o])
    }}>{render ? render(o) : o}</button>
  ))}</div>
}
export function Ring({ value, size = 56, label }: { value: number | null; size?: number; label?: string }) {
  const r = size / 2 - 5, c = 2 * Math.PI * r, v = value ?? 0
  return (
    <svg width={size} height={size} className="ring" role="img" aria-label={label}>
      <circle cx={size / 2} cy={size / 2} r={r} className="ring-bg" />
      <circle cx={size / 2} cy={size / 2} r={r} className="ring-fg" strokeDasharray={`${c * v} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      <text x="50%" y="54%" textAnchor="middle" dominantBaseline="middle">{value === null ? '—' : Math.round(v * 100) + '%'}</text>
    </svg>
  )
}
export function Confirm({ text, onYes, onNo }: { text: string; onYes: () => void; onNo: () => void }) {
  const { t } = useApp()
  return <Modal title={t('confirm')} onClose={onNo}><p>{text}</p><div className="row end"><Btn onClick={onNo}>{t('cancel')}</Btn><Btn kind="danger" onClick={onYes}>{t('confirm')}</Btn></div></Modal>
}
export function useDebounced<T>(fn: (v: T) => void, ms = 600) {
  const ref = useRef<any>(null)
  return (v: T) => { clearTimeout(ref.current); ref.current = setTimeout(() => fn(v), ms) }
}
/** Text area that autosaves (debounced) and flushes on unmount → never loses typing when leaving a screen. */
export function AutoText({ value, onSave, placeholder, rows = 3 }: { value: string; onSave: (v: string) => void; placeholder?: string; rows?: number }) {
  const [v, setV] = useState(value || '')
  const latest = useRef(v); const saved = useRef(value || '')
  useEffect(() => { if ((value || '') !== saved.current) { setV(value || ''); saved.current = value || ''; latest.current = value || '' } }, [value])
  const flush = () => { if (latest.current !== saved.current) { saved.current = latest.current; onSave(latest.current) } }
  const deb = useDebounced(() => flush(), 700)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => () => flush(), [])
  return <textarea rows={rows} value={v} placeholder={placeholder} onBlur={flush} onChange={e => { setV(e.target.value); latest.current = e.target.value; deb(e.target.value) }} />
}
export function fmtDate(d: string, lang: Lang, opts: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long' }) {
  return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-DZ-u-nu-latn' : 'fr-FR', { ...opts, timeZone: 'UTC' }).format(new Date(d + 'T00:00:00Z'))
}
export function fmtMoney(n: number, cur = 'DZD', lang: Lang = 'ar') {
  try { return new Intl.NumberFormat(lang === 'ar' ? 'ar-DZ-u-nu-latn' : 'fr-FR', { style: 'currency', currency: cur, maximumFractionDigits: 2 }).format(n) } catch { return `${n} ${cur}` }
}
