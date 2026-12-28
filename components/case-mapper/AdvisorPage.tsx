import { Fragment } from "react";
import Link from "next/link";
import { METHOD_NOTE_AR, METHOD_NOTE_CLOSING_AR, METHOD_NOTE_TITLE_AR } from "@/lib/principle-text";
import { ReportError } from "@/components/ReportError";
import { CRIMINAL_ACT_SLUG, precedentEraNotice } from "@/lib/case-mapper/precedent-era.mjs";
import { t, type Locale } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { ForceNotice } from "@/components/ForceNotice";
import { forceNoticeIds } from "@/lib/force-notice.mjs";
import { LawStatusBadge } from "@/components/LawStatusBadge";
import { RulingBadges } from "@/components/case-mapper/RulingBadges";
import { Highlight } from "@/components/case-mapper/Highlight";
import { sourceNameAr } from "@/lib/site";
import {
  CASES_NOT_SEARCHED_AR,
  CASES_SEE_PRINCIPLE_AR,
  ERA_UNKNOWN_AR,
  PENDING_RULING_AR,
  PRINCIPLE_RULINGS_INTRO_AR,
  PRINCIPLE_RULINGS_TITLE_AR,
  RESERVED_RULING_AR,
} from "@/lib/case-mapper/principle-rulings.mjs";
import { AbuRannatSeal } from "@/components/case-mapper/AbuRannatSeal";
import AbuRannatStamp from "@/components/AbuRannatStamp";
import { analyzeCase } from "@/lib/case-mapper/analyze";
import { MAX_FACTS_CHARS, type AdvisorInput } from "@/lib/case-mapper/advisor-input";
import { submitAnalysis, clearAnalysis, createShareLink } from "@/app/abu-rannat/actions";
import { AdvisorSubmitButton } from "@/components/case-mapper/AdvisorSubmitButton";
import { IncidentDateInput } from "@/components/case-mapper/IncidentDateInput";
import {
  answeredQuestions,
  MAX_ANSWER_CHARS,
  type Clarification,
} from "@/lib/case-mapper/clarification";
import type {
  CaseMapResult,
  DiscussItem,
  ForceStatus,
  IssueLens,
  PrincipleRuling,
  RetrievedAuthority,
  RetrievedCase,
  RetrievedPrinciple,
} from "@/lib/case-mapper/analyze";
import { articlePath } from "@/lib/share";
import { createHash } from "node:crypto";
import { TrackOnMount } from "@/components/analytics/TrackOnMount";
import { excerptRepeatsPrinciple } from "@/lib/case-mapper/excerpt-repeats";
import { TEMPORAL_CONCEPT } from "@/lib/case-mapper/temporal-law.mjs";

/**
 * «المستشار القانوني الذكي» — /abu-rannat (was /case-mapper until 2026-10-12)
 *
 * Laid out to Safi's design sheet (Makuria_Case_Mapper_Smart_Advisor.pdf,
 * 2026-09-28): dark navy ground, gold accents, RTL, a two-card top row
 * (how-it-works beside the facts box) and a three-card results row —
 * provisions, precedents, and «لماذا ظهرت هذه النتيجة؟».
 *
 * Three decisions worth knowing before editing this file:
 *
 * 1. THE PALETTE LIVES IN app/globals.css. It used to be declared here as
 *    page-scoped CSS variables; the whole site went navy-and-gold, and on
 *    2026-12-13 the local copy was deleted so the design tokens are the one
 *    source (safi, PR 150 review).
 *
 * 2. THE RESULT CARDS ARE RENDERED INLINE rather than through the existing
 *    components/case-mapper/* sections. Those components are written for the
 *    light pages (text-neutral-700 on white) and would be close to unreadable
 *    on this ground. They are still used by nothing else, so they are left in
 *    place untouched rather than rewritten twice over. What is NOT dropped in
 *    the move: legal force, the recorded source, the status note, the matched
 *    terms, and the link to the full text — every one of those is a claim a
 *    lawyer checks, and the design sheet keeps room for all of them.
 *
 * 3. THE FORM POSTS TO A SERVER ACTION (since 2026-10-27; it was a GET form
 *    before). The facts never enter the URL — they sit for ten minutes in an
 *    httpOnly cookie (lib/case-mapper/advisor-input.ts). It still works with
 *    no JavaScript. Sharing is an explicit button that saves the result and
 *    opens /abu-rannat/s/<token>; old ?facts= links still work. The design
 *    sheet shows only the facts box, so the other engine inputs (case type as
 *    a ranking lens, court, jurisdiction, date, keywords) live in a collapsed
 *    `<details>` — present, one line to remove, and they round-trip from the
 *    URL either way.
 */



/** Corpus status string that `LawStatusBadge` already labels in both locales.
 * Same mapping as components/case-mapper/RelatedLaws.tsx — one vocabulary for
 * the three states, not two. */
function badgeStatus(force: ForceStatus): string | undefined {
  switch (force) {
    case "in_force":
      return "active";
    case "not_in_force":
      return "repealed";
    case "under_review":
      return "reference";
    default:
      return undefined;
  }
}

/** Map article-level `legal_status` values to Arabic badge labels. */
function articleBadgeLabel(legalStatus: string | null | undefined): string {
  switch (legalStatus) {
    case "in_force":          return "ساري";
    case "disputed":          return "يحتاج مراجعة";
    case "repealed":          return "ملغى";
    case "amended":           return "معدَّل";
    case "not_yet_in_force":  return "لم يدخل حيز النفاذ";
    default:                  return "غير محدد";
  }
}

function articleBadgeTone(legalStatus: string | null | undefined) {
  switch (legalStatus) {
    case "in_force":   return { fg: "#1F7A3D", bg: "#EEF7EE", border: "#BFE0C6" };
    case "repealed":   return { fg: "#5E2316", bg: "#F7E6E1", border: "#E3CAC2" };
    default:           return { fg: "#2E4460", bg: "#E8EEF5", border: "#C9D5E3" };
  }
}

function ArticleLegalStatusBadge({
  legalStatus,
  force,
  locale,
}: {
  legalStatus: string | null | undefined;
  force: ForceStatus;
  locale: Locale;
}) {
  if (!legalStatus) return <LawStatusBadge status={badgeStatus(force)} locale={locale} />;
  const { fg, bg, border } = articleBadgeTone(legalStatus);
  return (
    <span
      className="inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-xs font-medium"
      style={{ color: fg, background: bg, borderColor: border }}
    >
      {articleBadgeLabel(legalStatus)}
    </span>
  );
}

/** Map internal colon-key concept terms to reader-facing Arabic labels.
 * These keys (e.g. "مخدرات:قصد التعاطي") are vocabulary identifiers in the
 * classifier and must never appear verbatim in the UI. */
