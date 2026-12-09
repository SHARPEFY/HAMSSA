// «حياتي»: one door to every part of life, ordered as a way of living (my Lord → myself → my family → what I give),
// with today's connections between the parts at the top.
import { useMemo } from 'react'
import { DOMAINS, whisperOfDay } from '../content/library'
import { addDays, diffDays, weekday } from '../lib/dates'
import { WORLDS, lifeLinks, worldOf, type LinkInput, type WorldPart } from '../lib/links'
import { groupOf, isChild, lastContactOf, lowStock, tracksContact, upcomingDates, warmth, withMeOn } from '../lib/life'
import { cycleStats, predict } from '../lib/repro'
import type { Row } from '../lib/tables'
import { billDues } from './budget'
import { Btn, Card, useApp, useRows } from './core'
import { occurrencesOn } from '../lib/agenda'
import { ItemForm } from './items'
import { useState } from 'react'
import { useExcused } from './worship'

function useLinkInput(): LinkInput & { prayersDone: number; activeProjects: number; tracks: number; people: number; kids: number; groups: Record<string, Row[]>; dreams: number; moodToday: number | null } {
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
      groups: { parents: people.filter(p => groupOf(p) === 'parents'), relatives: people.filter(p => groupOf(p) === 'relatives'), friends: people.filter(p => groupOf(p) === 'friends') },
      dreams: 0, moodToday: null as number | null,
    }
  }, [items, people, cycle, pantry, shopping, bills, txs, prayers, today, excused, profile.repro_mode, profile.repro?.cycle_len, profile.hijri_offset])
}

function usePulse() {
  const { t } = useApp()
  const x = useLinkInput()
  const paths = useRows('paths', p => !['done', 'dropped'].includes(p.stage) && !['achieved', 'closed'].includes(p.status))
  const projs = useRows('items', r => r.kind === 'note' && r.rec === 'project' && (r.status || 'active') === 'active')
  const pausesOn = useRows('items', r => r.kind === 'note' && r.rec === 'pause' && !r.ended_at)
  const achieved = useRows('paths', r => r.stage === 'done').length + useRows('items', r => (r.rec === 'achievement' || !!r.challenge_resolved || (r.rec === 'project' && r.status === 'done')) && !r.deleted_at).length
  const overdueIn = (g: string) => x.groups[g].filter(p => x.overdueContacts.includes(p.name)).length
  const pulse = (part: WorldPart): string => {
    switch (part.k) {
      case 'worship': return x.excused ? t('pl_excused') : t('pl_prayers', { n: x.prayersDone })
      case 'health': return x.appointments.length ? '🩺 ' + x.appointments[0].title : x.periodInDays !== null && x.periodInDays >= 0 && x.periodInDays <= 5 ? t('pl_period', { n: x.periodInDays }) : ''
      case 'dreams': return paths.length ? t('pl_dreams', { n: paths.length }) : ''
      case 'kids': return x.kids ? (x.kidsWithMe.length ? t('pl_kids_with_me', { k: x.kidsWithMe.join('، ') }) : t('pl_kids_away')) : t('pl_kids_add')
      case 'parents': case 'relatives': case 'friends': { const o = overdueIn(part.k); return o ? t('pl_waiting', { n: o }) : x.groups[part.k].length ? t('pl_people', { n: x.groups[part.k].length }) : '' }
      case 'house': return x.lowStock ? t('pl_low', { n: x.lowStock }) : ''
      case 'projects': return x.activeProjects ? t('pl_projects', { n: x.activeProjects }) : ''
      case 'pt_faith': case 'pt_personal': case 'pt_family': case 'pt_work': case 'pt_learning': { const n = part.k === 'pt_learning' ? x.tracks : projs.filter(p => (p.ptype || 'work') === part.k.slice(3)).length; return n ? t('pl_projects', { n }) : '' }
      case 'learning': return x.learnToday.length ? '📚 ' + x.learnToday[0].title : x.tracks ? t('pl_tracks', { n: x.tracks }) : ''
      case 'pauses': return pausesOn.length ? t('pl_paused', { n: pausesOn.length }) : ''
      case 'achievements': return achieved ? t('pl_achievements', { n: achieved }) : ''
      case 'money': return x.billsSoon.length ? t('pl_bills', { n: x.billsSoon.length }) : ''
      default: return ''
    }
  }
  return { x, pulse }
}

