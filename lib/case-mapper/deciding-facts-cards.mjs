/**
 * The fact each principle depends on, copied word for word from the applicability
 * cards that safi approved (applicability-cards/batch-01..03.json, branches with
 * status «approved» or «approved_design» only). A branch that is still revised,
 * a draft, conditionally approved or suspended is not here, so its principle
 * keeps the grade of the relevance check.
 *
 * Which element of a card is THE deciding one is an editorial choice made for
 * the test environment (29 Dec 2026). safi has not reviewed that choice yet.
 * Checked against the cards by __tests__/test-deciding-facts.mjs.
 */
/** @type {Array<{slug: string, branch: string, fact: string, enough: string, notEnough: string, ask: string}>} */
export const CARD_FACTS = [
  {
    slug: "void-suspended-contracts-prescription-sudan",
    branch: "أ) التمسك ببطلان عقد باطل (م91–93)",
    fact: "الوقائع المكوّنة للبطلان (م91(1)): فقد الأهلية، أو انعدام الرضا أو المحل أو السبب، أو تخلف شرط جوهري فيهما، أو تخلف شكل يفرضه القانون للانعقاد، أو نص خاص",
    enough: "وقائع: «المبيع أرض حكومية ما بتتباع»، «الثمن مقابل شي ممنوع»، «القانون بيشترط الكتابة للعقد ده وما اتكتب»",
    notEnough: "الوصف القانوني من السائل وحده: «العقد باطل»، «مخالف للقانون»",
    ask: "ماذا حدث في العقد بالضبط؟ ما المحل، وما المقابل، ومن أبرمه، وكيف أُبرم؟",
  },
  {
    slug: "void-suspended-contracts-prescription-sudan",
    branch: "ب) عدم سماع دعوى البطلان بعد عشر سنوات من الانعقاد (م92(2)) — يُفحص فقط إذا كانت دعوى بطلان مرفوعة أو مزمعة أو أُثير مرور الزمن",
    fact: "تاريخ انعقاد العقد",
    enough: "سنة أو تاريخ أو مدة معدودة («سنة 2005»)",
    notEnough: "«زمان»، «قديم»، «من سنين كتيرة»",
    ask: "متى انعقد العقد؟ (اليوم والشهر مطلوبان إذا كان الفارق قريباً من عشر سنوات)",
  },
  {
    slug: "void-suspended-contracts-prescription-sudan",
    branch: "د) تصرف المجنون أو المعتوه (م58؛ يُفرّق عن السفه م59)",
    fact: "حالة الجنون أو العته وقت التصرف نفسه",
    enough: "وصف الحالة وأثرها وقت العقد",
    notEnough: "تشخيص عام أو مرض أو كبر سن دون وصف الحالة وقت العقد",
    ask: "ما حالة المتعاقد العقلية وقت العقد تحديداً؟ ومتى تم العقد؟",
  },
  {
    slug: "preemption-conditions-time-limits-sudan",
    branch: "دعوى شفعة في بيع عقار تم",
    fact: "صفة الشفيع (م617): شريك في المبيع عيناً، أو شريك بحق من حقوق الارتفاق؛ ويُقدّم الشريك في العين عند الاجتماع (م618)",
    enough: "«شريكي في البيت المشترك»، «نشترك في نفس الممر»",
    notEnough: "الجوار وحده، أو القرابة، أو ارتفاق لا اشتراك فيه، أو الرغبة في الشراء",
    ask: "هل أنت شريك على الشيوع في العقار المبيع؟ أو تشترك معه في حق ارتفاق؟ وهل يوجد شفعاء آخرون؟",
  },
  {
    slug: "preemption-conditions-time-limits-sudan",
    branch: "دعوى شفعة في بيع عقار تم",
    fact: "تاريخ العلم بالتسجيل، وثلاثون يوماً منه، والعذر الشرعي (م626(1))",
    enough: "تاريخ العلم وتاريخ الرفع أو المزمع",
    notEnough: "«عرفت قريب»",
    ask: "متى علمت بتسجيل البيع تحديداً؟ ومتى رفعت الدعوى أو متى تنوي؟ وإن مضت ثلاثون يوماً: ما العذر؟",
  },
  {
    slug: "stay-of-administrative-decision-pending-appeal-sudan",
    branch: "طلب وقف تنفيذ قرار إداري مطعون فيه",
    fact: "طعن مرفوع بالفعل أمام القاضي المختص وفق م4",
    enough: "«رفعت الطعن يوم كذا»",
    notEnough: "طعن مزمع لم يُرفع",
    ask: "هل رفعت الطعن فعلاً أمام المحكمة؟ ومتى؟",
  },
  {
    slug: "lease-emergency-excuse-termination-sudan",
    branch: "طلب فسخ إيجار قبل انتهاء مدته لعذر يتعلق بأحد المتعاقدين",
    fact: "عذر طارئ يتعلق بطالب الفسخ نفسه (م321(5))",
    enough: "نقل وظيفي، مرض، نزوح، حاجة ماسة للعقار",
    notEnough: "مجرد الرغبة في الخروج أو في أجرة أعلى",
    ask: "ما السبب الذي طرأ بعد العقد ويخص طالب الفسخ؟ ومتى طرأ؟",
  },
  {
    slug: "hardship-contract-rebalancing-sudan",
    branch: "طلب رد التزام عقدي مرهق إلى الحد المعقول بسبب ظرف استثنائي عام",
    fact: "ظرف استثنائي عام غير متوقع وقت التعاقد، وطروؤه بعده",
    enough: "حرب، انهيار عام للعملة، جائحة",
    notEnough: "تصنيف قاطع لارتفاع السعر دون فحص عموميته وتوقعه",
    ask: "ما الظرف الذي طرأ بعد العقد؟ وهل هو عام يمس الكافة؟ وهل كان متوقعاً عند التعاقد؟",
  },
  {
    slug: "trademarks-sudan",
    branch: "ب) ميعاد الاعتراض على تسجيل علامة (م17–18)",
    fact: "طلب تسجيل علامة للغير أُعلن عن قبوله",
    enough: "«اتنشر/أُعلن قبول الطلب»",
    notEnough: "مجرد تقديم الطلب دون إعلان",
    ask: "هل أُعلن عن قبول طلب التسجيل؟ ومتى؟",
  },
  {
    slug: "limits-of-right-to-appeal-sudan",
    branch: "ب) لا يطعن في الحكم من قبله (م157)",
    fact: "قبول ثابت للحكم ذاته، صريحاً أو دلالةً (الصلح أمام المحكمة مثال لا شرط حصري)",
    enough: "«وقعت على إقرار بقبول الحكم»، «حكم بالصلح»",
    notEnough: "السكوت؛ التنفيذ الجبري؛ تفاوض على تسوية؛ عدم العلم؛ رضا بعقد سابق",
    ask: "هل صدر منك بعد الحكم قول أو فعل يدل على قبوله؟ ما هو، ومتى، وفي أي ظروف؟",
  },
  {
    slug: "supervisor-liability-for-others-acts-sudan",
    branch: "مطالبة متولي الرقابة بتعويض ضرر أحدثه من هو تحت رقابته",
    fact: "سبب الحاجة إلى الرقابة: القصر (دون 15، أو 15 فأكثر وهو في كنف القائم على تربيته، م145(2))، أو الحالة العقلية أو الجسمية",
    enough: "سن محدد وأين يعيش؛ أو وصف الحالة",
    notEnough: "«ولد صغير» دون سن",
    ask: "كم عمر من أحدث الضرر؟ وهل يعيش في كنف من تطالبه؟ أم أن الحاجة للرقابة بسبب حالة عقلية أو جسمية؟",
  },
  {
    slug: "protection-of-minors-property-sudan",
    branch: "أ) التصرف في عقار القاصر",
    fact: "صفة المتصرف: ولي (أب أو جد) أم وصي (مختار أو معيّن، م243)",
    enough: "«الأب»، «وصي بأمر المحكمة»",
    notEnough: "«عمي» دون سند",
    ask: "من يتصرف: ولي أم وصي؟ وما سند صفته؟",
  },
  {
    slug: "criminal-incapacity-insanity-intoxication-age-sudan",
    branch: "أ) الجنون أو العاهة العقلية (م10(أ))",
    fact: "أثرها وقت الفعل: فقد إدراك ماهية الفعل أو نتائجه أو القدرة على السيطرة",
    enough: "وصف الأثر وقت الفعل",
    notEnough: "«ما كان في وعيه» دون سبب",
    ask: "هل أفقدته الحالة وقت الفعل إدراك ما يفعل أو القدرة على التحكم فيه؟",
  },
  {
    slug: "criminal-incapacity-insanity-intoxication-age-sudan",
    branch: "ب) السكر (م10(ج))",
    fact: "التناول بإكراه أو ضرورة أو دون علم",
    enough: "ذكر الإكراه أو الضرورة أو عدم العلم",
    notEnough: "التناول باختياره وعلمه وبغير ضرورة (لا يعفي)",
    ask: "هل تناول المادة باختياره وعلمه، أم بإكراه أو ضرورة أو دون علم؟",
  },
  {
    slug: "criminal-incapacity-insanity-intoxication-age-sudan",
    branch: "ج) صغر السن (م9 معدلة 2020؛ قانون الطفل 2010)",
    fact: "عمر الطفل وقت الفعل",
    enough: "سن محدد",
    notEnough: "«صغير» دون سن",
    ask: "كم كان عمر المتهم وقت الفعل؟",
  },
  {
    slug: "khul-vs-divorce-for-consideration-sudan",
    branch: "تكييف فرقة مقابل بدل: خلع أم طلاق على مال، وأثره",
    fact: "وقوع الفرقة فعلاً، لا مجرد عرض",
    enough: "«طلقني» / «خالعني» وتمت",
    notEnough: "عرض أو اتفاق لم تقع به فرقة",
    ask: "هل وقعت الفرقة فعلاً؟",
  },
  {
    slug: "gift-essential-elements-sudan",
    branch: "أ) الهبة في قانون الأحوال الشخصية 1991 (م267–279)",
    fact: "التمام بالقبض الحقيقي أو الحكمي (م268، م270(2))",
    enough: "سكن أو إجارة بدلالة ملك؛ حيازة منقول؛ تخلية مفضية للاستيلاء؛ تسجيل؛ تسلم المفتاح",
    notEnough: "سكن الزوجة في بيت الزوج وحده (لا يُعد قبضاً أو قبولاً مطلقاً)",
    ask: "كيف انتقل الموهوب إليك؟ وهل كان ذلك بنية التمليك؟",
  },
  {
    slug: "gift-essential-elements-sudan",
    branch: "ب) الهبة في قانون المعاملات المدنية 1984 (م229–237)",
    fact: "الانعقاد بالإيجاب والقبول والتمام بالقبض (م230(1))؛ ويكفي الإيجاب إذا كان الواهب ولي الموهوب له أو وصيه والموهوب في حيازته، أو الموهوب له صغيراً يقوم الواهب على تربيته (م230(2))",
    enough: "إيجاب وقبول وقبض",
    notEnough: "وعد بالهبة أو هبة مال مستقبل (م234)",
    ask: "ماذا قال الواهب؟ هل قبلت؟ وهل استلمت الموهوب؟",
  },
  {
    slug: "adverse-possession-land-sudan",
    branch: "أ) الدفع بعدم سماع دعوى الملك أو الحق العيني على حائز العقار لمضي عشر سنوات (م649)",
    fact: "عشر سنوات دون انقطاع: التاريخ الدقيق لبدء الحيازة ولرفع الدعوى، وأي وقف أو انقطاع (م652، م640)، وضم حيازة السلف (م639)",
    enough: "تاريخ البدء وتاريخ الدعوى",
    notEnough: "السنة وحدها عند الاقتراب من الحد؛ «من زمان»",
    ask: "في أي تاريخ بدأت حيازتك؟ ومتى رُفعت الدعوى عليك؟ وهل انقطعت الحيازة أو رُفعت دعوى أثناءها؟ وهل كانت الحيازة قبلك لمن خلفته؟",
  },
  {
    slug: "adverse-possession-land-sudan",
    branch: "ب) حيازة المنقول أو السند لحامله بسبب صحيح وحسن نية (م653–654)",
    fact: "تاريخ الفقد أو السرقة، وتاريخ المطالبة القضائية الفعلي أو المزمع (خلال ثلاث سنوات، م654(1))",
    enough: "التاريخان باليوم عند الاقتراب من الحد",
    notEnough: "تاريخ بدء الحيازة وحده",
    ask: "متى فُقد المال أو سُرق؟ ومتى رُفعت دعوى الاسترداد أو متى يُراد رفعها؟",
  },
  {
    slug: "private-defence-conditions-limits-sudan",
    branch: "أ) الدفع بالدفاع الشرعي عن النفس أو المال أو العرض، للنفس أو للغير (م12)",
    fact: "خطر اعتداء حال أو وشيك الوقوع (م12(2))",
    enough: "وصف الاعتداء ووسيلته ومن بدأ",
    notEnough: "«بيقول كان بيدافع عن نفسه»؛ مشاجرة كلامية؛ الليل أو المسكن وحدهما",
    ask: "ما الاعتداء أو الخطر الذي واجهه المتهم تحديداً؟ وبأي وسيلة؟ وهل كان قائماً لحظة الرد؟",
  },
  {
    slug: "private-defence-conditions-limits-sudan",
    branch: "ب) تجاوز حدود الدفاع بحسن نية في القتل (م131(2)(ب))",
    fact: "حسن النية: وقائع تدل على اعتقاد المتهم وقت الفعل أن ما فعله لازم للدفاع",
    enough: "وقائع عن الظروف وما رآه المتهم وقاله",
    notEnough: "مجرد التجاوز؛ ادعاء حسن النية دون وقائع",
    ask: "ما الذي جعل المتهم يعتقد وقتها أن ما فعله ضروري؟ (الظلام، السلاح، عدد المعتدين…)",
  },
  {
    slug: "arbitration-procedure-sudan",
    branch: "أ) الدفع بوجود اتفاق تحكيم أمام المحكمة",
    fact: "اتفاق تحكيم مكتوب: الكتابة شرط صحة، والرسائل المتبادلة في حكمها (م8)",
    enough: "عقد أو رسائل فيها شرط التحكيم",
    notEnough: "اتفاق شفهي",
    ask: "هل اتفاق التحكيم مكتوب؟ في العقد نفسه أم في رسائل متبادلة؟",
  },
  {
    slug: "arbitration-procedure-sudan",
    branch: "ب) طلب إلغاء حكم التحكيم للبطلان (م42–43)",
    fact: "سبب من م42(1): (أ) لا اتفاق أو باطل أو قابل للإبطال أو منتهٍ بمدته؛ (ب) فقد أو نقص أهلية طرف وقت الإبرام؛ (ج) تعذر تقديم الدفاع لعدم الإعلان الصحيح أو لسبب خارج عن الإرادة؛ (د) استبعاد القانون المتفق عليه؛ (هـ) تشكيل مخالف؛ (و) الفصل خارج الاتفاق، مع فصل الجزء المتجاوز إن أمكن؛ (ز) بطلان مؤثر",
    enough: "سبب محدد ووقائعه",
    notEnough: "عدم الرضا عن النتيجة",
    ask: "ما العيب المحدد في حكم التحكيم أو إجراءاته؟",
  },
  {
    slug: "circumstantial-evidence-sudan",
    branch: "الإدانة على بينة ظرفية",
    fact: "وقائع أساسية ثابتة ببينة تقوم عليها القرائن (م48–49)",
    enough: "وقائع محددة ومصدر إثبات كل منها",
    notEnough: "«الكل عارف إنه هو»",
    ask: "ما الوقائع التي تربط المتهم بالجريمة، وما الدليل على كل منها؟",
  },
  {
    slug: "criminal-conspiracy-sudan",
    branch: "قيام الاتفاق الجنائي والعقاب عليه (م24)",
    fact: "اتفاق شخصين أو أكثر على ارتكاب جريمة",
    enough: "وقائع تكشف تلاقي الإرادات (أقوال، ترتيبات، توزيع أدوار)",
    notEnough: "مجرد الوجود معاً، علاقة، تشابه تصرفات",
    ask: "ما الذي يدل على أنهم اتفقوا فعلاً على ارتكاب الجريمة؟",
  },
  {
    slug: "dying-declaration-sudan",
    branch: "قبول بينة المحتضر عن سبب وفاته وتقديرها (م50(2) قرينة؛ م49 جواز النفي)",
    fact: "أقوال صدرت من شخص في حال الاحتضار، تتعلق بسبب وفاته وظروفها — لا أقوال أي متوفى",
    enough: "حال الاحتضار وقت القول",
    notEnough: "أقوال قديمة لشخص توفي لاحقاً",
    ask: "متى قال هذا الكلام؟ وما كانت حالته الصحية وقتها؟",
  },
  {
    slug: "overtime-pay-sudan",
    branch: "استحقاق أجر العمل الإضافي",
    fact: "ساعات تزيد على العادية (م42(1))، مع مراعاة التعديل بأمر وتخفيض رمضان والرضاعة (م42(2)–(3))",
    enough: "عدد الساعات الفعلية والفترة",
    notEnough: "«كنت بشتغل كتير»",
    ask: "كم ساعة كنت تعمل يومياً وأسبوعياً؟ في أي فترة؟ وهل كنت صائماً أو مرضعاً في جزء منها؟",
  },
  {
    slug: "unfair-dismissal-sudan",
    branch: "أ) إنهاء صاحب العمل للعقد في حالات م53 دون عرض على السلطة المختصة أو قبل قرارها (م55)",
    fact: "عرض النزاع على السلطة المختصة وموافقتها قبل الإنهاء (م55(1))، والإيقاف المؤقت (م55(2))",
    enough: "هل عُرض، ومتى، وما القرار",
    notEnough: "—",
    ask: "هل عرض صاحب العمل الأمر على مكتب العمل قبل فصلك؟ وهل أُوقفت عن العمل في الانتظار؟",
  },
  {
    slug: "unfair-dismissal-sudan",
    branch: "ب) ترك العامل العمل لإخلال صاحب العمل، ومنه خفض الأجر منفرداً (م54(ب)، م55)",
    fact: "خفض الأجر منفرداً: مصدر الحق في الأجر وهل عُدل العقد",
    enough: "—",
    notEnough: "—",
    ask: "هل خُفض أجرك بقرار من صاحب العمل وحده؟ وهل وقعت على تعديل؟",
  },
  {
    slug: "breach-notice-rescission-specific-performance-sudan",
    branch: "أ) طلب الفسخ أو التنفيذ لإخلال الطرف الآخر",
    fact: "الإعذار (م128(1)) بأي وسيلة متى ثبت",
    enough: "تاريخ ووسيلة الإعذار ودليله",
    notEnough: "عدم ذكره",
    ask: "هل طالبت الطرف الآخر بالتنفيذ قبل الدعوى؟ كيف ومتى؟ وكيف تثبت ذلك؟",
  },
  {
    slug: "breach-notice-rescission-specific-performance-sudan",
    branch: "ب) التنفيذ العيني",
    fact: "الإخلال والإعذار أو الإعفاء الصحيح منه (م128(1)، م129)",
    enough: "—",
    notEnough: "—",
    ask: "هل أعذرت الطرف الآخر؟ كيف ومتى؟",
  },
  {
    slug: "contract-damages-assessment-sudan",
    branch: "تقدير التعويض العقدي",
    fact: "الضرر وسببيته وبينته",
    enough: "وصف الخسارة ودليلها",
    notEnough: "—",
    ask: "ما الخسارة التي لحقتك بسبب الإخلال، وما الدليل على مقدارها؟",
  },
  {
    slug: "tort-liability-harmful-act-sudan",
    branch: "قيام المسؤولية والتعويض",
    fact: "فعل أو قول سبب ضرراً (م138)؛ والامتناع المخصوص فقط بشرط م140 (لا كل امتناع)",
    enough: "وصف الفعل؛ أو ظروف الامتناع",
    notEnough: "كل امتناع",
    ask: "ما الذي فعله أو قاله المدعى عليه؟ (إن كان امتناعاً) هل كان قادراً على المساعدة دون خطر عليه؟",
  },
  {
    slug: "contract-formation-proof-form-sudan",
    branch: "أ) بيع الأرض دون كتابة: الانعقاد والإثبات مقابل نقل الملكية وتصحيح السجل",
    fact: "التعبير عن الإرادة بأي وسيلة، إلا إذا اشترط القانون الكتابة (م35)",
    enough: "الأطراف والمبيع والثمن ووسيلة التعبير",
    notEnough: "—",
    ask: "من باع لمن، وما الأرض، وكم الثمن؟ وكيف تم الاتفاق؟",
  },
  {
    slug: "contract-formation-proof-form-sudan",
    branch: "ب) تمام العقد في المزاد (م44)",
    fact: "رسو المزاد",
    enough: "تاريخ الرسو وعلى من",
    notEnough: "—",
    ask: "هل رسا المزاد عليك؟ متى؟",
  },
  {
    slug: "agency-agent-undisclosed-principal-sudan",
    branch: "أ) مسؤولية الوكيل شخصياً",
    fact: "إعلان الصفة وقت الإبرام (م49–50)، لا مجرد طريقة التوقيع",
    enough: "ما قيل أو كُتب وقت التعاقد",
    notEnough: "التوقيع وحده",
    ask: "هل قال أو كتب الوكيل وقت التعاقد أنه يتعاقد عن غيره؟",
  },
  {
    slug: "agency-agent-undisclosed-principal-sudan",
    branch: "ب) إقالة العقد أو فسخه بواسطة الوكيل",
    fact: "سلطة الوكيل: نص السلطة الممنوحة ونوع التصرف والتوابع المشمولة (م418–420)، والإجازة اللاحقة (م421) عند وجودها",
    enough: "نص التوكيل",
    notEnough: "—",
    ask: "ما نص التوكيل بالضبط؟ وهل أجاز الأصيل التصرف لاحقاً؟",
  },
  {
    slug: "sudden-grave-provocation-standard-sudan",
    branch: "تكييف القتل شبه عمد عند الاستفزاز الشديد المفاجئ (م131(2)(و) استثناءً من م130(1))",
    fact: "حالة فقد السيطرة وتزامنها مع الفعل — توصف كما رُويت، دون افتراض ثبوتها",
    enough: "وصف الحالة والتسلسل الزمني كما رُوي",
    notEnough: "مجرد الغضب أو الخلاف السابق",
    ask: "كم من الوقت مضى بين الاستفزاز والفعل؟ وماذا حدث في هذه الفترة؟",
  },
  {
    slug: "res-judicata-execution-disputes-sudan",
    branch: "أ) الدفع بسبق الفصل",
    fact: "فصل نهائي من محكمة مختصة في مسألة جوهرية مباشرة (م29)",
    enough: "—",
    notEnough: "—",
    ask: "ما المسألة التي فصل فيها الحكم السابق؟ ومن أي محكمة؟ وهل صار نهائياً؟",
  },
  {
    slug: "redundancy-economic-technical-reasons-judicial-review-sudan",
    branch: "التخفيض أو الإغلاق (م56)",
    fact: "طلب مستوفى الشروط وعرضه على اللجنة (م56(1)–(2))",
    enough: "تاريخ الطلب وجهته",
    notEnough: "—",
    ask: "هل قدم صاحب العمل طلباً للسلطة المختصة؟ متى؟",
  },
  {
    slug: "labour-disputes-court-jurisdiction-sudan",
    branch: "المحكمة المختصة بدعوى عمل فردية",
    fact: "القطاع وطبيعة العلاقة، ونوع الدعوى: حقوق مالية أم طعن إداري",
    enough: "—",
    notEnough: "—",
    ask: "في أي قطاع تعمل (خاص/حكومي)؟ وهل تطالب بحقوق مالية أم تطعن في قرار إداري؟",
  },
  {
    slug: "custody-best-interest-of-child-sudan",
    branch: "أ) سقوط الحضانة",
    fact: "سبب سقوط من م121: (أ) تخلف شرط من م112–113 (منها زواج الحاضنة من أجنبي دخل بها، مع استثناء تقدير المحكمة لمصلحة الطفل م113(أ)(ثانياً))؛ (ب) السكنى مع من سقطت حضانتها لسبب غير العجز البدني؛ (ج) الاستيطان حيث يعسر على الولي أداء واجباته، مع م119(1)",
    enough: "السبب ودليله",
    notEnough: "الادعاء المجرد",
    ask: "ما سبب طلب إسقاط الحضانة تحديداً؟ وما الدليل عليه؟",
  },
  {
    slug: "custody-best-interest-of-child-sudan",
    branch: "ب) دعوى الضم والأصلحية (م116)",
    fact: "طلب الضم وصفة الطالب (عاصب) وسن المحضون",
    enough: "—",
    notEnough: "—",
    ask: "من يطلب ضم الطفل، وما صلته به؟ وكم عمر الطفل؟",
  },
  {
    slug: "proof-of-harm-judicial-divorce-sudan",
    branch: "التطليق للضرر (م162)",
    fact: "ضرر يتعذر معه لمثلها دوام العشرة ولا يجيزه الشرع (م162(1))",
    enough: "وصف الضرر ووقائعه",
    notEnough: "عبارات عامة بلا وقائع",
    ask: "ما الذي حدث تحديداً؟ (يمكنك ذكر ما تشائين فقط)",
  },
  {
    slug: "burden-of-proving-contrary-to-apparent-marital-disputes-sudan",
    branch: "النزاع على ملكية الأمتعة المنزلية",
    fact: "لمن يصلح المتاع: لأحد الزوجين دون الآخر أم لهما معاً (م50)",
    enough: "وصف المتاع واستعماله",
    notEnough: "—",
    ask: "هل هذا المتاع مما يصلح للنساء أو للرجال، أم يصلح للاثنين؟",
  },
  {
    slug: "husband-trustworthiness-obedience-suit-sudan",
    branch: "دفع دعوى الطاعة بعدم أمن الزوج",
    fact: "وقائع الخطر أو عدم الأمن ولو لم يقع اعتداء بالفعل",
    enough: "وقائع محددة تدل على الخطر أو عدم الأمن وبينتها",
    notEnough: "—",
    ask: "ما الوقائع التي تدل على الخطر أو عدم الأمن؟ وما البينة المتاحة؟",
  },
  {
    slug: "judicial-divorce-for-defect-illness-sudan",
    branch: "أ) التطليق لعيب أو مرض مستحكم (م151)",
    fact: "عيب أو مرض مستحكم: قبل العقد مع عدم العلم به، أو بعده مع عدم الرضا به بعد العلم (م151)",
    enough: "بيان العيب وتوقيته وعلم الزوجة ورضاها",
    notEnough: "—",
    ask: "ما العيب أو المرض ومتى ظهر؟ هل كنتِ تعلمين به قبل العقد؟ وإن علمتِ بعده فهل رضيتِ به؟",
  },
  {
    slug: "legal-objection-mixed-with-facts-deferral-sudan",
    branch: "متى يُفصل في الدفع القانوني أولاً",
    fact: "ترى المحكمة أن حسم النقطة القانونية وحدها يمكن أن يفصل في الدعوى أو جزء منها (م84)",
    enough: "وقائع تثبت إمكان الحسم القانوني دون الوقائع المتنازع عليها",
    notEnough: "نوع الدفع وحده",
    ask: "ما الدفع المثار؟ وهل يمكن الفصل فيه دون حسم وقائع متنازع عليها؟",
  },
  {
    slug: "accused-right-to-defence-counsel-sudan",
    branch: "أ) الحق في محام وتعيين محام على نفقة الدولة",
    fact: "الحق في محام أو مترافع، وإذن المحكمة لغير المحامي (م135(1–2))",
    enough: "—",
    notEnough: "—",
    ask: "هل لديك محام أو من يترافع عنك؟",
  },
  {
    slug: "accused-right-to-defence-counsel-sudan",
    branch: "ب) غياب المحامي أو تعذر استمراره",
    fact: "هل أُتيح دفاع فعلي",
    enough: "—",
    notEnough: "غياب المحامي وحده",
    ask: "هل تمكنت من تقديم دفاعك؟",
  },
  {
    slug: "fraud-dealing-in-others-property-sudan",
    branch: "قيام الاحتيال (م178)",
    fact: "الخداع بسوء قصد",
    enough: "وقائع الخداع",
    notEnough: "—",
    ask: "ما الذي قاله أو فعله الطرف الآخر ليوهمك؟",
  },
  {
    slug: "hudud-averted-by-doubt-sudan",
    branch: "ب) سقوط عقوبة الحرابة بالتوبة (م169)",
    fact: "ترك الحرابة باختياره وإعلان التوبة قبل القدرة عليه (م169(1))",
    enough: "وقائع الترك والإعلان وتوقيتهما بالنسبة للقدرة عليه",
    notEnough: "توقيت القبض وحده",
    ask: "ما الوقائع الثابتة عن ترك الجاني للحرابة وإعلان توبته، ومتى حدث ذلك؟",
  },
];

