// Ready-made content shown directly inside sections (users can add their own).

export const WHISPERS_AR = [
  'لستِ متأخرة، أنتِ في طريقك.', 'التوقف استراحة، وليس نهاية.', 'خطوة صغيرة اليوم أصدق من خطة كبيرة مؤجلة.',
  'كوني لطيفة مع نفسك كما تكونين مع من تحبين.', 'ما فاتكِ أمس لا يُلغي ما تستطيعينه اليوم.', 'الراحة جزء من الإنجاز.',
  'يكفي أن تعودي، العودة نفسها إنجاز.', 'لا تقيسي يومك بما لم يتم، بل بما حاولتِ.', 'قلبكِ يستحق بعض الهدوء الآن.',
  'تنفّسي… أنتِ هنا، وهذا يكفي للبدء.', 'التعثّر يعلّمكِ الطريق، لا يُخرجك منه.', 'اختاري أهم شيء واحد، واتركي الباقي بسلام.',
  'ما تزرعينه بهدوء يكبر بهدوء.', 'لا بأس أن يكون اليوم بسيطًا.', 'امنحي نفسك الإذن بالبدء من جديد.',
  'كل ورقة تكتبينها هي حوار مع نفسك.', 'ما تشعرين به مفهوم، ويستحق أن يُسمع.', 'الثبات الهادئ يتفوّق على الحماس المتقطّع.',
  'أنتِ أكثر من قائمة مهامك.', 'اشكري جسدك على ما حمله عنك اليوم.', 'الامتنان يفتح نوافذ لم تكوني ترينها.',
  'ما كان لكِ سيصلك، فاسعي بطمأنينة.', 'دعي الكمال جانبًا، واختاري التقدم.', 'خففي، فالطريق طويل وجميل.',
  'ابتسامة صغيرة لنفسك في المرآة بداية جيدة.', 'لا تحملي الغد اليوم.', 'من يتوكل على الله فهو حسبه.',
  'فكرة واحدة مكتوبة أخفّ من عشرة في الرأس.', 'يومك لا يحتاج أن يكون مثاليًا ليكون جميلًا.', 'استمعي لتعبك قبل أن يصرخ.',
  'إن مع العسر يسرًا.', 'سجّلي ولو سطرًا واحدًا، فالقليل الدائم كثير.', 'اسألي نفسك: ما الذي أحتاجه الآن فعلًا؟',
  'أنتِ تستحقين الوقت الذي تمنحينه للآخرين.', 'بعض الأيام للبذر، وبعضها للحصاد.', 'صوتكِ الداخلي يستحق أن يكون رفيقًا لا قاضيًا.',
  'كل عودة إلى نفسك تحتسب.', 'لا تقارني فصلك الأول بفصل غيرك العاشر.', 'اجعلي من الهدوء عادة يومية.', 'أنتِ لستِ وحدك في هذا.',
]
export const WHISPERS_FR = [
  'Tu n’es pas en retard, tu es en chemin.', 'Faire une pause n’est pas abandonner.', 'Un petit pas aujourd’hui vaut mieux qu’un grand plan reporté.',
  'Sois douce avec toi-même.', 'Le repos fait partie du progrès.', 'Revenir, c’est déjà réussir.', 'Respire… tu es là, et c’est suffisant pour commencer.',
  'Choisis une seule chose importante, laisse le reste en paix.', 'Ta journée n’a pas besoin d’être parfaite pour être belle.', 'Tu es plus que ta liste de tâches.',
]
/** One whisper per day: walks a fixed shuffled order, so no whisper repeats until all have been seen. */
const ORDER: Record<number, number[]> = {}
function order(n: number) {
  if (ORDER[n]) return ORDER[n]
  const a = Array.from({ length: n }, (_, i) => i); let seed = 20261208
  for (let i = n - 1; i > 0; i--) { seed = (seed * 1103515245 + 12345) >>> 0; const j = seed % (i + 1); [a[i], a[j]] = [a[j], a[i]] }
  return (ORDER[n] = a)
}
export function whisperOfDay(date: string, lang: 'ar' | 'fr') {
  const list = lang === 'fr' ? WHISPERS_FR : WHISPERS_AR
  const day = Math.floor(Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10)) / 86400000)
  const index = order(list.length)[((day % list.length) + list.length) % list.length]
  return { index, text: list[index] }
}

