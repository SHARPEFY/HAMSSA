// Tajweed course: ordered lessons, each with a simple explanation, a mind map, Quran examples with the rule highlighted,
// the Warsh (al-Azraq) difference where there is one, and a short quiz.
// Educational summary only — correct application is learnt by recitation to a qualified teacher.
export type L = { ar: string; fr: string }
export interface Example { t: string; h: string; ref: string }            // full words, the part to highlight, sura:ayah
export interface Rule { name: L; def: L; letters?: string; examples?: Example[]; warsh?: L }
export interface MapNode { label: L; sub?: string; children?: MapNode[] }
export interface Quiz { q: L; options: L[]; a: number; why: L }
export interface Lesson { id: string; icon: string; title: L; intro: L; map: MapNode; rules: Rule[]; quiz: Quiz[] }

const l = (ar: string, fr: string): L => ({ ar, fr })

export const TAJWEED: Lesson[] = [
  {
    id: 'makharij', icon: '👄', title: l('مخارج الحروف', 'Points d’articulation'),
    intro: l('المخرج هو موضع خروج الحرف. لمعرفة مخرج أي حرف: سكّنه وأدخل عليه همزة (أَبْ، أَتْ…) فحيث ينقطع الصوت فهو مخرجه. للحروف خمسة مخارج عامة.',
      'Le makhraj est le lieu d’où sort la lettre. Pour le trouver : mettre la lettre en sukun précédée d’une hamza (ab, at…). Cinq zones générales.'),
    map: { label: l('المخارج العامة', '5 zones'), children: [
      { label: l('الجوف', 'Cavité'), sub: 'ا و ي (حروف المد)' },
      { label: l('الحلق', 'Gorge'), sub: 'ء هـ · ع ح · غ خ' },
      { label: l('اللسان', 'Langue'), sub: 'ق ك ج ش ي ض ل ن ر ط د ت ظ ذ ث ص س ز' },
      { label: l('الشفتان', 'Lèvres'), sub: 'ف · ب م و' },
      { label: l('الخيشوم', 'Nez'), sub: 'الغنّة' },
    ] },
    rules: [
      { name: l('الجوف', 'Al-jawf'), def: l('الفراغ داخل الفم والحلق، وتخرج منه حروف المد الثلاثة: الألف الساكنة المفتوح ما قبلها، والواو الساكنة المضموم ما قبلها، والياء الساكنة المكسور ما قبلها.', 'Le vide de la bouche et de la gorge : les trois lettres de prolongation.'),
        examples: [{ t: 'نُوحِيهَا', h: 'وحِي', ref: 'هود 49' }] },
      { name: l('الحلق', 'Al-halq'), def: l('أقصى الحلق: الهمزة والهاء. وسطه: العين والحاء. أدناه (أقربه إلى الفم): الغين والخاء.', 'Fond : ء ه ; milieu : ع ح ; haut : غ خ.'), letters: 'ء هـ ع ح غ خ' },
      { name: l('اللسان', 'Al-lisan'), def: l('أكثر المخارج حروفًا: أقصاه للقاف والكاف، ووسطه للجيم والشين والياء، وحافته للضاد، وطرفه لللام والنون والراء، ورأسه مع أصول الثنايا للطاء والدال والتاء، ومع أطرافها للظاء والذال والثاء، وللصفير الصاد والسين والزاي.', 'La zone la plus riche : 18 lettres, du fond de la langue à sa pointe.') },
      { name: l('الشفتان', 'Ash-shafatan'), def: l('الفاء: من باطن الشفة السفلى مع أطراف الثنايا العليا. الباء والميم والواو (غير المدية): من الشفتين معًا.', 'ف : lèvre inférieure + incisives ; ب م و : les deux lèvres.') },
      { name: l('الخيشوم', 'Al-khayshum'), def: l('أقصى الأنف، ومنه تخرج الغنّة التي تصاحب النون والميم. جرّبي: أمسكي أنفك وانطقي النون المشددة فينقطع الصوت.', 'Le nez : d’où sort la ghunna du noun et du mim.'),
        examples: [{ t: 'إِنَّ', h: 'نَّ', ref: '' }] },
    ],
    quiz: [
      { q: l('من أين تخرج العين والحاء؟', 'D’où sortent ع et ح ?'), options: [l('أقصى الحلق', 'Fond'), l('وسط الحلق', 'Milieu de la gorge'), l('الشفتان', 'Lèvres')], a: 1, why: l('العين والحاء من وسط الحلق.', 'Milieu de la gorge.') },
      { q: l('الغنّة مخرجها:', 'La ghunna sort de :'), options: [l('الجوف', 'Cavité'), l('اللسان', 'Langue'), l('الخيشوم', 'Nez')], a: 2, why: l('الغنّة صوت يخرج من الخيشوم.', 'Du nez.') },
      { q: l('كيف أعرف مخرج حرف؟', 'Comment trouver un makhraj ?'), options: [l('أسكّنه وأسبقه بهمزة', 'Sukun + hamza avant'), l('أمدّه طويلًا', 'Le prolonger'), l('أشدّده', 'Le doubler')], a: 0, why: l('أَبْ، أَتْ… حيث ينقطع الصوت.', 'ab, at… là où le son s’arrête.') },
    ],
  },
  {
    id: 'sifat', icon: '🔤', title: l('صفات الحروف', 'Attributs des lettres'),
    intro: l('الصفة هي كيفية نطق الحرف (قوة، ضعف، جريان النفس…). بها تتميّز الحروف التي تشترك في المخرج: الطاء والتاء من مخرج واحد، والفرق في الصفات.',
      'L’attribut est la manière de prononcer la lettre ; il distingue des lettres de même makhraj (ط / ت).'),
    map: { label: l('الصفات', 'Attributs'), children: [
      { label: l('لها ضد', 'Avec opposé'), children: [
        { label: l('الهمس ↔ الجهر', 'Souffle ↔ voix'), sub: 'فحثه شخص سكت' },
        { label: l('الشدة / التوسط / الرخاوة', 'Fort / moyen / doux'), sub: 'أجد قط بكت · لن عمر' },
        { label: l('الاستعلاء ↔ الاستفال', 'Élévation ↔ abaissement'), sub: 'خص ضغط قظ' },
        { label: l('الإطباق ↔ الانفتاح', 'Adhérence ↔ ouverture'), sub: 'ص ض ط ظ' },
      ] },
      { label: l('لا ضد لها', 'Sans opposé'), children: [
        { label: l('الصفير', 'Sifflement'), sub: 'ص ز س' },
        { label: l('القلقلة', 'Rebond'), sub: 'قطب جد' },
        { label: l('اللين', 'Douceur'), sub: 'وْ يْ بعد فتح' },
        { label: l('الانحراف · التكرير · التفشي · الاستطالة', 'Autres'), sub: 'ل ر · ر · ش · ض' },
      ] },
    ] },
    rules: [
      { name: l('الهمس', 'Al-hams'), def: l('جريان النفس عند النطق بالحرف لضعف الاعتماد عليه. حروفه: "فحثه شخص سكت".', 'Le souffle passe : « فحثه شخص سكت ».'), letters: 'ف ح ث هـ ش خ ص س ك ت', examples: [{ t: 'مِن شَرِّ', h: 'ش', ref: 'الفلق 2' }] },
      { name: l('الشدة', 'Ash-shidda'), def: l('انحباس الصوت عند النطق بالحرف الساكن. حروفها: "أجد قط بكت". وحروف التوسط بينهما: "لن عمر".', 'Le son se bloque : « أجد قط بكت » ; intermédiaires : « لن عمر ».') },
      { name: l('الاستعلاء', 'Al-isti‘la’'), def: l('ارتفاع أقصى اللسان عند النطق فيُفخَّم الحرف دائمًا. حروفه: "خص ضغط قظ"، وأقواها حروف الإطباق ص ض ط ظ.', 'Lettres toujours emphatiques : « خص ضغط قظ ».'), examples: [{ t: 'الصِّرَاطَ', h: 'ص', ref: 'الفاتحة 6' }] },
      { name: l('الصفير والتفشي والاستطالة', 'Sifflement, diffusion, allongement'), def: l('الصفير: صوت زائد يشبه صفير الطائر في ص ز س. التفشي: انتشار الهواء في الفم عند الشين. الاستطالة: امتداد الصوت في الضاد من أول حافة اللسان إلى آخرها.', 'ص ز س sifflent ; ش se diffuse ; ض s’allonge.') },
      { name: l('التكرير والانحراف', 'Répétition et déviation'), def: l('التكرير قابلية الراء للارتعاد، والمطلوب إخفاؤه لا إظهاره. الانحراف: ميل الصوت في اللام والراء عن مخرجه.', 'Le ر a tendance à vibrer : on l’évite.') },
    ],
    quiz: [
      { q: l('حروف الاستعلاء مجموعة في:', 'Lettres emphatiques :'), options: [l('قطب جد', 'قطب جد'), l('خص ضغط قظ', 'خص ضغط قظ'), l('يرملون', 'يرملون')], a: 1, why: l('خص ضغط قظ، وتُفخّم دائمًا.', 'Toujours emphatiques.') },
      { q: l('ما الفرق بين الطاء والتاء؟', 'Différence entre ط et ت ?'), options: [l('المخرج', 'Le makhraj'), l('الصفات (الطاء مطبقة مستعلية)', 'Les attributs'), l('لا فرق', 'Aucune')], a: 1, why: l('مخرجهما واحد، والطاء فيها إطباق واستعلاء وجهر.', 'Même makhraj, attributs différents.') },
      { q: l('أي حرف فيه صفة التفشي؟', 'Quelle lettre se diffuse ?'), options: [l('الشين', 'ش'), l('الضاد', 'ض'), l('الراء', 'ر')], a: 0, why: l('التفشي في الشين.', 'Le ش.') },
    ],
  },
  {
    id: 'nun', icon: '🟢', title: l('النون الساكنة والتنوين', 'Noun sakina et tanwin'),
    intro: l('إذا جاءت نون ساكنة (نْ) أو تنوين (ـً ـٍ ـٌ) فانظري إلى الحرف الذي بعدها: له أربعة أحكام.',
      'Après un noun sakin ou un tanwin, regardez la lettre suivante : quatre règles.'),
    map: { label: l('النون الساكنة والتنوين', 'Noun sakina / tanwin'), children: [
      { label: l('الإظهار', 'Izhar'), sub: 'ء هـ ع ح غ خ' },
      { label: l('الإدغام', 'Idgham'), sub: 'يرملون', children: [{ label: l('بغنّة', 'Avec ghunna'), sub: 'ي ن م و' }, { label: l('بلا غنّة', 'Sans ghunna'), sub: 'ل ر' }] },
      { label: l('الإقلاب', 'Iqlab'), sub: 'ب' },
      { label: l('الإخفاء', 'Ikhfa'), sub: '15 حرفًا' },
    ] },
    rules: [
      { name: l('الإظهار الحلقي', 'Izhar'), def: l('إذا جاء بعدها حرف من حروف الحلق الستة نُطقت النون واضحة بلا غنّة زائدة.', 'Devant les 6 lettres de la gorge : noun clair.'), letters: 'ء هـ ع ح غ خ',
        examples: [{ t: 'مَنْ ءَامَنَ', h: 'نْ ءَ', ref: 'البقرة 62' }, { t: 'عَذَابٌ أَلِيمٌ', h: 'ٌ أَ', ref: 'البقرة 10' }, { t: 'مِنْ خَيْرٍ', h: 'نْ خَ', ref: 'البقرة 105' }] },
      { name: l('الإدغام بغنّة', 'Idgham avec ghunna'), def: l('مع حروف "ينمو" تُدغم النون في الحرف التالي مع غنّة بمقدار حركتين. ويُشترط أن يكون في كلمتين؛ فإن كان في كلمة واحدة أُظهرت مثل: الدُّنْيَا، صِنْوَانٌ، قِنْوَانٌ، بُنْيَانٌ.', 'Avec ي ن م و, entre deux mots, avec ghunna de 2 temps. Dans un même mot (الدنيا) : izhar.'), letters: 'ي ن م و',
        examples: [{ t: 'مَن يَقُولُ', h: 'ن يَ', ref: 'البقرة 8' }, { t: 'وُجُوهٌ يَوْمَئِذٍ', h: 'ٌ يَ', ref: 'القيامة 22' }],
        warsh: l('في "يسٓ والقرآن" و"نٓ والقلم": حفص يُظهر النون، وورش يُدغمها في الواو.', 'Dans « يس والقرآن » et « ن والقلم » : Hafs fait izhar, Warsh idgham.') },
      { name: l('الإدغام بلا غنّة', 'Idgham sans ghunna'), def: l('مع اللام والراء تُدغم النون إدغامًا كاملًا بلا غنّة.', 'Avec ل ر : idgham complet sans ghunna.'), letters: 'ل ر',
        examples: [{ t: 'مِّن رَّبِّهِمْ', h: 'ن رَّ', ref: 'البقرة 5' }, { t: 'هُدًى لِّلْمُتَّقِينَ', h: 'ً لِّ', ref: 'البقرة 2' }] },
      { name: l('الإقلاب', 'Iqlab'), def: l('إذا جاء بعدها الباء قُلبت النون ميمًا مخفاة مع غنّة، وتُرسم في المصحف ميم صغيرة (ۢ).', 'Devant ب : le noun devient un mim caché avec ghunna (petit ۢ).'), letters: 'ب',
        examples: [{ t: 'أَنۢبِئْهُم', h: 'نۢب', ref: 'البقرة 33' }, { t: 'سَمِيعٌۢ بَصِيرٌ', h: 'ٌۢ بَ', ref: 'الحج 61' }] },
      { name: l('الإخفاء الحقيقي', 'Ikhfa'), def: l('مع بقية الحروف الخمسة عشر تُنطق النون بين الإظهار والإدغام مع غنّة، ويُهيّأ الفم لنطق الحرف التالي. حروفه في أوائل: صِف ذا ثنا كم جاد شخص قد سما، دُم طيبًا زد في تقى ضع ظالمًا.', 'Les 15 autres lettres : entre izhar et idgham, avec ghunna.'), letters: 'ص ذ ث ك ج ش ق س د ط ز ف ت ض ظ',
        examples: [{ t: 'مِن قَبْلِكَ', h: 'ن قَ', ref: 'البقرة 4' }, { t: 'أَنتُمْ', h: 'نت', ref: 'البقرة 22' }, { t: 'رِيحًا صَرْصَرًا', h: 'ًا صَ', ref: 'فصلت 16' }] },
    ],
    quiz: [
      { q: l('"مِن رَّبِّهِمْ" — ما الحكم؟', '« مِن رَّبِّهِمْ » : quelle règle ?'), options: [l('إخفاء', 'Ikhfa'), l('إدغام بلا غنّة', 'Idgham sans ghunna'), l('إقلاب', 'Iqlab')], a: 1, why: l('النون الساكنة قبل الراء: إدغام بلا غنّة.', 'Noun avant ر.') },
      { q: l('"الدُّنْيَا" — لماذا لا إدغام؟', 'Pourquoi pas d’idgham dans « الدنيا » ?'), options: [l('لأنها في كلمة واحدة', 'Un seul mot'), l('لأن الياء ليست من ينمو', 'ي n’est pas concerné'), l('لأنه وقف', 'Arrêt')], a: 0, why: l('الإدغام يكون بين كلمتين فقط؛ في الكلمة الواحدة يُظهر (إظهار مطلق).', 'L’idgham se fait entre deux mots.') },
      { q: l('النون قبل الباء تُقرأ:', 'Le noun devant ب :'), options: [l('إظهار', 'Izhar'), l('إقلاب ميمًا مع غنّة', 'Iqlab'), l('إدغام', 'Idgham')], a: 1, why: l('الإقلاب حرفه الباء وحدها.', 'Seule ب.') },
      { q: l('"مَنْ ءَامَنَ"', '« مَنْ ءَامَنَ »'), options: [l('إظهار حلقي', 'Izhar'), l('إخفاء', 'Ikhfa'), l('إدغام بغنّة', 'Idgham')], a: 0, why: l('الهمزة من حروف الحلق.', 'ء est une lettre de gorge.') },
    ],
  },
  {
    id: 'mim', icon: '🟣', title: l('الميم الساكنة والغنّة', 'Mim sakina et ghunna'),
    intro: l('الميم الساكنة (مْ) لها ثلاثة أحكام بحسب ما بعدها. والنون والميم المشدّدتان تُنطقان دائمًا بغنّة كاملة بمقدار حركتين.',
      'Le mim sakin : trois règles. Noun et mim avec shadda : toujours ghunna de 2 temps.'),
    map: { label: l('الميم الساكنة', 'Mim sakina'), children: [
      { label: l('الإخفاء الشفوي', 'Ikhfa shafawi'), sub: 'ب' },
      { label: l('إدغام المثلين', 'Idgham mithlayn'), sub: 'م' },
      { label: l('الإظهار الشفوي', 'Izhar shafawi'), sub: 'بقية الحروف' },
      { label: l('الغنّة', 'Ghunna'), sub: 'نّ مّ' },
    ] },
    rules: [
      { name: l('الإخفاء الشفوي', 'Ikhfa shafawi'), def: l('إذا جاء بعد الميم الساكنة باء أُخفيت الميم مع غنّة.', 'Devant ب : mim caché avec ghunna.'), letters: 'ب', examples: [{ t: 'تَرْمِيهِم بِحِجَارَةٍ', h: 'م بِ', ref: 'الفيل 4' }] },
      { name: l('إدغام المثلين الصغير', 'Idgham mithlayn'), def: l('إذا جاء بعدها ميم أُدغمت فيها مع غنّة.', 'Devant م : fusion avec ghunna.'), letters: 'م', examples: [{ t: 'كَم مِّن فِئَةٍ', h: 'م مِّ', ref: 'البقرة 249' }] },
      { name: l('الإظهار الشفوي', 'Izhar shafawi'), def: l('مع بقية الحروف تُظهر الميم، ويُحرص عليه أكثر عند الواو والفاء لقرب المخرج.', 'Avec les autres lettres, surtout و et ف.'), examples: [{ t: 'أَلَمْ تَرَ', h: 'مْ تَ', ref: 'الفيل 1' }, { t: 'هُمْ فِيهَا', h: 'مْ فِ', ref: 'البقرة 25' }],
        warsh: l('صلة ميم الجمع: يصل ورش ميم الجمع بواو إذا جاء بعدها همزة قطع، مثل: "عَلَيْهِمُوٓ ءَأَنذَرْتَهُمْ"، وتُمدّ مدًّا منفصلًا. حفص يُسكّنها.', 'Warsh relie le mim du pluriel par un و devant une hamza (عليهمو ءأنذرتهم) ; Hafs le laisse sakin.') },
      { name: l('النون والميم المشدّدتان', 'Noun et mim avec shadda'), def: l('تُنطقان بغنّة كاملة بمقدار حركتين في كل حال.', 'Ghunna complète de 2 temps.'), examples: [{ t: 'إِنَّ', h: 'نَّ', ref: '' }, { t: 'ثُمَّ', h: 'مَّ', ref: '' }] },
    ],
    quiz: [
      { q: l('"تَرْمِيهِم بِحِجَارَةٍ"', '« تَرْمِيهِم بِحِجَارَةٍ »'), options: [l('إظهار شفوي', 'Izhar'), l('إخفاء شفوي', 'Ikhfa shafawi'), l('إدغام', 'Idgham')], a: 1, why: l('ميم ساكنة بعدها باء.', 'Mim puis ب.') },
      { q: l('عند أي حرفين يُشدَّد الحرص على إظهار الميم؟', 'Devant quelles lettres insister sur l’izhar ?'), options: [l('الواو والفاء', 'و et ف'), l('الباء والميم', 'ب et م'), l('اللام والراء', 'ل et ر')], a: 0, why: l('لقرب مخرجهما أو اتحاده مع الميم.', 'Makhraj proche.') },
      { q: l('مقدار غنّة "إِنَّ"', 'Durée de la ghunna de « إِنَّ »'), options: [l('حركة', '1 temps'), l('حركتان', '2 temps'), l('ست حركات', '6 temps')], a: 1, why: l('الغنّة الكاملة حركتان.', '2 temps.') },
    ],
  },
  {
    id: 'madd', icon: '〰️', title: l('المدود', 'Les prolongations (madd)'),
    intro: l('حروف المد: الألف والواو والياء. المد أصلي (طبيعي، حركتان) أو فرعي بسبب همز أو سكون بعده. "الحركة" = زمن قبض الإصبع أو بسطه.',
      'Madd naturel (2 temps) ou dérivé, causé par une hamza ou un sukun. Un « temps » = plier ou déplier un doigt.'),
    map: { label: l('المدود', 'Madd'), children: [
      { label: l('أصلي (طبيعي)', 'Naturel'), sub: '2' },
      { label: l('بسبب الهمز', 'Par hamza'), children: [{ label: l('متصل', 'Muttasil'), sub: '4–5 · ورش 6' }, { label: l('منفصل', 'Munfasil'), sub: '4–5 · ورش 6' }, { label: l('بدل', 'Badal'), sub: '2 · ورش 2/4/6' }] },
      { label: l('بسبب السكون', 'Par sukun'), children: [{ label: l('عارض للسكون', 'Aarid'), sub: '2/4/6' }, { label: l('لازم', 'Lazim'), sub: '6' }, { label: l('لين', 'Lin'), sub: 'وقفًا' }] },
    ] },
    rules: [
      { name: l('المد الطبيعي', 'Madd tabi‘i'), def: l('حرف مد ليس بعده همز ولا سكون، يُمد حركتين.', 'Sans hamza ni sukun après : 2 temps.'), examples: [{ t: 'قَالَ', h: 'ا', ref: '' }, { t: 'نُوحِيهَا', h: 'وحِي', ref: 'هود 49' }] },
      { name: l('المد المتصل (واجب)', 'Madd muttasil'), def: l('حرف مد بعده همز في الكلمة نفسها. لحفص من الشاطبية 4 أو 5 حركات.', 'Hamza dans le même mot : 4 ou 5 temps (Hafs).'), examples: [{ t: 'جَآءَ', h: 'آء', ref: 'النصر 1' }, { t: 'السَّمَآءِ', h: 'آء', ref: 'البقرة 19' }], warsh: l('ورش (الأزرق): 6 حركات.', 'Warsh : 6 temps.') },
      { name: l('المد المنفصل (جائز)', 'Madd munfasil'), def: l('حرف مد في آخر كلمة وهمز في أول الكلمة التالية. لحفص من الشاطبية 4 أو 5 حركات.', 'Hamza au début du mot suivant : 4 ou 5 temps (Hafs).'), examples: [{ t: 'بِمَآ أُنزِلَ', h: 'آ أُ', ref: 'البقرة 4' }, { t: 'يَآ أَيُّهَا', h: 'آ أَ', ref: 'البقرة 21' }], warsh: l('ورش: 6 حركات.', 'Warsh : 6 temps.') },
      { name: l('مد البدل', 'Madd badal'), def: l('همز قبل حرف المد، مثل: ءَامَنُوا، إِيمَانًا، أُوتُوا. لحفص حركتان.', 'Hamza avant la lettre de madd : 2 temps (Hafs).'), examples: [{ t: 'ءَامَنُوا', h: 'ءَا', ref: 'البقرة 9' }], warsh: l('لورش من طريق الأزرق: القصر والتوسط والإشباع (2/4/6)، ولكلٍّ استثناءات تُتلقى عن الشيخ.', 'Warsh (al-Azraq) : 2, 4 ou 6 temps, avec exceptions.') },
      { name: l('العارض للسكون', 'Madd ‘arid'), def: l('حرف مد بعده حرف سُكّن للوقف، يجوز فيه 2 أو 4 أو 6.', 'Sukun dû à l’arrêt : 2, 4 ou 6.'), examples: [{ t: 'الْعَٰلَمِينَ', h: 'ين', ref: 'الفاتحة 2' }, { t: 'نَسْتَعِينُ', h: 'ين', ref: 'الفاتحة 5' }] },
      { name: l('المد اللازم', 'Madd lazim'), def: l('حرف مد بعده سكون أصلي ثابت وصلًا ووقفًا، يُمد 6 حركات لزومًا. يكون في كلمة (الضَّآلِّينَ) أو في الحروف المقطعة (الٓمٓ).', 'Sukun originel : 6 temps obligatoires (الضالين، الم).'), examples: [{ t: 'وَلَا الضَّآلِّينَ', h: 'آلّ', ref: 'الفاتحة 7' }, { t: 'الٓمٓ', h: 'لٓمٓ', ref: 'البقرة 1' }] },
      { name: l('مد اللين', 'Madd lin'), def: l('واو أو ياء ساكنتان قبلهما فتح، ويُمد عند الوقف 2 أو 4 أو 6.', 'وْ ou يْ après fatha, à l’arrêt : 2, 4 ou 6.'), examples: [{ t: 'خَوْفٍ', h: 'وْ', ref: 'قريش 4' }, { t: 'الْبَيْتِ', h: 'يْ', ref: 'قريش 3' }], warsh: l('اللين المهموز (شَيْءٍ، سَوْءَ): لورش فيه التوسط والإشباع وصلًا ووقفًا.', 'Lin suivi de hamza (شيء) : Warsh prolonge 4 ou 6.') },
    ],
    quiz: [
      { q: l('"بِمَآ أُنزِلَ" — نوع المد', '« بِمَآ أُنزِلَ » : quel madd ?'), options: [l('متصل', 'Muttasil'), l('منفصل', 'Munfasil'), l('لازم', 'Lazim')], a: 1, why: l('الهمز في كلمة تالية.', 'Hamza dans le mot suivant.') },
      { q: l('مقدار المد اللازم', 'Durée du madd lazim'), options: [l('حركتان', '2'), l('4 أو 5', '4 ou 5'), l('6 حركات', '6')], a: 2, why: l('يُمد 6 حركات لزومًا.', '6 temps.') },
      { q: l('المتصل والمنفصل عند ورش:', 'Muttasil et munfasil chez Warsh :'), options: [l('حركتان', '2'), l('6 حركات', '6'), l('4 حركات', '4')], a: 1, why: l('ورش من طريق الأزرق يُشبعهما 6 حركات.', 'Warsh : 6 temps.') },
      { q: l('"ءَامَنُوا" — نوع المد', '« ءامنوا » : quel madd ?'), options: [l('بدل', 'Badal'), l('طبيعي', 'Naturel'), l('عارض', 'Aarid')], a: 0, why: l('الهمز قبل حرف المد.', 'Hamza avant la lettre.') },
    ],
  },
  {
    id: 'qalqala', icon: '💥', title: l('القلقلة', 'Qalqala'),
    intro: l('القلقلة اضطراب الحرف عند سكونه حتى يُسمع له نبرة قوية. حروفها خمسة مجموعة في "قطب جد".', 'Léger rebond des lettres « قطب جد » quand elles portent un sukun.'),
    map: { label: l('القلقلة: قطب جد', 'Qalqala : قطب جد'), children: [
      { label: l('صغرى', 'Mineure'), sub: 'ساكن وسط الكلمة' },
      { label: l('كبرى', 'Majeure'), sub: 'عند الوقف' },
      { label: l('أكبر', 'Maximale'), sub: 'وقف على مشدّد' },
    ] },
    rules: [
      { name: l('الصغرى', 'Mineure'), def: l('إذا كان الحرف ساكنًا في وسط الكلمة أو آخرها وصلًا.', 'Lettre sakina au milieu du mot.'), letters: 'ق ط ب ج د', examples: [{ t: 'يَجْعَلُونَ', h: 'جْ', ref: 'البقرة 19' }, { t: 'يَقْطَعُونَ', h: 'قْ', ref: 'البقرة 27' }] },
      { name: l('الكبرى', 'Majeure'), def: l('إذا سُكّن الحرف للوقف في آخر الكلمة، وهي أوضح.', 'À l’arrêt en fin de mot : plus nette.'), examples: [{ t: 'الْفَلَقِ', h: 'قِ', ref: 'الفلق 1' }, { t: 'مُحِيطٌ', h: 'طٌ', ref: 'البروج 20' }] },
      { name: l('الأكبر', 'Maximale'), def: l('إذا وقفتِ على حرف قلقلة مشدّد، وهي أقوى الدرجات.', 'Arrêt sur une lettre de qalqala avec shadda.'), examples: [{ t: 'وَتَبَّ', h: 'بَّ', ref: 'المسد 1' }, { t: 'الْحَقُّ', h: 'قُّ', ref: '' }] },
    ],
    quiz: [
      { q: l('حروف القلقلة:', 'Lettres de qalqala :'), options: [l('قطب جد', 'قطب جد'), l('ينمو', 'ينمو'), l('فحثه شخص سكت', 'فحثه شخص سكت')], a: 0, why: l('خمسة: ق ط ب ج د.', 'ق ط ب ج د.') },
      { q: l('الوقف على "الْفَلَقِ" قلقلة:', 'Arrêt sur « الفلق » :'), options: [l('صغرى', 'Mineure'), l('كبرى', 'Majeure'), l('لا قلقلة', 'Aucune')], a: 1, why: l('قاف سُكّنت للوقف في آخر الكلمة.', 'ق en fin de mot à l’arrêt.') },
    ],
  },
  {
    id: 'lam', icon: '🔠', title: l('اللامات والتفخيم', 'Les lam et l’emphase'),
    intro: l('التفخيم تسمين صوت الحرف، والترقيق تنحيفه. حروف الاستعلاء مفخّمة دائمًا، والألف تتبع ما قبلها، واللام والراء تُفخّمان في أحوال وتُرقّقان في أخرى.',
      'Emphase et allègement : les lettres hautes toujours emphatiques ; l’alif suit la lettre d’avant ; ل et ر selon le cas.'),
    map: { label: l('اللامات', 'Les lam'), children: [
      { label: l('لام التعريف', 'Lam de l’article'), children: [{ label: l('قمرية تُظهر', 'Lunaire'), sub: 'ابغ حجك وخف عقيمه' }, { label: l('شمسية تُدغم', 'Solaire'), sub: 'بقية الحروف' }] },
      { label: l('لام لفظ الجلالة', 'Lam d’Allah'), children: [{ label: l('تُفخّم', 'Emphatique'), sub: 'بعد فتح أو ضم' }, { label: l('تُرقّق', 'Légère'), sub: 'بعد كسر' }] },
      { label: l('تغليظ اللام (ورش)', 'Taghlidh (Warsh)'), sub: 'بعد ص ط ظ' },
    ] },
    rules: [
      { name: l('اللام القمرية', 'Lam lunaire'), def: l('تُظهر لام "ال" إذا جاء بعدها حرف من: ابغ حجك وخف عقيمه.', 'Lam prononcé devant « ابغ حجك وخف عقيمه ».'), examples: [{ t: 'الْقَمَرِ', h: 'لْق', ref: 'القمر 1' }, { t: 'الْحَمْدُ', h: 'لْح', ref: 'الفاتحة 2' }] },
      { name: l('اللام الشمسية', 'Lam solaire'), def: l('تُدغم لام "ال" في الحرف التالي فلا تُنطق، ويُشدَّد الحرف بعدها.', 'Le lam s’assimile, la lettre suivante prend une shadda.'), examples: [{ t: 'الشَّمْسِ', h: 'ش', ref: 'الشمس 1' }, { t: 'الرَّحْمَٰنِ', h: 'ر', ref: 'الفاتحة 3' }] },
      { name: l('لام لفظ الجلالة', 'Lam du nom Allah'), def: l('تُفخّم إذا سبقها فتح أو ضم، وتُرقّق إذا سبقها كسر.', 'Emphatique après a/ou, légère après i.'), examples: [{ t: 'قَالَ اللَّهُ', h: 'لَّ', ref: 'آل عمران 55' }, { t: 'رَسُولُ اللَّهِ', h: 'لَّ', ref: 'الفتح 29' }, { t: 'بِسْمِ اللَّهِ', h: 'لَّ', ref: 'الفاتحة 1' }] },
      { name: l('تغليظ اللام عند ورش', 'Taghlidh chez Warsh'), def: l('يغلّظ ورش (الأزرق) اللام المفتوحة إذا سبقها صاد أو طاء أو ظاء مفتوحة أو ساكنة. حفص يرقّقها.', 'Warsh épaissit le lam ouvert après ص ط ظ (ouverts ou sakin) ; Hafs non.'), examples: [{ t: 'الصَّلَوٰةَ', h: 'لَ', ref: 'البقرة 3' }, { t: 'ظَلَمُوا', h: 'لَ', ref: 'البقرة 59' }, { t: 'مَطْلَعِ', h: 'لَ', ref: 'القدر 5' }],
        warsh: l('هذا الحكم خاص بورش؛ ولا تغليظ عند حفص.', 'Propre à Warsh.') },
    ],
    quiz: [
      { q: l('"بِسْمِ اللَّهِ" — لام الجلالة', '« بسم الله » : le lam'), options: [l('مفخّمة', 'Emphatique'), l('مرقّقة', 'Légère')], a: 1, why: l('سبقها كسر.', 'Précédé d’un i.') },
      { q: l('"الشَّمْسِ" — اللام', '« الشمس » : le lam'), options: [l('قمرية تُظهر', 'Lunaire'), l('شمسية تُدغم', 'Solaire')], a: 1, why: l('الشين من الحروف الشمسية.', 'ش est solaire.') },
      { q: l('تغليظ اللام في "الصَّلَوٰةَ" عند:', 'Lam épais dans « الصلاة » chez :'), options: [l('حفص', 'Hafs'), l('ورش', 'Warsh'), l('كليهما', 'Les deux')], a: 1, why: l('التغليظ من أصول ورش.', 'Règle de Warsh.') },
    ],
  },
  {
    id: 'ra', icon: '🔁', title: l('أحكام الراء', 'Le ra'),
    intro: l('الراء تُفخّم أحيانًا وتُرقّق أحيانًا بحسب حركتها وما قبلها وما بعدها.', 'Le ر est emphatique ou léger selon sa voyelle et son entourage.'),
    map: { label: l('الراء', 'Ra'), children: [
      { label: l('تُفخّم', 'Emphatique'), sub: 'رَ رُ · ساكنة بعد فتح/ضم · بعد كسر عارض · قبل استعلاء' },
      { label: l('تُرقّق', 'Légère'), sub: 'رِ · ساكنة بعد كسر أصلي' },
      { label: l('ورش', 'Warsh'), sub: 'ترقيق رَ رُ بعد كسر أو ياء ساكنة' },
    ] },
    rules: [
      { name: l('التفخيم', 'Emphase'), def: l('إذا كانت مفتوحة أو مضمومة، أو ساكنة بعد فتح أو ضم، أو ساكنة بعد كسر عارض (همزة وصل)، أو ساكنة بعد كسر وبعدها حرف استعلاء غير مكسور.', 'Ouverte/fermée, sakina après a/ou, après i accidentel, ou devant une lettre haute.'),
        examples: [{ t: 'رَبِّ', h: 'رَ', ref: 'الفاتحة 2' }, { t: 'مَرْيَمَ', h: 'رْ', ref: 'آل عمران 36' }, { t: 'ارْجِعُوا', h: 'رْ', ref: 'يوسف 81' }, { t: 'مِرْصَادًا', h: 'رْ', ref: 'النبأ 21' }] },
      { name: l('الترقيق', 'Allègement'), def: l('إذا كانت مكسورة، أو ساكنة بعد كسر أصلي وليس بعدها حرف استعلاء.', 'Avec kasra, ou sakina après un i originel sans lettre haute après.'), examples: [{ t: 'رِجَالٌ', h: 'رِ', ref: 'النور 37' }, { t: 'فِرْعَوْنَ', h: 'رْ', ref: 'البقرة 49' }] },
      { name: l('الراء عند ورش', 'Le ra chez Warsh'), def: l('يرقّق ورش (الأزرق) الراء المفتوحة والمضمومة إذا سبقها كسر لازم أو ياء ساكنة، مع استثناءات (منها ما بعده حرف استعلاء أو تكرّرت فيه الراء).', 'Warsh allège ر ouvert/fermé après un i ou un ي sakin, avec exceptions.'),
        examples: [{ t: 'خَبِيرًا', h: 'رً', ref: 'النساء 35' }, { t: 'بَصِيرًا', h: 'رً', ref: 'النساء 58' }], warsh: l('حفص يفخّم هذه الراءات.', 'Hafs les rend emphatiques.') },
    ],
    quiz: [
      { q: l('"فِرْعَوْنَ" — الراء', '« فرعون » : le ra'), options: [l('مفخّمة', 'Emphatique'), l('مرقّقة', 'Légère')], a: 1, why: l('ساكنة بعد كسر أصلي وليس بعدها استعلاء.', 'Sakina après i originel.') },
      { q: l('"ارْجِعُوا" — الراء', '« ارجعوا » : le ra'), options: [l('مفخّمة', 'Emphatique'), l('مرقّقة', 'Légère')], a: 0, why: l('الكسر قبلها عارض (همزة وصل).', 'Le i avant est accidentel.') },
      { q: l('"خَبِيرًا" عند ورش', '« خبيرا » chez Warsh'), options: [l('مفخّمة', 'Emphatique'), l('مرقّقة', 'Légère')], a: 1, why: l('سبقتها ياء ساكنة.', 'Précédée d’un ي sakin.') },
    ],
  },
  {
    id: 'waqf', icon: '⏸️', title: l('الوقف والابتداء', 'Arrêt et reprise'),
    intro: l('الوقف قطع الصوت زمنًا يُتنفس فيه بنيّة استئناف القراءة. يُختار موضعه بحسب المعنى، ويُبتدأ بما لا يُفسده.',
      'S’arrêter pour respirer en gardant le sens ; reprendre là où le sens est complet.'),
    map: { label: l('الوقف', 'Arrêt'), children: [
      { label: l('أنواعه', 'Types'), sub: 'تام · كافٍ · حسن · قبيح' },
      { label: l('علامات حفص', 'Signes (Hafs)'), sub: 'مـ · لا · ج · صلى · قلى · ∴' },
      { label: l('علامة ورش', 'Signe (Warsh)'), sub: 'صه (وقف الهبطي)' },
      { label: l('كيف أقف', 'Comment'), sub: 'سكون · روم · إشمام' },
    ] },
    rules: [
      { name: l('أنواع الوقف', 'Types d’arrêt'), def: l('تام: لا تعلّق لما بعده بما قبله لفظًا ولا معنى. كافٍ: تعلّق في المعنى فقط. حسن: كلام مفيد لكن ما بعده متعلّق به لفظًا. قبيح: لا يُفهم منه المعنى أو يُفسده، مثل الوقف على "لَا تَقْرَبُوا الصَّلَوٰةَ".', 'Complet, suffisant, bon, laid (qui casse le sens).') },
      { name: l('علامات المصحف (حفص)', 'Signes (Hafs)'), def: l('مـ: وقف لازم. لا: لا تقفي. ج: يجوز الوقف والوصل. صلى: الوصل أولى. قلى: الوقف أولى. ∴ ∴: تعانق، قفي على أحدهما لا كليهما.', 'مـ obligatoire, لا interdit, ج permis, صلى lier de préférence, قلى s’arrêter de préférence, ∴ un des deux.') },
      { name: l('الوقف في مصحف ورش', 'Arrêts du mushaf Warsh'), def: l('مصاحف رواية ورش في المغرب العربي تضع علامة واحدة "صه" على مواضع الوقف المختارة وفق وقوف الإمام الهبطي.', 'Les mushafs Warsh du Maghreb utilisent un seul signe « صه » (arrêts d’al-Habti).'), warsh: l('اتّبعي علامة صه في مصحفك.', 'Suivez le signe صه.') },
      { name: l('كيفية الوقف', 'Comment s’arrêter'), def: l('يُوقف بالسكون غالبًا. التاء المربوطة تُقلب هاء (رَحْمَهْ). تنوين الفتح يُبدَل ألفًا (عَلِيمَا). ويجوز الروم والإشمام في المضموم، والروم في المكسور.', 'Sukun ; ة → ه ; tanwin fath → alif ; rawm et ishmam possibles.'), examples: [{ t: 'عَلِيمًا حَكِيمًا', h: 'مًا', ref: 'النساء 11' }] },
    ],
    quiz: [
      { q: l('علامة "قلى" تعني:', '« قلى » signifie :'), options: [l('الوصل أولى', 'Lier de préférence'), l('الوقف أولى', 'S’arrêter de préférence'), l('وقف ممنوع', 'Arrêt interdit')], a: 1, why: l('قلى: الوقف أولى.', 'Arrêt préférable.') },
      { q: l('عند الوقف على "حَكِيمًا" نقرأ:', 'Arrêt sur « حكيما » :'), options: [l('حَكِيمْ', 'hakim'), l('حَكِيمَا', 'hakima'), l('حَكِيمَنْ', 'hakiman')], a: 1, why: l('تنوين الفتح يُبدل ألفًا.', 'Tanwin fath → alif.') },
      { q: l('العلامة المعتمدة في مصاحف ورش المغاربية:', 'Signe des mushafs Warsh :'), options: [l('مـ', 'مـ'), l('صه', 'صه'), l('ج', 'ج')], a: 1, why: l('صه وفق وقوف الهبطي.', 'صه, arrêts d’al-Habti.') },
    ],
  },
]