function LinksCard({ world }: { world?: string }) {
  const { t, go, today } = useApp()
  const { x } = usePulse()
  const all = lifeLinks(x)
  const links = (world ? all.filter(l => worldOf(l.from) === world || worldOf(l.to) === world) : all).slice(0, world ? 4 : 6)
  if (world && !links.length) return null
  return <Card title={t('lk_title')} icon="🔗" className="links-card">
    {links.length ? <ul className="links">{links.map(l => <li key={l.id}><button onClick={() => l.go.domain ? go({ domain: l.go.domain, sub: l.go.sub }) : go({ view: 'day', date: today })}>
      <span className="lk-ic">{l.icon}</span><span className="lk-tx">{t(l.key, l.vars as any)}</span>
      <span className="lk-path">{DOMAINS.find(d => d.k === l.from)?.icon || '📅'}→{DOMAINS.find(d => d.k === l.to)?.icon || '📅'}</span></button></li>)}</ul>
      : <p className="muted small">{t('lk_calm')}</p>}
  </Card>
}

const openPart = (go: any, p: WorldPart) => go({ domain: p.domain, sub: p.sub })

export function LifeHub() {
  const { t, go, lang, today } = useApp()
  const { pulse } = usePulse()
  const w = whisperOfDay(today, lang)
  return <div className="life">
    <div className="life-head"><h2>{t('life_title')}</h2><p className="muted small">«{w.text}»</p></div>
    <LinksCard />
    <div className="worlds">{WORLDS.map(wd => <section key={wd.k} className={`world w-${wd.k}`}>
      <button className="world-h" onClick={() => wd.parts.length === 1 ? openPart(go, wd.parts[0]) : go({ domain: wd.k })}>
        <span className="wh-ic">{wd.icon}</span><span><b>{t('wl_' + wd.k)}</b><small className="muted">{t('wl_' + wd.k + '_sub')}</small></span><span className="pr-go">‹</span></button>
      {wd.parts.length > 1 && <div className="world-parts">{wd.parts.map(p => { const pl = pulse(p); return <button key={p.k} className="wpart" onClick={() => openPart(go, p)}>
        <span>{p.icon}</span><b>{t('wp_' + p.k)}</b>{pl && <small>{pl}</small>}</button> })}</div>}
      {wd.parts.length === 1 && pulse(wd.parts[0]) && <p className="muted small wp-line">{pulse(wd.parts[0])}</p>}
    </section>)}</div>
    <div className="life-tools">
      <button onClick={() => go({ view: 'log' })}>📜<small>{t('lt2_log')}</small></button>
      <button onClick={() => go({ view: 'tracker' })}>📊<small>{t('lt2_review')}</small></button>
      <button onClick={() => go({ view: 'agenda' })}>📆<small>{t('lt2_agenda')}</small></button>

    </div>
    <p className="center"><button className="link small" onClick={() => go({ view: 'settings' })}>⚙️ {t('life_customize')}</button></p>
    <p className="muted small center">{t('life_method')}</p>
  </div>
}

/** A world page: its parts with their pulse, the connections that touch it, and what is planned in it today. */
export function WorldScreen({ world }: { world: string }) {
  const { t, go, today, store } = useApp()
  const { pulse } = usePulse()
  const wd = WORLDS.find(w => w.k === world)!
  const [add, setAdd] = useState(false)
  const domains = new Set(wd.parts.map(p => p.domain))
  const items = useRows('items'); const events = useRows('item_events')
  const occ = occurrencesOn(today, items, events, today).filter(o => domains.has(o.item?.domain) && o.item.kind !== 'note')
  return <div className="life">
    <div className="life-head"><h2>{wd.icon} {t('wl_' + wd.k)}</h2><p className="muted small">{t('wl_' + wd.k + '_sub')}</p></div>
    <div className="life-tiles">{wd.parts.map(p => { const pl = pulse(p); return <button key={p.k} className="life-tile" onClick={() => openPart(go, p)}>
      <span className="lt-ic">{p.icon}</span><b>{t('wp_' + p.k)}</b>{pl && <small>{pl}</small>}</button> })}</div>
    <LinksCard world={world} />
    <Card title={t('wl_today')} icon="☀️" action={<Btn kind="ghost" onClick={() => setAdd(true)}>＋</Btn>}>
      {occ.length ? <ul className="simple">{occ.map((o: any) => <li key={o.item.id} className={o.status === 'done' ? 'done' : ''} onClick={() => go({ domain: o.item.domain })}>{o.status === 'done' ? '✓' : '○'} {o.item.icon || ''} {o.item.title}{o.item.start_time ? <small className="muted"> · {o.item.start_time}</small> : null}</li>)}</ul>
        : <p className="muted small">{t('wl_today_empty')}</p>}
    </Card>
    {add && <ItemForm initial={{ current_date_: today, domain: wd.parts[0].domain }} onClose={() => setAdd(false)} />}
    <span hidden>{store.state}</span>
  </div>
}