const TERM_DISPLAY_AR: Record<string, string> = {
  "مخدرات:قصد التعاطي":  "مخدرات — قصد التعاطي",
  "مخدرات:قصد الاتجار":  "مخدرات — قصد الاتجار",
  "مخدرات:تقديم":        "مخدرات — تقديم لشخص آخر",
  "سرقة:حد":             "سرقة — السرقة الحدية",
  "انتحال:موظف":         "انتحال — صفة موظف عام",
  "انتحال:دعوى":         "انتحال — شخصية في دعوى",
  "انتحال:زي":           "انتحال — زي أو شارة رسمية",
  "نهب:جرح":             "نهب — جرح مصاحب",
  "قتل:وصف":             "قتل — الوصف غير محسوم",
  "جرح:وصف":             "إصابة — الوصف غير محسوم",
  "إباحة:عرضي":          "إباحة — فحص الحادث العرضي",
  "إباحة:ضرورة":         "إباحة — فحص الضرورة والتناسب",
  "إتلاف:بيّنة":         "إتلاف بالنار — كفاية البيّنة",
  "تهديد:فحص":           "تهديد — فحص الألفاظ والسياق",
  "إهمال:فحص":           "جرح خطأ — فحص الإهمال والسببية",
  "إهمال:فحص:قتل":      "قتل خطأ — فحص الإهمال والسببية",
  "شروع:ابتزاز":        "شروع في الابتزاز — لم يقع التسليم",
  "حد:مراجعة":          "سرقة — مراجعة شروط الحد",
  "حرابة:فحص":          "حرابة — فحص تعذّر الغوث",
  "مخدرات:معمل":        "مخدرات — نتيجة المعمل معلّقة",
  "علم:فحص:مسروق":      "علم بالمال المسروق — فحص العلم",
  "علم:فحص:مخدرات":     "علم بالمادة المخدرة — فحص العلم",
  "رضا:فحص":            "جرائم الشرف — فحص الرضا والإكراه",
  "فاحشة:مراجعة":       "فاحشة — مراجعة التكييف والعقوبة",
  "أمانة:مدني":         "خيانة الأمانة — جنائي أم تعاقدي",
  "أمانة:فحص":         "عدم ردّ مال مسلَّم — فحص خيانة الأمانة",
  "صك:فحص:رصيد":       "صك مردود — فحص العلم بالرصيد",
  "صك:فحص:سبب":        "وقف الصرف — فحص السبب المعقول",
  "تزوير:فحص":         "تغيير محرر مع نزاع على الإذن — فحص",
  "تزوير:موظف":        "تدوين أو إغفال وقائع بواسطة موظف عام — للبحث",
};
function termDisplayAr(term: string): string {
  return TERM_DISPLAY_AR[term] ?? term;
}

function originLabel(locale: Locale, origin: IssueLens["origin"]): string {
  switch (origin) {
    case "keyword":
      return t(locale, "cmIssueOriginKeyword");
    case "expanded":
      return t(locale, "cmIssueOriginExpanded");
    case "semantic":
      return t(locale, "cmIssueOriginSemantic");
    default:
      return t(locale, "cmIssueOriginExtracted");
  }
}

/* ------------------------------------------------------------------ chrome */

