import { describe, expect, it } from 'vitest'
// @ts-ignore node builtin in tests only
import { readFileSync } from 'node:fs'
import { Mushaf } from './quran'
import { detectSurah } from './tajweedDetect'
const hafs = new Mushaf(JSON.parse(readFileSync('public/quran/hafs.json', 'utf8')))
const warsh = new Mushaf(JSON.parse(readFileSync('public/quran/warsh.json', 'utf8')))
const words = (h: any) => (h || []).map((x: any) => x.words[x.focus])
describe('tajweed detection from the mushaf text', () => {
  it('finds noon sakina and tanwin rules in Al-Baqara (Hafs)', () => {
    const r = detectSurah(hafs, 2, 50)
    expect(words(r.ikhfa).some((w: string) => w === 'مِن')).toBe(true)
    expect(r.idgham_ng?.some(h => h.ayah === 2 || h.ayah === 5)).toBe(true)
    expect(r.iqlab?.some(h => h.ayah === 33)).toBe(true)
    expect(r.izhar?.some(h => h.ayah === 7 || h.ayah === 10)).toBe(true)
    expect(r.idgham_g?.some(h => h.ayah === 8)).toBe(true)
  })
  it('finds madd and qalqala in Al-Fatiha and Al-Falaq', () => {
    const f = detectSurah(hafs, 1, 20)
    expect(f.madd_lazim?.some(h => h.ayah === 7)).toBe(true)
    const q = detectSurah(hafs, 113, 20)
    expect(q.qalqala_k?.some(h => h.ayah === 1)).toBe(true)
    const b = detectSurah(hafs, 2, 80)
    expect(b.madd_munfasil?.some(h => h.ayah === 4)).toBe(true)
    expect(b.madd_muttasil?.length).toBeGreaterThan(0)
    expect(detectSurah(hafs, 2, 300).madd_lazim?.some(h => h.words[h.focus].startsWith('قَالُو'))).toBe(false)
  })
  it('finds meem rules (Al-Fil) in both riwayat', () => {
    for (const m of [hafs, warsh]) {
      const r = detectSurah(m, 105, 20)
      expect(r.ikhfa_sh?.some(h => h.ayah === 4)).toBe(true)
      expect(r.izhar_sh?.some(h => h.ayah === 1)).toBe(true)
    }
  })
  it('works on Warsh text', () => {
    const r = detectSurah(warsh, 2, 50)
    expect(r.idgham_ng?.length).toBeGreaterThan(0)
    expect(r.ikhfa?.length).toBeGreaterThan(0)
    expect(r.madd_munfasil?.length).toBeGreaterThan(0)
  })
})
