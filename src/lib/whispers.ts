// Smart daily whispers — composed ON THE DEVICE from the user's own data (mood, energy, agenda, priorities,
// habits, gratitude). Nothing is sent to any AI or server in clear: the chosen text is sealed before upload.
// Rule-based and transparent: every whisper carries the reason it was chosen.
import { occurrencesOn } from './agenda'
import { addDays } from './dates'
import { fastingInfo } from './hijri'
import type { Row } from './tables'

export type WhisperKind = 'calm' | 'low_energy' | 'busy' | 'light' | 'celebrate' | 'return' | 'gratitude_echo' | 'fasting' | 'priority' | 'gentle_care' | 'default'
                       | 'evening_celebrate' | 'evening_gratitude' | 'evening_soft'

const P: Record<WhisperKind, { ar: string[]; fr: string[] }> = {
  calm: {
    ar: ['خذي نفسًا عميقًا… ليس عليكِ حمل كل شيء اليوم.', 'القلق ضيف عابر، وأنتِ البيت. كوني لطيفة معه ومع نفسك.', 'خطوة واحدة صغيرة تكفي لتهدئة القلب. اختاري أصغرها.', 'ألا بذكر الله تطمئن القلوب. دقيقة ذكر قد تغيّر يومك.', 'لستِ مطالبة بأن تكوني بخير طوال الوقت. يكفي أن تكوني صادقة مع نفسك.', 'اكتبي ما يقلقك في سطر واحد، ثم اتركيه على الورق.'],
    fr: ['Respire profondément… tu n’as pas à tout porter aujourd’hui.', 'L’inquiétude est une invitée de passage ; sois douce avec elle et avec toi.', 'Un seul petit pas suffit pour apaiser le cœur. Choisis le plus petit.', 'Écris ce qui t’inquiète en une ligne, puis laisse-le sur le papier.'],
  },
  low_energy: {
    ar: ['طاقتك منخفضة؟ هذا يوم مناسب للخفيف والضروري فقط.', 'الراحة ليست كسلًا، إنها وقود الخطوة القادمة.', 'اشربي ماءً، وخففي قائمتك، وابدئي بما يُفرح قلبك.', 'جسدك يتكلّم، فاستمعي إليه بلطف اليوم.', 'لا بأس أن ينجز اليوم القليل. القليل الدائم كثير.'],
    fr: ['Peu d’énergie ? Aujourd’hui, l’essentiel et le léger suffisent.', 'Le repos n’est pas de la paresse, c’est le carburant du prochain pas.', 'Bois de l’eau, allège ta liste, commence par ce qui te fait du bien.'],
  },
  busy: {
    ar: ['يومك مزدحم: ركّزي على ثلاث أولويات، والباقي يمكنه الانتظار.', 'كثرة المواعيد اليوم لا تعني كثرة الضغط. خذي فاصلًا قصيرًا بين كل موعد وآخر.', 'يوم ممتلئ ينتظرك. ابدئيه بالدعاء: «اللهم بارك لي في وقتي».', 'رتّبي يومك بهدوء، وتذكّري أن تأكلي وتشربي وتتنفسي.'],
    fr: ['Journée chargée : concentre-toi sur trois priorités, le reste peut attendre.', 'Beaucoup de rendez-vous ne veut pas dire beaucoup de stress. Garde une petite pause entre chacun.', 'Organise ta journée calmement, et n’oublie pas de manger, boire, respirer.'],
  },
  light: {
    ar: ['يوم هادئ أمامك. ما الشيء الذي أجّلتِه طويلًا ويستحق ساعة من وقتك؟', 'المساحة الفارغة في يومك هدية. املئيها بما يغذّي روحك.', 'يوم خفيف فرصة لخطوة صغيرة في أحد مساراتك.'],
    fr: ['Une journée calme t’attend. Qu’as-tu reporté longtemps qui mérite une heure ?', 'L’espace libre dans ta journée est un cadeau. Remplis-le de ce qui nourrit ton âme.'],
  },
  celebrate: {
    ar: ['أنجزتِ {n} أمس. هذا ليس قليلًا. افتخري بنفسك قليلًا اليوم.', 'التزامك يكبر بهدوء: {n} أمس. استمري بنفس اللطف.', 'تقدّمكِ أمس يستحق ابتسامة: {n}. ما الخطوة الصغيرة لليوم؟'],
    fr: ['Hier, tu as accompli {n}. Ce n’est pas rien : sois fière de toi aujourd’hui.', 'Ton engagement grandit doucement : {n} hier. Continue avec la même douceur.'],
  },
  return: {
    ar: ['مرحبًا بعودتك. لا تعوّضي ما فات، ابدئي من هنا فقط.', 'العودة نفسها إنجاز. خطوة صغيرة اليوم تكفي.', 'اشتقنا لكِ. ما الشيء الأصغر الذي يعيدك إلى نفسك اليوم؟'],
    fr: ['Bon retour. Ne rattrape pas tout, recommence simplement d’ici.', 'Revenir est déjà une réussite. Un petit pas aujourd’hui suffit.'],
  },
  gratitude_echo: {
    ar: ['قبل أيام كنتِ ممتنة لـ: «{g}». ما زالت النِّعم حولك.', 'تذكّري: «{g}»… هذا من فضل الله عليك.', 'من امتنانك الأخير: «{g}». ماذا تضيفين اليوم؟'],
    fr: ['Il y a quelques jours, tu étais reconnaissante pour : « {g} ». Les bienfaits sont toujours là.', 'Souviens-toi : « {g} ». Qu’ajoutes-tu aujourd’hui ?'],
  },
  fasting: {
    ar: ['اليوم {f}. إن نويتِ الصيام، تقبّل الله منك. وإن لم تستطيعي، فالنية الطيبة لها أجر.', 'يوم {f} 🌙 بارك الله في يومك وصيامك.'],
    fr: ['Aujourd’hui : {f}. Si tu jeûnes, qu’Allah l’accepte ; sinon, la bonne intention compte.', 'Jour de {f} 🌙 Belle journée bénie.'],
  },
  priority: {
    ar: ['أولويتك اليوم: «{p}». ابدئي بها قبل أن يسرقك اليوم.', 'تذكير لطيف: «{p}» هي ما اخترتِه لهذا اليوم.'],
    fr: ['Ta priorité du jour : « {p} ». Commence par elle avant que la journée t’emporte.', 'Petit rappel : « {p} », c’est ce que tu as choisi pour aujourd’hui.'],
  },
  gentle_care: {
    ar: ['لاحظتُ أن الأيام الأخيرة كانت ثقيلة عليك. لا تحملي ذلك وحدك: حدّثي شخصًا تثقين به، أو مختصًا إن استمر الثقل.', 'أنتِ تستحقين الدعم. كلمة مع شخص قريب أو مختص قد تخفّف الكثير.'],
    fr: ['Ces derniers jours semblent lourds. Ne porte pas cela seule : parle à quelqu’un de confiance, ou à un professionnel si cela dure.', 'Tu mérites du soutien. Une conversation avec un proche ou un professionnel peut beaucoup alléger.'],
  },
  default: { ar: [], fr: [] },
  evening_celebrate: {
    ar: ['شكرًا لكِ على يومك: {n}. نامي وقلبك راضٍ 🤍', 'اليوم أنجزتِ {n}. هذا جميل، احمدي الله واسترخي.', 'كل خطوة اليوم تُحتسب: {n}. تصبحين على خير.'],
    fr: ['Merci pour ta journée : {n}. Dors le cœur apaisé 🤍', 'Aujourd’hui tu as accompli {n}. C’est beau ; repose-toi.'],
  },
  evening_gratitude: {
    ar: ['قبل النوم: ما الشيء الصغير الذي أنتِ ممتنة له اليوم؟', 'سطر امتنان واحد قبل النوم يغيّر طعم الغد.', 'ختام اليوم: اذكري نعمة واحدة، وقولي الحمد لله.'],
    fr: ['Avant de dormir : quelle petite chose t’a rendue reconnaissante aujourd’hui ?', 'Une ligne de gratitude avant de dormir change le goût de demain.'],
  },
  evening_soft: {
    ar: ['إن كان اليوم صعبًا، فقد انتهى. غدًا صفحة جديدة 🌙', 'لا تحاسبي نفسك الليلة. يكفي أنكِ حاولتِ.'],
    fr: ['Si la journée a été difficile, elle est finie. Demain est une page neuve 🌙', 'Ne te juge pas ce soir. Avoir essayé suffit.'],
  },
}

