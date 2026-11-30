import { factsMatchOnlinePublishing as o } from "../kw-matcher.mjs";
// Safi, 30 Nov: online facts bring in the Anti-Informatics Crimes Act 2018.
const C = [
  ["ننشر شخص منشور  في الفيسبوك يسئ لجاره  بانه حرامي", true],
  ["جاري كتب في قروب الحلة إني نصاب", true],
  ["هددني في الواتساب لو ما دفعت بنزل الصور", true],
  ["نزّل بوست قال إني كذاب", true],
  ["نشر الكلام دا في النت", true],
  ["رسل لي مسج فيه شتيمة", true],
  ["جاري سبّني في الشارع قدام الناس", false],
  ["نشر الخبر في الجريدة", false],
  ["انت قلت لي الكلام دا", false],
  ["هددني بالسكين في البيت", false],
];
let ok = 0;
for (const [t, w] of C) { if (o(t) === w) ok++; else console.log("FAIL online", w, t); }
console.log(`${ok}/${C.length}`); process.exit(ok === C.length ? 0 : 1);
