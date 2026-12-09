# ما اكتمل وما بقي — همسة لذاتي v0.1

## نتائج الاختبارات الآلية (31/31 ناجحة)
`npm test` — Vitest:
- **schema.test.ts (6)**: المخطط يُطبّق مرتين دون خطأ؛ RLS يعزل المستخدمين؛ version يزيد والتحديث القديم يُرفض؛ الإدراج المكرر لا يُنشئ نسخة؛ agenda_view بلا نسخ؛ المتبقي من الدين محسوب من الدفعات؛ الحذف الصلب ممنوع.
- **logic.test.ts (16)**: التأجيل يحفظ التاريخ الأصلي والسجل ويُعدّ مرة واحدة؛ المواعيد الثابتة لا تُرحَّل؛ العادات مستقلة يوميًا؛ التكرار الأسبوعي/الشهري؛ العذر والراحة ليسا فشلًا؛ تعارض المواعيد؛ قواعد العداد؛ ترقيم حفص (6236) وورش (6214) مستقل؛ الاتجاه العكسي بكل المقادير؛ تغيير الوتيرة لا يمس الإنجاز؛ مواقيت الصلاة والتوقيت الصيفي.
- **sync.test.ts (7)**: هاتف ← آيباد؛ عدم عرض «محفوظ» دون اتصال؛ إعادة المحاولة دون تكرار؛ تعارض ظاهر بلا كتابة صامتة؛ مصدر واحد للعروض؛ حذف واسترجاع؛ صندوق الإرسال يبقى بعد إعادة التحميل.
- **i18n.test.ts (2)**: كل مفتاح عربي له فرنسي، وكل مفتاح مستخدم موجود.

اختبار متصفح (Chrome بلا واجهة، وضع الاختبار، 390px و820px): إضافة مهمة وتأجيلها، الشعور، الأسبوع والشهر، الأذكار، مصحف حفص وورش، خطة حفظ من قصار السور بنصف صفحة، «أتممت حتى هذه الآية»، استعادة الموضع بعد إعادة التحميل، الواجهة بالفرنسية. بلا أخطاء في الـ console.

## اختبارات القبول (القسم 22)
| # | السيناريو | الحالة |
|---|---|---|
| 1 | شعور على الهاتف يظهر على الآيباد | ✅ آليًا بخادم اختبار — ⏳ يحتاج تأكيدًا على Supabase الحقيقي |
| 2 | موعد ابنتي في العائلة والتقويم والفترة | ✅ |
| 3 | التعديل من أي عرض يحدّث البقية | ✅ |
| 4 | التأجيل يحفظ الأصل والسجل | ✅ |
| 5 | العادة لا تمحو أمس ولا تتضاعف | ✅ |
| 6 | تم يغلق العداد / المستهدف يُكمل تلقائيًا | ✅ |
| 7 | العودة لنفس الآية بعد الإغلاق | ✅ |
| 8 | استقلال حفص/ورش والمسارات الأربعة | ✅ |
| 9 | الحفظ من قصار السور بالصفحة والنصف والآيات | ✅ |
| 10 | تغيير الوتيرة دون فقد الإنجاز | ✅ |
| 11 | خطوة مسار تظهر في الأجندة وتحدّث التقدّم | ✅ |
| 12 | تعثّر ثم عودة دون اختفاء المحاولة | ✅ |
| 13 | العذر والراحة منفصلان عن عدم الإنجاز | ✅ |
| 14 | أرقام الرسوم تطابق السجلات | ✅ (كل رقم قابل للضغط ← سجلاته) |
| 15 | لا تضيع الكتابة عند التنقل | ✅ الحفظ التلقائي + حفظ عند المغادرة |
| 16 | انقطاع الاتصال والتعديلات المتزامنة | ✅ آليًا — ⏳ تأكيد على الخادم الحقيقي |
| 17 | عربي وفرنسي على الهاتف والآيباد | ✅ |
| 18 | الإشعارات وفق الإذن دون تكرار | ⚠️ جزئي: داخل التطبيق فقط وهو مفتوح. الإشعار عند الإغلاق غير منفّذ |