const HEAVY = new Set(['anxious', 'sad', 'overwhelmed', 'lonely', 'angry', 'confused'])
const hash = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h }
const pick = (arr: string[], seed: string) => arr[hash(seed) % arr.length]

export interface WhisperData { items: Row[]; events: Row[]; moods: Row[]; gratitude: Row[]; notes: Row[]; progress: Row[]; prayers: Row[]; hijriOffset?: number; fastName?: (key: string) => string }
export interface Whisper { kind: WhisperKind; text: string; reason: string }

/** Accomplishments recorded on a day (one source of truth: the same records as the tracker). */
export function accomplishments(d: WhisperData, day: string) {
  const done = d.events.filter(e => !e.deleted_at && e.at_date === day && e.event === 'done').length
  const quran = d.progress.filter(p => !p.deleted_at && p.log_date === day).reduce((s, p) => s + (p.to_index - p.from_index), 0)
  const prayers = d.prayers.filter(p => !p.deleted_at && p.log_date === day && p.status === 'done' && ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].includes(p.prayer_key)).length
  const gratitude = d.gratitude.some(g => !g.deleted_at && (g.day === day || (g.entry_at || '').startsWith(day)) && (g.body || '').trim())
  return { done, quran, prayers, gratitude }
}
function achievementText(a: ReturnType<typeof accomplishments>, lang: 'ar' | 'fr') {
  const parts: string[] = []
  if (lang === 'fr') {
    if (a.done) parts.push(`${a.done} tâche(s)/habitude(s)`)
    if (a.prayers) parts.push(`${a.prayers}/5 prières`)
    if (a.quran) parts.push(`${a.quran} verset(s)`)
    if (a.gratitude) parts.push('un moment de gratitude')
  } else {
    if (a.done) parts.push(`${a.done} من مهامك وعاداتك`)
    if (a.prayers) parts.push(`${a.prayers} من 5 صلوات`)
    if (a.quran) parts.push(`${a.quran} آية`)
    if (a.gratitude) parts.push('لحظة امتنان')
  }
  return parts.join(lang === 'fr' ? ', ' : '، ')
}

