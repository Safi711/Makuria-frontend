/**
 * A principle's summary_ar is stored as plain text: paragraphs separated by a
 * blank line, list items starting with "• ", and labelled paragraphs such as
 * «السند التشريعي: …». This splits it into blocks a page can lay out.
 */

export type PrincipleBlock =
  | { kind: "text"; text: string }
  | { kind: "heading"; text: string }
  | { kind: "labelled"; label: string; text: string; note: boolean }
  | { kind: "list"; label: string | null; items: string[] };

/** Makuria's editorial line under each principle written by the institute. */
export const EDITORIAL_PREFIX = "صياغة تحريرية أعدها معهد مكوريا";

/** «تنبيه علمي ومنهجي» (safi, 11 Dec 2026): shown on principle pages that carry
 * the editorial line, and under the principles in Abu Rannat's results. */
export const METHOD_NOTE_TITLE_AR = "تنبيه علمي ومنهجي";
export const METHOD_NOTE_AR: string[] = [
  "تستخلص مكوريا المبادئ القضائية من الأحكام المنشورة، مع مراعاة السياق التشريعي والدستوري الذي صدرت في ظله.",
  "وقد تتغير قابلية المبدأ للتطبيق نتيجة تعديل التشريع أو إلغائه أو تغير النظام الدستوري أو تطور الاجتهاد القضائي.",
  "والملخصات المعروضة صياغات تحريرية لأغراض البحث والمعرفة القانونية، وليست بالضرورة نقلاً حرفياً عن المحكمة. ويُرجع إلى نص الحكم والتشريع واجب التطبيق عند الاستناد إليها.",
];
export const METHOD_NOTE_CLOSING_AR = "مكوريا قد تخطئ.";

/** Labelled lines shown as caution boxes; also the cautions Abu Rannat shows.
 * «تنبيه» covers «تنبيه تاريخي / علمي / إلزامي / توثيقي». */
const NOTE_LABELS = ["الحالة العلمية", "تنبيه", "حالة التوثيق", "حالة المبدأ"];

/** "السند التشريعي: المادة 12…" → label + rest. Labels are short (≤ 6 words). */
function splitLabel(p: string): { label: string; rest: string } | null {
  const i = p.indexOf(":");
  if (i <= 0 || i > 45) return null;
  const label = p.slice(0, i).trim();
  if (label.split(/\s+/).length > 6) return null;
  return { label, rest: p.slice(i + 1).trim() };
}

export function parsePrincipleText(raw: string | null | undefined): {
  blocks: PrincipleBlock[];
  editorial: string | null;
} {
  const paras = (raw ?? "")
    .replace(/\r\n/g, "\n")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  const blocks: PrincipleBlock[] = [];
  let editorial: string | null = null;

  for (const p of paras) {
    if (p.startsWith(EDITORIAL_PREFIX)) {
      editorial = p;
      continue;
    }
    const lines = p.split("\n").map((l) => l.trim()).filter(Boolean);
    if (lines.every((l) => l.startsWith("• "))) {
      const items = lines.map((l) => l.slice(2).trim());
      const prev = blocks[blocks.length - 1];
      // «السوابق الأساسية:» on its own line, then the bullets.
      if (prev && prev.kind === "labelled" && prev.text === "") {
        blocks[blocks.length - 1] = { kind: "list", label: prev.label, items };
      } else {
        blocks.push({ kind: "list", label: null, items });
      }
      continue;
    }
    const lab = splitLabel(p);
    if (lab) {
      blocks.push({
        kind: "labelled",
        label: lab.label,
        text: lab.rest,
        note: NOTE_LABELS.some((n) => lab.label.startsWith(n)),
      });
      continue;
    }
    // A short line with no closing full stop is a sub-heading
    // («القسامة — اتجاهات قضائية تاريخية»).
    if (lines.length === 1 && p.length < 60 && !/[.،:؟!]$/.test(p)) {
      blocks.push({ kind: "heading", text: p });
      continue;
    }
    blocks.push({ kind: "text", text: p });
  }
  return { blocks, editorial };
}

/** For short listings (Abu Rannat): the principle's opening paragraphs, and its
 * historical / status cautions, so a principle is never shown without the
 * warnings its page carries. */
/** Editorial rule (safi, 12 Dec 2026, batch 7): a principle on a time limit,
 * jurisdiction, forfeiture of a right or an entitlement is not relied on for
 * present-day use before its legislative basis in force is checked. */
export const PRACTICE_RULE_AR =
  "كل مبدأ قضائي يتعلق بميعاد أو اختصاص أو سقوط حق، لا يُعتمد للتطبيق المعاصر قبل التحقق من سنده التشريعي النافذ.";
/** Added when the principle also carries an unverified («قيد التحقق») reservation. */
export const PRACTICE_UNVERIFIED_AR =
  "وعلى هذا المبدأ تحفظ «قيد التحقق»، فلا يعتمد عليه أبو رنات في حساب المواعيد أو تحديد الاختصاص أو سقوط الحقوق أو حساب الاستحقاقات.";

const PRACTICE_TOPIC = /ميعاد|مواعيد|تقادم|سقوط (ال)?حق|سقوط الحضانة|اختصاص|استحقاق|مكافأة نهاية الخدمة|تعويض عن إصابات/;
const UNVERIFIED = /قيد التحقق|قيد التوثيق|يحتاج استكمال التحقق/;

/** True when a principle carries a «قيد التحقق» reservation (listings show a badge). */
export function hasUnverifiedReservation(raw: string | null | undefined, currentStatus?: string | null): boolean {
  return UNVERIFIED.test(`${raw ?? ""} ${currentStatus ?? ""}`);
}

/** The practice warning Abu Rannat shows for a principle, or null.
 * Topic is read from the title and opening paragraphs only, so a passing
 * mention deep in the text does not trigger it. */
export function practiceLimit(
  title: string | null | undefined,
  lead: string | null | undefined,
  raw: string | null | undefined,
  currentStatus?: string | null,
): string | null {
  if (!PRACTICE_TOPIC.test(`${title ?? ""} ${lead ?? ""}`)) return null;
  const unverified = UNVERIFIED.test(`${raw ?? ""} ${currentStatus ?? ""}`);
  return unverified ? `${PRACTICE_RULE_AR} ${PRACTICE_UNVERIFIED_AR}` : PRACTICE_RULE_AR;
}

export function principleDigest(
  raw: string | null | undefined,
  currentStatus?: string | null,
): { summary: string | null; cautions: string[] } {
  const { blocks } = parsePrincipleText(raw);
  // Opening paragraphs, up to the first heading / labelled line.
  const lead: string[] = [];
  for (const b of blocks) {
    if (b.kind !== "text") { if (lead.length) break; continue; }
    lead.push(b.text);
    if (lead.join(" ").length >= 300) break;
  }
  const summary = lead.length ? lead.join(" ") : (raw ?? "").trim() || null;
  const cautions: string[] = [];
  for (const b of blocks) {
    if (b.kind === "labelled" && b.note && b.text) cautions.push(`${b.label}: ${b.text}`);
  }
  const status = (currentStatus ?? "").trim();
  if (status && !cautions.some((c) => c.includes(status) || status.includes(c.slice(c.indexOf(":") + 1).trim()))) {
    cautions.push(status);
  }
  // «قيد التحقق» reservations first, so the 3-item cap never drops them.
  cautions.sort((a, b) => Number(UNVERIFIED.test(b)) - Number(UNVERIFIED.test(a)));
  return { summary, cautions: cautions.slice(0, 3) };
}