export const FEELINGS = [
  { k: 'calm', e: '😌' }, { k: 'happy', e: '😊' }, { k: 'grateful', e: '🤲' }, { k: 'hopeful', e: '🌱' }, { k: 'loved', e: '🥰' },
  { k: 'proud', e: '🌟' }, { k: 'tired', e: '😮‍💨' }, { k: 'anxious', e: '😟' }, { k: 'sad', e: '😢' }, { k: 'angry', e: '😠' },
  { k: 'overwhelmed', e: '🌊' }, { k: 'lonely', e: '🫥' }, { k: 'confused', e: '😕' }, { k: 'bored', e: '😐' }, { k: 'motivated', e: '🔥' },
  { k: 'peaceful', e: '🕊️' },
]

export const REFLECTION_QUESTIONS_AR = [
  'ما الذي أخذ من طاقتي اليوم؟ وما الذي أعادها؟', 'لو كنت صديقتي، ماذا كنت سأقول لي الآن؟', 'ما الشيء الصغير الذي أفخر به اليوم؟',
  'ما الذي أحتاجه ولم أطلبه؟', 'ما الذي أريد أن أتركه خلفي هذا الأسبوع؟', 'متى شعرت بالسلام آخر مرة؟ ماذا كنت أفعل؟',
  'ما الخطوة الأصغر التي تعيدني إلى نفسي؟', 'ما الذي تعلمته من تعثري الأخير؟',
]

export const PSY_LIBRARY = [
  { id: 'breath', icon: '🌬️', ar: { t: 'تنفّس 4-4-6', b: 'شهيق من الأنف 4 ثوانٍ، احبسي النفس 4 ثوانٍ، زفير بطيء من الفم 6 ثوانٍ. كرري 5 مرات. الزفير الأطول يساعد الجسم على الهدوء.' }, fr: { t: 'Respiration 4-4-6', b: 'Inspire 4 s, retiens 4 s, expire lentement 6 s. Répète 5 fois.' } },
  { id: 'name', icon: '🏷️', ar: { t: 'سمّي شعورك', b: 'تسمية الشعور بدقة ("قلق من موعد الغد" بدل "متضايقة") تخفف حدّته وتساعدك على اختيار ما تحتاجينه.' }, fr: { t: 'Nommer l’émotion', b: 'Mettre un mot précis sur ce que tu ressens aide à en réduire l’intensité.' } },
  { id: 'ground', icon: '🖐️', ar: { t: 'تمرين 5-4-3-2-1', b: 'لاحظي 5 أشياء ترينها، 4 تلمسينها، 3 تسمعينها، 2 تشمّينها، 1 تتذوقينه. يعيدك إلى اللحظة الحاضرة.' }, fr: { t: 'Exercice 5-4-3-2-1', b: '5 choses que tu vois, 4 que tu touches, 3 que tu entends, 2 que tu sens, 1 que tu goûtes.' } },
  { id: 'write', icon: '✍️', ar: { t: 'الكتابة التعبيرية', b: 'اكتبي 10 دقائق دون توقف أو تصحيح عمّا يشغلك. لا أحد سيقرأ. الهدف التفريغ لا الأسلوب.' }, fr: { t: 'Écriture expressive', b: 'Écris 10 minutes sans t’arrêter ni te corriger.' } },
  { id: 'tiny', icon: '🐾', ar: { t: 'العادة الصغيرة', b: 'اربطي عادة جديدة بعادة قائمة واجعليها صغيرة جدًا: "بعد قهوة الصباح أكتب سطرًا واحدًا".' }, fr: { t: 'Micro-habitude', b: 'Attache une nouvelle habitude à une habitude existante, et rends-la minuscule.' } },
  { id: 'return', icon: '🧭', ar: { t: 'العودة بعد الانقطاع', b: 'لا تعوّضي كل ما فات. اختاري خطوة واحدة صغيرة اليوم، وسجليها. العودة تبدأ بخطوة لا بخطة.' }, fr: { t: 'Revenir après une pause', b: 'Ne rattrape pas tout. Choisis un seul petit pas aujourd’hui.' } },
]
export const LIBRARY_DISCLAIMER = {
  ar: 'محتوى تثقيفي للمساعدة الذاتية، ولا يقدّم تشخيصًا أو علاجًا. عند الضيق الشديد أو المستمر تواصلي مع مختص أو شخص تثقين به.',
  fr: 'Contenu éducatif d’auto-assistance, sans diagnostic ni traitement. En cas de détresse forte ou durable, contacte un professionnel ou une personne de confiance.',
}

