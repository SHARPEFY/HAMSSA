// Finds tajweed rules in the mushaf text itself (Hafs and Warsh Uthmani text), so each surah of a plan
// can show its own examples for the main rules. Heuristic: covers the common cases, not every exception.
import type { Mushaf } from './quran'

export type RuleKey = 'izhar' | 'idgham_g' | 'idgham_ng' | 'iqlab' | 'ikhfa' | 'ikhfa_sh' | 'idgham_mim' | 'izhar_sh'
  | 'qalqala_s' | 'qalqala_k' | 'madd_muttasil' | 'madd_munfasil' | 'madd_lazim'
export const RULE_LESSON: Record<RuleKey, string> = {
  izhar: 'nun', idgham_g: 'nun', idgham_ng: 'nun', iqlab: 'nun', ikhfa: 'nun',
  ikhfa_sh: 'mim', idgham_mim: 'mim', izhar_sh: 'mim', qalqala_s: 'qalqala', qalqala_k: 'qalqala',
  madd_muttasil: 'madd', madd_munfasil: 'madd', madd_lazim: 'madd',
}
export interface Hit { rule: RuleKey; ayah: number; words: string[]; focus: number }   // words shown, index of the word carrying the rule

const HARAKAT = /[ً-ْٓ-ٰٟۖ-ۭ࣓-ࣿ]/
const SUKUN = /[ْۡ]/
const TANWIN = /[ً-ࣰٍ-ࣲ]/
const VOWEL = /[َ-ِ]/
const SHADDA = 'ّ'
const HAMZA = 'ءأإؤئ'
const THROAT = 'ءأإؤئهعحغخ'
const YANMU = 'ينمو', LR = 'لر', QALQALA = 'قطبجد'
const IKHFA = 'صذثكجشقسدطزفتضظ'
const WASL = /^[ٱࡰ-ࢂ]/          // hamzat al-wasl (Hafs ٱ, Warsh variants)

const letters = (w: string) => [...w].map((c, i) => ({ c, i })).filter(x => !HARAKAT.test(x.c) && x.c !== SHADDA)
/** Marks attached to the letter at position i (until the next base letter). */
function marks(w: string, i: number) { let out = ''; for (let k = i + 1; k < w.length && (HARAKAT.test(w[k]) || w[k] === SHADDA); k++) out += w[k]; return out }
/** First pronounced letter of a word (null if it starts with hamzat al-wasl: the previous letter then takes a vowel). */
function firstLetter(w: string) { if (WASL.test(w)) return null; const l = letters(w)[0]; return l ? l.c : null }

export function detectSurah(m: Mushaf, surah: number, perRule = 3): Partial<Record<RuleKey, Hit[]>> {
  const s = m.surah(surah)
  const out: Partial<Record<RuleKey, Hit[]>> = {}
  const add = (rule: RuleKey, ayah: number, words: string[], wi: number) => {
    const list = (out[rule] ||= [])
    if (list.length >= perRule) return
    const a = Math.max(0, wi - 1), b = Math.min(words.length, wi + 2)
    list.push({ rule, ayah, words: words.slice(a, b), focus: wi - a })
  }
  for (let k = 0; k < s.ayah_count; k++) {
    const words = m.words(s.first_ayah + k)
    words.forEach((w, wi) => {
      const L = letters(w)
      const next = words[wi + 1]
      L.forEach((x, li) => {
        const mk = marks(w, x.i)
        const last = li === L.length - 1
        const after = last ? (next ? firstLetter(next) : null) : L[li + 1].c
        const afterMarks = last ? '' : marks(w, L[li + 1].i)
        // noon sakina / tanwin
        const tanwin = TANWIN.test(mk)
        let tanwinAfter = after
        if (tanwin && last === false) { // tanwin fath written before a silent alif / alif maqsura (هُدًى، عَلِيمًا)
          const rest = L.slice(li + 1).map(y => y.c).join('')
          if (/^[اى]+$/.test(rest)) tanwinAfter = next ? firstLetter(next) : null
        }
        const nunSakin = x.c === 'ن' && (SUKUN.test(mk) || (!VOWEL.test(mk) && !TANWIN.test(mk) && !mk.includes(SHADDA) && !mk.includes('ٰ'))) && (!last || !!next)
        if ((nunSakin || tanwin) && (tanwin ? tanwinAfter : after)) {
          const a = (tanwin ? tanwinAfter : after)!
          const sameWord = !last && !tanwin
          if (mk.includes('ۢ') || a === 'ب') add('iqlab', k + 1, words, wi)
          else if (THROAT.includes(a)) add('izhar', k + 1, words, wi)
          else if (YANMU.includes(a) && !sameWord) add('idgham_g', k + 1, words, wi)
          else if (LR.includes(a) && !sameWord) add('idgham_ng', k + 1, words, wi)
          else if (IKHFA.includes(a)) add('ikhfa', k + 1, words, wi)
        }
        // meem sakina (between words)
        if (x.c === 'م' && last && next && !VOWEL.test(mk) && !TANWIN.test(mk) && !mk.includes(SHADDA) && !mk.includes('ٓ')) {
          const a = firstLetter(next)
          if (a === 'ب') add('ikhfa_sh', k + 1, words, wi)
          else if (a === 'م') add('idgham_mim', k + 1, words, wi)
          else if (a && a !== 'ا' && !WASL.test(next)) add('izhar_sh', k + 1, words, wi)
        }
        // qalqala
        if (QALQALA.includes(x.c)) {
          const endOfAyah = last && wi === words.length - 1
          if (endOfAyah) add('qalqala_k', k + 1, words, wi)
          else if (SUKUN.test(mk)) add('qalqala_s', k + 1, words, wi)
        }
        // madd with the maddah sign
        if (mk.includes('ٓ') && ('اويى'.includes(x.c) || mk.includes('ٰ'))) {
          if (!last && HAMZA.includes(L[li + 1].c)) add('madd_muttasil', k + 1, words, wi)
          else if (!last && L[li + 1].c !== 'ا' && (afterMarks.includes(SHADDA) || SUKUN.test(afterMarks))) add('madd_lazim', k + 1, words, wi)
          else if ((last || L.slice(li + 1).every(y => y.c === 'ا')) && next && HAMZA.includes(firstLetter(next) || '')) add('madd_munfasil', k + 1, words, wi)   // قَالُوٓاْ إِنَّمَا: the written alif is silent
        }
      })
    })
  }
  return out
}
