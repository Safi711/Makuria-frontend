// Types for engine.mjs (consumed by the /mirath page).
export type HeirType =
  | "husband" | "wife" | "son" | "daughter" | "father" | "mother" | "grandmother"
  | "full_brother" | "full_sister" | "uterine_brother" | "uterine_sister";

export type Basis = "fard" | "asaba" | "radd" | "awl" | "blocked" | "mushtaraka" | "disqualified";

export type HeirInput = {
  id?: string;
  type: HeirType;
  side?: "maternal" | "paternal";
  legallyCapable?: boolean;
  disqualified?: boolean;
};

export type GiftInput = {
  mode: "none" | "disagreement" | "pre_division" | "post_division";
  amount?: bigint | number;
  percent?: string;
  contributions?: Record<string, bigint | number>;
};

export type CalcInput = {
  estate: bigint | number;
  funeral?: bigint | number;
  debts?: bigint | number;
  will?: bigint | number;
  willToHeir?: boolean;
  heirs: HeirInput[];
  gift?: GiftInput;
};

export type HeirRow = {
  id: string;
  type: HeirType;
  side?: "maternal" | "paternal";
  legallyCapable?: false;
  disqualified?: true;
  label: string;
  share: string;
  entitlementExactQirsh: string;
  exactQirsh: string;
  paid: bigint;
  paidSDG: string;
  basis: Basis[];
  articles: string[];
  reason?: string;
  contribution?: bigint;
  received?: bigint;
  receivedSDG?: string;
  finalPayout: bigint;
  finalPayoutSDG: string;
};

export type DeductionRow = {
  key: "funeral" | "debts" | "will" | "gift";
  label: string;
  amount: bigint;
  requested?: bigint;
  statutory: boolean;
  policy?: "accounting";
  mode?: GiftInput["mode"];
  percent?: string;
  exactQirsh?: string;
  articles: string[];
};

export type CalcOk = {
  status: "OK";
  estate: bigint;
  deductions: DeductionRow[];
  entitlementBase: bigint;
  net: bigint;
  gift: { mode: GiftInput["mode"]; label: string; total: bigint };
  heirs: HeirRow[];
  steps: string[];
  notes: string[];
  disclaimer: string;
};

export type CalcUnsupported = { status: "UNSUPPORTED"; code: string; reason: string };
export type CalcError = { status: "ERROR"; code: string; reason: string; detail?: string };
export type CalcResult = CalcOk | CalcUnsupported | CalcError;

export const STATUS: Readonly<{ OK: "OK"; UNSUPPORTED: "UNSUPPORTED"; ERROR: "ERROR" }>;
export const DISCLAIMER: string;
export const ROUNDING_NOTE: string;
export const WILL_CAP_NOTE: string;
export const GIFT_LABEL: string;
export const SPOUSE_NOTE: string;
export const ESTATE_EXHAUSTED_NOTE: string;
export const GIFT_BELOW_QIRSH_NOTE: string;
export function formatSDG(q: bigint): string;
export function calculate(input: CalcInput): CalcResult;