function Card({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-2xl border p-5 sm:p-6 ${className}`}
      style={{ background: "var(--cm-surface)", borderColor: "var(--cm-line)" }}
    >
      {children}
    </section>
  );
}

function CardTag({ children }: { children: React.ReactNode }) {
  return (
    <span
      className="mb-3 inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium"
      style={{
        color: "var(--mk-gold-soft)",
        borderColor: "rgba(201,162,39,0.45)",
        background: "rgba(201,162,39,0.10)",
      }}
    >
      {children}
    </span>
  );
}

function CardTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-2 text-base font-semibold sm:text-lg">{children}</h2>;
}

function Muted({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <p className={`text-sm leading-relaxed ${className}`} style={{ color: "var(--cm-muted)" }}>
      {children}
    </p>
  );
}

/** Arabic-Indic digits, as the mockup draws them. An Arabic page that
 * numbers its own steps 1, 2, 3 in Latin figures is reading in two
 * directions at once. */
const AR_DIGITS = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];

function Step({ n, title, body, locale }: { n: number; title: string; body: string; locale: Locale }) {
  return (
    <li className="flex gap-3.5">
      <span
        className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold"
        style={{ background: "var(--cm-gold-bright)", color: "var(--mk-ink)" }}
      >
        {locale === "ar" ? AR_DIGITS[n] : n}
      </span>
      <span>
        <span className="block text-sm font-semibold">{title}</span>
        <span className="block text-sm" style={{ color: "var(--cm-muted)" }}>
          {body}
        </span>
      </span>
    </li>
  );
}

/** A result row inside a card: same bordered block for laws, cases and
 * principles so the three read as one family. */
function Row({ children }: { children: React.ReactNode }) {
  return (
    <li
      className="rounded-xl border p-4"
      style={{ background: "var(--cm-surface-2)", borderColor: "var(--cm-line)" }}
    >
      {children}
    </li>
  );
}

function MetaLine({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-xs leading-relaxed" style={{ color: "var(--cm-faint)" }}>
      {children}
    </p>
  );
}

function FullTextLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="mt-2 inline-block text-xs font-medium"
      style={{ color: "var(--mk-gold-soft)" }}
    >
      {label}
    </Link>
  );
}

/* ----------------------------------------------------------------- results */

function LawRow({
  locale,
  law,
  forceNotice,
  matchedTermsOverride,
}: {
  locale: Locale;
  law: RetrievedAuthority;
  /** Ids of the articles whose force is not fully verified (display only). */
  forceNotice: ReadonlySet<string>;
  matchedTermsOverride?: string;
}) {
  const href =
    law.type === "article"
      ? law.lawSlug
        ? articlePath(law.lawSlug, law.articleNumber)
        : null
      : law.slug
        ? `/laws/${law.slug}`
        : null;

  return (
    <Row>
      <div className="mb-2 flex items-start justify-between gap-3">
        <p className="text-sm font-semibold leading-relaxed">
          {law.type === "article" ? law.lawTitle : law.title}
          {law.type === "article" && law.articleNumber && (
            <span style={{ color: "var(--cm-muted)" }}>
              {" "}
              — {t(locale, "cmArticleLabel")} {law.articleNumber}
            </span>
          )}
        </p>
        {/* Legal force first. A provision of a repealed law must never read as
            live authority just because the search matched it. Article-level
            legal_status overrides the law-level force badge when present. */}
        <ArticleLegalStatusBadge legalStatus={law.legalStatus} force={law.force} locale={locale} />
      </div>
      {law.type === "article" && forceNotice.has(law.id) && <ForceNotice locale={locale} className="mb-2" />}

      <p className="mb-2 text-sm leading-relaxed" style={{ color: "var(--cm-text-2)" }}>
        <Highlight html={law.excerptHtml} />
      </p>

      {/* Articles by legal issue, test environment only (ARTICLE_ISSUES). */}
      {law.issueSearch && law.issueSearch.questions.length > 0 && (
        <div className="mb-2 text-xs leading-relaxed" style={{ color: "var(--cm-text)" }}>
          <strong>وقائع تحتاج إلى تحقق:</strong>
          <ul className="mt-1 list-disc space-y-1 ps-4">
            {law.issueSearch.questions.map((q) => <li key={q}>{q}</li>)}
          </ul>
        </div>
      )}

      {/* The repeal / status note. Given a real background rather than a bare
          hairline border: on the first render it was all but invisible, and
          «أُلغي بموجب القانون رقم ٣ لسنة ٢٠١٥، المادة ٥٤» is the single most
          important line on the card when it is present. */}
      {law.statusNote && (
        <p
          className="mb-2 rounded-lg border px-2.5 py-1.5 text-xs leading-relaxed"
          style={{
            borderColor: "rgba(201,162,39,0.40)",
            background: "rgba(201,162,39,0.10)",
            color: "var(--cm-text)",
          }}
        >
          {law.statusNote}
        </p>
      )}

      {/* The source, not a «موثّق / غير موثّق» stamp — that stamp was retired
          site-wide on 2026-09-28. Where the text came from is the lawyer's
          question; whether a box was ticked is not. */}
      <MetaLine>
        {t(locale, "sourceLabel")}: {sourceNameAr(law.sourceUrl) ?? t(locale, "noSourceShort")}
      </MetaLine>
      <MetaLine>
        {matchedTermsOverride ?? (law.foundBy === "semantic" ? t(locale, "cmFoundBySemantic") : `${t(locale, "cmMatchedOn")}: ${law.matchedTerms.map(termDisplayAr).join("، ")}`)}
      </MetaLine>

      {href && (
        <FullTextLink href={href} label={locale === "ar" ? "عرض القانون كاملاً ←" : "View full law →"} />
      )}
    </Row>
  );
}

/** The laws card. In the articles-by-issue test the list says plainly that its
 * order is not a finding, and the usual search's other articles come after it. */
function LawList({ locale, laws, forceNotice }: { locale: Locale; laws: RetrievedAuthority[]; forceNotice: ReadonlySet<string> }) {
  const rows = (list: RetrievedAuthority[]) => (
    <ul className="mt-4 space-y-3">
      {list.map((law) => <LawRow key={law.id} locale={locale} law={law} forceNotice={forceNotice} />)}
    </ul>
  );
  if (!laws.some((l) => l.issueSearch)) return rows(laws);
  const others = laws.filter((l) => l.issueSearch?.other);
  const found = laws.filter((l) => !l.issueSearch?.other);
  return (
    <>
      <Muted className="mt-2">
        مواد قد تتصل بالوقائع، وجدها بحث آلي في كل مسألة. ترتيبها ليس حكماً بانطباقها. اقرأ نص المادة وشروطها، وتحقق من سريانها.
      </Muted>
      {found.length > 0 && rows(found)}
      {others.length > 0 && (
        <>
          <p className="mt-6 text-sm font-semibold">مواد أخرى من البحث في الموضوع</p>
          {rows(others)}
        </>
      )}
    </>
  );
}

/** One open point for the lawyer (discuss), never mixed into ranked laws. */
function DiscussCard({
  locale,
  item,
  forceNotice,
  className = "mt-5",
}: {
  locale: Locale;
  item: DiscussItem;
  forceNotice: ReadonlySet<string>;
  className?: string;
}) {
  return (
    <section
      className={`${className} rounded-2xl border p-5 sm:p-6`}
      style={{
        background: "var(--cm-surface)",
        borderColor: "var(--cm-line)",
        borderInlineStartColor: "var(--mk-gold-soft)",
        borderInlineStartWidth: "3px",
      }}
    >
      <CardTag>{"نقطة مفتوحة للمحامي"}</CardTag>
      <CardTitle>{item.label}</CardTitle>
      <Muted className="mb-4">
        {item.description ?? "ليست هذه تصنيفاً — وإثبات هذه المسألة أو نفيها مهمة المحامي، والفصل فيها للمحكمة."}
      </Muted>
      {item.evidenceLine && (
        <Muted className="mb-4">
          <strong style={{ color: "var(--cm-text-2)" }}>{"قرائن تُفحص:"}</strong>
          {" "}{item.evidenceLine}
          {item.cautionLine && (
            <><br />{item.cautionLine}</>
          )}
        </Muted>
      )}
      {item.negationNote && (
        <Muted className="mb-4">{item.negationNote}</Muted>
      )}
      {item.conflictLine && (
        <Muted className="mb-4">{item.conflictLine}</Muted>
      )}
      {item.steps && item.steps.length > 0 && (
        <ol className="mb-4 list-decimal space-y-1 ps-6 text-sm leading-relaxed" style={{ color: "var(--cm-text-2)" }}>
          {item.steps.map((step) => <li key={step}>{step}</li>)}
        </ol>
      )}
      {item.findings && item.findings.length > 0 && (
        <div className="mb-4 space-y-2">
          {item.findings.map((f) => (
            <Muted key={f.label}>
              <strong style={{ color: "var(--cm-text-2)" }}>{f.label}:</strong>{" "}{f.answer}
            </Muted>
          ))}
        </div>
      )}
      {item.cautionLine && !item.evidenceLine && (
        <Muted className="mb-4">{item.cautionLine}</Muted>
      )}
      {item.articles.length > 0 && (
        <ul className="space-y-3">
          {item.articles.map((law) => (
            <LawRow
              key={law.id}
              locale={locale}
              law={law}
              forceNotice={forceNotice}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function CaseRow({ locale, c, criminal }: { locale: Locale; c: RetrievedCase; criminal: boolean }) {
  const eraNotice = locale === "ar" ? precedentEraNotice(c.year, criminal) : null;
  const meta = [c.courtName, c.year ?? undefined, c.citation ?? c.caseNumber ?? undefined]
    .filter(Boolean)
    .join(" · ");

  return (
    <Row>
      <p className="mb-1 text-sm font-semibold leading-relaxed">{c.title}</p>
      {c.badges && <RulingBadges badges={c.badges} locale={locale} />}

      {meta && <MetaLine>{meta}</MetaLine>}
      {eraNotice && (
        <p className="mt-1 text-xs font-medium leading-relaxed" style={{ color: "var(--cm-text-2)" }}>
          تنبيه: {eraNotice}
        </p>
      )}
      {c.authorityNote && (
        <p className="mt-2 rounded-md border px-3 py-2 text-xs leading-relaxed" style={{ borderColor: "var(--cm-line-2)", color: "var(--cm-text-2)" }}>
          <span className="font-semibold" style={{ color: "var(--mk-gold-soft)" }}>⚖ الحجية والنطاق القانوني: </span>
          {c.authorityNote}
        </p>
      )}

      {c.principle && (
        <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--cm-text-2)" }}>
          <span className="font-semibold">{locale === "ar" ? "المبدأ: " : "Principle: "}</span>
          {c.principle}
        </p>
      )}

      {/* Only when the matched passage adds something: if it is the
          principle again, printing it twice under two labels says nothing. */}
      {!excerptRepeatsPrinciple(c.excerptHtml, c.principle) && (
        <p className="mt-2 mb-2 text-sm leading-relaxed" style={{ color: "var(--cm-text-2)" }}>
          <span className="text-xs font-medium" style={{ color: "var(--cm-faint)" }}>
            {t(locale, "cmRelevanceReason")}:{" "}
          </span>
          <Highlight html={c.excerptHtml} />
        </p>
      )}

      <MetaLine>
        {t(locale, "sourceLabel")}: {sourceNameAr(c.sourceUrl) ?? t(locale, "noSourceShort")}
      </MetaLine>
      <MetaLine>
        {t(locale, "cmMatchedOn")}: {c.matchedTerms.map(termDisplayAr).join("، ")}
      </MetaLine>
      {c.relevance && (c.relevance.outcome === "direct" || c.relevance.outcome === "conditional") && (
        <MetaLine>
          {c.relevance.outcome === "direct"
            ? `صلة قانونية: ${c.relevance.concept} — عبر «${c.relevance.via}»`
            : `صلة مشروطة: ${c.relevance.concept} — المسألة الرابطة «${c.relevance.via}»`}
        </MetaLine>
      )}

      {c.slug && (
        <FullTextLink
          href={`/cases/${c.slug}`}
          label={locale === "ar" ? "عرض السابقة كاملة ←" : "View full precedent →"}
        />
      )}
    </Row>
  );
}

/** Why the rulings section is empty, in words that match what was searched. */
function noCasesText(locale: Locale, result: CaseMapResult): string {
  if (result.casesEmptyReason === "not_searched") return CASES_NOT_SEARCHED_AR;
  if (result.casesEmptyReason === "see_principle") return CASES_SEE_PRINCIPLE_AR;
  return t(locale, "cmNoCases");
}

/** A ruling the shown principle was drawn from, with its verification status. */
function PrincipleRulingRow({ locale, c }: { locale: Locale; c: PrincipleRuling }) {
  const number = c.caseNumber ?? c.citation;
  const meta = [c.courtName, c.year ?? undefined, number ?? undefined, c.citation !== number ? c.citation ?? undefined : undefined]
    .filter(Boolean)
    .join(" · ");
  return (
    <Row>
      <p className="mb-1 text-sm font-semibold leading-relaxed">{c.title}</p>
      {meta && <MetaLine>{meta}</MetaLine>}
      <MetaLine>من سند المبدأ: {c.principleTitle}</MetaLine>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs leading-relaxed" style={{ color: "var(--cm-text-2)" }}>
        {[
          ["توثيق الحكم", c.status.documented],
          ["رسمية المصدر", c.status.source],
          ["الانطباق على الواقعة", c.status.applicability],
          // An international or foreign document has no place on this line.
          ...(c.documentKind === "sudanese" ? [["النطاق الزمني", c.eraNotice ? "صدر في ظل قانون سابق" : c.eraMention ? "يرد فيه ذكر قانون سابق" : ERA_UNKNOWN_AR]] : []),
        ].map(([label, value]) => (
          <Fragment key={label}>
            <dt className="font-semibold" style={{ color: "var(--mk-gold-soft)" }}>{label}</dt>
            <dd>{value}</dd>
          </Fragment>
        ))}
      </dl>
      {[
        c.contrary,
        c.eraNotice ? `تنبيه تاريخي: ${c.eraNotice}` : null,
        c.eraMention ? `تنبيه تاريخي: ${c.eraMention}` : null,
        c.pending ? PENDING_RULING_AR : null,
        c.force,
        c.principleReserved ? RESERVED_RULING_AR : null,
        c.authorityNote,
      ]
        .filter((x): x is string => Boolean(x))
        .map((x) => (
          <p key={x} className="mt-2 rounded-md border px-3 py-2 text-xs font-medium leading-relaxed" style={{ borderColor: "var(--mk-gold)", color: "var(--cm-text-2)" }}>
            ⚠ {x}
          </p>
        ))}
      {c.principle && (
        <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--cm-text-2)" }}>
          <span className="font-semibold">خلاصة الحكم: </span>
          {c.principle}
        </p>
      )}
      <MetaLine>
        {t(locale, "sourceLabel")}: {sourceNameAr(c.sourceUrl) ?? t(locale, "noSourceShort")}
      </MetaLine>
      {c.slug && (
        <FullTextLink
          href={`/cases/${c.slug}`}
          label={locale === "ar" ? "عرض السابقة كاملة ←" : "View full precedent →"}
        />
      )}
    </Row>
  );
}

/** Historical / status cautions a principle carries on its own page. */
function PrincipleCautions({ cautions }: { cautions: string[] }) {
  if (!cautions?.length) return null;
  return (
    <div className="mt-2 space-y-1 rounded-md border-s-4 px-3 py-2 text-xs leading-relaxed" style={{ borderInlineStartColor: "var(--mk-gold)", background: "var(--cm-surface-2, transparent)" }}>
      {cautions.map((c, i) => (
        <p key={i}>⚠ {c.length > 260 ? c.slice(0, c.lastIndexOf(" ", 260) > 0 ? c.lastIndexOf(" ", 260) : 260) + "…" : c}</p>
      ))}
    </div>
  );
}

/** «تنبيه علمي ومنهجي» under the principles list (safi, 11 Dec 2026). */
function MethodNote() {
  return (
    <aside className="mt-4 rounded-md border p-3 text-xs leading-relaxed" style={{ borderColor: "var(--cm-line)", color: "var(--cm-text-2)" }}>
      <p className="mb-1 font-semibold" style={{ color: "var(--mk-gold)" }}>{METHOD_NOTE_TITLE_AR}</p>
      {METHOD_NOTE_AR.map((t, i) => <p key={i} className="mb-1">{t}</p>)}
      <p className="font-semibold">{METHOD_NOTE_CLOSING_AR}</p>
    </aside>
  );
}

function PrincipleRow({ locale, p }: { locale: Locale; p: RetrievedPrinciple }) {
  return (
    <Row>
      <p className="text-sm font-semibold leading-relaxed">{p.title}</p>
      {p.category && <MetaLine>{p.category}</MetaLine>}
      {p.summary && (
        <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--cm-text-2)" }}>
          {(() => { const t = p.summary; if (t.length <= 220) return t; const cut = t.lastIndexOf(" ", 220); return (cut > 0 ? t.slice(0, cut) : t.slice(0, 220)) + "…"; })()}
        </p>
      )}
      <PrincipleCautions cautions={p.cautions} />
      {p.practiceLimit && (
        <p className="mt-2 rounded-md border px-3 py-2 text-xs font-semibold leading-relaxed" style={{ borderColor: "var(--mk-gold)" }}>
          ⛔ {p.practiceLimit}
        </p>
      )}
      <MetaLine>
        {t(locale, "cmMatchedOn")}: {p.matchedTerms.map(termDisplayAr).join("، ")}
      </MetaLine>
      {p.slug && (
        <FullTextLink
          href={`/principles/${p.slug}`}
          label={locale === "ar" ? "عرض المبدأ كاملاً ←" : "View full principle →"}
        />
      )}
    </Row>
  );
}

/** «لماذا ظهرت هذه النتيجة؟» — the method card. Everything here is a fact
 * about the search that was actually run: the terms, where each came from,
 * whether the case type resolved to a corpus category, which chain each term
 * produced, and which terms matched nothing at all. Nothing is inferred. */
function MethodCard({ locale, result }: { locale: Locale; result: CaseMapResult }) {
  return (
    <>
      <MetaLine>{t(locale, "cmMethodTermsLabel")}</MetaLine>
      <ul className="mt-2 mb-4 flex flex-wrap gap-2">
        {result.issues.map((issue) => (
          <li
            key={issue.term}
            className="rounded-full border px-2.5 py-1 text-xs"
            style={{
              borderColor: issue.searchedAndEmpty ? "var(--cm-line)" : "rgba(201,162,39,0.45)",
              color: issue.searchedAndEmpty ? "var(--cm-faint)" : "var(--mk-gold-soft)",
              background: issue.searchedAndEmpty ? "transparent" : "rgba(201,162,39,0.10)",
            }}
            title={originLabel(locale, issue.origin)}
          >
            {termDisplayAr(issue.term)}
          </li>
        ))}
      </ul>

      {/* The case type ranks; it is not searched as a word. Saying so on the
          page is the fix for the bug that put articles 21 and 22 of the
          Criminal Act into every criminal case regardless of its facts. */}
      <p className="mb-1 text-xs" style={{ color: "var(--cm-faint)" }}>
        {t(locale, "cmCaseTypeLens")}
      </p>
      {result.caseTypeLens && (
        <p className="mb-4 text-xs" style={{ color: "var(--cm-text-2)" }}>
          {result.caseTypeLens.categoryNameAr
            ? `${t(locale, "cmCaseTypeLensOn")} ${result.caseTypeLens.categoryNameAr}`
            : t(locale, "cmCaseTypeLensNone")}
        </p>
      )}

      <ul className="mt-4 space-y-3">
        {result.issues.map((issue) => (
          <Row key={`chain-${issue.term}`}>
            <p className="mb-1 text-sm font-semibold">{termDisplayAr(issue.term)}</p>
            <MetaLine>{originLabel(locale, issue.origin)}</MetaLine>

            {issue.searchedAndEmpty ? (
              <p className="mt-2 text-sm" style={{ color: "var(--cm-faint)" }}>
                {t(locale, "cmIssueNothingFound")}
              </p>
            ) : (
              <dl className="mt-2 space-y-1.5 text-sm">
                <div>
                  <dt className="text-xs" style={{ color: "var(--cm-faint)" }}>
                    {t(locale, "cmMapLaw")}
                  </dt>
                  <dd style={{ color: "var(--cm-text-2)" }}>
                    {issue.topLaw
                      ? issue.topLaw.type === "article"
                        ? `${issue.topLaw.lawTitle ?? ""} — ${t(locale, "cmArticleLabel")} ${issue.topLaw.articleNumber ?? ""}`
                        : issue.topLaw.title
                      : t(locale, "cmNoLaws")}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs" style={{ color: "var(--cm-faint)" }}>
                    {t(locale, "cmMapCase")}
                  </dt>
                  <dd style={{ color: "var(--cm-text-2)" }}>
                    {issue.topCase ? issue.topCase.title : result.principleRulings?.length
                      ? `انظر قسم «${PRINCIPLE_RULINGS_TITLE_AR}».`
                      : noCasesText(locale, result)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs" style={{ color: "var(--cm-faint)" }}>
                    {t(locale, "cmMapPrinciple")}
                  </dt>
                  <dd style={{ color: "var(--cm-text-2)" }}>
                    {issue.topPrinciple ? issue.topPrinciple.title : t(locale, "cmNoPrinciples")}
                  </dd>
                </div>
              </dl>
            )}
          </Row>
        ))}
      </ul>

      {/* The facts as the engine read them — truncation included, so nobody
          concludes the whole statement was analysed when it was not. */}
      <div className="mt-5">
        <p className="mb-1 text-sm font-semibold">{t(locale, "cmSectionSummary")}</p>
        <MetaLine>{t(locale, "cmSummaryNote")}</MetaLine>
        <div
          className="mt-2 rounded-xl border p-3 text-sm leading-relaxed whitespace-pre-wrap"
          style={{ background: "var(--cm-surface-2)", borderColor: "var(--cm-line)", color: "var(--cm-text-2)" }}
        >
          {result.factsExcerpt}
          {result.factsIsTruncated && (
            <span className="mt-2 block text-xs" style={{ color: "var(--cm-faint)" }}>
              {t(locale, "cmSummaryTruncated")}
            </span>
          )}
        </div>
      </div>
    </>
  );
}

/* -------------------------------------------------------------------- page */

/** «أسئلة لاستكمال الوقائع» — the engine's clarifying questions as a form.
 *
 * Posts to the same Server Action as the facts form (submitAnalysis), so the
 * facts and the answers never appear in a URL (Safi's decision, 27 Oct). Each
 * question travels as a hidden `cq` beside its answer `ca`; inputFromFormData
 * appends the answered pairs to the facts (appendClarificationAnswers) and the
 * page analyses again. Questions
 * already answered in these facts are not asked twice. The wording comes
 * only from the approved bank in lib/case-mapper/clarification.ts. */
function ClarificationPanel({
  locale,
  clarification,
  facts,
  hidden,
}: {
  locale: Locale;
  clarification: Clarification;
  facts: string;
  hidden: Record<string, string>;
}) {
  const answered = answeredQuestions(facts);
  const groups = clarification.groups
    .map((g) => ({ ...g, questions: g.questions.filter((q) => !answered.has(q)) }))
    .filter((g) => g.questions.length > 0);
  if (!groups.length) return null;

  const ar = locale === "ar";
  const panelTitle = ar ? "أسئلة لاستكمال الوقائع" : "Questions to complete the facts";
  let n = 0;
  return (
    <section
      aria-labelledby="clarify-title"
      className="mt-6 rounded-2xl border p-5 sm:p-6"
      style={{
        background: "var(--cm-surface)",
        borderColor: "rgba(217,184,92,0.50)",
        borderInlineStartColor: "var(--cm-gold)",
        borderInlineStartWidth: "3px",
      }}
    >
      <CardTag>{ar ? "أسئلة استيضاحية" : "Clarifying questions"}</CardTag>
      <h2 id="clarify-title" className="mb-2 text-base font-semibold sm:text-lg">
        {panelTitle}
      </h2>
      <Muted className="mb-5">
        {ar
          ? "أبو رنات لا يفترض ما لم يُذكر. أجب عمّا تعرفه فقط واترك الباقي فارغاً؛ تُضاف إجاباتك إلى الوقائع ويُعاد التحليل."
          : "Abu Rannat does not assume what was not stated. Answer only what you know and leave the rest blank; your answers are added to the facts and the analysis runs again."}
      </Muted>

      <form action={submitAnalysis} className="space-y-5">
        <input type="hidden" name="facts" value={facts} />
        {Object.entries(hidden)
          .filter(([, v]) => v)
          .map(([k, v]) => (
            <input key={k} type="hidden" name={k} value={v} />
          ))}

        {/* Plain elements, not <fieldset>/<legend>: Safari draws the legend
            inside a fieldset with its own box and position, which showed as
            an empty field above the first question. */}
        {groups.map((g) => (
          <div key={g.key} role="group" aria-labelledby={`grp-${g.key}`} className="space-y-3">
            {g.titleAr !== panelTitle && (
              <p id={`grp-${g.key}`} className="mb-1 text-sm font-semibold" style={{ color: "var(--cm-text-2)" }}>
                {g.titleAr}
              </p>
            )}
            {g.questions.map((q) => {
              const id = `ca-${n++}`;
              return (
                <div key={q}>
                  <label htmlFor={id} className="mb-1 block text-sm" style={{ color: "var(--cm-text)" }}>
                    {q}
                  </label>
                  <input type="hidden" name="cq" value={q} />
                  <textarea
                    id={id}
                    name="ca"
                    rows={2}
                    maxLength={MAX_ANSWER_CHARS}
                    className="w-full rounded-lg border p-2.5 text-sm leading-relaxed outline-none focus:border-[var(--mk-gold)]"
                    style={{
                      background: "var(--cm-surface-2)",
                      borderColor: "var(--cm-line-2)",
                      color: "var(--cm-text)",
                    }}
                  />
                </div>
              );
            })}
          </div>
        ))}

        <button
          type="submit"
          className="rounded-xl px-6 py-2.5 text-sm font-bold"
          style={{ background: "var(--mk-gold-gradient)", color: "var(--mk-ink)" }}
        >
          {ar ? "أعد التحليل بالإجابات" : "Analyse again with answers"}
        </button>
      </form>
    </section>
  );
}

export async function AdvisorPage({
  locale,
  input = null,
  shareError = false,
  sharedResult,
}: {
  locale: Locale;
  /** The visitor's input: from the short-lived cookie the form action set, or
   * from a legacy ?facts= link. Null when nothing has been submitted. */
  input?: AdvisorInput | null;
  shareError?: boolean;
  /** Set only on /abu-rannat/s/<token>: a saved result, shown as-is with no
   * new analysis and no model call. */
  sharedResult?: CaseMapResult;
}) {
  const isShared = Boolean(sharedResult);
  const facts = input?.facts ?? "";
  const caseType = input?.caseType ?? "";
  const court = input?.court ?? "";
  const jurisdiction = input?.jurisdiction ?? "";
  const incidentDate = input?.incidentDate ?? "";
  const keywords = input?.keywords ?? "";
  const submitted = input !== null && !isShared;

  let result: CaseMapResult | null = sharedResult ?? null;
  let errored = false;

  if (!isShared && submitted && facts.trim()) {
    try {
      const supabase = await createClient();
      result = await analyzeCase(supabase, {
        facts,
        caseType: caseType || undefined,
        court: court || undefined,
        jurisdiction: jurisdiction || undefined,
        incidentDate: incidentDate || undefined,
        keywords: keywords || undefined,
      });
    } catch {
      errored = true;
    }
  }

  // After the analysis is finished: which of the articles it shows carry the
  // «force not fully verified» notice. The result itself is not touched.
  const shownArticles = result
    ? [...result.laws, ...(result.discuss ?? []).flatMap((d) => d.articles)].filter((a) => a.type === "article")
    : [];
  const forceNotice: ReadonlySet<string> = shownArticles.length
    ? await forceNoticeIds(await createClient(), shownArticles)
    : new Set<string>();

  const hasResult = Boolean(result);
  // Analytics (safi, 12 Dec 2026): a fresh analysis counts as a conversion when
  // it found something. Only the outcome is sent, never the facts; the hash
  // below only stops a reload from counting twice and stays in the browser.
  const trackKey =
    !isShared && result && !errored
      ? createHash("sha256").update(JSON.stringify(input ?? {})).digest("hex").slice(0, 16)
      : null;
  // Vague or cut-off facts: the questions take the place of the
  // «no confident match» notice. Otherwise they sit under the results.
  const isNoMatchClarify =
    result?.clarification?.reason === "ambiguous" ||
    result?.clarification?.reason === "truncated" ||
    result?.clarification?.reason === "missing_facts";

  return (
    <div
      className="min-h-full"
      style={
        {
          background: "var(--cm-bg)",
          color: "var(--cm-text)",
          // Palette comes from the design tokens in app/globals.css.
        } as React.CSSProperties
      }
    >
      <div className="mx-auto max-w-6xl px-4 py-10 sm:py-14">
        {/* ------------------------------------------------------------ hero
            A <div>, not a <header>: a <header> that is not inside a sectioning
            element maps to the `banner` landmark, and the site already has one
            in the layout. Two banners is a screen-reader defect. */}
        {/* The seal sits beside the name, not above the answer box — a mark
            that identifies the tool, not a face that appears to author its
            output. See components/case-mapper/AbuRannatSeal.tsx. */}
        <div className="mb-8 flex flex-col-reverse items-start gap-6 sm:mb-10 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p
              className="mb-4 inline-flex items-center rounded-full px-4 py-1.5 text-[11px] font-bold tracking-[0.16em] sm:text-xs"
              style={{ background: "#F4EDDA", color: "#5A4A22" }}
              dir="ltr"
            >
              {t(locale, "cmEyebrow")}
            </p>
            <h1 className="mb-1 text-3xl font-bold sm:text-4xl" style={{ color: "#F4DC94" }}>
              {t(locale, "cmPageTitle")}
            </h1>
            <p className="mb-3 text-lg font-semibold sm:text-xl">{t(locale, "cmPageSubtitle")}</p>
            <p className="max-w-2xl text-sm leading-relaxed sm:text-base" style={{ color: "var(--cm-muted)" }}>
              {t(locale, "cmHeroSub")}
            </p>
            {/* Entry point to مرجع المعادلة (2026-11-23), where the mock exam
                Abu Rannat marks will live. */}
            {locale === "ar" && (
              <Link href="/equivalency" className="mt-3 inline-block text-sm underline" style={{ color: "var(--cm-gold)" }}>
                تستعد لامتحان المعادلة؟ الامتحانات السابقة وحلولها في مرجع المعادلة ←
              </Link>
            )}
            {/* Entry point to «أبو رنات يراجع مذكرتك» (phase 1, 2026-12-05). */}
            {locale === "ar" && (
              <Link
                href="/abu-rannat/brief"
                className="mt-3 me-4 inline-block rounded-xl border px-4 py-2 text-sm font-bold"
                style={{ borderColor: "var(--cm-gold)", color: "var(--cm-gold)" }}
              >
                راجع مذكرتي: تحقّق من موادها وسوابقها واقتباساتها ←
              </Link>
            )}
          </div>

          <AbuRannatSeal size={104} className="shrink-0" />
        </div>

        {/* --------------------------------------------- facts + how it works
            STACKED, per Abu_Rannat_Makuria_Design.pdf (2026-09-29, evening),
            which is the latest of three designs Safi has sent for this page and
            the one this follows. The earlier Smart_Advisor.pdf set the two
            cards side by side and he chose that at the time («دا المفروض»);
            this one returns to a full-width facts box with the explanation
            beneath it. Both readings were his; the newest wins. */}
        <div className="space-y-5">
          <Card>
            <CardTitle>{t(locale, "cmFactsCardTitle")}</CardTitle>
            <Muted className="mb-4">{t(locale, "cmFactsCardSub")}</Muted>

            {isShared && (
              <p
                className="mb-4 rounded-xl border px-4 py-3 text-xs leading-relaxed"
                style={{ borderColor: "rgba(217,184,92,0.40)", background: "rgba(217,184,92,0.08)", color: "var(--cm-text-2)" }}
              >
                {locale === "ar"
                  ? "هذا تحليل شاركه أحد مستخدمي أبو رنات. اكتب وقائعك أدناه لتحليل جديد."
                  : "This analysis was shared by an Abu Rannat user. Enter your own facts below for a new analysis."}
              </p>
            )}
            <form action={submitAnalysis}>

              <label htmlFor="facts" className="sr-only">
                {t(locale, "cmFactsLabel")}
              </label>
              <textarea
                id="facts"
                name="facts"
                rows={9}
                maxLength={MAX_FACTS_CHARS}
                defaultValue={facts}
                placeholder={t(locale, "cmFactsPlaceholder2")}
                className="w-full rounded-xl border p-3 text-sm leading-relaxed outline-none focus:border-[var(--mk-gold)]"
                style={{
                  background: "var(--cm-surface-2)",
                  borderColor: "var(--cm-line-2)",
                  color: "var(--cm-text)",
                }}
              />

              {/* Privacy first, above the button, as in the design sheet. */}
              <p className="mt-3 text-xs leading-relaxed" style={{ color: "var(--cm-muted)" }}>
                {t(locale, "cmPrivacyNote")}
              </p>

              {/* The engine's other inputs. The design shows only the facts
                  box, so these are collapsed rather than dropped: the case
                  type is a ranking lens that measurably improves ordering,
                  and nothing here is reachable any other way from the UI.
                  Delete this <details> block to match the sheet exactly. */}
              <details className="mt-4">
                <summary
                  className="cursor-pointer text-xs font-medium"
                  style={{ color: "var(--mk-gold-soft)" }}
                >
                  {locale === "ar" ? "خيارات إضافية (اختيارية)" : "More options (optional)"}
                </summary>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {(
                    [
                      { name: "case_type", value: caseType, key: "cmCaseType", type: "text" },
                      { name: "court", value: court, key: "cmCourt", type: "text" },
                      { name: "jurisdiction", value: jurisdiction, key: "cmJurisdiction", type: "text" },
                      { name: "incident_date", value: incidentDate, key: "cmIncidentDate", type: "text" },
                      { name: "keywords", value: keywords, key: "cmKeywords", type: "text" },
                    ] as const
                  ).map((f) => (
                    <label key={f.name} className="block text-xs">
                      <span className="mb-1 block" style={{ color: "var(--cm-muted)" }}>
                        {t(locale, f.key)}
                      </span>
                      {f.name === "incident_date" ? (
                        <IncidentDateInput
                          defaultValue={f.value}
                          locale={locale}
                          className="w-full rounded-lg border px-2.5 py-2 text-sm outline-none focus:border-[var(--mk-gold)]"
                          style={{
                          background: "var(--cm-surface-2)",
                          borderColor: "var(--cm-line)",
                          color: "var(--cm-text)",
                        }}
                        />
                      ) : (
                        <input
                          type={f.type}
                          name={f.name}
                          defaultValue={f.value}
                          className="w-full rounded-lg border px-2.5 py-2 text-sm outline-none focus:border-[var(--mk-gold)]"
                          style={{
                          background: "var(--cm-surface-2)",
                          borderColor: "var(--cm-line)",
                          color: "var(--cm-text)",
                        }}
                        />
                      )}
                    </label>
                  ))}
                </div>
              </details>

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <AdvisorSubmitButton
                  label={t(locale, "cmAnalyzeBtn2")}
                  pendingLabel={locale === "ar" ? "أبو رنات يحلل الوقائع…" : "Analysing…"}
                />
                <span className="text-xs font-medium" style={{ color: "var(--cm-gold)" }}>
                  {t(locale, "cmGuidanceNote")}
                </span>
              </div>
            </form>
          </Card>

          <Card>
            <CardTitle>{t(locale, "cmHowTitle")}</CardTitle>
            <ol className="mt-4 space-y-4">
              <Step n={1} locale={locale} title={t(locale, "cmStep1Title")} body={t(locale, "cmStep1Body")} />
              <Step n={2} locale={locale} title={t(locale, "cmStep2Title")} body={t(locale, "cmStep2Body")} />
              <Step n={3} locale={locale} title={t(locale, "cmStep3Title")} body={t(locale, "cmStep3Body")} />
            </ol>
            <p
              className="mt-6 rounded-xl border px-4 py-3 text-xs leading-relaxed"
              style={{ background: "#1A2C46", borderColor: "var(--cm-line)", color: "var(--cm-text-2)" }}
            >
              {t(locale, "cmHowFooter")}
            </p>
          </Card>
        </div>

        {/* --------------------------------------------------------- notices */}
        {submitted && !facts.trim() && (
          <p
            className="mt-6 rounded-xl border px-4 py-3 text-sm"
            style={{ borderColor: "#7F2A22", background: "rgba(127,42,34,0.18)", color: "#F3C9C2" }}
          >
            {t(locale, "cmEmptyFacts")}
          </p>
        )}

        {errored && (
          <p
            className="mt-6 rounded-xl border px-4 py-3 text-sm"
            style={{ borderColor: "#7F2A22", background: "rgba(127,42,34,0.18)", color: "#F3C9C2" }}
          >
            {t(locale, "cmErrorState")}
          </p>
        )}

        {result?.clarification && isNoMatchClarify && (
          <ClarificationPanel
            locale={locale}
            clarification={result.clarification}
            facts={facts}
            hidden={{
              case_type: caseType,
              court,
              jurisdiction,
              incident_date: incidentDate,
              keywords,
            }}
          />
        )}

        {result?.noConfidentMatch && !isNoMatchClarify && !(result?.discuss?.length) && (
          <p
            className="mt-6 rounded-xl border px-4 py-3 text-sm leading-relaxed"
            style={{
              borderColor: "rgba(217,184,92,0.50)",
              background: "rgba(217,184,92,0.09)",
              color: "var(--cm-text-2)",
            }}
          >
            {t(locale, "cmNoConfidentMatch")}
          </p>
        )}

        {result && !result.hasAnyResults && !result.noConfidentMatch && (
          <p
            className="mt-6 rounded-xl border px-4 py-3 text-sm leading-relaxed"
            style={{ borderColor: "var(--cm-line)", background: "var(--cm-surface)", color: "var(--cm-text-2)" }}
          >
            {t(locale, "cmNoResultsAtAll")}
          </p>
        )}

        {trackKey && result && (
          <TrackOnMount
            name={result.hasAnyResults ? "abu_rannat_answer" : "abu_rannat_no_match"}
            params={{ mode: "advisor" }}
            onceKey={trackKey}
          />
        )}
        {/* --------------------------------------------------------- results */}
        <div className="mt-10 sm:mt-14">
          <h2 className="mb-1 text-xl font-bold sm:text-2xl">{t(locale, "cmResultsTitle")}</h2>
          {hasResult && (
            <p
              className="mt-3 mb-1 rounded-xl border px-4 py-3 text-xs leading-relaxed"
              style={{
                borderColor: "rgba(217,184,92,0.40)",
                background: "rgba(217,184,92,0.08)",
                color: "var(--cm-text-2)",
              }}
            >
              {t(locale, "cmHonourNote")}
            </p>
          )}
          {!hasResult && <Muted className="mb-6">{t(locale, "cmResultsSub")}</Muted>}

          {/* Temporal conflict of laws: shown first, above the result cards, so the
              reasoning steps are read before the provisions (safi, 2026-12-14). */}
          {result?.discuss?.filter((item) => item.concept === TEMPORAL_CONCEPT).map((item) => (
            <DiscussCard forceNotice={forceNotice} key={item.concept} locale={locale} item={item} className="mt-2 mb-5" />
          ))}

          {/* `items-start`: without it the grid stretches every card to the
              height of the tallest, and a case column holding one precedent
              beside a laws column holding six renders as a wall of empty
              navy. Cards size to their own content. */}
          <div
            className={`mt-5 grid items-start gap-5 ${
              hasResult ? "lg:grid-cols-2" : "md:grid-cols-3"
            }`}
          >
            {/* 1 — provisions (and the legal principles that came with them) */}
            <Card>
              <CardTag>{t(locale, "cmTagLaws")}</CardTag>
              <CardTitle>{t(locale, "cmCardLawsTitle")}</CardTitle>
              {!result ? (
                <Muted>{t(locale, "cmCardLawsBody")}</Muted>
              ) : result.laws.length === 0 ? (
                <Muted>{t(locale, "cmNoLaws")}</Muted>
              ) : (
                <LawList locale={locale} laws={result.laws} forceNotice={forceNotice} />
              )}

              {result && result.principles.length > 0 && (
                <div className="mt-6 border-t pt-4" style={{ borderColor: "var(--cm-line)" }}>
                  <p className="mb-3 text-sm font-semibold">{t(locale, "cmSectionPrinciples")}</p>
                  <ul className="space-y-3">
                    {result.principles.map((p) => (
                      <PrincipleRow key={p.id} locale={locale} p={p} />
                    ))}
                  </ul>
                  <MethodNote />
                </div>
              )}
            </Card>

            {/* 2 — precedents */}
            <Card>
              <CardTag>{t(locale, "cmTagCases")}</CardTag>
              <CardTitle>
                {result?.principleRulings?.length && !result.cases.length ? PRINCIPLE_RULINGS_TITLE_AR : t(locale, "cmCardCasesTitle")}
              </CardTitle>
              {!result ? (
                <Muted>{t(locale, "cmCardCasesBody")}</Muted>
              ) : result.cases.length === 0 ? (
                !result.principleRulings?.length && <Muted>{noCasesText(locale, result)}</Muted>
              ) : (
                <ul className="mt-4 space-y-3">
                  {result.cases.map((c) => (
                    <CaseRow
                      key={c.id}
                      locale={locale}
                      c={c}
                      criminal={result.laws.some((a) => a.lawSlug === CRIMINAL_ACT_SLUG)}
                    />
                  ))}
                </ul>
              )}
              {result?.principleRulings && result.principleRulings.length > 0 && (
                <div className="mt-4">
                  {result.cases.length > 0 && <CardTitle>{PRINCIPLE_RULINGS_TITLE_AR}</CardTitle>}
                  <p className="mb-3 text-sm leading-relaxed" style={{ color: "var(--cm-text-2)" }}>{PRINCIPLE_RULINGS_INTRO_AR}</p>
                  <ul className="space-y-3">
                    {result.principleRulings.map((c) => (
                      <PrincipleRulingRow key={c.id} locale={locale} c={c} />
                    ))}
                  </ul>
                </div>
              )}
            </Card>

            {/* 3 — why these results */}
            <Card className={hasResult ? "lg:col-span-2" : undefined}>
              <CardTag>{t(locale, "cmTagMethod")}</CardTag>
              <CardTitle>{t(locale, "cmCardMethodTitle")}</CardTitle>
              {!result ? (
                <Muted>{t(locale, "cmCardMethodBody")}</Muted>
              ) : (
                <MethodCard locale={locale} result={result} />
              )}
            </Card>
          </div>

          {/* 4 — open point for the lawyer (discuss), never mixed into ranked laws */}
          {result?.discuss?.filter((item) => item.concept !== TEMPORAL_CONCEPT).map((item) => (
            <DiscussCard forceNotice={forceNotice} key={item.concept} locale={locale} item={item} />
          ))}
        </div>

        {/* Abu Rannat stamp: printed on the analysis card, before the clarification questions. */}
        {result && !errored && result.hasAnyResults && <AbuRannatStamp locale={locale} />}

        {/* Fixed caution under every answer, worded by safi (2026-12-06), with
            a way to report a wrong result to the editors. */}
        {result && !errored && (
          <div
            className="mt-6 rounded-xl border px-4 py-3 text-sm leading-relaxed"
            style={{ borderColor: "rgba(217,184,92,0.55)", background: "rgba(217,184,92,0.10)", color: "var(--cm-text)" }}
          >
            <p>
              قد يخطئ أبو رنات. تحقّق من النصوص والمراجع القانونية قبل الاستناد إليها. المعلومات
              المقدمة لا تغني عن الاستشارة القانونية المتخصصة.
            </p>
            <ReportError targetType="abu_rannat" pagePath="/abu-rannat" targetLabel="نتيجة من أبو رنات" />
          </div>
        )}

        {result?.clarification && !isNoMatchClarify && (
          <ClarificationPanel
            locale={locale}
            clarification={result.clarification}
            facts={facts}
            hidden={{
              case_type: caseType,
              court,
              jurisdiction,
              incident_date: incidentDate,
              keywords,
            }}
          />
        )}

        {/* ----------------------------------------------------------- share
            Opt-in. Nothing is saved unless the visitor presses this. */}
        {shareError && (
          <p
            className="mt-6 rounded-xl border px-4 py-3 text-sm"
            style={{ borderColor: "#7F2A22", background: "rgba(127,42,34,0.18)", color: "#F3C9C2" }}
          >
            {locale === "ar" ? "تعذّر إنشاء رابط المشاركة. حاول مرة أخرى." : "Could not create the share link. Please try again."}
          </p>
        )}
        {result && !errored && !isShared && submitted && (
          <div
            className="mt-6 flex flex-wrap items-center gap-3 rounded-2xl border p-4"
            style={{ borderColor: "var(--cm-line)", background: "var(--cm-surface)" }}
          >
            <form action={createShareLink}>
              <AdvisorSubmitButton
                variant="secondary"
                label={locale === "ar" ? "مشاركة التحليل" : "Share this analysis"}
                pendingLabel={locale === "ar" ? "جارٍ إنشاء الرابط…" : "Creating link…"}
              />
            </form>
            <Link
              href="/abu-rannat/report"
              target="_blank"
              rel="noopener"
              className="rounded-xl border px-5 py-2.5 text-sm font-bold"
              style={{ borderColor: "var(--cm-gold)", color: "var(--cm-gold)" }}
            >
              {locale === "ar" ? "تقرير PDF" : "PDF report"}
            </Link>
            <form action={clearAnalysis}>
              <AdvisorSubmitButton
                variant="secondary"
                label={locale === "ar" ? "تحليل جديد" : "New analysis"}
                pendingLabel={locale === "ar" ? "…" : "…"}
              />
            </form>
            <Muted className="w-full">
              {locale === "ar"
                ? "المشاركة اختيارية: يُنشأ رابط قصير يعرض هذه النتيجة ومقتطفًا من الوقائع لمن يفتحه. لا يُحفظ شيء ما لم تضغط الزر."
                : "Sharing is optional: it creates a short link showing this result and an excerpt of the facts. Nothing is saved unless you press the button."}
            </Muted>
          </div>
        )}

        <p
          className="mt-10 rounded-xl border px-4 py-3 text-xs leading-relaxed"
          style={{ borderColor: "var(--cm-line)", color: "var(--cm-text-2)" }}
        >
          {t(locale, "cmHonourNote")}
        </p>
        <p className="mt-4 text-xs leading-relaxed" style={{ color: "var(--cm-faint)" }}>
          {t(locale, "cmDisclaimer")}
        </p>
      </div>
    </div>
  );
}
