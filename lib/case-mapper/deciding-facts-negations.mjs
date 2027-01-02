/**
 * When does the user's own statement settle that a condition is NOT met?
 *
 * safi's rule (1 Jan 2027, case 9 of set 7): a deciding fact that is explicitly
 * negated makes the principle apply directly WITH A NEGATIVE RESULT. It is not a
 * missing fact (nothing is asked) and not «لا صلة».
 *
 * Reviewed by safi on 2 Jan 2027, line by line: rows 2, 7, 15 and 16 approved
 * (the approved line, then his note, which narrows it), the other 14 replaced by
 * his wording. His words are kept as written; only the split into the three
 * fields below is ours. Test branch only. A fact without a line here can never be
 * «منفية»: saying «no» to it may help the user rather than end the matter, or
 * only closes one of several routes. The dying-declaration card is suspended and
 * has no line on purpose; the withdrawal line of criminal conspiracy waits for
 * that principle's own update.
 *
 * `fact`: the start of the card's fact text. `endsIf`: what settles it.
 * `notEnds`: what does not. `leaves`: what the denial leaves open; shown to the user.
 * `silent` (his decision, 2 Jan 2027, on cases 36 and 73 of set 7): another
 * possibility that the user does not mention, with no hint of it, does not stop
 * the denial from settling; `later` is then shown as a follow-up question. The
 * rows that have it and both texts are ours. What he wrote as insufficient by
 * itself (one of two alternatives, «a small increase») stays insufficient.
 * @type {Array<{row: number, slug: string, fact: string, endsIf: string, notEnds?: string, leaves?: string, silent?: string, later?: string}>}
 */
