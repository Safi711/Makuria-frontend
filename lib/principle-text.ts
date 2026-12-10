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

/** Shown above principles that carry the editorial line (safi, 10 Dec 2026). */
export const GENERAL_NOTE_AR =
  "استُخلصت هذه المبادئ من السوابق القضائية السودانية الصادرة في فترات تشريعية مختلفة. والصياغات تحريرية من إعداد مكوريا، ولا تمثل نقلاً حرفياً لأحكام المحاكم. وتُراعى عند تطبيقها النصوص التشريعية السارية وقت الواقعة وما طرأ عليها من تعديلات.";

const NOTE_LABELS = ["الحالة العلمية", "تنبيه تاريخي", "تنبيه علمي"];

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