// House routine templates (one tap → recurring item)
export const HOME_TEMPLATES = [
  { title: 'ترتيب المطبخ', titleFr: 'Ranger la cuisine', freq: 'daily', icon: '🍽️' },
  { title: 'غسل الأواني', titleFr: 'Vaisselle', freq: 'daily', icon: '🧽' },
  { title: 'ترتيب السرير', titleFr: 'Faire le lit', freq: 'daily', icon: '🛏️' },
  { title: 'جولة ترتيب 10 دقائق', titleFr: 'Rangement express 10 min', freq: 'daily', icon: '⏱️' },
  { title: 'غسيل الملابس', titleFr: 'Lessive', freq: 'weekly', byweekday: [6], icon: '🧺' },
  { title: 'كنس ومسح الأرضيات', titleFr: 'Sols', freq: 'weekly', byweekday: [0], icon: '🧹' },
  { title: 'تنظيف الحمّام', titleFr: 'Salle de bain', freq: 'weekly', byweekday: [3], icon: '🛁' },
  { title: 'تغيير الأغطية', titleFr: 'Changer les draps', freq: 'weekly', byweekday: [5], icon: '🧷' },
  { title: 'تنظيف الثلاجة', titleFr: 'Nettoyer le frigo', freq: 'monthly', icon: '🧊' },
  { title: 'مراجعة المؤونة', titleFr: 'Vérifier les provisions', freq: 'monthly', icon: '🫙' },
  { title: 'صيانة وفحص البيت', titleFr: 'Petite maintenance', freq: 'monthly', icon: '🔧' },
]
export const HEALTH_TEMPLATES = [
  { title: 'شرب الماء', titleFr: 'Boire de l’eau', icon: '💧' }, { title: 'العناية بالبشرة صباحًا', titleFr: 'Soin visage matin', icon: '🧴' },
  { title: 'العناية بالبشرة مساءً', titleFr: 'Soin visage soir', icon: '🌙' }, { title: 'تنظيف الأسنان', titleFr: 'Brossage des dents', icon: '🪥' },
  { title: 'الاستحمام', titleFr: 'Douche', icon: '🚿' }, { title: 'العناية بالشعر', titleFr: 'Soin cheveux', icon: '💆‍♀️' },
  { title: 'مشي 20 دقيقة', titleFr: 'Marche 20 min', icon: '🚶‍♀️' }, { title: 'تمارين تمدد', titleFr: 'Étirements', icon: '🧘‍♀️' },
]
export const DOMAINS = [
  { k: 'worship', icon: '🕌' }, { k: 'hamasat', icon: '🌸' }, { k: 'health', icon: '🌿' }, { k: 'home', icon: '🏡' },
  { k: 'family', icon: '👨‍👩‍👧' }, { k: 'kids', icon: '🧒' }, { k: 'budget', icon: '💰' }, { k: 'work', icon: '💼' }, { k: 'learning', icon: '📚' },
  { k: 'habits', icon: '🔁' }, { k: 'paths', icon: '🧭' },
] as const
export type DomainKey = typeof DOMAINS[number]['k']
