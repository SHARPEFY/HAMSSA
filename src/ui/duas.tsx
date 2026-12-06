// 🤲 Dua journal: the user's own duas, reminders at moments of answer, and a record of answered duas.
// Stored in dhikr_items (category 'dua'): text and every extra field are end-to-end encrypted.
import { useState } from 'react'
import { addDays, diffDays } from '../lib/dates'
import { duaMoment } from '../lib/push'
import type { Row } from '../lib/tables'
import { Btn, Card, Chips, Confirm, Empty, Modal, fmtDate, useApp, useRows } from './core'
import { DhikrCard } from './worship'

export function nextDuaMoment(today: string, hijriOffset: number) {
  for (let i = 0; i < 14; i++) { const d = addDays(today, i); const m = duaMoment(d, hijriOffset); if (m) return { date: d, moment: m } }
  return null
}

export function DuaJournal() {
  const { t, lang, store, today, profile, nav } = useApp()
  const all = useRows('dhikr_items', r => r.category === 'dua')
  const open = all.filter(d => !d.answered_at)
  const answered = all.filter(d => d.answered_at).sort((a, b) => String(b.answered_at).localeCompare(String(a.answered_at)))
  const [view, setView] = useState<'open' | 'answered'>('open')
  const [marking, setMarking] = useState<Row | null>(null)
  const [del, setDel] = useState<Row | null>(null)
  const [txt, setTxt] = useState('')
  const next = nextDuaMoment(today, Number(profile.hijri_offset || 0))
  const add = () => { if (!txt.trim()) return; store.save('dhikr_items', { category: 'dua', text_ar: txt.trim(), target: null, added_on: today, remind: true }); setTxt('') }
  return <div>
    <p className="info-box">🤲 {t('dua_journal_intro')}{next && <><br /><b>{t('next_dua_moment')}:</b> {t('dua_time_' + next.moment)} — {next.date === today ? t('today') : fmtDate(next.date, lang, { weekday: 'long', day: 'numeric', month: 'short' })}</>}</p>
    <Chips options={['open', 'answered'] as const} value={view} onChange={setView} render={o => `${t('duas_' + o)} (${o === 'open' ? open.length : answered.length})`} />
    {view === 'open' && <div className="dhikr-list">
      <Card title={t('new_dua')} icon="＋">
        <div className="form">
          <textarea rows={2} value={txt} onChange={e => setTxt(e.target.value)} placeholder={t('dua_placeholder')} />
          <Btn kind="primary" onClick={add}>{t('add')}</Btn>
        </div>
      </Card>
      {open.length ? open.map(d => <Card key={d.id} className="dua-card">
        <p className="dua-text">{d.text_ar}</p>
        {d.added_on && <p className="muted small">{t('dua_since', { n: Math.max(0, diffDays(d.added_on, today)) })}</p>}
        <div className="row wrap">
          <Btn kind="primary" onClick={() => setMarking(d)}>✨ {t('mark_answered')}</Btn>
          <Btn kind="ghost" onClick={() => store.save('dhikr_items', { ...d, remind: d.remind === false })} title={t('dua_remind')}>{d.remind === false ? '🔕' : '🔔'}</Btn>
          <Btn kind="ghost" onClick={() => setDel(d)} aria-label={t('delete')}>🗑️</Btn>
        </div>
        <details><summary className="muted small">📿 {t('dua_counter')}</summary><DhikrCard dkey={'custom:' + d.id} date={nav.date} text={d.text_ar} target={d.target} /></details>
      </Card>) : <Empty>{t('add_personal_dua')}</Empty>}
    </div>}
    {view === 'answered' && (answered.length ? <div className="dhikr-list">{answered.map(d => <Card key={d.id} className="dua-card answered">
      <p className="dua-text">✨ {d.text_ar}</p>
      <p className="muted small">{t('answered_on')} {fmtDate(d.answered_at, lang, { day: 'numeric', month: 'long', year: 'numeric' })}{d.added_on && diffDays(d.added_on, d.answered_at) > 0 ? ' · ' + t('answered_after', { n: Math.max(0, diffDays(d.added_on, d.answered_at)) }) : ''}</p>
      {d.answer_note && <p className="answer-note">«{d.answer_note}»</p>}
      <Btn kind="ghost" onClick={() => store.save('dhikr_items', { ...d, answered_at: null, answer_note: null })}>↩︎ {t('unmark_answered')}</Btn>
    </Card>)}</div> : <Empty>{t('no_answered_yet')}</Empty>)}
    {marking && <AnsweredDialog dua={marking} onClose={() => setMarking(null)} />}
    {del && <Confirm text={t('confirm_delete_dua')} onYes={() => { store.remove('dhikr_items', del.id); setDel(null) }} onNo={() => setDel(null)} />}
  </div>
}

function AnsweredDialog({ dua, onClose }: { dua: Row; onClose: () => void }) {
  const { t, store, today } = useApp()
  const [note, setNote] = useState('')
  const [date, setDate] = useState(today)
  return <Modal title={'✨ ' + t('mark_answered')} onClose={onClose}>
    <p className="dua-text">{dua.text_ar}</p>
    <div className="form">
      <label>{t('answered_on')}<input type="date" value={date} max={today} onChange={e => setDate(e.target.value || today)} /></label>
      <label>{t('answer_note_label')}<textarea rows={3} value={note} onChange={e => setNote(e.target.value)} placeholder={t('answer_note_placeholder')} /></label>
      <p className="muted small">{t('answered_hint')}</p>
      <Btn kind="primary" onClick={() => { store.save('dhikr_items', { ...dua, answered_at: date, answer_note: note.trim() || null }); onClose() }}>{t('save')}</Btn>
    </div>
  </Modal>
}
