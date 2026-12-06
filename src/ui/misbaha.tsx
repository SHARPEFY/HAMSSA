import { useEffect, useMemo, useRef, useState } from 'react'
import { ADHKAR } from '../content/adhkar'
import { increment, markDone, reopen, type Counter } from '../lib/dhikr'
import { addDays } from '../lib/dates'
import { Btn, Card, Chips, keyId, useApp, useRows } from './core'

// Electronic misbaha: one big tap target, rounds, optional vibration/sound, keeps the screen awake,
// and writes to the SAME daily counters as the adhkar cards (one source of truth).
type Source = { key: string; text: string; target: number | null }
const SEQUENCES: Record<string, string[]> = {
  after_prayer: ['p_subhan', 'p_hamd', 'p_takbir', 'p_tamam'],
  before_sleep: ['s_subhan', 's_hamd', 's_takbir'],
}
const ROUND_SIZES = [33, 100, 0] as const   // 0 = no rounds

function useWakeLock(on: boolean) {
  useEffect(() => {
    if (!on || !('wakeLock' in navigator)) return
    let lock: any = null, live = true
    const req = async () => { try { lock = await (navigator as any).wakeLock.request('screen') } catch { /* not allowed */ } }
    req()
    const vis = () => { if (live && document.visibilityState === 'visible') req() }
    document.addEventListener('visibilitychange', vis)
    return () => { live = false; document.removeEventListener('visibilitychange', vis); try { lock?.release() } catch { /* ignore */ } }
  }, [on])
}
let audio: AudioContext | null = null
function click(strong = false) {
  try {
    audio ??= new (window.AudioContext || (window as any).webkitAudioContext)()
    const o = audio.createOscillator(), g = audio.createGain()
    o.frequency.value = strong ? 660 : 1200; g.gain.value = strong ? 0.08 : 0.03
    o.connect(g); g.connect(audio.destination); o.start(); o.stop(audio.currentTime + (strong ? 0.18 : 0.03))
  } catch { /* ignore */ }
}
function buzz(ms: number | number[]) { try { (navigator as any).vibrate?.(ms) } catch { /* iOS: no vibration API */ } }

