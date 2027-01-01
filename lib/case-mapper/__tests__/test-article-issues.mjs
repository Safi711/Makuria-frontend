// Offline: no network, no database, no model.  npm run test:article-issues
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import * as C from "../article-issues-core.mjs";
let bad = 0, n = 0;
const ok = (name, c) => { n++; if (!c) bad++; console.log(`${c ? "✓" : "✗"} ${name}`); };
const eq = (name, a, b) => ok(`${name}${JSON.stringify(a) === JSON.stringify(b) ? "" : ` got ${JSON.stringify(a)}`}`, JSON.stringify(a) === JSON.stringify(b));

ok("off by default", !C.articleIssuesEnabled({}));
ok("production ignores the switch", !C.articleIssuesEnabled({ ARTICLE_ISSUES: "1", VERCEL_ENV: "production" }));
ok("on in preview", C.articleIssuesEnabled({ ARTICLE_ISSUES: "1", VERCEL_ENV: "preview" }));

const q = (i) => `هل يجوز للمستعير تأجير العارية ${i}؟`;
eq("issues: marks removed, duplicates dropped", C.parseIssues(`١. ${q(1)}\n- ${q(1)}\n2) ${q(2)}\n\nنعم`), [q(1), q(2)]);
ok("issues: at most four", C.parseIssues([1, 2, 3, 4, 5, 6].map(q).join("\n")).length === C.MAX_ISSUES);
eq("issues: headings are not issues", C.parseIssues(`المسائل القانونية:\n# المسائل القانونية\n**${q(1)}**`), [q(1)]);
eq("issues: empty answer", C.parseIssues(""), []);

const L = (p, k) => Array.from({ length: k }, (_, i) => ({ id: `${p}${i}`, score: 0.9 - i / 10 }));
const m = C.mergeCandidates([L("a", 9), L("b", 9)], ["b0", "z"]);
eq("merge: issues take turns", m.slice(0, 4).map((c) => c.id), ["a0", "b0", "a1", "b1"]);
ok("merge: today's results are kept as candidates", m.some((c) => c.id === "z"));
ok("merge: bounded", C.mergeCandidates([L("a", 4), L("b", 4), L("c", 4), L("d", 4)], L("z", 7).map((x) => x.id)).length === C.MAX_CANDIDATES);
eq("merge: an article keeps its best issue", C.mergeCandidates([[{ id: "x", score: 0.2 }], [{ id: "x", score: 0.8 }]], []), [{ id: "x", issue: 1, score: 0.8 }]);

const v = C.parseVerdicts("١ | مباشرة | هل أذنت؟\n2 | لا صلة | -\n3 | مساندة | -\n9 | مباشرة | -", 4);
eq("grades: parsed, dash is no question, out of range ignored", [...v], [[0, { grade: "direct", question: "هل أذنت؟" }], [1, { grade: "none", question: null }], [2, { grade: "supporting", question: null }]]);
ok("grades: «no missing fact» is not a question", C.parseVerdicts("1 | مباشرة | لا توجد واقعة ناقصة", 1).get(0).question === null);
ok("grades: mostly missing = failed check", C.parseVerdicts("1 | مباشرة | -", 6) === null);
ok("grades: prose = failed check", C.parseVerdicts("المادة الأولى مباشرة", 2) === null);

const cs = ["s1", "s2", "s3", "c", "d", "x"].map((id, i) => ({ id, issue: 0, score: 1 - i / 10 }));
const g = (a) => new Map(a.map((grade, i) => [i, { grade, question: null }]));
const sel = C.selectArticles(cs, g(["supporting", "supporting", "supporting", "conditional", "direct", "none"]));
eq("select: direct leads even with a lower score", sel.map((s) => s.id), ["d", "c", "s1", "s2"]);
ok("select: a gap never promotes supporting", C.selectArticles(cs.slice(0, 2), g(["supporting", "supporting"])).every((s) => s.grade === "supporting"));
eq("select: all unrelated = nothing shown", C.selectArticles(cs.slice(0, 2), g(["none", "none"])), []);
eq("keep: today's articles stay, after the chosen ones", C.keepToday(sel, ["d", "x", "y"]).map((s) => [s.id, s.grade]).filter((s) => s[1] === "near"), [["x", "near"], ["y", "near"]]);
eq("keep: chosen order unchanged", C.keepToday(sel, ["x"]).slice(0, 4).map((s) => s.id), ["d", "c", "s1", "s2"]);
eq("select: ungraded is not shown", C.selectArticles(cs.slice(0, 2), g(["direct"])).map((s) => s.id), ["s1"]);

const factsText = "أعَرْت عربيتي لصاحبي، وأجّرها لزول تاني بـ ٥٠ ألف";
const gr = (grade, trigger) => C.groundDirect([{ number: 1, grade, trigger, question: "-" }], factsText)[0].grade;
ok("ground: direct with words from the facts stays direct", gr("مباشرة", "وأجرها لزول تاني") === "مباشرة" && gr("مباشرة", "50 ألف") === "مباشرة");
ok("ground: direct with an event not in the facts = conditional", gr("مباشرة", "تلفت العربية في حادث") === "مشروطة");
ok("ground: direct with no quote = conditional", ["-", "", undefined].every((t) => gr("مباشرة", t) === "مشروطة"));
ok("ground: never raises a grade", gr("مساندة", "وأجرها لزول تاني") === "مساندة" && gr("مشروطة", "وأجرها") === "مشروطة");