## الخصوصية (v0.2)
- تشفير طرفي على الجهاز + مفتاح استرداد + فتح عبر كلمة المرور؛ اختبار يثبت أن الخادم لا يرى النصوص ولا المبالغ ولا الصور (e2ee.test.ts، 6 اختبارات).
- يبقى غير مشفّر: التواريخ والحالات وتقدّم القرآن وعدّادات الأذكار وسجل الصلوات (لازمة للمزامنة، ولا تحوي نصوصًا شخصية).
- النسخة المحلية على الجهاز غير مشفّرة أثناء الاستخدام، وتُمحى عند الخروج.
- قبل الإطلاق: التحقق بخطوتين، وحماية التسجيل من الحسابات الآلية (CAPTCHA)، وإكمال هوية الناشر وبريد التواصل في سياسة الخصوصية، ومراجعة قانونية RGPD.

## ما لم يكتمل (بصراحة)
1. **الإشعارات عند إغلاق التطبيق**: منفّذة (v0.3) بنصوص مشفّرة تُفتح على الجهاز؛ تحتاج تفعيل 003 ومفاتيح Vercel ثم اختبارًا على جهاز حقيقي. تشغيل الأذان غير منفّذ.
2. **Apple Calendar — المزامنة المستمرة**: المنفّذ تصدير `.ics` لمرة واحدة فقط. رابط الاشتراك المتجدد يحتاج نقطة خادم.
3. **Realtime**: المزامنة بين الأجهزة تتم بالسحب (عند فتح التطبيق، والعودة إليه، وكل 45 ثانية)، وليست فورية.
4. **علامات الوقف** في نص المصحف لا تُعرض بعد؛ النص والتشكيل والترقيم والصفحات من بيانات مجمع الملك فهد.
5. **الطقس التلقائي**: يدوي فقط.
6. **المحتوى الديني** يحتاج مراجعة شرعية قبل النشر العام (انظر CONTENT_REVIEW.md). مكتبة الوصفات 16 وصفة كبداية.
7. **Airtable / Notion**: غير منفّذة (اختيارية).
8. **الترحيل**: لا توجد نسخة سابقة، فلا ترحيل.
9. **حجم الحزمة**: ملف JS واحد بحجم 700 كيلوبايت تقريبًا (200 كيلوبايت مضغوطًا)، ويمكن تقسيمه لاحقًا.

## v0.3
- التحقق بخطوتين (TOTP) مع فرضه في قاعدة البيانات عبر سياسات RLS مقيِّدة (aal2).
- حماية التسجيل بـ Cloudflare Turnstile (تُفعَّل بمفتاح VITE_TURNSTILE_SITE_KEY + إعداد Supabase).
- إشعارات Web Push عند الإغلاق: pg_cron كل دقيقة ← /api/push-dispatch على Vercel ← web-push؛ النص مشفّر طرفيًا.
- قبل الإطلاق: خادم بريد خاص (Custom SMTP) — خادم Supabase الافتراضي لا يرسل إلا لأعضاء الفريق.

## 2026-12-06 — Bilan, carnet d'invocations, Qibla
- Bilan automatique semaine/mois (`src/lib/review.ts`, `src/ui/review.tsx`) calculé sur l'appareil + notification le vendredi (fin de semaine) et le dernier jour du mois (`review_time`, 20:00).
- Carnet d'invocations (`src/ui/duas.tsx`) : invocations en cours / exaucées (date + note), rappel chiffré aux moments d'exaucement (dernière heure du vendredi, ‘Arafa, iftar en Ramadan) via `planPushes`.
- Boussole Qibla (`src/lib/qibla.ts`, `src/ui/qibla.tsx`) : calcul local, capteurs du téléphone (iOS : permission), repli sur le degré affiché.
- Le service worker ouvre la page indiquée dans la notification (champ `url` chiffré).

