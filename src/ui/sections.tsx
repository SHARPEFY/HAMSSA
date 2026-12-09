// At most five sections per part: a top bar of groups (icon + name) and, inside a group, small chips for its pages.
import { Chips, useApp } from './core'
export interface Group { k: string; icon: string; tabs: string[] }
export function pickTab(groups: Group[], sub: string | undefined, fallback: string) {
  const all = groups.flatMap(g => g.tabs)
  const tab = all.includes(sub || '') ? sub! : fallback
  return { tab, group: groups.find(g => g.tabs.includes(tab))! }
}
export function SectionBar({ groups, tab, prefix, subPrefix, onPick }: { groups: Group[]; tab: string; prefix: string; subPrefix: string; onPick: (tab: string) => void }) {
  const { t } = useApp()
  const group = groups.find(g => g.tabs.includes(tab))!
  return <>
    <div className="seg sections">{groups.map(g => <button key={g.k} className={g === group ? 'on' : ''} onClick={() => g !== group && onPick(g.tabs[0])}><span>{g.icon}</span><small>{t(prefix + g.k)}</small></button>)}</div>
    {group.tabs.length > 1 && <Chips options={group.tabs as any} value={tab as any} onChange={(v: string) => onPick(v)} render={(o: string) => t(subPrefix + o)} />}
  </>
}
