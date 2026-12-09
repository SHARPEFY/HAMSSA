import { describe, expect, it } from 'vitest'
// @ts-ignore node builtin in tests only
import { readFileSync } from 'node:fs'
import { Mushaf, planSequence } from './quran'
import { rebasePlan } from '../ui/qplan'
const hafs = new Mushaf(JSON.parse(readFileSync('public/quran/hafs.json', 'utf8')))
function fakeStore() {
  const saved: any[] = [], removed: string[] = []
  return { saved, removed, store: { save: (t: string, r: any) => { saved.push({ t, ...r }); return Promise.resolve(r) }, remove: (_t: string, id: string) => { removed.push(id) } } as any }
}
describe('editing a plan keeps what was memorized', () => {
  const plan: any = { id: 'p', riwaya: 'hafs', direction: 'backward_surahs', range: { from: { surah: 78, ayah: 1 }, to: { surah: 114, ayah: 6 } }, segments: [{ from_date: '2026-11-01', base_index: 0, unit: { type: 'page', n: 1 } }] }
  const seq = planSequence(hafs, plan)
  // memorized An-Nas, Al-Falaq, Al-Ikhlas (6+5+4 = 15 ayahs) and 2 ayahs of Al-Masad
  const progress = [{ id: 'a', plan_id: 'p', log_date: '2026-11-02', from_index: 0, to_index: 15 }, { id: 'b', plan_id: 'p', log_date: '2026-11-03', from_index: 15, to_index: 17 }]
  it('swapping the direction keeps finished surahs as done and moves their pages to the map', () => {
    expect(hafs.surahOfAyah[seq[16]]).toBe(111)
    const { store, saved, removed } = fakeStore()
    rebasePlan(store, hafs, plan, progress as any, { direction: 'forward' }, '2026-12-09', undefined)
    const p = saved.find(x => x.t === 'quran_plans')
    expect(p.skip_surahs.sort()).toEqual([112, 113, 114])
    expect(p.surah_meta[114].hifz_on).toBe('2026-11-02')
    expect(removed).toEqual(['a', 'b'])
    const memo = saved.find(x => x.t === 'items')
    expect(Object.keys(memo.pages).length).toBeGreaterThan(0)
    const newSeq = planSequence(hafs, { ...plan, direction: 'forward', skip_surahs: p.skip_surahs })
    expect(hafs.surahOfAyah[newSeq[0]]).toBe(78)
    expect(p.segments[0].base_index).toBe(0)
  })
  it('keeping the same order re-expresses the progress as a prefix', () => {
    const { store, saved } = fakeStore()
    rebasePlan(store, hafs, plan, progress as any, { skip_surahs: [] }, '2026-12-09', undefined)
    const prog = saved.find(x => x.t === 'quran_progress')
    expect(prog.to_index).toBe(2)          // the 2 ayahs of Al-Masad, first in the new sequence
    expect(saved.find(x => x.t === 'quran_plans').segments[0].base_index).toBe(2)
  })
})