## 2026-12-06 — Mode Ramadan
- `src/lib/ramadan.ts` (dates Umm al-Qura + décalage, phases prep/ramadan/eid, nuits impaires, rythme de khatma, dessin des lunes) ; `src/ui/ramadan.tsx` (onglet Adoration → Ramadan + carte dans la vue Jour).
- Compte à rebours iftar/suhoor en direct, « lunes du Ramadan » (une lune par jour qui s’illumine selon les actes), actes du jour liés aux vrais enregistrements (jeûne = prayer_logs/qada, Coran = quran_progress, adhkar = dhikr_counts, aumône = sadaqat), adorations des jours de dispense, khatma (pages/prière, avance/retard), dix dernières nuits, intentions, lettre à soi-même scellée jusqu’à l’Aïd, zakat al-fitr (→ budget), bilan du Ramadan à l’Aïd, aperçu avant le Ramadan.
- Notifications : suhoor (opt-in), nuits impaires, zakat (jour 27), lettre le matin de l’Aïd.

## 2026-12-06 — Rangement
- Adoration : 5 sections (Prière / Coran / Dhikr & dua / Jeûne / Plus) au lieu de 12 onglets ; les liens existants fonctionnent toujours.
- Accueil en 4 étapes pour un nouveau compte (langue, position, domaines, notifications) ; les comptes ayant déjà des données ne le voient jamais (`onboarded`).
- Domaines affichés au choix (`domains_enabled`), page du jour personnalisable (cartes + ordre, `day_cards`) depuis la page du jour ou Réglages → Ce que je vois.
- Chargement : bibliothèques en fichiers séparés (mis en cache entre deux mises à jour) + écrans rares chargés à la demande.
- Vérifié en français et en mode sombre (contraste des lunes corrigé, libellé « Adhkar »).

## 2026-12-08 — Agenda, calendrier et journal avancés
- **Tâches ancrées aux prières** (`src/lib/anchors.ts`) : « après Asr » au lieu de « 15:00 » ; l’heure suit les horaires chaque jour/saison (agenda, rappels, toutes les vues via `setAnchorTimes`). Journée affichée par fenêtres de prière (bascule horloge/prières).
- **Équilibre des jours** (`src/lib/capacity.ts`, `src/ui/balance.tsx`) : charge vs capacité ; capacité ajustée par jeûne, règles prévues (à partir de ses cycles), énergie habituelle du jour de semaine, nuit courte ; raisons affichées ; « Rééquilibrer ma semaine » (tâches flexibles seulement, avec aperçu). Couleurs dans le mois. **Vue Année** (couches accompli/émotions/écriture + saisons hégiriennes).
- **Journal 2.0** (`src/lib/journal.ts`, `src/ui/journal.tsx`) : modèles (libre, intention du matin, bilan du soir/muhasaba avec résumé du jour, lettre non envoyée « libérer » sans enregistrement, capsule temporelle scellée + notification, rêve), instantané du jour, fils @personnes/#sujets avec ligne de tonalité, « ce jour-là » grégorien ET hégirien (aussi en carte de la page du jour), miroir d’observations (sujets/personnes/habitudes × humeur), calendrier d’écriture, recherche locale.

## 2026-12-08 — Famille, Enfants, Maison, Travail & Études
Aucune nouvelle table : les nouveaux enregistrements sont des `items` de type `note` avec un champ `rec` (chiffrés, synchronisés, jamais dans l’agenda) — `src/ui/records.ts`.
- **Famille** (`src/ui/family.tsx`, `src/lib/life.ts`) : boussole du lien (rythme par personne, chaleur, « des cœurs t’attendent », contact en un geste), carte d’affection (goûts, tailles, allergies, idées cadeaux), dates annuelles en grégorien OU hégirien, écrits du journal qui la mentionnent. Notifications : veille et jour J des dates, rappel des personnes en attente.
- **Enfants** (nouveau domaine `kids`, `src/ui/kids.tsx`) : journée, devoirs (dans l’agenda + rappel la veille), emploi du temps → cartable de demain, croissance (taille/poids + courbe, premières fois, mots d’enfant), étoiles & récompenses, Juz ‘Amma + savoir-faire, lettre scellée jusqu’à ses 18 ans.
- **Maison** (`src/ui/home2.tsx`) : zones avec fraîcheur + ménage express minuté, partage équitable des tâches, équipements (garantie, entretien, pièces jointes), recevoir (planning J-7 → J, menu → courses), minimums du garde-manger → courses.
- **Travail & Études** (`src/ui/work.tsx`, `src/lib/learn.ts`) : tableau de bord, projets (kanban, prochaine action, échéance, client, taux horaire → revenu au budget), focus (minuteur, adapté à l’heure de la prière si souhaité, heures en or), études (matières, leçons pondérées, plan d’examen à rebours J+1/J+3/J+7 → agenda), cartes de révision SM-2, moyennes à coefficients (/20, /10, /100, /4) + « combien me faut-il », notes liées [[…]] + rétroliens, lecture, objectifs OKR.