export const NEGATIONS = [
  { row: 1, slug: "preemption-conditions-time-limits-sudan", fact: "صفة الشفيع",
    endsIf: "النفي حاسم إذا نُفيت صراحة صفة الشريك في عين المبيع وحق الارتفاق المؤثر في الشفعة وقت البيع الرسمي، دون تعارض.",
    notEnds: "لا يكفي نفي أحد البديلين، ولا نفي وجود طريق مادي أو سند وحده إذا بقي الحق القانوني محل بحث." },
  { row: 2, slug: "lease-emergency-excuse-termination-sudan", fact: "عذر طارئ",
    endsIf: "يقول إنه لم يطرأ عليه شيء، وإنما يريد الخروج لرغبته أو لسعر أفضل. نفي حدوث عذر طارئ متعلق بطالب الفسخ، مع بيان أن الدافع مجرد رغبة أو عرض أفضل، يكفي لنفي الواقعة المحددة ما لم تظهر وقائع أخرى تناقضه.",
    leaves: "لا يحسم أسباب الفسخ الأخرى." },
  { row: 3, slug: "hardship-contract-rebalancing-sudan", fact: "حادث عام",
    endsIf: "ينفي وقوع حادث عام استثنائي ذي صلة بعد العقد، أو يثبت أن الظرف المؤثر نفسه كان قائماً ومعروفاً وقت التعاقد ولم يطرأ بعده تغير استثنائي مؤثر.",
    notEnds: "العلم بظرف سابق لا ينفي وحده تطوراً لاحقاً غير متوقع.",
    silent: "تغير استثنائي لاحق",
    later: "هل طرأ بعد العقد تغير استثنائي جديد لم يكن متوقعاً؟" },
  { row: 4, slug: "hardship-contract-rebalancing-sudan", fact: "التنفيذ ما زال",
    endsIf: "يقرر أن التنفيذ لا يهدده بخسارة مؤثرة، أو تتضح أرقام الخسارة المتوقعة وقيمة الالتزام بما ينفي تجاوز الحد المحدد في البطاقة.",
    notEnds: "عدم تحقق خسارة حتى الآن أو وصف الزيادة بأنها بسيطة لا يكفي؛ العبرة أيضاً بالخسارة التي يهدد بها التنفيذ." },
  { row: 5, slug: "supervisor-liability-for-others-acts-sudan", fact: "حاجة محدث الضرر",
    endsIf: "ينفي صراحة حاجة محدث الضرر إلى الرقابة وقت الفعل بسبب السن أو الحالة العقلية أو الجسمية، أو يذكر وقائع تحسم انتفاء هذه الحاجة من جميع الأسباب الواردة في البطاقة.",
    notEnds: "البلوغ وسلامة العقل وحدهما لا ينفيان الحاجة الناشئة عن الحالة الجسمية." },
  { row: 6, slug: "adverse-possession-land-sudan", fact: "سند الحيازة",
    endsIf: "يثبت أن الحيازة خلال المدة محل البحث كانت لحساب الغير، كالإجارة أو الإعارة أو الحراسة، مع استمرار إقراره بحق الغير وعدم وجود واقعة تدل على تغير سبب الحيازة.",
    notEnds: "وصف الحيازة في بدايتها أو نهايتها وحده لا ينفي تغير صفتها خلال المدة." },
  { row: 7, slug: "private-defence-conditions-limits-sudan", fact: "خطر اعتداء",
    endsIf: "يقول إنه لم يكن هناك اعتداء ولا خطر على أحد. النفي الصريح لاعتداء حال أو خطر وشيك على أي شخص ذي صلة عند بدء الدفاع ينفي هذه الواقعة، ما لم تناقضه بقية الرواية.",
    notEnds: "مجرد عدم وقوع إصابة لا ينفي الخطر." },
  { row: 8, slug: "private-defence-conditions-limits-sudan", fact: "استمرار الخطر",
    endsIf: "تثبت الوقائع أن الاعتداء انتهى وزال الخطر فعلاً قبل الرد، ولا توجد قرينة على استمراره أو تجدده.",
    notEnds: "الهرب أو الابتعاد وحده لا ينفي بقاء الخطر. لا يُستنتج من ذلك انتفاء خطر سابق عند بدء الأمر." },
  { row: 9, slug: "private-defence-conditions-limits-sudan", fact: "أساس قيام حق الدفاع",
    endsIf: "ينفي صراحة وجود خطر اعتداء حال أو وشيك عند نشوء حق الدفاع ابتداءً، دون تعارض." },
  { row: 10, slug: "arbitration-procedure-sudan", fact: "شرط تحكيم مكتوب",
    endsIf: "ينفي وجود اتفاق تحكيم مكتوب متعلق بالنزاع، سواء في العقد أو وثيقة مستقلة أو مراسلات متبادلة أو اتفاق لاحق، وفق صور الكتابة في البطاقة.",
    notEnds: "غياب الشرط من العقد وحده لا يكفي، ولا يُحسم النفي إن ادعى الطرف الآخر وجود اتفاق لم يُفحص." },
  { row: 11, slug: "criminal-conspiracy-sudan", fact: "وقائع تلاقي",
    endsIf: "ينفي أن الشخص المعني اتفق مع غيره على الجريمة محل البحث خلال الفترة المعنية، ويذكر وقائع واضحة تؤيد النفي دون تعارض.",
    notEnds: "الرفض في مناسبة واحدة لا ينفي اتفاقاً آخر أو قبولاً لاحقاً. الحضور أو السكوت أو مجرد الإنكار المتنازع فيه لا يحسم الواقعة.",
    silent: "اتفاق آخر أو قبول لاحق",
    later: "هل حدث بعد ذلك قبول أو اتفاق آخر على الجريمة نفسها؟" },
  { row: 12, slug: "overtime-pay-sudan", fact: "ساعات العمل الفعلية",
    endsIf: "ينفي أداء أي عمل فعلي في الفترة الزائدة المطالب بأجرها، أو يقرر أن بقاءه كان لغرض خاص محض دون أداء أي عمل لصاحب العمل.",
    notEnds: "مجرد عدم وجود تكليف صريح لا ينفي أداء العمل فعلاً، ولا يعالج الساعات التي عمل فيها جزئياً." },
  { row: 13, slug: "breach-notice-rescission-specific-performance-sudan", fact: "الالتزام المستحق",
    endsIf: "يثبت أن أجل الالتزام المحدد محل المطالبة لم يحل في التاريخ المؤثر، أو أنه أُدي كاملاً وفق شروطه وفي موعده.",
    notEnds: "عبارة «لم يخل بشيء» وحدها تكييف، لا واقعة تفصيلية.",
    leaves: "يقتصر النفي على وجه الإخلال المعني ولا يستبعد وجهاً آخر." },
  { row: 14, slug: "breach-notice-rescission-specific-performance-sudan", fact: "التزام نافذ",
    endsIf: "يثبت عدم حلول أجل الالتزام المحدد وقت المطالبة بالأداء، أو تمام الوفاء به وفق مضمونه وميعاده، دون نزاع بشأن الأداء.",
    notEnds: "الوفاء المتأخر أو الناقص لا ينفي الإخلال السابق أو المختلف عليه. لا يفترض عدم النفاذ من مجرد غياب المستند." },
  { row: 15, slug: "contract-damages-assessment-sudan", fact: "الضرر وسببيته",
    endsIf: "يقول إن الإخلال لم يسبب له أي خسارة أو ضرر. النفي الصريح لوجود أي ضرر ناجم عن الإخلال، لا مجرد انتفاء الخسارة المالية، ينفي واقعة الضرر السببي المتعلقة بطلب التعويض وحده.",
    leaves: "لا يستبعد بذاته التنفيذ العيني أو الفسخ أو غيرهما." },
  { row: 16, slug: "tort-liability-harmful-act-sudan", fact: "ضرر ترتب",
    endsIf: "يقول إن الفعل لم يسبب أي ضرر. النفي الصريح لوقوع أي ضرر ناشئ عن الفعل ينفي واقعة الضرر في المطالبة محل البطاقة، ما لم توجد وقائع أو مطالبة أخرى تناقض النفي.",
    notEnds: "عدم ذكر الضرر أو غياب فواتير لا يعني عدم وقوعه." },
  { row: 17, slug: "sudden-grave-provocation-standard-sudan", fact: "حالة المتهم",
    endsIf: "تدل الوقائع بوضوح على زوال الحالة التي نتجت عن الاستفزاز واستعادة المتهم حالته المعتادة قبل الفعل، دون معلومات متعارضة.",
    notEnds: "طول الفاصل أو وجود إعداد لاحق قرائن للتقييم لا نفي حاسم بذاتها؛ كلمة «بعدها» وحدها لا تكفي." },
  { row: 18, slug: "fraud-dealing-in-others-property-sudan", fact: "ما قيل أو فُعل",
    endsIf: "توضح الوقائع أن المعلومات الجوهرية محل الادعاء كُشفت بصدق قبل المعاملة، وينفي صاحب الوقائع أي قول أو فعل خداعي آخر ذي صلة، دون تعارض أو قرائن لإخفاء مؤثر.",
    notEnds: "معرفة حقيقة واحدة أو مجرد قوله «لم يخدعني» لا تحسم كل صور الخداع محل البحث.",
    silent: "قول أو فعل خداعي آخر",
    later: "هل قال الطرف الآخر أو فعل شيئاً آخر خدعك به عند المعاملة؟" },
];

/** The line for one fact, or undefined. */
export const negationOf = (f) => NEGATIONS.find((n) => n.slug === f.slug && f.fact.startsWith(n.fact));
