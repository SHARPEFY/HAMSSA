// «قلبي»: needs, what brings her back, and a small library that comes to her when it fits. Original, general-wellbeing wording.
export const NEEDS = [
  ['rest', '😴'], ['sleep', '🛌'], ['talk', '🗣️'], ['hug', '🤗'], ['help_home', '🧺'], ['me_time', '🌙'],
  ['quiet', '🤫'], ['food', '🍲'], ['move', '🚶‍♀️'], ['faith', '🤲'], ['appreciation', '💐'], ['other', '✨'],
] as const
export type NeedKey = typeof NEEDS[number][0]

/** Starter ideas for «ما يعيدني إليّ» — she keeps, edits or deletes them. */
export const RESTORE_STARTERS = [
  ['🚶‍♀️', 'rs_walk'], ['☕', 'rs_coffee'], ['📖', 'rs_quran'], ['📞', 'rs_call'], ['🛁', 'rs_bath'], ['✍️', 'rs_write'], ['🌿', 'rs_nature'], ['😴', 'rs_nap'],
] as const

export type When = 'anxious' | 'sad' | 'tired' | 'overwhelmed' | 'angry' | 'lonely' | 'period' | 'postpartum' | 'pause' | 'heavy' | 'any'
export type Act = 'breath' | 'journal' | 'habit' | 'restore' | 'ground' | 'none'
export interface LibItem { id: string; icon: string; when: When[]; act: Act; ar: { t: string; b: string }; fr: { t: string; b: string } }