## 2026-12-08 — Espaces de travail
- `src/ui/spaces.tsx` : Espace (organisme/client/association/perso/études, couleur, taux par défaut) → Projets → Phases → Tâches. Sélecteur d’espace + bandeau coloré « Tu es dans : … » ; projets, sessions de focus, notes et objectifs créés dans un espace lui sont rattachés ; impossible de créer un projet sans espace quand des espaces existent ; liste des projets sans espace avec déplacement en un geste ; déplacer un projet déplace ses tâches.
- Santé des projets (`projectHealth`) : dans les temps / en retard sur le plan (avancement vs temps écoulé) / échéance dépassée / sans tâches / à l’arrêt ; accueil d’espace (santé, échéances, heures et revenus du mois, prochaines actions manquantes, notes).
- Correctif : `useSaveRec` force `kind: 'note'` (un champ `kind` d’un enregistrement ne peut plus l’écraser).

## 2026-12-08 — Santé, annuaire, maison
- `src/ui/care.tsx` : **annuaire unique** (soignants, labos, pharmacies… ; artisans/propriétaire/syndic pour la maison ; école/enseignants pour les enfants) avec appel, itinéraire (Apple Plans sur iPhone, Google Maps ailleurs), horaires, prix, trajet, pièces jointes.
- **RDV médical intelligent** : choisir le soignant remplit titre, adresse, téléphone, trajet, prix et la liste « à emporter » selon le type (labo → à jeun, pédiatre → carnet de santé…) ; pour qui ; heure de départ ; questions au médecin ; **compte rendu** après la visite (diagnostic, consignes, ordonnance → médicaments, RDV de suivi créé, montant → budget, documents chiffrés) ; historique par personne.
- **Carte médicale & urgence** par personne (groupe sanguin, allergies, maladies, contact d’urgence, assurance, médicaments) avec affichage en grand ; **vaccins** avec prochaine dose dans l’agenda.
- Maison : **fiche maison** (urgences, wifi, références compteurs, assurance, bail, collecte, disjoncteur…), **compteurs** électricité/eau/gaz avec consommation par jour et variation, onglet artisans & services. Onglets défilants pour Santé/Maison/Enfants.

## 2026-12-08 — Décision : application réservée aux femmes
- Lancement « femmes uniquement » (positionnement clair). Préparation invisible pour une éventuelle édition hommes sous une autre marque : `AUDIENCE`, `AR_M`/`FR_M` (surcharges masculines, vides) et `isWomenEdition()` dans `src/ui/i18n.ts`. Rien ne change pour les utilisatrices.

## 2026-12-08 — Santé féminine (`src/lib/repro.ts`, `src/ui/womens.tsx`)
- 4 modes : **Cycle** · **Projet bébé** · **Enceinte** · **Après l’accouchement** (Santé → Santé féminine).
- Cycle : journal du jour (flux + intensité, douleur, symptômes, glaire, température au réveil, test LH, rapport, notes), calendrier coloré (règles, règles prévues, fenêtre fertile, ovulation), statistiques (médiane, durée des règles, histogramme, irrégularité), ovulation = prochaines règles − 14 j, fenêtre −5…+1, confirmation par décalage thermique, retard de règles, signaux d’alerte, rappel discret la veille (opt-in).
- Projet bébé : depuis quand, courbe de température, conseils (fenêtre, température, acide folique à demander, quand consulter), « test positif » → mode grossesse.
- Grossesse : DPA (DDR + 280 j) ou inverse, semaine + jours, trimestre, date hégirienne, suivis habituels → RDV intelligent, compteur de mouvements (≥ 24 SA), minuteur de contractions avec règle 5-1-1 (≥ 34 SA, local), poids, valise de maternité, notes, signaux d’alerte, naissance (bébé ajouté à la famille) ou fin de grossesse (message doux).
- Après l’accouchement : jour J+n, **nifas** (jusqu’à 40 j, « les saignements ont cessé ») lié à l’Adoration si activé (`useExcused`), allaitement (côté suivant, dernière tétée, nombre du jour), visite post-natale, conseils et signaux d’alerte.
- Estimations uniquement, ni contraception ni diagnostic ; tout est chiffré et calculé sur l’appareil.

