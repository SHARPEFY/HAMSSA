// First-run welcome (4 short steps) + what is shown: domains and the Day page cards (choice + order).
import { useState } from 'react'
import { DOMAINS } from '../content/library'
import { Btn, Card, Chips, Modal, useApp } from './core'
import { LocationCard } from './location'
import { PushToggle } from './settings'

export const DEFAULT_DOMAINS = DOMAINS.map(d => d.k as string)
export function enabledDomains(profile: Record<string, any>): string[] {
  const list = profile.domains_enabled as string[] | undefined
  return Array.isArray(list) && list.length ? list : DEFAULT_DOMAINS
}

/** Day page cards and the domain each depends on (a card is hidden by default if its domain is off). */
export const DAY_CARDS: { k: string; icon: string; domain?: string }[] = [
  { k: 'priorities', icon: '⭐' }, { k: 'timeline', icon: '🕰️' }, { k: 'tasks', icon: '✅' },
  { k: 'prayers', icon: '🕌', domain: 'worship' }, { k: 'fasting', icon: '🌙', domain: 'worship' }, { k: 'quran', icon: '📗', domain: 'worship' },
  { k: 'whisper', icon: '🕊️', domain: 'hamasat' }, { k: 'memories', icon: '🕰️', domain: 'hamasat' }, { k: 'mood', icon: '💭', domain: 'hamasat' }, { k: 'gratitude', icon: '🤍', domain: 'hamasat' },
  { k: 'meals', icon: '🍲', domain: 'home' }, { k: 'health', icon: '🌿', domain: 'health' },
]
export function dayCardOrder(profile: Record<string, any>): string[] {
  const saved = profile.day_cards as string[] | undefined
  if (Array.isArray(saved)) return saved.filter(k => DAY_CARDS.some(c => c.k === k))
  const doms = enabledDomains(profile)
  return DAY_CARDS.filter(c => !c.domain || doms.includes(c.domain)).map(c => c.k)
}

export function DayLayoutEditor({ onClose }: { onClose: () => void }) {
  const { t, profile, setProfile } = useApp()
  const [order, setOrder] = useState<string[]>(() => dayCardOrder(profile))
  const hidden = DAY_CARDS.filter(c => !order.includes(c.k))
  const move = (i: number, dir: -1 | 1) => { const n = [...order]; const j = i + dir; if (j < 0 || j >= n.length) return; [n[i], n[j]] = [n[j], n[i]]; setOrder(n) }
  const icon = (k: string) => DAY_CARDS.find(c => c.k === k)?.icon
  return <Modal title={'✏️ ' + t('day_layout')} onClose={onClose}>
    <p className="muted small">{t('day_layout_hint')}</p>
    <ul className="layout-list">{order.map((k, i) => <li key={k}>
      <span>{icon(k)} {t('dc_' + k)}</span>
      <span className="row">
        <button className="icon-btn" disabled={i === 0} onClick={() => move(i, -1)} aria-label={t('move_up')}>▲</button>
        <button className="icon-btn" disabled={i === order.length - 1} onClick={() => move(i, 1)} aria-label={t('move_down')}>▼</button>
        <button className="icon-btn" onClick={() => setOrder(order.filter(x => x !== k))} aria-label={t('hide')}>👁️‍🗨️</button>
      </span>
    </li>)}</ul>
    {hidden.length > 0 && <><h4>{t('hidden_cards')}</h4><div className="chips">{hidden.map(c => <button key={c.k} className="chip" onClick={() => setOrder([...order, c.k])}>＋ {c.icon} {t('dc_' + c.k)}</button>)}</div></>}
    <div className="row end">
      <Btn kind="ghost" onClick={() => { setProfile({ day_cards: null }); onClose() }}>{t('reset_default')}</Btn>
      <Btn kind="primary" onClick={() => { setProfile({ day_cards: order }); onClose() }}>{t('save')}</Btn>
    </div>
  </Modal>
}

export function DomainsPicker() {
  const { t, profile, setProfile } = useApp()
  const sel = enabledDomains(profile)
  return <div className="domains pick">{DOMAINS.map(d => {
    const on = sel.includes(d.k)
    return <button key={d.k} className={`domain d-${d.k} ${on ? 'on' : 'off'}`} onClick={() => {
      const next = on ? sel.filter(x => x !== d.k) : [...sel, d.k]
      if (next.length) setProfile({ domains_enabled: DOMAINS.map(x => x.k as string).filter(k => next.includes(k)), day_cards: null })
    }}><span className="d-ic">{d.icon}</span><span>{t('d_' + d.k)}</span>{on && <b className="tick">✓</b>}</button>
  })}</div>
}

/** True for a brand-new account (nothing recorded yet) that has not finished the welcome. */
export function needsOnboarding(profile: Record<string, any>, store: any) {
  if (profile.onboarded) return false
  if (store.state === 'idle') return false   // wait for the first pull so an existing user on a new device isn't asked again
  const hasData = ['items', 'moods', 'prayer_logs', 'journal_entries', 'quran_plans', 'dhikr_counts'].some(tb => store.all(tb).length > 0)
  return !hasData
}

export function Onboarding({ onDone }: { onDone: () => void }) {
  const { t, lang, setProfile, profile } = useApp()
  const [step, setStep] = useState(0)
  const steps = 4
  const finish = () => { setProfile({ onboarded: true }); onDone() }
  return <div className="onboard">
    <div className="ob-dots">{Array.from({ length: steps }).map((_, i) => <i key={i} className={i <= step ? 'on' : ''} />)}</div>
    {step === 0 && <Card className="ob-card">
      <p className="ob-logo">🕊️</p>
      <h2 className="center">{t('ob_welcome')}</h2>
      <p className="center muted">{t('ob_welcome_text')}</p>
      <Chips options={['ar', 'fr'] as const} value={lang} onChange={v => setProfile({ language: v })} render={o => o === 'ar' ? 'العربية' : 'Français'} />
      <p className="small muted center">🔒 {t('ob_privacy')}</p>
    </Card>}
    {step === 1 && <div><h3 className="center">📍 {t('ob_where')}</h3><p className="center muted small">{t('ob_where_text')}</p><LocationCard /></div>}
    {step === 2 && <div><h3 className="center">🌸 {t('ob_interests')}</h3><p className="center muted small">{t('ob_interests_text')}</p><DomainsPicker /></div>}
    {step === 3 && <Card className="ob-card">
      <h3 className="center">🔔 {t('ob_notifs')}</h3>
      <p className="center muted">{t('ob_notifs_text')}</p>
      <PushToggle />
      <p className="small muted center">{t('ob_notifs_later')}</p>
    </Card>}
    <div className="row between ob-nav">
      {step > 0 ? <Btn kind="ghost" onClick={() => setStep(step - 1)}>{t('back')}</Btn> : <Btn kind="ghost" onClick={finish}>{t('ob_skip')}</Btn>}
      {step < steps - 1 ? <Btn kind="primary" onClick={() => setStep(step + 1)}>{step === 1 && !profile.prayer_location ? t('ob_later') : t('next')} ›</Btn> : <Btn kind="primary" onClick={finish}>{t('ob_start')} 🌸</Btn>}
    </div>
  </div>
}
