// Golden and rule cases from spec §8 (rev. 2) plus the 2026-11-29 rulings. Money in qirsh.
const E = 300000; // 3000.00 SDG

const H = (id, type, extra = {}) => ({ id, type, ...extra });

export const CASES = {
  1: { estate: E, heirs: [H("husband", "husband"), H("mother", "mother"), H("father", "father")] },
  2: { estate: E, heirs: [H("wife", "wife"), H("son", "son"), H("daughter", "daughter")] },
  3: { estate: E, heirs: [H("husband", "husband"), H("daughter", "daughter")] },
  4: { estate: E, heirs: [H("wife", "wife"), H("full_brother", "full_brother"), H("full_sister", "full_sister")] },
  5: {
    estate: E,
    heirs: [
      H("husband", "husband"), H("mother", "mother"),
      H("uterine_1", "uterine_brother"), H("uterine_2", "uterine_sister"),
      H("full_brother", "full_brother"),
    ],
  },
  6: { estate: E, heirs: [H("son", "son"), H("mother", "mother"), H("full_brother", "full_brother")] },
  7: { estate: E, heirs: [H("grandmother", "grandmother", { side: "maternal" }), H("mother", "mother")] },
  8: { estate: E, funeral: 15000, debts: 45000, will: 100000, heirs: [H("wife", "wife"), H("son", "son")] },
  9: {
    estate: 100000,
    heirs: [H("wife", "wife"), H("daughter_1", "daughter"), H("daughter_2", "daughter"), H("daughter_3", "daughter")],
  },
  10: { estate: E, heirs: [H("husband", "husband"), H("sister_1", "full_sister"), H("sister_2", "full_sister")] },
};

export const EXPECTED = {
  1: { husband: 150000, mother: 50000, father: 100000 },
  2: { wife: 37500, son: 175000, daughter: 87500 },
  3: { husband: 75000, daughter: 225000 },
  4: { wife: 75000, full_brother: 150000, full_sister: 75000 },
  5: { husband: 150000, mother: 50000, uterine_1: 33333, uterine_2: 33333, full_brother: 33334 },
  6: { son: 250000, mother: 50000, full_brother: 0 },
  7: { grandmother: 0, mother: 300000 },
  8: { wife: 20000, son: 140000 },
  9: { wife: 12500, daughter_1: 29166, daughter_2: 29167, daughter_3: 29167 },
  10: { husband: 128571, sister_1: 85714, sister_2: 85715 },
};

export const GIFT = {
  G1: { ...CASES[1], gift: { mode: "disagreement" } },
  G2: { ...CASES[2], gift: { mode: "pre_division", amount: 30000 } },
  G3: { ...CASES[2], gift: { mode: "post_division", contributions: { son: 10000, daughter: 5000 } } },
  G4: { ...CASES[2], gift: { mode: "post_division", contributions: { daughter: 87501 } } },
};

export const ROUNDING = {
  R2: {
    estate: E,
    heirs: [
      H("husband", "husband"), H("mother", "mother"), H("full_brother", "full_brother"),
      H("uterine_1", "uterine_brother"), H("uterine_2", "uterine_sister"),
    ],
  },
};

export const UNSUPPORTED = {
  grandfather: { estate: E, heirs: [H("grandfather", "grandfather"), H("son", "son")] },
  two_wives: { estate: E, heirs: [H("wife_1", "wife"), H("wife_2", "wife"), H("son", "son")] },
  daughter_full_sister: { estate: E, heirs: [H("daughter", "daughter"), H("full_sister", "full_sister")] },
};

// Ruling A: the old "will 1500 → UNSUPPORTED" test becomes "capped at 800.00, note shown".
// 800.00 is 1/3 of (3000 − 150 − 450), so case 8's funeral and debts are used (see report).
export const WILL = {
  will_1500: { estate: E, funeral: 15000, debts: 45000, will: 150000, heirs: [H("wife", "wife"), H("son", "son")] },
  will_1500_no_deductions: { estate: E, will: 150000, heirs: [H("wife", "wife"), H("son", "son")] },
  will_third_not_whole_qirsh: { estate: 100000, will: 50000, heirs: [H("son", "son")] },
};

// Ruling 5: grandmother side (م373).
export const GRANDMOTHER = {
  maternal_with_father: {
    estate: E,
    heirs: [H("father", "father"), H("grandmother", "grandmother", { side: "maternal" }), H("son", "son")],
  },
  paternal_with_father: {
    estate: E,
    heirs: [H("father", "father"), H("grandmother", "grandmother", { side: "paternal" }), H("son", "son")],
  },
  missing_side: { estate: E, heirs: [H("grandmother", "grandmother"), H("son", "son")] },
};