## 2026-12-09 — العائلة والتعلّم بمنطق مرن
- العائلة: صلة القرابة بأيقونات + «أين يعيش؟» (معي / بيته / مع والده + أيام الحضانة / مع شخص آخر). من يعيش معكِ لا يظهر في «تنتظر اتصالكِ».
- التعلّم: ملفّ تعلّم (المرحلة + مهارات/أكاديمي/الاثنان)، ومسارات تعلّم بأنواع وطرق ومصدر ومستوى وهدف، وتوقيت مرن (ساعات/أسبوع) أو ثابت (حصّة متكرّرة في الأجندة). المهارات: خطّة طريق ومصادر وسجلّ ممارسة؛ الأكاديمي: وحدات وامتحانات وخطّة عكسية. تبويب الدرجات يظهر فقط للأكاديمي.
- فصل العمل عن التعلّم: العمل = لوحة العمل، مشاريعي (مرتّبة: قيد الإنجاز ← أفكار ← متوقّفة ← منجزة)، وقت التركيز، ملاحظات العمل، أهدافي، مع المساحات. التعلّم = تعلّمي اليوم، ماذا أتعلّم، جلسة تعلّم، المراجعة، (الدرجات للأكاديمي)، دفتري، قراءاتي — بلا مساحات ولا مشاريع.
- «حياتي» 🌿 زر واحد في الشريط السفلي يجمع كل الأقسام في أربع دوائر (أنا وربّي ← أنا ونفسي ← أهلي وبيتي ← عطائي) مع نبض كل قسم، و«همزة الوصل اليوم» (src/lib/links.ts): روابط بين الأقسام (العذر الشرعي ↔ العبادة والجدول، الموعد ↔ الأطفال وما يُحضَر، الامتحان/التسليم ↔ البيت، المناسبات ↔ الميزانية، صلة الرحم، المخزون، الدفعات، الجمعة) وقاعدة «ثلاثة أشياء فقط» في اليوم المزدحم. حُذفت شبكة الأقسام المكرّرة من الشهر/الأسبوع/اليوم.

