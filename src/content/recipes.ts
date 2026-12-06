// Built-in recipe library (names and origins respected). Quantities are for `servings`.
export interface Ing { n: string; q: number; u: string }
export interface Recipe { id: string; name: string; nameFr: string; origin: string; servings: number; minutes: number; tags: string[]; ing: Ing[]; steps: string[] }

export const RECIPES: Recipe[] = [
  { id: 'chorba_frik', name: 'شوربة فريك', nameFr: 'Chorba frik', origin: 'جزائرية', servings: 4, minutes: 60, tags: ['soup', 'ramadan'],
    ing: [{ n: 'لحم غنم', q: 300, u: 'g' }, { n: 'فريك', q: 100, u: 'g' }, { n: 'بصل', q: 1, u: 'pc' }, { n: 'طماطم', q: 2, u: 'pc' }, { n: 'معجون طماطم', q: 1, u: 'tbsp' }, { n: 'حمص منقوع', q: 80, u: 'g' }, { n: 'كزبرة', q: 1, u: 'bunch' }, { n: 'زيت', q: 2, u: 'tbsp' }, { n: 'ملح وفلفل ورأس الحانوت', q: 1, u: 'tsp' }],
    steps: ['حمّري اللحم والبصل المفروم في الزيت مع التوابل.', 'أضيفي الطماطم المهروسة والمعجون والحمص وغطّي بالماء (حوالي لترين).', 'اتركيها تطهى 35 دقيقة ثم أضيفي الفريك المغسول.', 'اطهي 20 دقيقة مع التحريك وأضيفي الكزبرة في النهاية.'] },
  { id: 'couscous', name: 'كسكسي بالخضر', nameFr: 'Couscous aux légumes', origin: 'مغاربية', servings: 6, minutes: 90, tags: ['main'],
    ing: [{ n: 'كسكسي', q: 750, u: 'g' }, { n: 'لحم', q: 600, u: 'g' }, { n: 'جزر', q: 3, u: 'pc' }, { n: 'لفت', q: 2, u: 'pc' }, { n: 'كوسة', q: 3, u: 'pc' }, { n: 'حمص منقوع', q: 150, u: 'g' }, { n: 'بصل', q: 2, u: 'pc' }, { n: 'زبدة', q: 50, u: 'g' }, { n: 'زيت', q: 3, u: 'tbsp' }],
    steps: ['حضّري المرق باللحم والبصل والتوابل والحمص.', 'بخّري الكسكسي ثلاث مرات فوق المرق مع رشه بالماء والملح بين كل مرة.', 'أضيفي الخضر حسب مدة نضجها.', 'افركي الكسكسي بالزبدة وقدّميه مع المرق والخضر.'] },
  { id: 'rechta', name: 'رشتة', nameFr: 'Rechta', origin: 'جزائرية (العاصمة)', servings: 6, minutes: 75, tags: ['main'],
    ing: [{ n: 'رشتة', q: 750, u: 'g' }, { n: 'دجاج', q: 1, u: 'pc' }, { n: 'لفت', q: 3, u: 'pc' }, { n: 'حمص منقوع', q: 150, u: 'g' }, { n: 'بصل', q: 1, u: 'pc' }, { n: 'قرفة', q: 1, u: 'tsp' }, { n: 'زبدة', q: 40, u: 'g' }],
    steps: ['اطهي الدجاج مع البصل والقرفة والحمص في مرق أبيض.', 'بخّري الرشتة مرتين مع دهنها بالزيت.', 'أضيفي اللفت للمرق حتى ينضج.', 'قدّمي الرشتة مسقية بالمرق ومزينة بالدجاج واللفت.'] },
  { id: 'tajine_zitoun', name: 'طاجين الزيتون', nameFr: 'Tajine aux olives', origin: 'جزائرية', servings: 4, minutes: 50, tags: ['main'],
    ing: [{ n: 'دجاج', q: 800, u: 'g' }, { n: 'زيتون أخضر منزوع النوى', q: 250, u: 'g' }, { n: 'جزر', q: 2, u: 'pc' }, { n: 'فطر', q: 200, u: 'g' }, { n: 'بصل', q: 1, u: 'pc' }, { n: 'ليمون', q: 1, u: 'pc' }],
    steps: ['شوّحي الدجاج مع البصل والتوابل.', 'أضيفي الجزر والماء واتركيه ينضج.', 'اسلقي الزيتون لإزالة الملوحة ثم أضيفيه مع الفطر.', 'اختمي بعصير الليمون وكثّفي الصلصة.'] },
  { id: 'harira', name: 'حريرة', nameFr: 'Harira', origin: 'مغربية', servings: 6, minutes: 70, tags: ['soup', 'ramadan'],
    ing: [{ n: 'عدس', q: 100, u: 'g' }, { n: 'حمص منقوع', q: 100, u: 'g' }, { n: 'لحم مقطع', q: 200, u: 'g' }, { n: 'طماطم', q: 4, u: 'pc' }, { n: 'كرفس وبقدونس وكزبرة', q: 1, u: 'bunch' }, { n: 'دقيق', q: 3, u: 'tbsp' }, { n: 'شعيرية', q: 50, u: 'g' }],
    steps: ['اطهي اللحم مع الحمص والعدس والأعشاب المفرومة.', 'أضيفي الطماطم المطحونة.', 'كثّفي بالدقيق المذاب في الماء مع التحريك المستمر.', 'أضيفي الشعيرية في آخر 10 دقائق.'] },
  { id: 'msemen', name: 'مسمن', nameFr: 'Msemen', origin: 'مغاربية', servings: 8, minutes: 60, tags: ['breakfast'],
    ing: [{ n: 'دقيق', q: 500, u: 'g' }, { n: 'سميد ناعم', q: 150, u: 'g' }, { n: 'ملح', q: 1, u: 'tsp' }, { n: 'ماء دافئ', q: 350, u: 'ml' }, { n: 'زيت وزبدة للفرد', q: 100, u: 'g' }],
    steps: ['اعجني الدقيق والملح والماء حتى تصبح العجينة لينة.', 'قسّميها كرات واتركيها ترتاح 15 دقيقة.', 'افردي كل كرة رقيقة بالزيت، رشي سميدًا واطويها مربعًا.', 'اطهيها على مقلاة ساخنة من الجهتين.'] },
  { id: 'kesra', name: 'كسرة', nameFr: 'Kesra (galette)', origin: 'جزائرية', servings: 4, minutes: 30, tags: ['bread'],
    ing: [{ n: 'سميد', q: 500, u: 'g' }, { n: 'زيت زيتون', q: 4, u: 'tbsp' }, { n: 'ملح', q: 1, u: 'tsp' }, { n: 'ماء', q: 250, u: 'ml' }],
    steps: ['امزجي السميد بالملح والزيت.', 'أضيفي الماء تدريجيًا واعجني دون إفراط.', 'افردي قرصين بسمك 1 سم.', 'اطهي على الطاجين أو المقلاة على نار متوسطة.'] },
  { id: 'makrout', name: 'مقروط', nameFr: 'Makrout', origin: 'جزائرية (قسنطينة)', servings: 30, minutes: 90, tags: ['dessert'],
    ing: [{ n: 'سميد خشن', q: 1000, u: 'g' }, { n: 'سمن ذائب', q: 300, u: 'g' }, { n: 'غرس (عجينة التمر)', q: 500, u: 'g' }, { n: 'ماء زهر', q: 100, u: 'ml' }, { n: 'عسل', q: 500, u: 'g' }],
    steps: ['افركي السميد بالسمن واتركيه يرتاح ساعة.', 'اجمعيه بماء الزهر دون عجن.', 'احشي أصابع العجين بالتمر وقطّعيها معينات.', 'اقليها أو اخبزيها ثم اغمسيها في العسل الدافئ.'] },
  { id: 'loubia', name: 'لوبيا بيضاء', nameFr: 'Haricots blancs (loubia)', origin: 'جزائرية', servings: 4, minutes: 60, tags: ['main'],
    ing: [{ n: 'فاصوليا بيضاء منقوعة', q: 400, u: 'g' }, { n: 'طماطم', q: 2, u: 'pc' }, { n: 'ثوم', q: 3, u: 'pc' }, { n: 'كمون', q: 1, u: 'tsp' }, { n: 'زيت', q: 3, u: 'tbsp' }],
    steps: ['شوّحي الثوم والطماطم بالزيت والتوابل.', 'أضيفي الفاصوليا وغطيها بالماء.', 'اطهيها حتى تنضج وتتكاثف الصلصة.'] },
  { id: 'mujaddara', name: 'مجدّرة', nameFr: 'Moujadara', origin: 'شامية', servings: 4, minutes: 45, tags: ['main', 'vegetarian'],
    ing: [{ n: 'عدس بني', q: 250, u: 'g' }, { n: 'برغل أو أرز', q: 200, u: 'g' }, { n: 'بصل', q: 3, u: 'pc' }, { n: 'زيت زيتون', q: 5, u: 'tbsp' }, { n: 'كمون', q: 1, u: 'tsp' }],
    steps: ['اسلقي العدس نصف سلقة.', 'أضيفي البرغل والملح والكمون واطهي حتى ينضج.', 'قلّي البصل شرائح حتى يصبح ذهبيًا مقرمشًا ورشيه فوقها.'] },
  { id: 'fattoush', name: 'فتوش', nameFr: 'Fattouche', origin: 'شامية', servings: 4, minutes: 20, tags: ['salad'],
    ing: [{ n: 'خس', q: 1, u: 'pc' }, { n: 'خيار', q: 2, u: 'pc' }, { n: 'طماطم', q: 3, u: 'pc' }, { n: 'خبز عربي محمص', q: 2, u: 'pc' }, { n: 'سماق', q: 1, u: 'tbsp' }, { n: 'دبس رمان', q: 1, u: 'tbsp' }, { n: 'زيت زيتون', q: 4, u: 'tbsp' }],
    steps: ['قطّعي الخضار.', 'اخلطي الزيت والليمون ودبس الرمان والسماق.', 'أضيفي الخبز المحمص قبل التقديم مباشرة.'] },
  { id: 'fish_chermoula', name: 'سمك بالشرمولة', nameFr: 'Poisson à la chermoula', origin: 'مغاربية', servings: 4, minutes: 40, tags: ['fish'],
    ing: [{ n: 'سمك (دوراد أو سردين)', q: 800, u: 'g' }, { n: 'كزبرة وبقدونس', q: 1, u: 'bunch' }, { n: 'ثوم', q: 4, u: 'pc' }, { n: 'كمون وفلفل حلو', q: 2, u: 'tsp' }, { n: 'ليمون', q: 1, u: 'pc' }, { n: 'زيت زيتون', q: 4, u: 'tbsp' }],
    steps: ['اخلطي الأعشاب والثوم والتوابل والليمون والزيت.', 'تبّلي السمك واتركيه 30 دقيقة.', 'اخبزيه في فرن 200° مدة 20-25 دقيقة.'] },
  { id: 'burger', name: 'برجر منزلي', nameFr: 'Burger maison', origin: 'دولية', servings: 4, minutes: 30, tags: ['main'],
    ing: [{ n: 'لحم مفروم', q: 500, u: 'g' }, { n: 'خبز برجر', q: 4, u: 'pc' }, { n: 'جبن شرائح', q: 4, u: 'pc' }, { n: 'خس وطماطم وبصل', q: 1, u: 'portion' }, { n: 'ملح وفلفل', q: 1, u: 'tsp' }],
    steps: ['شكّلي 4 أقراص دون عجن زائد وتبّليها.', 'اشويها 3-4 دقائق لكل جهة وضعي الجبن في النهاية.', 'حمّصي الخبز ورتبي المكونات.'] },
  { id: 'lasagna', name: 'لازانيا', nameFr: 'Lasagnes', origin: 'إيطالية', servings: 6, minutes: 90, tags: ['main'],
    ing: [{ n: 'رقائق لازانيا', q: 250, u: 'g' }, { n: 'لحم مفروم', q: 500, u: 'g' }, { n: 'صلصة طماطم', q: 700, u: 'ml' }, { n: 'حليب', q: 750, u: 'ml' }, { n: 'زبدة', q: 60, u: 'g' }, { n: 'دقيق', q: 60, u: 'g' }, { n: 'جبن موزاريلا', q: 200, u: 'g' }],
    steps: ['حضّري صلصة اللحم بالطماطم.', 'حضّري البشاميل بالزبدة والدقيق والحليب.', 'رتّبي الطبقات: صلصة، رقائق، بشاميل، وكرري.', 'غطّي بالجبن واخبزي 40 دقيقة على 180°.'] },
  { id: 'cake_yaourt', name: 'كيك الياغورت', nameFr: 'Gâteau au yaourt', origin: 'فرنسية', servings: 8, minutes: 50, tags: ['dessert', 'cake'],
    ing: [{ n: 'ياغورت', q: 1, u: 'pot' }, { n: 'سكر', q: 2, u: 'pot' }, { n: 'دقيق', q: 3, u: 'pot' }, { n: 'زيت', q: 0.5, u: 'pot' }, { n: 'بيض', q: 3, u: 'pc' }, { n: 'خميرة كيميائية', q: 1, u: 'sachet' }],
    steps: ['اخلطي البيض والسكر ثم الياغورت والزيت.', 'أضيفي الدقيق والخميرة.', 'اخبزي 35 دقيقة على 180°.'] },
  { id: 'tarte_citron', name: 'تارت الليمون', nameFr: 'Tarte au citron', origin: 'فرنسية', servings: 8, minutes: 80, tags: ['dessert', 'tart'],
    ing: [{ n: 'دقيق', q: 250, u: 'g' }, { n: 'زبدة', q: 125, u: 'g' }, { n: 'سكر', q: 180, u: 'g' }, { n: 'بيض', q: 4, u: 'pc' }, { n: 'ليمون', q: 3, u: 'pc' }],
    steps: ['حضّري العجينة الهشة بالدقيق والزبدة و80 غ سكر وبيضة.', 'اخبزيها فارغة 15 دقيقة.', 'اطهي كريمة الليمون بالبيض والسكر والعصير والقشر حتى تتكاثف.', 'صبّي الكريمة واتركيها تبرد.'] },
]

