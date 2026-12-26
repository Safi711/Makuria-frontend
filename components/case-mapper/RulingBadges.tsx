import { Locale, t } from "@/lib/i18n";
import type { RulingBadges as Badges } from "@/lib/case-mapper/authority-level.mjs";

const OK = { bg: "var(--mk-verified-bg)", fg: "var(--mk-verified-fg)" };
const CAUTION = { bg: "var(--mk-unverified-bg)", fg: "var(--mk-unverified-fg)" };
const NEUTRAL = { bg: "#f2f2f0", fg: "#5a5a55" };
// A ruling departed from must never look like standing authority.
const STOP = { bg: "#fdeaea", fg: "#a3231c" };

const TEXT = {
  verified: { ...OK, key: "cmTextVerified" },
  unverified: { ...CAUTION, key: "cmTextUnverified" },
};
const AUTHORITY = {
  good_law: { ...NEUTRAL, key: "cmForceGoodLaw" },
  limited: { ...CAUTION, key: "cmForceLimited" },
  under_review: { ...CAUTION, key: "cmForceUnderReview" },
  overruled: { ...STOP, key: "cmForceOverruled" },
  not_recorded: { ...NEUTRAL, key: "cmForceNotRecorded" },
};

/** Two labels: is the ruling's text verified, and does the ruling still stand. */
export function RulingBadges({ badges, locale }: { badges: Badges; locale: Locale }) {
  return (
    <div className="mb-1 flex flex-wrap gap-2">
      {[TEXT[badges.text], AUTHORITY[badges.authority]].map((s) => (
        <span
          key={s.key}
          className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium"
          style={{ background: s.bg, color: s.fg }}
        >
          {t(locale, s.key)}
        </span>
      ))}
    </div>
  );
}