ok("page: no grade is sent, whatever it was", ["direct", "conditional", "supporting", "near"].every((g) => {
  const v = C.withoutGrade({ grade: g, question: "سؤال الدرجة؟", questions: ["هل أذنت؟"] });
  return Object.keys(v).join() === "other,questions" && v.other === (g === "near") && v.questions.join() === "هل أذنت؟";
}));
const bankList = [["هل أ؟", 0], ["هل ب؟", 0], ["هل أ؟", 1], ["هل ج؟", 2], ["هل د؟", 2], ["هل هـ؟", 2], ["هل و؟", 3], ["هل ز؟", 3]].map(([q, article]) => ({ q, article }));
const pq = (...numbers) => C.pickQuestions(JSON.stringify({ reading: "", numbers }), bankList);
const flat = (m) => [...m].map(([i, l]) => `${i}:${l.join("")}`).join(" ");
ok("questions: the bank's own text, under its article", flat(pq(2, 4)) === "0:هل ب؟ 2:هل ج؟");
ok("questions: the same question once in the list", flat(pq(1, 3, 1)) === "0:هل أ؟");
ok("questions: six in all", [...pq(1, 2, 4, 5, 6, 7, 8).values()].flat().length === 6);
ok("questions: unknown numbers and text from the model dropped, empty list allowed", pq(0, 9, -1, 1.5, "1", "هل سؤال جديد؟").size === 0 && pq().size === 0);
ok("questions: another article's basis is named", flat(C.pickQuestions('{"numbers":[1]}', [{ q: "هل أ؟", article: 0, basis: { articles: ["x:88"], text: "المادة 88" } }])) === "0:هل أ؟ (السند: المادة 88)");
const split = [0, 1, 2].map((i) => ({ q: "هل أ، ومتى، وأين؟", article: 0, part: { i, all: ["هل أ؟", "متى أ؟", "أين أ؟"] } })).concat([{ q: "هل ب؟", article: 1 }]);
const parts = (...numbers) => flat(C.pickQuestions(JSON.stringify({ numbers }), split));
ok("parts: all missing = the whole question once", parts(1, 2, 3) === "0:هل أ، ومتى، وأين؟");
ok("parts: only the missing ones, in order", parts(3, 4, 2) === "0:متى أ؟ أين أ؟ 1:هل ب؟");
ok("parts: none missing = not asked", parts(4) === "1:هل ب؟");
ok("questions: unusable answer = none", C.pickQuestions("لا أعرف", bankList) === null && C.pickQuestions("{}", bankList) === null);
const bank = JSON.parse(readFileSync(new URL("../article-question-bank.json", import.meta.url), "utf8"));
ok("bank: a moved question is also under its own article", Object.values(bank).flat().filter((x) => x.basis).every((x) => x.basis.articles.every((a) => bank[a]?.some((y) => y.q === x.q && !y.basis))));
ok("bank: each entry has one to twenty questions ending in a question mark", Object.entries(bank).every(([k, l]) => /^[a-z0-9-]+:\S+$/.test(k) && l.length >= 1 && l.length <= 20 && l.every((x) => x.q.endsWith("؟") && (x.when === null || x.when.startsWith("إذا ")))));

const set = JSON.parse(readFileSync(new URL("./fixtures/article-issues-24-2026-12-25.json", import.meta.url), "utf8"));
ok("set: 8 tuning + 16 test", set.items.filter((i) => i.split === "dev").length === 8 && set.items.length === 24);
ok("set: every case reviewed by safi", set.items.every((i) => i.reviewed && i.gold.direct.length));
ok("set: no article both direct and excluded", set.items.every((i) => !i.gold.direct.some((a) => [...i.gold.excluded, ...i.gold.notLeading].includes(a))));
ok("safi row 21: 373 stays direct although permission was given", set.items[20].gold.direct.includes("373"));
const r2raw = readFileSync(new URL("./fixtures/article-issues-round2-24-2026-12-26.json", import.meta.url));
const r2 = JSON.parse(r2raw).items;
ok("round 2 set: frozen before the run", createHash("sha256").update(r2raw).digest("hex") === "cf093f350e8c722c5cfee26f5729268a3d3012db5f77ef6fb0968bcdc7edd1ab");
ok("round 2 set: 24 new cases, all reviewed", r2.length === 24 && r2.every((i) => i.reviewed && i.gold.direct.length && !set.items.some((o) => o.facts === i.facts)));
ok("round 2 set: no article both direct and excluded", r2.every((i) => !i.gold.direct.some((x) => [...i.gold.excluded, ...i.gold.notLeading].includes(x))));
const r3raw = readFileSync(new URL("./fixtures/article-issues-round3-24-2026-12-27.json", import.meta.url));
const r3 = JSON.parse(r3raw).items;
ok("round 3 set: frozen before the run", createHash("sha256").update(r3raw).digest("hex") === "010f4fd3d35568c0b6bb37176e04ab20034bf1e883771f2e8c9880975f41cbb3");
ok("round 3 set: 24 new cases, all reviewed", r3.length === 24 && r3.every((i) => i.reviewed && !([...set.items, ...r2].some((o) => o.facts === i.facts))));
ok("round 3 set: each article has one grade", r3.every((i) => { const all = [...i.gold.direct, ...i.gold.conditional, ...i.gold.supporting, ...i.gold.excluded]; return all.length && new Set(all).size === all.length; }));
const sc = C.scoreCase([{ number: "369", grade: "direct" }, { number: "459", grade: "direct" }], set.items[18].gold);
ok("score: excluded article caught, and it must not lead", sc.directFound === 1 && sc.excludedShown[0] === "369" && sc.promoted[0] === "369" && !sc.leads);
console.log(`${n - bad}/${n} passed`);
process.exit(bad ? 1 : 0);
