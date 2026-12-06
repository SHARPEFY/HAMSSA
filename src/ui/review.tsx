// 🌿 Weekly / monthly review card: an automatic summary from the user's own records + gentle suggestions.
import { useMemo } from 'react'
import { addDays } from '../lib/dates'
import { isEmptyReview, periodReview, reviewInsights, type Review } from '../lib/review'
import { FEELINGS } from '../content/library'
import { Card, Empty, fmtDate, useApp, useRows } from './core'

const pct = (x: number | null) => (x === null ? '—' : Math.round(x * 100) + '%')

export function useReview(days: string[]) {
  const { today } = useApp()
  const items = useRows('items'), events = useRows('item_events'), moods = useRows('moods'), journal = useRows('journal_entries')
  const progress = useRows('quran_progress'), prayers = useRows('prayer_logs'), dhikr = useRows('dhikr_counts'), duas = useRows('dhikr_items', r => r.category === 'dua')
  const key = days[0] + days.length
  return useMemo(() => {
    const d = { items, events, moods, journal, progress, prayers, dhikr, duas }
    const cur = periodReview(days, today, d)
    const n = days.length
    const prevDays = Array.from({ length: n }, (_, i) => addDays(days[0], i - n))
    return { cur, prev: periodReview(prevDays, today, d) }
  }, [key, today, items, events, moods, journal, progress, prayers, dhikr, duas])
}

function Delta({ a, b, unit = '' }: { a: number; b: number; unit?: string }) {
  if (!b && !a) return null
  const d = a - b
  if (!d) return <small className="muted"> =</small>
  return <small className={d > 0 ? 'pos' : 'muted'}> {d > 0 ? '▲' : '▼'}{Math.abs(d)}{unit}</small>
}

export function ReviewSummary({ days, type }: { days: string[]; type: 'week' | 'month' }) {
  const { t, lang, today } = useApp()
  const { cur: r, prev } = useReview(days)
  const started = days[0] <= today
  const title = t(type === 'week' ? 'auto_review_week' : 'auto_review_month')
  if (!started) return null
  if (isEmptyReview(r)) return <Card title={title} icon="🌿"><Empty>{t('review_empty')}</Empty></Card>
  const ins = reviewInsights(r)
  const feel = (k: string) => { const f = FEELINGS.find(x => x.k === k); return f ? `${f.e} ${t('f_' + k)}` : k }
  return <Card title={title} icon="🌿" className="review-card">
    {days[days.length - 1] > today && <p className="muted small">{t('review_partial', { n: r.days })}</p>}
    <div className="review-grid">
      <Stat icon="✅" label={t('tasks_done')} value={String(r.tasks.done)} extra={<Delta a={r.tasks.done} b={prev.tasks.done} />} />
      <Stat icon="🔁" label={t('habits')} value={pct(r.habits.rate)} />
      <Stat icon="🕌" label={t('prayers')} value={r.prayers.possible ? `${r.prayers.done}/${r.prayers.possible}` : '—'} extra={<Delta a={r.prayers.done} b={prev.prayers.done} />} />
      <Stat icon="📗" label={t('ayat_read')} value={String(r.quran.ayat)} extra={<Delta a={r.quran.ayat} b={prev.quran.ayat} />} />
      {r.dhikr > 0 && <Stat icon="📿" label={t('dhikr_total')} value={r.dhikr.toLocaleString(lang === 'ar' ? 'ar' : 'fr')} />}
      {r.fasts > 0 && <Stat icon="🌙" label={t('fast_days')} value={String(r.fasts)} />}
      <Stat icon="🤍" label={t('gratitude_lines')} value={String(r.gratitude.count)} />
      {r.duas.answered.length > 0 && <Stat icon="✨" label={t('duas_answered')} value={String(r.duas.answered.length)} />}
    </div>
    {r.bestDay && <p>⭐ {t('best_day')}: <b>{fmtDate(r.bestDay, lang, { weekday: 'long', day: 'numeric', month: 'short' })}</b></p>}
    {r.habits.best && <p>🌱 {t('steadiest_habit')}: <b>{r.habits.best.icon} {r.habits.best.title}</b> ({r.habits.best.done}/{r.habits.best.planned})</p>}
    {r.moods.logged > 0 && <p>💭 {t('mood_of_period')}: {r.moods.top.map(m => feel(m.k)).join('، ')}{r.moods.energy !== null ? ` · ⚡ ${r.moods.energy}/5` : ''}</p>}
    {r.gratitude.highlights.length > 0 && <div className="review-quotes"><b>🤍 {t('gratitude_highlights')}</b>{r.gratitude.highlights.map((h, i) => <p key={i}>«{h}»</p>)}</div>}
    {r.duas.answered.length > 0 && <div className="review-quotes"><b>✨ {t('duas_answered')}</b>{r.duas.answered.slice(0, 3).map((h, i) => <p key={i}>«{h}»</p>)}</div>}
    {ins.length > 0 && <div className="review-ins"><b>💡 {t('for_next_period_' + type)}</b><ul>{ins.map(i => <li key={i.k}>{t(i.k, i.v)}</li>)}</ul></div>}
    <p className="muted small">{t('review_private_note')}</p>
  </Card>
}

function Stat({ icon, label, value, extra }: { icon: string; label: string; value: string; extra?: React.ReactNode }) {
  return <div className="rv-stat"><span className="rv-ic">{icon}</span><b>{value}{extra}</b><small>{label}</small></div>
}
export type { Review }
