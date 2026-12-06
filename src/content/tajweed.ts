// Introductory tajweed course (educational summary — learn with a qualified teacher for correct application).
type L = { ar: string; fr: string }
export const TAJWEED: { id: string; title: L; items: { t: L; b: L }[] }[] = [
  { id: 'nun', title: { ar: 'أحكام النون الساكنة والتنوين', fr: 'Noun sakina et tanwin' }, items: [
    { t: { ar: 'الإظهار', fr: 'Izhar' }, b: { ar: 'إذا جاء بعدها أحد حروف الحلق (ء هـ ع ح غ خ) تُنطق النون واضحة دون غنة زائدة.', fr: 'Devant les lettres de la gorge (ء ه ع ح غ خ), le noun est prononcé clairement.' } },
    { t: { ar: 'الإدغام', fr: 'Idgham' }, b: { ar: 'حروفه مجموعة في "يرملون". بغنة مع (ي ن م و)، وبغير غنة مع (ل ر). ولا إدغام في كلمة واحدة مثل "دنيا".', fr: 'Lettres « يرملون » : avec ghunna pour ي ن م و, sans ghunna pour ل ر ; pas d’idgham dans un même mot.' } },
    { t: { ar: 'الإقلاب', fr: 'Iqlab' }, b: { ar: 'إذا جاء بعدها الباء تُقلب ميمًا مخفاة مع الغنة.', fr: 'Devant ب, le noun devient un mim caché avec ghunna.' } },
    { t: { ar: 'الإخفاء', fr: 'Ikhfa' }, b: { ar: 'مع بقية الحروف الخمسة عشر تُنطق النون بين الإظهار والإدغام مع الغنة.', fr: 'Avec les 15 lettres restantes : entre izhar et idgham, avec ghunna.' } },
  ] },
  { id: 'mim', title: { ar: 'أحكام الميم الساكنة', fr: 'Mim sakina' }, items: [
    { t: { ar: 'الإخفاء الشفوي', fr: 'Ikhfa shafawi' }, b: { ar: 'إذا جاء بعدها الباء.', fr: 'Devant ب.' } },
    { t: { ar: 'إدغام المثلين الصغير', fr: 'Idgham mithlayn' }, b: { ar: 'إذا جاء بعدها ميم.', fr: 'Devant un autre م.' } },
    { t: { ar: 'الإظهار الشفوي', fr: 'Izhar shafawi' }, b: { ar: 'مع بقية الحروف، ويشتد الحرص عليه عند الواو والفاء.', fr: 'Avec les autres lettres, surtout و et ف.' } },
  ] },
  { id: 'madd', title: { ar: 'المدود', fr: 'Les prolongations (madd)' }, items: [
    { t: { ar: 'المد الطبيعي', fr: 'Madd naturel' }, b: { ar: 'حرف مد بلا همز ولا سكون بعده، يُمد حركتين.', fr: 'Lettre de prolongation sans hamza ni sukun après : 2 temps.' } },
    { t: { ar: 'المتصل والمنفصل', fr: 'Muttasil / munfasil' }, b: { ar: 'إذا جاء بعد حرف المد همز في الكلمة نفسها فهو متصل، أو في كلمة تالية فهو منفصل. مقدار المد يختلف بحسب الرواية والطريق.', fr: 'Hamza dans le même mot (muttasil) ou le mot suivant (munfasil) ; la durée dépend de la riwaya.' } },
    { t: { ar: 'المد اللازم', fr: 'Madd lazim' }, b: { ar: 'إذا جاء بعد حرف المد سكون أصلي، يُمد ست حركات.', fr: 'Sukun originel après la lettre de madd : 6 temps.' } },
  ] },
  { id: 'qalqala', title: { ar: 'القلقلة والتفخيم', fr: 'Qalqala et emphase' }, items: [
    { t: { ar: 'القلقلة', fr: 'Qalqala' }, b: { ar: 'حروفها "قطب جد"، تُقلقل عند سكونها، وتكون أوضح عند الوقف.', fr: 'Lettres « قطب جد » : léger rebond quand elles portent un sukun.' } },
    { t: { ar: 'حروف الاستعلاء', fr: 'Lettres emphatiques' }, b: { ar: 'مجموعة في "خص ضغط قظ" وتُنطق مفخمة دائمًا.', fr: '« خص ضغط قظ » : toujours emphatiques.' } },
  ] },
  { id: 'warsh', title: { ar: 'مدخل إلى أصول رواية ورش', fr: 'Introduction à la lecture de Warsh' }, items: [
    { t: { ar: 'النقل', fr: 'Naql' }, b: { ar: 'نقل حركة الهمزة إلى الساكن قبلها مع حذف الهمزة في مواضع، مثل "قدَ افلح".', fr: 'Transfert de la voyelle de la hamza sur la consonne précédente, ex. « qada-flaḥa ».' } },
    { t: { ar: 'مد البدل', fr: 'Madd badal' }, b: { ar: 'لورش فيه القصر والتوسط والإشباع من طريق الأزرق.', fr: 'Warsh (voie d’al-Azraq) le lit court, moyen ou long.' } },
    { t: { ar: 'التقليل والإمالة', fr: 'Taqlil' }, b: { ar: 'يقرأ ورش بالتقليل في ألفات ذوات الياء في مواضع معلومة.', fr: 'Warsh lit avec taqlil certaines alifs d’origine ya.' } },
    { t: { ar: 'تنبيه', fr: 'Remarque' }, b: { ar: 'هذه خلاصة تعريفية؛ التطبيق الصحيح يكون بالتلقي عن شيخ متقن للرواية.', fr: 'Résumé introductif ; l’application se transmet auprès d’un enseignant qualifié.' } },
  ] },
]