export const UNIT_LABEL: Record<string, string> = { g: 'غ', ml: 'مل', pc: 'حبة', tbsp: 'م.ك', tsp: 'م.ص', bunch: 'حزمة', pot: 'علبة', sachet: 'كيس', portion: 'حصة' }

/** Aggregate ingredients of planned meals into a shopping list, scaled by servings, merged by name+unit, minus pantry. */
export function shoppingFromMeals(meals: { recipe: { servings: number; ing: Ing[] }; servings: number }[], pantry: { name: string; qty?: number; unit?: string }[] = []) {
  const m = new Map<string, { name: string; qty: number; unit: string }>()
  for (const { recipe, servings } of meals) {
    const f = servings / recipe.servings
    for (const i of recipe.ing) {
      const k = `${i.n}|${i.u}`
      const cur = m.get(k) || { name: i.n, qty: 0, unit: i.u }
      cur.qty += i.q * f
      m.set(k, cur)
    }
  }
  for (const p of pantry) {
    for (const [k, v] of m) if (v.name === p.name && (!p.unit || p.unit === v.unit)) {
      v.qty -= p.qty || 0
      if (v.qty <= 0) m.delete(k)
    }
  }
  return [...m.values()].map(v => ({ ...v, qty: Math.round(v.qty * 10) / 10 }))
}
