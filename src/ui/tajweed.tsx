// «التجويد»: ordered lessons — explanation, mind map, highlighted Quran examples, Warsh differences and a quiz.
import { useState } from 'react'
import { TAJWEED, type Example, type Lesson, type MapNode } from '../content/tajweed'
import { Btn, Card, useApp } from './core'

export function TajweedTab() {
  const { t, lang, nav, go, profile } = useApp()
  const done: Record<string, number> = profile.tajweed || {}
  const open = nav.id?.startsWith('tj:') ? TAJWEED.find(x => x.id === nav.id!.slice(3)) : null
  if (open) return <LessonPage lesson={open} />
  const n = TAJWEED.filter(x => done[x.id] != null).length
  return <div>
    <Card className="tj-head"><p><b>{t('tj_path')}</b> · {t('tj_done', { n, total: TAJWEED.length })}</p>
      <div className="bar"><i style={{ width: (n / TAJWEED.length) * 100 + '%' }} /></div>
      <p className="muted small">{t('tj_teacher')}</p></Card>
    <ol className="tj-path">{TAJWEED.map((x, i) => <li key={x.id} className={done[x.id] != null ? 'done' : ''} onClick={() => go({ id: 'tj:' + x.id })}>
      <span className="tj-n">{done[x.id] != null ? '✓' : i + 1}</span>
      <span className="tj-t"><b>{x.icon} {x.title[lang]}</b><small className="muted">{x.rules.map(r => r.name[lang]).join(' · ')}</small></span>
      {done[x.id] != null && <small className="tag">{done[x.id]}/{x.quiz.length}</small>}
    </li>)}</ol>
  </div>
}

function Hl({ ex }: { ex: Example }) {
  const i = ex.t.indexOf(ex.h)
  return <span className="tj-ex"><span className="ayah-text">{i < 0 ? ex.t : <>{ex.t.slice(0, i)}<mark>{ex.h}</mark>{ex.t.slice(i + ex.h.length)}</>}</span>{ex.ref && <small className="muted"> ({ex.ref})</small>}</span>
}

export function MindMap({ node, root = true }: { node: MapNode; root?: boolean }) {
  const { lang } = useApp()
  return <div className={root ? 'mm' : 'mm-branch'}>
    <div className={`mm-node ${root ? 'mm-root' : ''}`}><b>{node.label[lang]}</b>{node.sub && <small>{node.sub}</small>}</div>
    {node.children && <div className="mm-kids">{node.children.map((c, i) => <MindMap key={i} node={c} root={false} />)}</div>}
  </div>
}

function LessonPage({ lesson }: { lesson: Lesson }) {
  const { t, lang, go } = useApp()
  const idx = TAJWEED.indexOf(lesson), next = TAJWEED[idx + 1]
  return <div className="tj-lesson">
    <Btn kind="ghost" onClick={() => go({ id: undefined })}>‹ {t('w_tajweed')}</Btn>
    <h2>{lesson.icon} {lesson.title[lang]}</h2>
    <p className="tj-intro">{lesson.intro[lang]}</p>
    <Card title={t('tj_map')} icon="🗺️"><MindMap node={lesson.map} /></Card>
    {lesson.rules.map((r, i) => <Card key={i} title={r.name[lang]} className="tj-rule">
      <p>{r.def[lang]}</p>
      {r.letters && <p className="tj-letters">{r.letters}</p>}
      {r.examples?.length ? <div className="tj-exs"><small className="muted">{t('tj_examples')}</small>{r.examples.map((e, k) => <Hl key={k} ex={e} />)}</div> : null}
      {r.warsh && <p className="tj-warsh">🟢 <b>{t('riwaya_warsh')}:</b> {r.warsh[lang]}</p>}
    </Card>)}
    <QuizCard lesson={lesson} />
    {next && <Btn kind="primary" className="wide" onClick={() => { go({ id: 'tj:' + next.id }); window.scrollTo(0, 0) }}>{t('tj_next')}: {next.title[lang]} ›</Btn>}
  </div>
}

function QuizCard({ lesson }: { lesson: Lesson }) {
  const { t, lang, profile, setProfile, toast } = useApp()
  const [ans, setAns] = useState<Record<number, number>>({})
  const all = Object.keys(ans).length === lesson.quiz.length
  const score = lesson.quiz.filter((q, i) => ans[i] === q.a).length
  return <Card title={t('tj_quiz')} icon="✍️">
    {lesson.quiz.map((q, i) => <div key={i} className="tj-q"><p><b>{i + 1}.</b> {q.q[lang]}</p>
      <div className="chips">{q.options.map((o, k) => { const picked = ans[i] === k, shown = ans[i] != null; return <button key={k} disabled={shown} className={`chip ${shown && k === q.a ? 'ok' : ''} ${picked && k !== q.a ? 'bad' : ''}`} onClick={() => setAns({ ...ans, [i]: k })}>{o[lang]}</button> })}</div>
      {ans[i] != null && <p className={`small ${ans[i] === q.a ? 'ok-t' : 'warn'}`}>{ans[i] === q.a ? '✓ ' : '✗ '}{q.why[lang]}</p>}
    </div>)}
    {all && <div className="row">
      <p><b>{t('tj_score', { s: score, n: lesson.quiz.length })}</b></p>
      <Btn onClick={() => setAns({})}>{t('tj_retry')}</Btn>
      <Btn kind="primary" onClick={() => { setProfile({ tajweed: { ...(profile.tajweed || {}), [lesson.id]: score } }); toast('✓ ' + t('tj_saved')) }}>{t('tj_mark')}</Btn>
    </div>}
  </Card>
}
