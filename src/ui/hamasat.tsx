import { JournalScreen } from './journal'
import { useState } from 'react'
import { FEELINGS, LIBRARY_DISCLAIMER, PSY_LIBRARY, REFLECTION_QUESTIONS_AR, whisperOfDay } from '../content/library'
import { AutoText, Btn, Card, Chips, Empty, Field, Modal, fmtDate, keyId, useApp, useRows } from './core'
import { addDays } from '../lib/dates'
import { eveningWhisper, morningWhisper, type WhisperData } from '../lib/whispers'
import { Attachments } from './attachments'

export function MoodQuick({ date }: { date: string }) {
  const { t, store, go, profile } = useApp()
  const id = keyId('mood', date)
  const mood = useRows('moods', r => r.id === id)[0]
  const feelings: string[] = mood?.feelings || []
  const custom: string[] = profile.custom_feelings || []
  const save = (patch: Record<string, any>) => store.save('moods', { log_date: date, feelings, ...(mood || {}), ...patch, id })
  return <Card title={t('feeling_energy')} icon="🌸" action={<Btn kind="ghost" onClick={() => go({ domain: 'hamasat', sub: 'mood' })}>›</Btn>}>
    <div className="feel-grid">{[...FEELINGS.map(f => f.k), ...custom].map(k => {
      const f = FEELINGS.find(x => x.k === k)
      return <button key={k} className={`feel ${feelings.includes(k) ? 'on' : ''}`} onClick={() => save({ feelings: feelings.includes(k) ? feelings.filter(x => x !== k) : [...feelings, k] })}>
        <span>{f?.e || '💬'}</span><small>{f ? t('f_' + k) : k}</small></button>
    })}</div>
    <div className="row"><span>{t('energy')}</span>{[1, 2, 3, 4, 5].map(n => <button key={n} className={`energy ${mood?.energy === n ? 'on' : ''}`} onClick={() => save({ energy: n })}>{'⚡'.repeat(1)}{n}</button>)}</div>
  </Card>
}

export function GratitudeQuick({ date }: { date: string }) {
  const { t, store } = useApp()
  const id = keyId('gratitude', date)
  const g = useRows('journal_entries', r => r.id === id)[0]
  return <Card title={t('gratitude_today')} icon="🤍">
    <AutoText rows={2} value={g?.body || ''} placeholder={t('gratitude_placeholder')} onSave={v => store.save('journal_entries', { id, kind: 'gratitude', body: v, entry_at: date + 'T12:00:00Z', day: date })} />
  </Card>
}

export function whisperData(store: any, profile: any, t: (k: string) => string): WhisperData {
  return {
    items: store.all('items'), events: store.all('item_events'), moods: store.all('moods'),
    gratitude: store.all('journal_entries').filter((j: any) => j.kind === 'gratitude'), notes: store.all('period_notes'),
    progress: store.all('quran_progress'), prayers: store.all('prayer_logs'), hijriOffset: Number(profile.hijri_offset || 0),
    fastName: (k: string) => t('fr_' + k),
  }
}

export function WhisperCard({ date }: { date: string }) {
  const { t, lang, store, profile, setProfile, today } = useApp()
  useRows('moods'); useRows('item_events'); useRows('journal_entries')        // re-compose when these change
  const fallback = whisperOfDay(date, lang).text
  const w = morningWhisper(whisperData(store, profile, t), date, lang, fallback)
  const evening = date === today && new Date().getHours() >= 18 ? eveningWhisper(whisperData(store, profile, t), date, lang) : null
  const favs: string[] = profile.fav_whispers || []
  const fav = favs.includes(w.text)
  const id = keyId('whisper', date)
  const mine = useRows('journal_entries', r => r.id === id)[0]
  return <Card title={t('whisper_today')} icon="🕊️" className="whisper">
    <p className="whisper-text">«{w.text}»</p>
    {w.reason !== 'r_default' && <p className="muted small center">💡 {t(w.reason.split(':')[0])}</p>}
    {evening && <p className="evening-whisper">🤍 {evening.text}</p>}
    <div className="row"><Btn kind="ghost" onClick={() => setProfile({ fav_whispers: fav ? favs.filter(x => x !== w.text) : [...favs, w.text] })}>{fav ? '💜' : '🤍'} {t('favorite')}</Btn></div>
    <AutoText rows={2} value={mine?.body || ''} placeholder={t('my_whisper_placeholder')} onSave={v => store.save('journal_entries', { id, kind: 'whisper', body: v, entry_at: date + 'T12:00:00Z', day: date })} />
  </Card>
}

