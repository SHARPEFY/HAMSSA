// «حياتي»: one door to every part of life, ordered as a way of living (my Lord → myself → my family → what I give),
// with today's connections between the parts at the top.
import { useMemo } from 'react'
import { DOMAINS, whisperOfDay } from '../content/library'
import { addDays, diffDays, weekday } from '../lib/dates'
import { CIRCLES, lifeLinks, type LinkInput } from '../lib/links'
import { isChild, lastContactOf, lowStock, tracksContact, upcomingDates, warmth, withMeOn } from '../lib/life'
import { cycleStats, predict } from '../lib/repro'
import type { Row } from '../lib/tables'
import { billDues } from './budget'
import { Card, useApp, useRows } from './core'
import { enabledDomains } from './onboarding'
import { useExcused } from './worship'

function useLinkInput(): LinkInput & { prayersDone: number; activeProjects: number; tracks: number; people: number; kids: number } {
  const { today, profile } = useApp()
  const excused = useExcused(today)
  const items = useRows('items')
  const people = useRows('people')
  const cycle = useRows('cycle_days')
  const pantry = useRows('pantry_items'), shopping = useRows('shopping_items')
  const bills = useRows('bills'), txs = useRows('transactions')
  const prayers = useRows('prayer_logs', r => r.log_date === today && r.status === 'done' && r.prayer_key !== 'fast', [today])
  return useMemo(() => {
    const wd = weekday(today)
    const notes = items.filter(i => i.kind === 'note')
    const rec = (k: string) => notes.filter(n => n.rec === k)
    const kids = people.filter(p => isChild(p.relation))
    const stats = cycleStats(cycle, Number(profile.repro?.cycle_len || 0) || undefined)
    const next = (profile.repro_mode || 'cycle') === 'cycle' && stats.count ? predict(stats, 1)[0] : null
    const ydates = rec('ydate').map(r => ({ id: r.id, person_id: r.person_id, title: r.title, cal: r.cal || 'g', month: Number(r.month), day: Number(r.day), year: r.year ? Number(r.year) : undefined }))
    const soon = upcomingDates(ydates as any, today, 7, Number(profile.hijri_offset || 0)) as any[]
    const appts = items.filter(i => i.kind === 'appointment' && !i.deleted_at && i.status !== 'done' && i.current_date_ >= today && i.current_date_ <= addDays(today, 1))
    const paidSet = (b: Row, d: string) => txs.some(t => t.bill_id === b.id && t.for_date === d && !t.deleted_at)
    const tracks = rec('subject').filter(s => s.status !== 'done')
    return {
      today, isFriday: wd === 5, excused,
      periodInDays: next ? diffDays(today, next.start) : null,
      kidsWithMe: kids.filter(k => withMeOn(k, wd)).map(k => k.name), kidsAway: kids.filter(k => !withMeOn(k, wd)).map(k => k.name),
      appointments: appts.map(a => ({ title: a.title, inDays: diffDays(today, a.current_date_), time: a.start_time, bringLeft: Object.values(a.bring || {}).filter(v => !v).length })),
      datesSoon: soon.map(d => ({ title: d.y.title, person: people.find(p => p.id === d.y.person_id)?.name, inDays: d.inDays })),
      overdueContacts: people.filter(p => tracksContact(p) && Number(p.rhythm) > 0 && warmth(lastContactOf(p.id, rec('contact')), Number(p.rhythm), today).overdue > 0).map(p => p.name),
      lowStock: lowStock(pantry, shopping).length,
      homework: items.filter(i => i.domain === 'kids' && i.kind === 'task' && i.status !== 'done' && !i.deleted_at).length,
      workDeadlines: rec('project').filter(p => p.deadline && p.status !== 'done' && p.deadline >= today).map(p => ({ title: p.title, inDays: diffDays(today, p.deadline) })),
      exams: rec('exam').filter(e => e.current_date_ >= today).map(e => ({ title: e.title, inDays: diffDays(today, e.current_date_) })),
      learnToday: tracks.filter(s => s.schedule === 'fixed' && (s.days || []).includes(wd)).map(s => ({ title: s.title, time: s.time })),
      billsSoon: billDues(bills, today, addDays(today, 3)).filter(x => !paidSet(x.bill, x.date)).map(x => ({ title: x.bill.title, inDays: diffDays(today, x.date) })),
      prayersDone: prayers.length, activeProjects: rec('project').filter(p => (p.status || 'active') === 'active').length, tracks: tracks.length,
      people: people.length, kids: kids.length,
    }
  }, [items, people, cycle, pantry, shopping, bills, txs, prayers, today, excused, profile.repro_mode, profile.repro?.cycle_len, profile.hijri_offset])
}