export function Misbaha() {
  const { t, store, nav, profile, setProfile } = useApp()
  const date = nav.date
  const personal = useRows('dhikr_items')
  const sources: Source[] = useMemo(() => [
    { key: 'misbaha:free', text: t('misbaha_free'), target: null },
    ...ADHKAR.filter(d => d.text && (d.cat === 'tasbih' || d.cat === 'after_prayer' || d.cat === 'sleep' || d.cat === 'special' || d.target && d.target >= 3))
      .map(d => ({ key: 'builtin:' + d.id, text: d.text!, target: d.target ?? null })),
    ...personal.map(p => ({ key: 'custom:' + p.id, text: p.text_ar, target: p.target ?? null })),
  ], [personal, t])
  const [selKey, setSelKey] = useState<string>(profile.misbaha_last || 'misbaha:free')
  const [seq, setSeq] = useState<string | null>(null)
  const [seqIdx, setSeqIdx] = useState(0)
  const round: number = profile.misbaha_round ?? 33
  const sound = profile.misbaha_sound === true, vib = profile.misbaha_vibrate !== false
  const [focus, setFocus] = useState(false)
  useWakeLock(focus || profile.misbaha_awake === true)

  const current: Source = seq ? sources.find(s => s.key === 'builtin:' + SEQUENCES[seq][seqIdx]) || sources[0] : sources.find(s => s.key === selKey) || sources[0]
  const id = keyId('dhikr', current.key, date)
  const row = useRows('dhikr_counts', r => r.id === id, [id])[0]
  const c: Counter = { count: row?.count || 0, target: row?.target ?? current.target, closed: !!row?.closed }
  const save = (n: Counter) => store.save('dhikr_counts', { id, dhikr_key: current.key, log_date: date, count: n.count, target: n.target, closed: n.closed })
  const last = useRef(0)

  const tap = () => {
    const now = Date.now(); if (now - last.current < 90) return; last.current = now     // ignore accidental double-fires
    if (c.closed) return
    const n = increment(c)
    save(n)
    const roundDone = !n.target && round > 0 && n.count % round === 0
    if (n.closed || roundDone) { if (vib) buzz([60, 40, 60]); if (sound) click(true) } else { if (vib) buzz(12); if (sound) click() }
    if (n.closed && seq) setTimeout(() => setSeqIdx(i => Math.min(i + 1, SEQUENCES[seq].length - 1)), 500)
  }
  // today total across every counter (one source)
  const today = useRows('dhikr_counts', r => r.log_date === date, [date])
  const total = today.reduce((s, r) => s + (r.count || 0), 0)
  const week = useRows('dhikr_counts', r => r.log_date >= addDays(date, -6) && r.log_date <= date, [date])
  const pct = c.target ? c.count / c.target : round > 0 ? (c.count % round) / round : 0
  const rounds = !c.target && round > 0 ? Math.floor(c.count / round) : 0

  return <div className={`misbaha ${focus ? 'focus' : ''}`}>
    {!focus && <Card title={t('misbaha_choose')} icon="📿">
      <select value={seq ? 'seq:' + seq : selKey} onChange={e => {
        const v = e.target.value
        if (v.startsWith('seq:')) { setSeq(v.slice(4)); setSeqIdx(0) } else { setSeq(null); setSelKey(v); setProfile({ misbaha_last: v }) }
      }}>
        <optgroup label={t('misbaha_sequences')}>{Object.keys(SEQUENCES).map(k => <option key={k} value={'seq:' + k}>{t('seq_' + k)}</option>)}</optgroup>
        <optgroup label={t('misbaha_items')}>{sources.map(s => <option key={s.key} value={s.key}>{s.text.slice(0, 60)}{s.target ? ` (${s.target})` : ''}</option>)}</optgroup>
      </select>
      {!current.target && <div className="row wrap mt"><span className="small">{t('misbaha_round')}</span>
        <Chips options={ROUND_SIZES.map(String) as any} value={String(round) as any} onChange={(v: string) => setProfile({ misbaha_round: Number(v) })} render={(o: string) => o === '0' ? t('no_rounds') : o} /></div>}
    </Card>}

    <div className="misbaha-stage">
      {seq && <p className="small muted center">{t('seq_' + seq)} · {seqIdx + 1}/{SEQUENCES[seq].length}</p>}
      <p className="misbaha-text">{current.text}</p>
      <button className={`misbaha-btn ${c.closed ? 'closed' : ''}`} onClick={tap} aria-label={t('increment')}
        style={{ background: `conic-gradient(var(--sage) ${pct * 360}deg, var(--mauve-soft) 0deg)` }}>
        <span className="misbaha-inner"><b>{c.count}</b><small>{c.target ? `/ ${c.target}` : rounds ? `${t('rounds')}: ${rounds}` : ''}</small></span>
      </button>
      <div className="row center wrap">
        {!c.closed ? <Btn onClick={() => save(markDone(c))}>{t('done')}</Btn> : <Btn kind="ghost" onClick={() => save(reopen(c))}>{t('reopen_correct')}</Btn>}
        <Btn kind="ghost" onClick={() => setFocus(f => !f)}>{focus ? t('exit_focus') : '⛶ ' + t('focus_mode')}</Btn>
      </div>
    </div>

    {!focus && <div className="grid2">
      <Card title={t('misbaha_settings')} icon="⚙️">
        <label className="check"><input type="checkbox" checked={vib} onChange={e => setProfile({ misbaha_vibrate: e.target.checked })} />{t('misbaha_vibrate')}</label>
        <label className="check"><input type="checkbox" checked={sound} onChange={e => setProfile({ misbaha_sound: e.target.checked })} />{t('misbaha_sound')}</label>
        <label className="check"><input type="checkbox" checked={profile.misbaha_awake === true} onChange={e => setProfile({ misbaha_awake: e.target.checked })} />{t('misbaha_awake')}</label>
        <p className="muted small">{t('misbaha_note')}</p>
      </Card>
      <Card title={t('misbaha_today')} icon="📈">
        <p><b>{total}</b> {t('misbaha_total_today')}</p>
        <div className="bars small-bars">{Array.from({ length: 7 }, (_, i) => addDays(date, i - 6)).map(d => { const n = week.filter(r => r.log_date === d).reduce((s, r) => s + (r.count || 0), 0); const max = Math.max(1, ...Array.from({ length: 7 }, (_, j) => week.filter(r => r.log_date === addDays(date, j - 6)).reduce((s, r) => s + (r.count || 0), 0))); return <div key={d} className="bar-col" title={`${d}: ${n}`}><i className="b-done" style={{ height: `${(n / max) * 100}%` }} /><small>{Number(d.slice(8))}</small></div> })}</div>
      </Card>
    </div>}
  </div>
}