## 2026-12-09 — إعادة البناء: المرحلة الأولى (الهيكل والشبكة)
- العوالم الأربعة (src/lib/links.ts WORLDS): أنا (ديني، صحتي، قلبي، أحلامي) · بيتي (أطفالي، والداي، أهلي، صديقاتي، البيت) · مشاريعي (كل الأنواع + التعلّم) · مالي. صفحة لكل عالم + مسار التنقّل حياتي › العالم › الجزء.
- الشريط السفلي: اليوم · الأسبوع · الشهر · حياتي. حُذفت أيقونات الأجندة/المتابعة/الوارد من الأعلى (صارت أدوات داخل «حياتي»).
- سجلّ حياتي (src/lib/lifelog.ts): كل «تمّ» يُختم تلقائياً بالوقت في المخزن (done_at / created_at_local) ويُعدَّل بـ✎؛ تقويم نشاط بالألوان.
- التوقّف والعودة: كشف تلقائي من إيقاعها + زر يدوي + وضع «الحدّ الأدنى» في يوم اليوم.
- أهمّ ثلاثة: تُحسب تلقائياً من الأهمية والموعد والتأخّر، مع تثبيت 📌.
- الشبكة (src/lib/tags.ts): @شخص #مشروع/حلم/موضوع ~عادة + المبالغ، مع اقتراحات أثناء الكتابة، وصفحة لكل اسم بخريطة عنكبوتية وخط زمني.
- أنواع المشاريع: شخصي، نفسي، تعليمي (= مسارات التعلّم)، عملي (بالمساحات)، عائلي (لمن + شخص)، ديني وخيري.
- محرّك الحفظ (src/lib/hifz.ts): جديد + مراجعة قريبة + بعيدة بحسب الإتقان، لها وللأطفال، و«حلقة البيت». «ديني الصغير» لكل طفل: صلاته ودروسه بالنجوم.
- «قلبي» (src/ui/heart.tsx): يومياتي (المزاج + سؤال اليوم + الامتنان + الدفتر/الخيوط/التقويم/الكبسولات) · احتياجاتي (تُسجَّل بتاريخ، تتحوّل لمهمة/تواصل/راحة، «تمّت تلبيته»، نمط شهري مع الدورة) · ما يعيدني إليّ (قائمتها + سجلّ) · مكتبتي (حسب حالها، «جرّبي الآن»: تنفّس، 5-4-3-2-1، كتابة، عادة).
- «أحلامي وأفكاري» (src/ui/dreams.tsx): فكرة/حلم → أتأمّله → هدف → قيد التنفيذ → تحقّق؛ «حوّليه إلى» مهمة/مشروع/عادة-تحدٍّ/تعلّم/خطة قرآن/ادّخار مع بقاء الرابط؛ الأهداف القديمة نُقلت تلقائياً؛ الكبسولة تُفتح يوم يتحقّق الحلم.
- تحدّيات العادات: «الالتزام لمدة 7/21/30/40/100 يوم» مع عدّاد في اليوم والمشروع والحلم.
- مشاريعي: أقسام حسب النوع (دينية، نفسية، شخصية، تعليمية، عائلية، عملية) مع «ابدئي بسرعة» لكل نوع، وعادات المشروع وتحدّياته؛ المشاريع الدينية تظهر أيضاً في «ديني ← مشاريعي».
- صحتي ← الطب البديل (src/ui/herbs.tsx): أعشابي ووصفاتي (مخزون → مشتريات، سعر → مالي، عادة، تنبيه الحمل/الرضاعة، وتُضاف تلقائياً لأسئلة الطبيبة)، الحجامة في أيام السنّة الهجرية، الرقية، المعالِجات.
- اليوميات: كتابة ذكية (@ # ~) و«حوّليها إلى» مهمة/فكرة/احتياج/مصروف.

## 2026-12-09 — تطبيق الخريطة النهائية
- العوالم: أنا (ديني، صحتي، قلبي، أحلامي وأهدافي، إنجازاتي، توقّفاتي) · بيتي · مشاريعي (عملية، تعليمية، عائلية، شخصية، دينية) · مالي.
- زر ＋ الموحّد (src/ui/quickadd.tsx): ما هو؟ لأي جزء؟ متى؟ — مهمة/موعد/عادة (+تحدٍّ)/فكرة/ملاحظة/مبلغ.
- أحلامي وأهدافي: أفكاري/أحلامي/أهدافي، معالج خطوات بأزرار حفظ، المراحل الست، معيار التحقّق، الإثبات → إنجازاتي.
- التوقّف في كل جزء باسمه (src/ui/pauses.tsx): بطاقة هادئة، كشف تلقائي بموافقتها، توقّفتُ/عدتُ بوقت قابل للتعديل، خطوة عودة لكل جزء، «توقّفاتي» بتقويم وأنماط.
- التحدّي حين يكتمل: «أصبح عادة؟». عادات وتحدّيات جاهزة في ديني وقلبي، وخرجت من المشاريع.
- خمسة أقسام كحدّ أقصى في صحتي والبيت وأطفالي وديني ومالي (src/ui/sections.tsx).
- المشاريع: مراحل ست + معيار التحقّق + مال المشروع.
- مالي (src/ui/money.tsx, src/lib/money.ts): حسابات بعملات (وذهب بالغرام وحساب مؤسسة)، تحويلات (والتحويل الشخصي من المؤسسة)، ميزانية، ادّخار الأحلام، زكاة المال (النصاب 85غ، الحول 354 يوماً)، زكاة الفطر من أهل البيت، الفدية والكفّارات، الصدقات.
