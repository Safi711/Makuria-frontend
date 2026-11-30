// Exact rationals on BigInt (spec §2). No floating point anywhere.
// A value is { n, d } with d > 0 and gcd(|n|, d) = 1. Values are frozen.

function gcd(a, b) {
  if (a < 0n) a = -a;
  if (b < 0n) b = -b;
  while (b) [a, b] = [b, a % b];
  return a;
}

export function rat(n, d = 1n) {
  n = BigInt(n);
  d = BigInt(d);
  if (d === 0n) throw new Error("rational: zero denominator");
  if (d < 0n) {
    n = -n;
    d = -d;
  }
  const g = gcd(n, d) || 1n;
  return Object.freeze({ n: n / g, d: d / g });
}

export const ZERO = rat(0n);
export const ONE = rat(1n);

export const add = (a, b) => rat(a.n * b.d + b.n * a.d, a.d * b.d);
export const sub = (a, b) => rat(a.n * b.d - b.n * a.d, a.d * b.d);
export const mul = (a, b) => rat(a.n * b.n, a.d * b.d);
export const div = (a, b) => {
  if (b.n === 0n) throw new Error("rational: division by zero");
  return rat(a.n * b.d, a.d * b.n);
};
export const cmp = (a, b) => {
  const l = a.n * b.d;
  const r = b.n * a.d;
  return l < r ? -1 : l > r ? 1 : 0;
};
export const eq = (a, b) => a.n === b.n && a.d === b.d;
export const isZero = (a) => a.n === 0n;
export const sum = (xs) => xs.reduce(add, ZERO);

// Floor toward −∞, as BigInt.
export function floor(a) {
  const q = a.n / a.d;
  return a.n < 0n && q * a.d !== a.n ? q - 1n : q;
}

// Fractional part a − floor(a), as a rational in [0, 1).
export const frac = (a) => sub(a, rat(floor(a)));

export const toString = (a) => (a.d === 1n ? `${a.n}` : `${a.n}/${a.d}`);

// Exact parse of a non-negative decimal written as a string or number, e.g. "12.5" → 25/2.
// Numbers are accepted only when their decimal form is plain (no exponent).
export function parseDecimal(x) {
  const s = String(x);
  const m = /^(\d+)(?:\.(\d+))?$/.exec(s);
  if (!m) return null;
  const frac = m[2] || "";
  return rat(BigInt(m[1] + frac), 10n ** BigInt(frac.length));
}
