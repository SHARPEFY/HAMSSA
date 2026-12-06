import type { Lang } from './i18n'

// Privacy notice shown in-app. ⚠ Before public launch: fill in the publisher identity and contact,
// and have it reviewed by someone qualified in GDPR (RGPD).
const AR = [
  ['ما الذي نحفظه؟', 'حسابك (البريد الإلكتروني)، وما تسجّلينه في التطبيق: المواعيد، المهام، العبادات، اليوميات، المشاعر، الصحة، الدورة، الميزانية، الصور والتسجيلات.'],
  ['التشفير الطرفي', 'اليوميات والمشاعر والصور والتسجيلات والصحة والدورة والمالية وعناوين المواعيد والملاحظات تُشفَّر على جهازك قبل إرسالها، بمفتاح لا يملكه غيرك. الخادم يحفظ نصًا مشفّرًا لا يمكن لأحد قراءته: لا الجهة المطوّرة ولا مزوّدو الاستضافة. تبقى على الخادم بيانات تقنية غير مشفّرة لازمة للمزامنة: التواريخ، الحالات (تم/مؤجل)، أرقام الآيات وتقدّم الخطط، عدّادات الأذكار وسجل الصلوات.'],
  ['مفتاح الاسترداد', 'يظهر لك مرة واحدة عند إنشاء الحساب. إن نسيتِ كلمة المرور ومفتاح الاسترداد معًا، لا يمكن لأحد استرجاع بياناتك المشفّرة. هذا هو ثمن الخصوصية الكاملة.'],
  ['على جهازك', 'يحتفظ التطبيق بنسخة على جهازك ليعمل دون إنترنت. تُمحى هذه النسخة عند تسجيل الخروج.'],
  ['من يعالج البيانات', 'Supabase (قاعدة البيانات والملفات والحسابات) وVercel (استضافة التطبيق). لا بيع للبيانات، ولا إعلانات، ولا أدوات تتبّع.'],
  ['حقوقك', 'يمكنك تصدير بياناتك في أي وقت، وحذف حسابك نهائيًا مع كل بياناته وملفاته من الإعدادات. لطلب أي معلومة أو ممارسة حقوقك وفق اللائحة الأوروبية لحماية البيانات (RGPD): بريد التواصل يُضاف قبل الإطلاق.'],
  ['ليس استشارة طبية أو دينية', 'التوقعات الصحية تقديرية، والمحتوى النفسي تثقيفي، والتطبيق لا يتخذ قرارات دينية نيابة عنك.'],
]
const FR = [
  ['Ce que nous conservons', 'Ton compte (e-mail) et ce que tu notes : agenda, tâches, adoration, journal, émotions, santé, cycle, budget, photos et enregistrements.'],
  ['Chiffrement de bout en bout', 'Journal, émotions, photos, enregistrements, santé, cycle, finances, titres et notes de l’agenda sont chiffrés sur ton appareil avant l’envoi, avec une clé que toi seule possèdes. Le serveur ne stocke qu’un texte illisible — ni l’éditeur ni les hébergeurs ne peuvent le lire. Restent en clair les données techniques nécessaires à la synchro : dates, statuts (fait/reporté), positions et progression du Coran, compteurs de dhikr et prières notées.'],
  ['Clé de récupération', 'Affichée une seule fois à la création du compte. Si tu perds à la fois ton mot de passe et cette clé, personne ne peut récupérer tes données chiffrées : c’est le prix d’une confidentialité totale.'],
  ['Sur ton appareil', 'Une copie reste sur l’appareil pour fonctionner hors ligne ; elle est effacée à la déconnexion.'],
  ['Sous-traitants', 'Supabase (base de données, fichiers, comptes) et Vercel (hébergement de l’app). Aucune revente, aucune publicité, aucun traceur.'],
  ['Tes droits', 'Exporte tes données à tout moment et supprime définitivement ton compte, avec toutes ses données et fichiers, depuis les réglages. Contact RGPD : adresse ajoutée avant le lancement.'],
  ['Pas un avis médical ou religieux', 'Les estimations de santé sont indicatives, le contenu psychologique est éducatif, et l’app ne prend aucune décision religieuse à ta place.'],
]
export function PrivacyText({ lang }: { lang: Lang }) {
  const items = lang === 'fr' ? FR : AR
  return <div className="privacy">{items.map(([h, b]) => <section key={h}><h3>{h}</h3><p>{b}</p></section>)}</div>
}
