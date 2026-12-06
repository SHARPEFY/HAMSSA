import { useState } from 'react'
import { AutoText, Btn, Card, Chips, Empty, Field, Modal, useApp, useRows } from './core'
import { DomainItems } from './health'

const RELATIONS = ['child', 'parent', 'partner', 'sibling', 'other'] as const

export function FamilyScreen() {
  const { t, nav, go } = useApp()
  const people = useRows('people')
  const [add, setAdd] = useState(false)
  if (nav.id) return <PersonScreen id={nav.id} />
  return <div>
    <div className="people">{people.map(p => <Card key={p.id} onClick={() => go({ id: p.id })} title={<>{p.icon || '👤'} {p.name}</>}><small className="muted">{t('rel_' + (p.relation || 'other'))}</small></Card>)}
      <Card className="add-card" onClick={() => setAdd(true)}><p>＋ {t('add_person')}</p></Card></div>
    <DomainItems domain="family" />
    {add && <PersonForm onClose={() => setAdd(false)} />}
  </div>
}
function PersonForm({ onClose, person }: { onClose: () => void; person?: any }) {
  const { t, store } = useApp()
  const [f, setF] = useState(person || { name: '', relation: 'child', icon: '👧' })
  return <Modal title={t(person ? 'edit' : 'add_person')} onClose={onClose}><div className="form">
    <Field label={t('name_or_nickname')}><input value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></Field>
    <Field label={t('icon')}><input className="icon-in" value={f.icon} onChange={e => setF({ ...f, icon: e.target.value })} /></Field>
    <Field label={t('relation')}><Chips options={RELATIONS} value={f.relation} onChange={v => setF({ ...f, relation: v })} render={o => t('rel_' + o)} /></Field>
    <Btn kind="primary" onClick={() => { if (f.name) { store.save('people', f); onClose() } }}>{t('save')}</Btn>
  </div></Modal>
}
function PersonScreen({ id }: { id: string }) {
  const { t, store, go } = useApp()
  const p = useRows('people', r => r.id === id)[0]
  const [edit, setEdit] = useState(false)
  if (!p) return <Empty>…</Empty>
  const save = (patch: any) => store.save('people', { id, ...patch })
  return <div>
    <Btn kind="ghost" onClick={() => go({ id: undefined })}>‹ {t('d_family')}</Btn>
    <h2>{p.icon} {p.name} <Btn kind="ghost" onClick={() => setEdit(true)}>✎</Btn></h2>
    <div className="grid2">
      <DomainItems personId={id} />
      {p.relation === 'child' && <Card title={t('school_homework')} icon="🎒">
        <label>{t('school')}<AutoText rows={1} value={p.school || ''} onSave={v => save({ school: v })} /></label>
        <label>{t('routine')}<AutoText rows={2} value={p.routine || ''} onSave={v => save({ routine: v })} /></label>
        <label>{t('prepare_tomorrow')}<AutoText rows={2} value={p.prepare || ''} onSave={v => save({ prepare: v })} /></label>
      </Card>}
      {p.relation === 'parent' && <Card title={t('parent_care')} icon="🤍">
        <label>{t('contact_visits')}<AutoText rows={2} value={p.visits || ''} onSave={v => save({ visits: v })} /></label>
        <label>{t('help_followup')}<AutoText rows={2} value={p.help || ''} onSave={v => save({ help: v })} /></label>
      </Card>}
      <Card title={t('needs_notes')} icon="📝"><AutoText rows={4} value={p.notes || ''} onSave={v => save({ notes: v })} /></Card>
    </div>
    <Btn kind="danger" onClick={() => { if (confirm(t('confirm_delete'))) { store.remove('people', id); go({ id: undefined }) } }}>{t('delete')}</Btn>
    {edit && <PersonForm person={p} onClose={() => setEdit(false)} />}
  </div>
}
