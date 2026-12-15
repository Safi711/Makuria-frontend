/**
 * «الحجية والنطاق القانوني» — what a case page and Abu Rannat say about the
 * legal force of a document (safi, 15 Dec 2026).
 *
 * `cases.authority_note_ar` mixes two kinds of line:
 *  - public authority statements written for readers (the international
 *    obligation, the force before Sudanese courts, scientific notes, the
 *    appeal status as of a dated check, «قيد التحقق», …), and
 *  - Makuria's internal editorial log («روجع على المتن…», «QA: …»,
 *    questions addressed to the editor).
 *
 * Only the first kind is shown, and only from a fixed list of labels: an
 * unknown line stays hidden rather than leaking an editorial note. The stored
 * text is never rewritten — repetition (the «ليست سابقة قضائية سودانية»
 * sentence that several batches appended) is removed at display time only.
 *
 * safi's rule: never describe a document with a blanket «غير ملزم»; say what
 * it binds and what it doesn't, as the stored lines do.
 */
const NOT_PRECEDENT_RE = /هذه الوثيقة ليست سابقة قضائية سودانية[^.]*\./;
/** The older (12 Dec) phrasing of the same idea on African Commission decisions. */
const OLD_NOT_COURT_RE = /وليس حكماً صادراً عن المحاكم السودانية/;
const DATE_PREFIX_RE = /^\s*\[\d{4}-\d{2}-\d{2}\]\s*/;
/** Labels whose lines are public authority content, and where they go. */
const LABELS = [
    { re: /^الإلزام الدولي\s*:\s*/, label: "الإلزام الدولي", group: "authority" },
    { re: /^الحجية أمام القضاء السوداني\s*:\s*/, label: "الحجية أمام القضاء السوداني", group: "authority" },
    { re: /^ملاحظة علمية\s*:\s*/, label: "ملاحظة علمية", group: "notes" },
    { re: /^مراحل القضية\s*:\s*/, label: "مراحل القضية", group: "notes" },
    { re: /^ملاحظة توثيقية\s*:\s*/, label: "ملاحظة توثيقية", group: "notes" },
    { re: /^مبادئ ذات صلة في مكوريا\s*:\s*/, label: "مبادئ ذات صلة في مكوريا", group: "notes" },
    { re: /^(انظر الحكم الابتدائي في القضية نفسها)\s*:\s*/, label: "وثيقة ذات صلة", group: "notes" },
    { re: /^قيد التحقق\s*:\s*/, label: "قيد التحقق", group: "notes", caution: true },
    { re: /^سجل قضائي تاريخي\s*:\s*/, label: "سجل قضائي تاريخي", group: "notes", caution: true },
];
const APPEAL_RE = /^حالة الاستئناف[^:]*:\s*/;
/** «14/12/2026» or ISO «2026-12-14» → «14/12/2026». */
function dmy(s) {
    if (!s)
        return null;
    const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
    if (iso)
        return `${Number(iso[3])}/${Number(iso[2])}/${iso[1]}`;
    const d = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s);
    return d ? `${Number(d[1])}/${Number(d[2])}/${d[3]}` : null;
}
export function documentKind(court) {
    if (court?.court_type === "international")
        return "international";
    if (court?.court_type === "foreign_national")
        return "foreign";
    return "sudanese";
}
function defaultDocumentType(kind, court) {
    if (kind === "sudanese")
        return "حكم قضائي سوداني";
    if (kind === "foreign")
        return "حكم قضائي أجنبي";
    if (court?.slug === "achpr")
        return "قرار في بلاغ أمام هيئة رقابية شبه قضائية";
    if (court?.slug === "icc")
        return "وثيقة قضائية صادرة عن محكمة جنائية دولية";
    return "وثيقة صادرة عن جهة دولية";
}
/** Split the stored note into the public authority parts. */
export function parseAuthorityNote(note) {
    const out = { statement: null, authority: [], notes: [], appeal: null };
    if (!note)
        return out;
    const seen = new Set();
    const push = (arr, l) => {
        const key = `${l.label}|${l.text.replace(/\s+/g, " ").trim()}`;
        if (!l.text.trim() || seen.has(key))
            return;
        seen.add(key);
        arr.push({ ...l, text: l.text.trim() });
    };
    const lines = note.split(/\n+/).map((l) => l.replace(DATE_PREFIX_RE, "").trim()).filter(Boolean);
    const hasNewStatement = lines.some((l) => NOT_PRECEDENT_RE.test(l));
    for (const line of lines) {
        const st = NOT_PRECEDENT_RE.exec(line);
        if (st) {
            if (!out.statement)
                out.statement = st[0].trim();
            // What follows the statement on the same line describes the document
            // itself («أمرا القبض ليسا حكمَي إدانة»).
            const rest = line.replace(NOT_PRECEDENT_RE, "").trim();
            if (rest)
                push(out.notes, { label: "طبيعة الوثيقة", text: rest });
            continue;
        }
        // The older phrasing says the same thing: shown once, as the statement.
        if (OLD_NOT_COURT_RE.test(line)) {
            if (!hasNewStatement && !out.statement)
                out.statement = line.replace(/^تنبيه\s*:\s*/, "").trim();
            continue;
        }
        if (APPEAL_RE.test(line)) {
            const checkedAt = dmy(/\((\d{1,2}\/\d{1,2}\/\d{4})\)/.exec(line)?.[1] ?? null);
            out.appeal = { text: line.replace(APPEAL_RE, "").trim(), checkedAt };
            continue;
        }
        for (const L of LABELS) {
            if (L.re.test(line)) {
                push(L.group === "authority" ? out.authority : out.notes, {
                    label: L.label,
                    text: line.replace(L.re, ""),
                    ...(L.caution ? { caution: true } : {}),
                });
                break;
            }
        }
        // Anything else is editorial log or classification text: not shown.
    }
    return out;
}
export function caseAuthority(input) {
    const meta = (input.metadata && typeof input.metadata === "object" ? input.metadata : {});
    const str = (k) => (typeof meta[k] === "string" && meta[k].trim() ? meta[k].trim() : null);
    const kind = documentKind(input.court);
    const parsed = parseAuthorityNote(input.authority_note_ar);
    const appeal = parsed.appeal
        ? { ...parsed.appeal, checkedAt: dmy(str("appeal_status_checked_at")) ?? parsed.appeal.checkedAt }
        : null;
    const classification = [];
    if (kind !== "sudanese") {
        const branch = str("branch_ar");
        const sub = str("subcategory_ar");
        if (branch)
            classification.push({ label: "الفرع العلمي", text: branch });
        if (sub)
            classification.push({ label: "الموضوع", text: sub });
    }
    const hasCard = Boolean(parsed.statement || parsed.authority.length || parsed.notes.length || appeal);
    return {
        kind,
        documentTypeAr: str("document_type_ar") ?? defaultDocumentType(kind, input.court),
        issuerAr: str("issuer_ar") ?? input.court?.name_ar ?? null,
        statement: parsed.statement,
        authority: parsed.authority,
        notes: parsed.notes,
        appeal,
        classification,
        hasCard,
    };
}
/** One short line for Abu Rannat result cards and the brief review: what the
 * document is, and what force it has before Sudanese courts. Null for a
 * Sudanese ruling with nothing to add. */
export function authoritySummary(a) {
    const force = a.authority.find((l) => l.label === "الحجية أمام القضاء السوداني")?.text ?? null;
    const caution = a.notes.find((l) => l.caution);
    if (a.kind === "sudanese") {
        return caution ? `${caution.label}: ${caution.text}` : null;
    }
    const head = `${a.documentTypeAr}${a.issuerAr ? ` — ${a.issuerAr}` : ""}، وليست سابقة قضائية سودانية.`;
    return force ? `${head} الحجية أمام القضاء السوداني: ${force}` : head;
}