const TABS = ['mood', 'journal', 'gratitude', 'reflect', 'whispers', 'library', 'needs'] as const
export function HamasatScreen() {
  const { t, nav, go } = useApp()
  const tab = (nav.sub || 'journal') as typeof TABS[number]
  return <div>
    <Chips options={TABS} value={tab} onChange={v => go({ sub: v }, true)} render={o => t('h_' + o)} />
    {tab === 'mood' && <MoodHistory />}
    {tab === 'journal' && <JournalScreen />}
    {tab === 'gratitude' && <Journal kind="gratitude" />}
    {tab === 'reflect' && <Reflect />}
    {tab === 'whispers' && <Whispers />}
    {tab === 'library' && <Library />}
    {tab === 'needs' && <Needs />}
  </div>
}

function MoodHistory() {
  const { t, lang, nav, profile, setProfile } = useApp()
  const moods = useRows('moods').sort((a, b) => b.log_date.localeCompare(a.log_date))
  const [custom, setCustom] = useState('')
  return <div className="grid2">
    <MoodQuick date={nav.date} />
    <Card title={t('add_custom_feeling')} icon="＋">
      <div className="row"><input value={custom} onChange={e => setCustom(e.target.value)} /><Btn onClick={() => { if (custom.trim()) setProfile({ custom_feelings: [...(profile.custom_feelings || []), custom.trim()] }); setCustom('') }}>{t('add')}</Btn></div>
    </Card>
    <Card title={t('mood_history')} icon="📅">
      {moods.length ? <ul className="simple">{moods.slice(0, 60).map(m => <li key={m.id}><b>{fmtDate(m.log_date, lang, { day: 'numeric', month: 'short' })}</b> {(m.feelings || []).map((k: string) => FEELINGS.find(f => f.k === k)?.e || '💬').join(' ')} {m.energy ? `⚡${m.energy}` : ''}</li>)}</ul> : <Empty>{t('nothing_yet')}</Empty>}
    </Card>
  </div>
}