const none = (s) => !s || s === "—";

/** The deciding facts to look for: one entry per fact, for the principles that
 * have an approved card. */
export const factsToCheck = (principles) => principles.flatMap((p) =>
  CARD_FACTS.filter((f) => f.slug === p.slug).map((f) => ({ ...f, id: p.id })));

/** One numbered line per fact, for the model. */
export const factLines = (facts) => facts.map((f, i) =>
  `${i + 1}. الفرع: ${f.branch}\nالواقعة: ${f.fact}${none(f.enough) ? "" : `\nيكفي مثلاً: ${f.enough}`}${none(f.notEnough) ? "" : `\nلا يكفي: ${f.notEnough}`}`).join("\n\n");

/** The reply → per fact "stated" | "absent" | "other" (another branch), or null
 * where the line is missing or unclear. */
export function readFacts(text, count) {
  const out = Array(count).fill(null);
  for (const raw of text.split("\n")) {
    const line = raw.replace(/[*_`]/g, "").replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
    const m = line.match(/^\s*(\d+)\s*[:.\-–)]\s*(مذكورة|غائبة|فرع آخر)\s*\.?\s*$/);
    if (m && Number(m[1]) >= 1 && Number(m[1]) <= count) out[Number(m[1]) - 1] = { "مذكورة": "stated", "غائبة": "absent", "فرع آخر": "other" }[m[2]];
  }
  return out;
}

/** A principle becomes conditional, with the card's own question, only when the
 * deciding fact of a branch that fits is clearly absent and no branch that fits
 * has all its facts. An unread line never changes a grade. */
export function withCardFacts(applicability, facts, states) {
  const out = new Map(applicability);
  for (const id of new Set(facts.map((f) => f.id))) {
    const mine = facts.map((f, i) => ({ ...f, state: states[i] })).filter((f) => f.id === id);
    if (mine.some((f) => f.state === null)) continue;
    const branches = [...new Set(mine.map((f) => f.branch))].map((b) => mine.filter((f) => f.branch === b))
      .filter((b) => b.every((f) => f.state !== "other"));
    if (!branches.length || branches.some((b) => b.every((f) => f.state === "stated"))) continue;
    const missing = branches[0].find((f) => f.state === "absent");
    out.set(id, { grade: "conditional", condition: missing.fact, ask: missing.ask });
  }
  return out;
}
