// Built-in adhkar & duas. Each entry keeps its reference internally (shown discreetly), text is read inside the app.
// Quranic entries are NOT typed by hand: they are rendered from the mushaf data by reference (q).
// Counts are included ONLY where a source states them; otherwise the counter is open (target null).
// ⚠ Content review: see docs/CONTENT_REVIEW.md before public release.
export interface Dhikr { id: string; cat: string; text?: string; q?: { s: number; a: number; to?: number }; target?: number | null; ref: string }

export const DHIKR_CATEGORIES = ['morning', 'evening', 'sleep', 'waking', 'after_prayer', 'tasbih', 'quran_duas', 'prophets_duas', 'rida_tawakkul', 'special', 'personal'] as const

export const ADHKAR: Dhikr[] = [
  // ── morning ──
  { id: 'm_kursi', cat: 'morning', q: { s: 2, a: 255 }, target: 1, ref: 'النسائي في عمل اليوم والليلة' },
  { id: 'm_ikhlas', cat: 'morning', q: { s: 112, a: 1, to: 4 }, target: 3, ref: 'أبو داود 5082، الترمذي 3575' },
  { id: 'm_falaq', cat: 'morning', q: { s: 113, a: 1, to: 5 }, target: 3, ref: 'أبو داود 5082، الترمذي 3575' },
  { id: 'm_nas', cat: 'morning', q: { s: 114, a: 1, to: 6 }, target: 3, ref: 'أبو داود 5082، الترمذي 3575' },
  { id: 'm_asbahna', cat: 'morning', text: 'أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ، رَبِّ أَسْأَلُكَ خَيْرَ مَا فِي هَٰذَا الْيَوْمِ وَخَيْرَ مَا بَعْدَهُ، وَأَعُوذُ بِكَ مِنْ شَرِّ مَا فِي هَٰذَا الْيَوْمِ وَشَرِّ مَا بَعْدَهُ، رَبِّ أَعُوذُ بِكَ مِنَ الْكَسَلِ وَسُوءِ الْكِبَرِ، رَبِّ أَعُوذُ بِكَ مِنْ عَذَابٍ فِي النَّارِ وَعَذَابٍ فِي الْقَبْرِ', target: 1, ref: 'مسلم 2723' },
  { id: 'm_bika', cat: 'morning', text: 'اللَّهُمَّ بِكَ أَصْبَحْنَا، وَبِكَ أَمْسَيْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ النُّشُورُ', target: 1, ref: 'الترمذي 3391' },
  { id: 'm_sayyid', cat: 'morning', text: 'اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَٰهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَىٰ عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ، وَأَبُوءُ بِذَنْبِي فَاغْفِرْ لِي، فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ', target: 1, ref: 'البخاري 6306 (سيد الاستغفار)' },
  { id: 'm_bismillah', cat: 'morning', text: 'بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ', target: 3, ref: 'أبو داود 5088، الترمذي 3388' },
  { id: 'm_raditu', cat: 'morning', text: 'رَضِيتُ بِاللَّهِ رَبًّا، وَبِالْإِسْلَامِ دِينًا، وَبِمُحَمَّدٍ ﷺ نَبِيًّا', target: 3, ref: 'أبو داود 5072' },
  { id: 'm_afini', cat: 'morning', text: 'اللَّهُمَّ عَافِنِي فِي بَدَنِي، اللَّهُمَّ عَافِنِي فِي سَمْعِي، اللَّهُمَّ عَافِنِي فِي بَصَرِي، لَا إِلَٰهَ إِلَّا أَنْتَ', target: 3, ref: 'أبو داود 5090' },
  { id: 'm_hayy', cat: 'morning', text: 'يَا حَيُّ يَا قَيُّومُ بِرَحْمَتِكَ أَسْتَغِيثُ، أَصْلِحْ لِي شَأْنِي كُلَّهُ، وَلَا تَكِلْنِي إِلَىٰ نَفْسِي طَرْفَةَ عَيْنٍ', target: 1, ref: 'النسائي في الكبرى، الحاكم' },
  { id: 'm_subhan100', cat: 'morning', text: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ', target: 100, ref: 'مسلم 2692' },
  { id: 'm_tahlil100', cat: 'morning', text: 'لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ', target: 100, ref: 'البخاري 3293، مسلم 2691 (في اليوم)' },
  // ── evening ──
  { id: 'e_kursi', cat: 'evening', q: { s: 2, a: 255 }, target: 1, ref: 'النسائي في عمل اليوم والليلة' },
  { id: 'e_baqara_end', cat: 'evening', q: { s: 2, a: 285, to: 286 }, target: 1, ref: 'البخاري 5009، مسلم 807 (في الليلة)' },
  { id: 'e_ikhlas', cat: 'evening', q: { s: 112, a: 1, to: 4 }, target: 3, ref: 'أبو داود 5082، الترمذي 3575' },
  { id: 'e_falaq', cat: 'evening', q: { s: 113, a: 1, to: 5 }, target: 3, ref: 'أبو داود 5082، الترمذي 3575' },
  { id: 'e_nas', cat: 'evening', q: { s: 114, a: 1, to: 6 }, target: 3, ref: 'أبو داود 5082، الترمذي 3575' },
  { id: 'e_amsayna', cat: 'evening', text: 'أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ، رَبِّ أَسْأَلُكَ خَيْرَ مَا فِي هَٰذِهِ اللَّيْلَةِ وَخَيْرَ مَا بَعْدَهَا، وَأَعُوذُ بِكَ مِنْ شَرِّ مَا فِي هَٰذِهِ اللَّيْلَةِ وَشَرِّ مَا بَعْدَهَا، رَبِّ أَعُوذُ بِكَ مِنَ الْكَسَلِ وَسُوءِ الْكِبَرِ، رَبِّ أَعُوذُ بِكَ مِنْ عَذَابٍ فِي النَّارِ وَعَذَابٍ فِي الْقَبْرِ', target: 1, ref: 'مسلم 2723' },
  { id: 'e_bika', cat: 'evening', text: 'اللَّهُمَّ بِكَ أَمْسَيْنَا، وَبِكَ أَصْبَحْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ الْمَصِيرُ', target: 1, ref: 'الترمذي 3391' },
  { id: 'e_sayyid', cat: 'evening', text: 'اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَٰهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَىٰ عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ، وَأَبُوءُ بِذَنْبِي فَاغْفِرْ لِي، فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ', target: 1, ref: 'البخاري 6306 (سيد الاستغفار)' },
  { id: 'e_bismillah', cat: 'evening', text: 'بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ', target: 3, ref: 'أبو داود 5088، الترمذي 3388' },
  { id: 'e_raditu', cat: 'evening', text: 'رَضِيتُ بِاللَّهِ رَبًّا، وَبِالْإِسْلَامِ دِينًا، وَبِمُحَمَّدٍ ﷺ نَبِيًّا', target: 3, ref: 'أبو داود 5072' },
  { id: 'e_kalimat', cat: 'evening', text: 'أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ', target: null, ref: 'مسلم 2709' },
  { id: 'e_subhan100', cat: 'evening', text: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ', target: 100, ref: 'مسلم 2692' },
  // ── sleep ──
  { id: 's_bismika', cat: 'sleep', text: 'بِاسْمِكَ اللَّهُمَّ أَمُوتُ وَأَحْيَا', target: 1, ref: 'البخاري 6324' },
  { id: 's_kursi', cat: 'sleep', q: { s: 2, a: 255 }, target: 1, ref: 'البخاري 2311' },
  { id: 's_ikhlas', cat: 'sleep', q: { s: 112, a: 1, to: 4 }, target: 3, ref: 'البخاري 5017' },
  { id: 's_falaq', cat: 'sleep', q: { s: 113, a: 1, to: 5 }, target: 3, ref: 'البخاري 5017' },
  { id: 's_nas', cat: 'sleep', q: { s: 114, a: 1, to: 6 }, target: 3, ref: 'البخاري 5017' },
  { id: 's_subhan', cat: 'sleep', text: 'سُبْحَانَ اللَّهِ', target: 33, ref: 'البخاري 3705، مسلم 2727' },
  { id: 's_hamd', cat: 'sleep', text: 'الْحَمْدُ لِلَّهِ', target: 33, ref: 'البخاري 3705، مسلم 2727' },
  { id: 's_takbir', cat: 'sleep', text: 'اللَّهُ أَكْبَرُ', target: 34, ref: 'البخاري 3705، مسلم 2727' },
  // ── waking ──
  { id: 'w_hamd', cat: 'waking', text: 'الْحَمْدُ لِلَّهِ الَّذِي أَحْيَانَا بَعْدَ مَا أَمَاتَنَا وَإِلَيْهِ النُّشُورُ', target: 1, ref: 'البخاري 6312' },
  // ── after prayer ──
  { id: 'p_istighfar', cat: 'after_prayer', text: 'أَسْتَغْفِرُ اللَّهَ', target: 3, ref: 'مسلم 591' },
  { id: 'p_salam', cat: 'after_prayer', text: 'اللَّهُمَّ أَنْتَ السَّلَامُ وَمِنْكَ السَّلَامُ، تَبَارَكْتَ يَا ذَا الْجَلَالِ وَالْإِكْرَامِ', target: 1, ref: 'مسلم 591' },
  { id: 'p_subhan', cat: 'after_prayer', text: 'سُبْحَانَ اللَّهِ', target: 33, ref: 'مسلم 597' },
  { id: 'p_hamd', cat: 'after_prayer', text: 'الْحَمْدُ لِلَّهِ', target: 33, ref: 'مسلم 597' },
  { id: 'p_takbir', cat: 'after_prayer', text: 'اللَّهُ أَكْبَرُ', target: 33, ref: 'مسلم 597' },
  { id: 'p_tamam', cat: 'after_prayer', text: 'لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ', target: 1, ref: 'مسلم 597 (تمام المائة)' },
  { id: 'p_kursi', cat: 'after_prayer', q: { s: 2, a: 255 }, target: 1, ref: 'النسائي في الكبرى' },
  // ── tasbih (open counters unless a number is narrated) ──
  { id: 't_subhan_azim', cat: 'tasbih', text: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، سُبْحَانَ اللَّهِ الْعَظِيمِ', target: null, ref: 'البخاري 6406، مسلم 2694' },
  { id: 't_hawqala', cat: 'tasbih', text: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ', target: null, ref: 'البخاري 4205، مسلم 2704' },
  { id: 't_istighfar', cat: 'tasbih', text: 'أَسْتَغْفِرُ اللَّهَ وَأَتُوبُ إِلَيْهِ', target: null, ref: 'البخاري 6307' },
  { id: 't_salat', cat: 'tasbih', text: 'اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَىٰ نَبِيِّنَا مُحَمَّدٍ', target: null, ref: 'مسلم 408 (فضل الصلاة على النبي ﷺ)' },
  { id: 't_baqiyat', cat: 'tasbih', text: 'سُبْحَانَ اللَّهِ، وَالْحَمْدُ لِلَّهِ، وَلَا إِلَٰهَ إِلَّا اللَّهُ، وَاللَّهُ أَكْبَرُ', target: null, ref: 'مسلم 2137' },
  // ── Quranic duas (rendered from the mushaf) ──
  { id: 'qd_2_201', cat: 'quran_duas', q: { s: 2, a: 201 }, ref: 'البقرة 201' },
  { id: 'qd_2_286', cat: 'quran_duas', q: { s: 2, a: 286 }, ref: 'البقرة 286' },
  { id: 'qd_3_8', cat: 'quran_duas', q: { s: 3, a: 8 }, ref: 'آل عمران 8' },
  { id: 'qd_25_74', cat: 'quran_duas', q: { s: 25, a: 74 }, ref: 'الفرقان 74' },
  { id: 'qd_20_114', cat: 'quran_duas', q: { s: 20, a: 114 }, ref: 'طه 114' },
  { id: 'qd_17_24', cat: 'quran_duas', q: { s: 17, a: 24 }, ref: 'الإسراء 24' },
  { id: 'qd_14_40', cat: 'quran_duas', q: { s: 14, a: 40, to: 41 }, ref: 'إبراهيم 40-41' },
  // ── prophets' duas ──
  { id: 'pd_adam', cat: 'prophets_duas', q: { s: 7, a: 23 }, ref: 'الأعراف 23 — آدم وحواء عليهما السلام' },
  { id: 'pd_yunus', cat: 'prophets_duas', q: { s: 21, a: 87 }, ref: 'الأنبياء 87 — يونس عليه السلام' },
  { id: 'pd_ayyub', cat: 'prophets_duas', q: { s: 21, a: 83 }, ref: 'الأنبياء 83 — أيوب عليه السلام' },
  { id: 'pd_musa_sadr', cat: 'prophets_duas', q: { s: 20, a: 25, to: 28 }, ref: 'طه 25-28 — موسى عليه السلام' },
  { id: 'pd_musa_faqir', cat: 'prophets_duas', q: { s: 28, a: 24 }, ref: 'القصص 24 — موسى عليه السلام' },
  { id: 'pd_zakariya', cat: 'prophets_duas', q: { s: 3, a: 38 }, ref: 'آل عمران 38 — زكريا عليه السلام' },
  { id: 'pd_ibrahim', cat: 'prophets_duas', q: { s: 14, a: 40 }, ref: 'إبراهيم 40 — إبراهيم عليه السلام' },
  // ── rida & tawakkul ayat ──
  { id: 'rt_65_3', cat: 'rida_tawakkul', q: { s: 65, a: 3 }, ref: 'الطلاق 3' },
  { id: 'rt_3_173', cat: 'rida_tawakkul', q: { s: 3, a: 173 }, ref: 'آل عمران 173' },
  { id: 'rt_9_51', cat: 'rida_tawakkul', q: { s: 9, a: 51 }, ref: 'التوبة 51' },
  { id: 'rt_94_5', cat: 'rida_tawakkul', q: { s: 94, a: 5, to: 6 }, ref: 'الشرح 5-6' },
  { id: 'rt_13_28', cat: 'rida_tawakkul', q: { s: 13, a: 28 }, ref: 'الرعد 28' },
  { id: 'rt_93_5', cat: 'rida_tawakkul', q: { s: 93, a: 5 }, ref: 'الضحى 5' },
  { id: 'rt_39_53', cat: 'rida_tawakkul', q: { s: 39, a: 53 }, ref: 'الزمر 53' },
  { id: 'rt_2_186', cat: 'rida_tawakkul', q: { s: 2, a: 186 }, ref: 'البقرة 186' },
  // ── special duas ──
  { id: 'sp_afw', cat: 'special', text: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي الدُّنْيَا وَالْآخِرَةِ', target: null, ref: 'أبو داود 5074، ابن ماجه 3871' },
  { id: 'sp_muqallib', cat: 'special', text: 'يَا مُقَلِّبَ الْقُلُوبِ ثَبِّتْ قَلْبِي عَلَىٰ دِينِكَ', target: null, ref: 'الترمذي 2140' },
  { id: 'sp_afuww', cat: 'special', text: 'اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي', target: null, ref: 'الترمذي 3513' },
]

/** Rakaat shown on prayer cards. Fard counts are fixed; sunan are customizable by the user. */
export const FARD = [
  { key: 'fajr', rakaat: 2 }, { key: 'dhuhr', rakaat: 4 }, { key: 'asr', rakaat: 4 }, { key: 'maghrib', rakaat: 3 }, { key: 'isha', rakaat: 4 },
] as const
// Default rawatib (12 rak'ah, hadith of Umm Habiba — Muslim 728; detail in At-Tirmidhi 415). User can enable/disable/change.
export const DEFAULT_SUNAN = [
  { key: 'sunnah_fajr', prayer: 'fajr', when: 'before', rakaat: 2 },
  { key: 'sunnah_dhuhr_before', prayer: 'dhuhr', when: 'before', rakaat: 4 },
  { key: 'sunnah_dhuhr_after', prayer: 'dhuhr', when: 'after', rakaat: 2 },
  { key: 'sunnah_maghrib_after', prayer: 'maghrib', when: 'after', rakaat: 2 },
  { key: 'sunnah_isha_after', prayer: 'isha', when: 'after', rakaat: 2 },
  { key: 'witr', prayer: 'isha', when: 'after', rakaat: 1 },
  { key: 'duha', prayer: 'dhuhr', when: 'before', rakaat: 2 },
]