export function LifeHub() {
  const { t, go, lang, today, profile } = useApp()
  const x = useLinkInput()
  const links = lifeLinks(x).slice(0, 6)
  const on = enabledDomains(profile)
  const w = whisperOfDay(today, lang)
  const pulse = (k: string): string => {
    switch (k) {
      case 'worship': return x.excused ? t('pl_excused') : t('pl_prayers', { n: x.prayersDone })
      case 'family': return x.overdueContacts.length ? t('pl_waiting', { n: x.overdueContacts.length }) : x.datesSoon.length ? '🎁 ' + x.datesSoon[0].title : t('pl_people', { n: x.people })
      case 'kids': return x.kids ? (x.kidsWithMe.length ? t('pl_kids_with_me', { k: x.kidsWithMe.join('، ') }) : t('pl_kids_away')) : t('pl_kids_add')
      case 'home': return x.lowStock ? t('pl_low', { n: x.lowStock }) : ''
      case 'health': return x.appointments.length ? '🩺 ' + x.appointments[0].title : x.periodInDays !== null && x.periodInDays >= 0 && x.periodInDays <= 5 ? t('pl_period', { n: x.periodInDays }) : ''
      case 'work': return x.activeProjects ? t('pl_projects', { n: x.activeProjects }) : ''
      case 'learning': return x.learnToday.length ? '📚 ' + x.learnToday[0].title : x.tracks ? t('pl_tracks', { n: x.tracks }) : ''
      case 'budget': return x.billsSoon.length ? t('pl_bills', { n: x.billsSoon.length }) : ''
      default: return ''
    }
  }
  return <div className="life">
    <div className="life-head"><h2>{t('life_title')}</h2><p className="muted small">«{w.text}»</p></div>
    <Card title={t('lk_title')} icon="🔗" className="links-card">
      {links.length ? <ul className="links">{links.map(l => <li key={l.id}><button onClick={() => l.go.domain ? go({ domain: l.go.domain, sub: l.go.sub }) : go({ view: 'day', date: today })}>
        <span className="lk-ic">{l.icon}</span><span className="lk-tx">{t(l.key, l.vars as any)}</span>
        <span className="lk-path">{DOMAINS.find(d => d.k === l.from)?.icon || '📅'}→{DOMAINS.find(d => d.k === l.to)?.icon || '📅'}</span></button></li>)}</ul>
        : <p className="muted small">{t('lk_calm')}</p>}
    </Card>
    {CIRCLES.map(c => { const ds = c.domains.filter(k => on.includes(k)); if (!ds.length) return null
      return <section key={c.k} className={`circle c-${c.k}`}>
        <h3 className="circle-h">{c.icon} {t('cr_' + c.k)} <small className="muted">{t('cr_' + c.k + '_sub')}</small></h3>
        <div className="life-tiles">{ds.map(k => { const d = DOMAINS.find(x => x.k === k)!; const p = pulse(k)
          return <button key={k} className={`life-tile d-${k}`} onClick={() => go({ domain: k, sub: undefined })}>
            <span className="lt-ic">{d.icon}</span><b>{t('d_' + k)}</b>{p && <small>{p}</small>}
          </button> })}</div>
      </section> })}
    <p className="center"><button className="link small" onClick={() => go({ view: 'settings' })}>⚙️ {t('life_customize')}</button></p>
    <p className="muted small center">{t('life_method')}</p>
  </div>
}