function Journal({ kind }: { kind: 'journal' | 'gratitude' }) {
  const { t, lang, nav } = useApp()
  const entries = useRows('journal_entries', r => r.kind === kind, [kind]).sort((a, b) => (b.entry_at || '').localeCompare(a.entry_at || ''))
  const [open, setOpen] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const list = entries.filter(e => !q || (e.body || '').includes(q) || (e.tags || []).some((x: string) => x.includes(q)))
  return <div>
    <div className="row"><Btn kind="primary" onClick={() => setOpen('new')}>＋ {t(kind === 'journal' ? 'new_entry' : 'new_gratitude')}</Btn><input placeholder={t('search')} value={q} onChange={e => setQ(e.target.value)} /></div>
    {list.length ? <div className="entries">{list.map(e => <Card key={e.id} onClick={() => setOpen(e.id)} title={fmtDate((e.entry_at || '').slice(0, 10) || nav.date, lang, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}>
      <p className="clip">{e.body}</p>{(e.tags || []).length > 0 && <div>{e.tags.map((x: string) => <small key={x} className="tag">#{x}</small>)}</div>}
    </Card>)}</div> : <Empty>{t('journal_empty')}</Empty>}
    {open && <EntryEditor id={open === 'new' ? null : open} kind={kind} onClose={() => setOpen(null)} />}
  </div>
}
function EntryEditor({ id, kind, onClose }: { id: string | null; kind: string; onClose: () => void }) {
  const { t, store, nav } = useApp()
  const [eid] = useState(id || crypto.randomUUID())
  const e = useRows('journal_entries', r => r.id === eid, [eid])[0]
  const [q] = useState(REFLECTION_QUESTIONS_AR[Math.floor(Math.random() * REFLECTION_QUESTIONS_AR.length)])
  const base = { id: eid, kind, entry_at: e?.entry_at || new Date().toISOString(), tags: e?.tags || [] }
  const save = (patch: Record<string, any>) => store.save('journal_entries', { ...base, ...(e || {}), ...patch })
  const [tag, setTag] = useState('')
  return <Modal title={t(kind === 'journal' ? 'entry' : 'gratitude')} onClose={onClose} wide>
    <div className="form">
      <Field label={t('date_time')}><input type="datetime-local" value={(e?.entry_at || base.entry_at).slice(0, 16)} onChange={ev => save({ entry_at: new Date(ev.target.value).toISOString() })} /></Field>
      <p className="muted small">💭 {q}</p>
      <AutoText rows={10} value={e?.body || ''} placeholder={t('write_freely')} onSave={v => save({ body: v, day: nav.date })} />
      <div className="row wrap">{(e?.tags || []).map((x: string) => <small key={x} className="tag" onClick={() => save({ tags: e.tags.filter((y: string) => y !== x) })}>#{x} ✕</small>)}
        <input placeholder={t('add_tag')} value={tag} onChange={ev => setTag(ev.target.value)} onKeyDown={ev => { if (ev.key === 'Enter' && tag.trim()) { save({ tags: [...(e?.tags || []), tag.trim()] }); setTag('') } }} /></div>
      <Field label={t('weather_optional')}><input value={e?.weather || ''} onChange={ev => save({ weather: ev.target.value })} placeholder="☀️ 18°" /></Field>
      <Attachments ownerTable="journal_entries" ownerId={eid} />
      <div className="row end">
        {e && <Btn kind="danger" onClick={() => { if (confirm(t('confirm_delete'))) { store.remove('journal_entries', eid); onClose() } }}>{t('delete')}</Btn>}
        <Btn kind="primary" onClick={onClose}>{t('done')}</Btn>
      </div>
      <p className="muted small">🔒 {t('private_default')}</p>
    </div>
  </Modal>
}
function Reflect() {
  const { store, nav } = useApp()
  useRows('journal_entries', r => r.kind === 'reflection')
  return <div className="grid2">{REFLECTION_QUESTIONS_AR.map((q, i) => {
    const id = keyId('reflect', nav.date, String(i))
    const e = store.get('journal_entries', id)
    return <Card key={i} title={q} icon="💭"><AutoText rows={3} value={e?.body || ''} onSave={v => store.save('journal_entries', { id, kind: 'reflection', body: v, question: q, entry_at: nav.date + 'T12:00:00Z' })} /></Card>
  })}</div>
}
/** One whisper a day — today's, the ones you received these last days, your favourites and your own words. No library. */
function Whispers() {
  const { t, lang, profile, nav, store } = useApp()
  const favs: string[] = profile.fav_whispers || []
  const mine = useRows('journal_entries', r => r.kind === 'whisper' && r.body).sort((a, b) => String(b.day).localeCompare(String(a.day)))
  const past = Array.from({ length: 6 }, (_, i) => addDays(nav.date, -(i + 1))).map(d => ({ d, w: morningWhisper(whisperData(store, profile, t), d, lang, whisperOfDay(d, lang).text) }))
  return <div className="grid2">
    <WhisperCard date={nav.date} />
    <Card title={t('whispers_received')} icon="🕰️"><ul className="simple">{past.map(p => <li key={p.d}><small className="muted">{fmtDate(p.d, lang, { weekday: 'long', day: 'numeric', month: 'short' })}</small><br />«{p.w.text}»</li>)}</ul></Card>
    <Card title={t('favorites')} icon="💜">{favs.length ? <ul className="simple">{favs.map(f => <li key={f}>«{f}»</li>)}</ul> : <Empty>{t('no_favorites')}</Empty>}</Card>
    <Card title={t('my_whispers')} icon="🕊️">{mine.length ? <ul className="simple">{mine.map(m => <li key={m.id}><small className="muted">{m.day ? fmtDate(m.day, lang, { day: 'numeric', month: 'short' }) : ''}</small> {m.body}</li>)}</ul> : <Empty>—</Empty>}</Card>
  </div>
}
function Library() {
  const { lang } = useApp()
  return <div><p className="info-box">{LIBRARY_DISCLAIMER[lang]}</p>
    <div className="grid2">{PSY_LIBRARY.map(c => <Card key={c.id} title={c[lang].t} icon={c.icon}><p>{c[lang].b}</p></Card>)}</div></div>
}
function Needs() {
  const { t, store } = useApp()
  useRows('journal_entries', r => r.kind === 'needs')
  const id = keyId('needs')
  const e = store.get('journal_entries', id)
  return <div className="grid2">
    <Card title={t('my_needs')} icon="🫶"><AutoText rows={6} value={e?.body || ''} placeholder={t('needs_placeholder')} onSave={v => store.save('journal_entries', { id, kind: 'needs', body: v, entry_at: new Date().toISOString() })} /></Card>
    <Card title={t('return_to_me')} icon="🧭"><p>{t('return_to_me_text')}</p></Card>
  </div>
}
