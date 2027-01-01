/**
 * When does the user's own statement settle that a condition is NOT met?
 *
 * safi's rule (1 Jan 2027, case 9 of set 7): a deciding fact that is explicitly
 * negated makes the principle apply directly WITH A NEGATIVE RESULT. It is not a
 * missing fact (nothing is asked) and not «لا صلة».
 *
 * DRAFT, not yet reviewed by safi: which facts can settle it, and the words that
 * count, are our drafting. Test branch only. A fact without a line here can
 * never be «منفية»: saying «no» to it may help the user rather than end the
 * matter (e.g. the claimant had no excuse), or only closes one of several routes.
 * The dying-declaration card is suspended and has no line on purpose; the
 * withdrawal line of criminal conspiracy waits for that principle's own update.
 *
 * `fact`: the start of the card's fact text.
 * @type {Array<{slug: string, fact: string, endsIf: string}>}
 */
export const NEGATIONS = [
  { slug: "preemption-conditions-time-limits-sudan", fact: "صفة الشفيع",
    endsIf: "ينفي الشراكة في العقار وينفي معها أي طريق أو حق ارتفاق مشترك. نفي أحدهما وحده لا يكفي" },
  { slug: "lease-emergency-excuse-termination-sudan", fact: "عذر طارئ",
    endsIf: "يقول إنه لم يطرأ عليه شيء، وإنما يريد الخروج لرغبته أو لسعر أفضل" },
  { slug: "hardship-contract-rebalancing-sudan", fact: "حادث عام",
    endsIf: "يقول إن الظرف كان قائماً ومعروفاً للطرفين وقت التعاقد، أو إنه لم يقع أي ظرف عام" },
  { slug: "hardship-contract-rebalancing-sudan", fact: "التنفيذ ما زال",
    endsIf: "يقول إنه لم يخسر، أو إن الزيادة عليه بسيطة" },
  { slug: "supervisor-liability-for-others-acts-sudan", fact: "حاجة محدث الضرر",
    endsIf: "يقول إن محدث الضرر بالغ عاقل لا يحتاج إلى من يراقبه" },
  { slug: "adverse-possession-land-sudan", fact: "سند الحيازة",
    endsIf: "يقول إن الحائز مستأجر أو مستعير أو حارس، أو إنه ما زال يقر بأن الأرض لغيره أو يدفع له أجرتها" },
  { slug: "private-defence-conditions-limits-sudan", fact: "خطر اعتداء",
    endsIf: "يقول إنه لم يكن هناك اعتداء ولا خطر على أحد" },
  { slug: "private-defence-conditions-limits-sudan", fact: "استمرار الخطر",
    endsIf: "يروي أن الطرف الآخر كان قد هرب أو ابتعد أو انتهى اعتداؤه قبل الرد عليه" },
  { slug: "private-defence-conditions-limits-sudan", fact: "أساس قيام حق الدفاع",
    endsIf: "يقول إنه لم يكن هناك خطر أصلاً، أو يروي أن الطرف الآخر كان قد هرب أو ابتعد قبل الرد عليه" },
  { slug: "arbitration-procedure-sudan", fact: "شرط تحكيم مكتوب",
    endsIf: "يقول إن العقد ليس فيه شرط تحكيم وإنه لم يُتفق عليه لاحقاً" },
  { slug: "criminal-conspiracy-sudan", fact: "وقائع تلاقي",
    endsIf: "يقول إن الشخص المعني رفض أو لم يتفق معهم. مجرد الحضور أو السكوت ليس نفياً" },
  { slug: "overtime-pay-sudan", fact: "ساعات العمل الفعلية",
    endsIf: "يقول إنه لم يؤد عملاً في الوقت الزائد، أو إنه بقي لغرض خاص به دون تكليف" },
  { slug: "breach-notice-rescission-specific-performance-sudan", fact: "الالتزام المستحق",
    endsIf: "يقول إن موعد الالتزام لم يحل بعد، أو إن الطرف الآخر لم يخل بشيء" },
  { slug: "breach-notice-rescission-specific-performance-sudan", fact: "التزام نافذ",
    endsIf: "يقول إن موعد الالتزام لم يحل بعد، أو إن الالتزام نُفذ كاملاً" },
  { slug: "contract-damages-assessment-sudan", fact: "الضرر وسببيته",
    endsIf: "يقول إن الإخلال لم يسبب له أي خسارة أو ضرر" },
  { slug: "tort-liability-harmful-act-sudan", fact: "ضرر ترتب",
    endsIf: "يقول إن الفعل لم يسبب أي ضرر" },
  { slug: "sudden-grave-provocation-standard-sudan", fact: "حالة المتهم",
    endsIf: "يروي أن وقتاً مضى بعد تلك الواقعة وعاد فيه إلى حاله المعتاد، ثم أعد للفعل أو انتظر المجني عليه. كلمة «بعدها» وحدها لا تكفي" },
  { slug: "fraud-dealing-in-others-property-sudan", fact: "ما قيل أو فُعل",
    endsIf: "يقول إن الطرف الآخر أخبره بالحقيقة قبل المعاملة ولم يخدعه في شيء آخر" },
];

/** The line for one fact, or undefined. */
export const negationOf = (f) => NEGATIONS.find((n) => n.slug === f.slug && f.fact.startsWith(n.fact))?.endsIf;