export const HEART_LIBRARY: LibItem[] = [
  { id: 'breath', icon: '🌬️', when: ['anxious', 'angry', 'overwhelmed'], act: 'breath', ar: { t: 'تنفّس 4-4-6', b: 'شهيق 4 ثوانٍ، ثم حبس 4، ثم زفير بطيء 6. خمس مرات. الزفير الأطول يرسل للجسد إشارة أمان.' }, fr: { t: 'Respiration 4-4-6', b: 'Inspire 4 s, retiens 4 s, expire 6 s. Cinq fois : l’expiration plus longue apaise le corps.' } },
  { id: 'name', icon: '🏷️', when: ['anxious', 'sad', 'angry', 'any'], act: 'journal', ar: { t: 'سمّي ما تشعرين به', b: 'كلمة دقيقة مثل «قلقة من موعد الغد» بدل «متضايقة» تخفّف الشعور وتدلّكِ على ما تحتاجين.' }, fr: { t: 'Nommer ce que tu ressens', b: 'Un mot précis (« inquiète pour demain ») apaise et montre de quoi tu as besoin.' } },
  { id: 'ground', icon: '🖐️', when: ['anxious', 'overwhelmed'], act: 'ground', ar: { t: 'خمسة، أربعة، ثلاثة…', b: 'خمسة أشياء ترينها، أربعة تلمسينها، ثلاثة تسمعينها، اثنان تشمّينهما، وواحد تتذوّقينه. يعيدكِ إلى اللحظة.' }, fr: { t: 'Cinq, quatre, trois…', b: '5 choses vues, 4 touchées, 3 entendues, 2 senties, 1 goûtée. Retour à l’instant.' } },
  { id: 'write', icon: '✍️', when: ['sad', 'angry', 'overwhelmed', 'heavy'], act: 'journal', ar: { t: 'عشر دقائق من الكتابة الحرّة', b: 'اكتبي ما يشغلكِ دون توقّف ولا تصحيح. لا أحد سيقرأ. الهدف أن يخرج من الرأس إلى الورق.' }, fr: { t: 'Dix minutes d’écriture libre', b: 'Écris sans t’arrêter ni corriger. Personne ne lira : il s’agit de vider la tête.' } },
  { id: 'tiny', icon: '🐾', when: ['pause', 'tired'], act: 'habit', ar: { t: 'عادة صغيرة جداً', b: 'اربطي الجديد بشيء تفعلينه أصلاً، واجعليه صغيراً حتى لا يُرفض: «بعد صلاة الفجر آية واحدة».' }, fr: { t: 'Une toute petite habitude', b: 'Attache-la à quelque chose que tu fais déjà, et fais-la minuscule : « après Fajr, un verset ».' } },
  { id: 'return', icon: '🧭', when: ['pause'], act: 'restore', ar: { t: 'العودة بخطوة لا بخطّة', b: 'لا تعوّضي ما فات كله. خطوة واحدة اليوم تكفي، وسجّليها. العودة تُبنى بالتكرار لا بالحماس.' }, fr: { t: 'Revenir par un pas, pas par un plan', b: 'Ne rattrape pas tout. Un seul pas aujourd’hui, noté. Le retour se construit par la répétition.' } },
  { id: 'enough', icon: '🌿', when: ['heavy', 'overwhelmed', 'tired'], act: 'none', ar: { t: 'ثلاثة أشياء تكفي', b: 'اختاري ثلاثة أشياء فقط لليوم وأتقنيها. ما سواها ليس فشلاً، بل تأجيل واعٍ.' }, fr: { t: 'Trois choses suffisent', b: 'Choisis trois choses et fais-les bien. Le reste n’est pas un échec, c’est un report choisi.' } },
  { id: 'body_cycle', icon: '🌸', when: ['period'], act: 'restore', ar: { t: 'جسدكِ في أيامه الخاصة', b: 'التعب في هذه الأيام طبيعي. خفّفي المطلوب، واشربي دافئاً، وتحرّكي بلطف إن استطعتِ. الرحمة بالنفس عبادة أيضاً.' }, fr: { t: 'Ton corps dans ses jours à lui', b: 'La fatigue est normale ces jours-là. Allège, bois chaud, bouge doucement si tu peux.' } },
  { id: 'after_birth', icon: '🍼', when: ['postpartum'], act: 'restore', ar: { t: 'بعد الولادة: اطلبي المساعدة', b: 'قلّة النوم وتقلّب المزاج شائعان. اقبلي العون، ونامي حين ينام. وإن طال الحزن أو اشتدّ فتحدّثي مع طبيبتكِ.' }, fr: { t: 'Après la naissance : demande de l’aide', b: 'Manque de sommeil et humeur changeante sont fréquents. Accepte l’aide ; si la tristesse dure, parles-en à ta médecin.' } },
  { id: 'connect', icon: '📞', when: ['lonely', 'sad'], act: 'restore', ar: { t: 'رسالة واحدة لشخص تحبّينه', b: 'لا تنتظري أن تشعري بالرغبة. رسالة قصيرة لأحد أحبّتكِ تفتح باب القرب.' }, fr: { t: 'Un message à quelqu’un que tu aimes', b: 'N’attends pas d’en avoir envie : un petit message ouvre la porte.' } },
  { id: 'dua', icon: '🤲', when: ['anxious', 'sad', 'lonely', 'any'], act: 'none', ar: { t: 'كلّميه بما في قلبكِ', b: 'دعاء بكلماتكِ أنتِ، بلا ترتيب. «يا ربّ، أنت تعلم ما بي». القلب يهدأ حين يُفضي.' }, fr: { t: 'Parle-Lui de ce que tu portes', b: 'Une du’a avec tes mots, sans forme : « Seigneur, Tu sais ce que j’ai ». Le cœur s’apaise en se confiant.' } },
  { id: 'anger', icon: '🌊', when: ['angry'], act: 'breath', ar: { t: 'قبل أن تردّي', b: 'غيّري وضعكِ: إن كنتِ واقفة فاجلسي، وتوضّئي إن استطعتِ، وأجّلي الكلام عشر دقائق.' }, fr: { t: 'Avant de répondre', b: 'Change de position, fais tes ablutions si tu peux, et reporte la discussion de dix minutes.' } },
  { id: 'sleep', icon: '🌙', when: ['tired'], act: 'habit', ar: { t: 'نوم أعمق', b: 'شاشة أقلّ قبل النوم بنصف ساعة، وأذكار النوم، وموعد ثابت للنوم. ثلاثة أشياء صغيرة تصنع فرقاً.' }, fr: { t: 'Un sommeil plus profond', b: 'Moins d’écran 30 min avant, adhkar du coucher, heure fixe : trois petites choses qui changent tout.' } },
  { id: 'help', icon: '🫶', when: ['pause', 'sad'], act: 'none', ar: { t: 'متى أطلب مختصّة؟', b: 'إن طال الحزن أو فقدان الرغبة أكثر من أسبوعين، أو أثّر على نومكِ وأكلكِ وحياتكِ، فالحديث مع مختصّة خطوة قوّة.' }, fr: { t: 'Quand consulter ?', b: 'Si la tristesse ou la perte d’envie dure plus de deux semaines et touche sommeil, appétit et vie, parler à une professionnelle est une force.' } },
]

/** Which library items fit her state right now (feelings + context), favourites first. */
export function libraryFor(state: { feelings: string[]; energy?: number | null; period: boolean; postpartum: boolean; pause: boolean; heavy: boolean }) {
  const ctx = new Set<string>(state.feelings)
  if ((state.energy ?? 5) <= 2) ctx.add('tired')
  if (state.period) ctx.add('period'); if (state.postpartum) ctx.add('postpartum'); if (state.pause) ctx.add('pause'); if (state.heavy) ctx.add('heavy')
  return HEART_LIBRARY.filter(x => x.when.some(w => ctx.has(w)))
}
