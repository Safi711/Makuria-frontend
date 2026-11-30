// Prints the engine's full result for every spec case (§9.3).
// Run: node lib/mirath/__tests__/print-cases.mjs
import { calculate } from "../engine.mjs";
import { CASES, GIFT, ROUNDING, UNSUPPORTED, WILL, GRANDMOTHER } from "./cases.mjs";

const all = {
  ...Object.fromEntries(Object.entries(CASES).map(([k, v]) => [`case ${k}`, v])),
  ...GIFT,
  "R1 (= case 10)": CASES[10],
  ...ROUNDING,
  ...Object.fromEntries(Object.entries(UNSUPPORTED).map(([k, v]) => [`unsupported ${k}`, v])),
  ...WILL,
  ...Object.fromEntries(Object.entries(GRANDMOTHER).map(([k, v]) => [`grandmother ${k}`, v])),
};

const json = (x) => JSON.stringify(x, (_, v) => (typeof v === "bigint" ? v.toString() : v), 2);

const full = process.argv.includes("--json");

function compact(r) {
  if (r.status !== "OK") return `${r.status}: ${r.reason}`;
  const fmt = (q) => `${q / 100n}.${String(q % 100n).padStart(2, "0")}`;
  const lines = [];
  lines.push(
    `estate ${fmt(r.estate)} | ` +
      r.deductions.map((d) => `${d.key} ${fmt(d.amount)}${d.requested !== undefined && d.requested !== d.amount ? ` (requested ${fmt(d.requested)})` : ""}`).join(" | ") +
      ` | net ${fmt(r.net)}`,
  );
  for (const h of r.heirs) {
    let s = `  ${h.id.padEnd(13)} ${h.label.padEnd(10)} share ${h.share.padEnd(5)} exact ${h.exactQirsh.padEnd(10)} paid ${h.paidSDG.padStart(8)}  [${h.basis.join(",")}] ${h.articles.join(" ")}`;
    if (h.received !== undefined) s += `  contribution ${fmt(h.contribution)} received ${h.receivedSDG}`;
    lines.push(s);
  }
  lines.push(`  sum(payouts)+deductions = ${fmt(r.heirs.reduce((a, h) => a + (h.received ?? h.paid), 0n) + r.deductions.reduce((a, d) => a + d.amount, 0n))}`);
  for (const n of r.notes) lines.push(`  note: ${n}`);
  return lines.join("\n");
}

for (const [name, input] of Object.entries(all)) {
  console.log(`===== ${name} =====`);
  const r = calculate(input);
  console.log(full ? json(r) : compact(r));
}