/** Morning whisper for `day`. Priority order is explicit so the choice is explainable. */
export function morningWhisper(d: WhisperData, day: string, lang: 'ar' | 'fr', fallback: string): Whisper {
  const L = (k: WhisperKind) => P[k][lang].length ? P[k][lang] : P[k].ar
  const seed = day + lang
  const recentMoods = d.moods.filter(m => !m.deleted_at && m.log_date < day && m.log_date >= addDays(day, -7))
  const heavyDays = recentMoods.filter(m => (m.feelings || []).some((f: string) => HEAVY.has(f))).length
  const last = [...recentMoods].sort((a, b) => b.log_date.localeCompare(a.log_date))[0]
  const lastIsRecent = last && last.log_date >= addDays(day, -2)
  // 1) sustained heaviness → gentle care (support, not diagnosis)
  if (heavyDays >= 5) return { kind: 'gentle_care', text: pick(L('gentle_care'), seed), reason: 'r_heavy_week' }
  // 2) yesterday/latest feeling heavy → calm
  if (lastIsRecent && (last.feelings || []).some((f: string) => HEAVY.has(f))) return { kind: 'calm', text: pick(L('calm'), seed), reason: 'r_recent_feeling' }
  // 3) low energy
  if (lastIsRecent && last.energy && last.energy <= 2) return { kind: 'low_energy', text: pick(L('low_energy'), seed), reason: 'r_low_energy' }
  // 4) coming back after a pause (no records for 4+ days)
  const anyRecent = d.events.some(e => e.at_date >= addDays(day, -4) && e.at_date < day) || recentMoods.some(m => m.log_date >= addDays(day, -4))
  const hadBefore = d.events.some(e => e.at_date < addDays(day, -4)) || d.moods.some(m => m.log_date < addDays(day, -4))
  if (!anyRecent && hadBefore) return { kind: 'return', text: pick(L('return'), seed), reason: 'r_return' }
  // 5) the user's own priority for the day
  const note = d.notes.find(n => !n.deleted_at && n.period_type === 'day' && n.period_key === day)
  const prio = (note?.priorities || []).find((p: string) => p && p.trim())
  if (prio) return { kind: 'priority', text: pick(L('priority'), seed).replace('{p}', prio.trim().slice(0, 80)), reason: 'r_priority' }
  // 6) fasting day
  const fast = fastingInfo(day, d.hijriOffset || 0).find(r => r.kind !== 'forbidden' && r.key !== 'monday' && r.key !== 'thursday' && r.key !== 'muharram' && r.key !== 'shaaban')
  if (fast) return { kind: 'fasting', text: pick(L('fasting'), seed).replace('{f}', d.fastName ? d.fastName(fast.key) : fast.key), reason: 'r_fasting:' + fast.key }
  // 7) celebrate yesterday
  const y = accomplishments(d, addDays(day, -1))
  if (y.done + y.prayers >= 4 || y.quran >= 5) return { kind: 'celebrate', text: pick(L('celebrate'), seed).replace('{n}', achievementText(y, lang)), reason: 'r_yesterday' }
  // 8) busy / light day
  const occ = occurrencesOn(day, d.items, d.events, day, false).filter(o => o.status === 'open')
  const timed = occ.filter(o => o.item.start_time).length
  if (timed >= 4 || occ.length >= 8) return { kind: 'busy', text: pick(L('busy'), seed), reason: 'r_busy' }
  // 9) echo one of the user's own gratitude lines (every few days)
  const g = d.gratitude.filter(x => !x.deleted_at && (x.body || '').trim()).sort((a, b) => (b.entry_at || '').localeCompare(a.entry_at || ''))
  if (g.length && hash(seed) % 3 === 0) {
    const line = (g[hash(seed) % Math.min(g.length, 10)].body as string).split('\n')[0].trim().slice(0, 80)
    return { kind: 'gratitude_echo', text: pick(L('gratitude_echo'), seed).replace('{g}', line), reason: 'r_gratitude' }
  }
  if (occ.length <= 1 && d.items.length > 0) return { kind: 'light', text: pick(L('light'), seed), reason: 'r_light' }
  return { kind: 'default', text: fallback, reason: 'r_default' }
}

/** Evening message: thanks for what was actually done today, or a gentle gratitude prompt. */
export function eveningWhisper(d: WhisperData, day: string, lang: 'ar' | 'fr'): Whisper {
  const L = (k: WhisperKind) => P[k][lang].length ? P[k][lang] : P[k].ar
  const a = accomplishments(d, day)
  const seed = 'eve' + day + lang
  if (a.done + a.prayers >= 2 || a.quran > 0 || a.gratitude) return { kind: 'evening_celebrate', text: pick(L('evening_celebrate'), seed).replace('{n}', achievementText(a, lang)), reason: 'r_today_done' }
  const m = d.moods.find(x => !x.deleted_at && x.log_date === day)
  if (m && (m.feelings || []).some((f: string) => HEAVY.has(f))) return { kind: 'evening_soft', text: pick(L('evening_soft'), seed), reason: 'r_today_heavy' }
  return { kind: 'evening_gratitude', text: pick(L('evening_gratitude'), seed), reason: 'r_evening' }
}
