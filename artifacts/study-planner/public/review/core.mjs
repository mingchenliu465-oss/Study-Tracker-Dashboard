export const round = (n) => Math.round(n * 100) / 100;
export const today = () =>
  new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
export const validDate = (d) =>
  typeof d === "string" &&
  /^\d{4}-\d\d-\d\d$/.test(d) &&
  Number.isFinite(Date.parse(d)) &&
  new Date(d).toISOString().slice(0, 10) === d;
const label = (s, n = 80) => typeof s === "string" && s.trim() && s.length <= n;
const score = (a, b) =>
  Number.isFinite(a) &&
  Number.isFinite(b) &&
  a >= 0 &&
  a <= b &&
  b > 0 &&
  b <= 10000;
export function validate(p) {
  if (
    !p ||
    !label(p.subject, 30) ||
    Object.hasOwn(Object.prototype, p.subject) ||
    !label(p.name) ||
    !validDate(p.date)
  )
    throw Error("请核对考试名称、日期和科目");
  if (!score(p.score, p.max) || !["full", "partial", "absent"].includes(p.mode))
    throw Error("得分应在 0 和满分之间");
  if (
    !Array.isArray(p.questions) ||
    p.questions.length > 200 ||
    (p.mode === "absent" && (p.questions.length || p.score))
  )
    throw Error("题数或缺考状态不正确");
  let seen = new Set();
  for (const q of p.questions) {
    if (
      !label(q.no, 30) ||
      seen.has(q.no.trim()) ||
      !label(q.topic) ||
      !score(q.got, q.max)
    )
      throw Error("请核对题号是否重复、知识点和分数");
    if (
      !Array.isArray(q.tests) ||
      q.tests.some(
        (t) =>
          !validDate(t.date) ||
          !["独立答对", "提示后答对", "仍有错误"].includes(t.result),
      )
    )
      throw Error("复测记录不完整");
    seen.add(q.no.trim());
  }
  if (
    p.questions.length &&
    p.mode === "full" &&
    ["score", "max"].some(
      (k) =>
        round(
          p.questions.reduce((s, q) => s + q[k === "score" ? "got" : "max"], 0),
        ) !== round(p[k]),
    )
  )
    throw Error("逐题合计与总分不一致，请先核对");
  return p;
}
export function analyze(all, subject) {
  const papers = all
    .filter((p) => p.subject === subject && p.questions.length)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 3);
  const topics = new Map();
  for (const p of papers) {
    const missed = new Set();
    for (const q of p.questions) {
      const name = q.topic.normalize("NFKC").replace(/\s+/g, "");
      if (!topics.has(name))
        topics.set(name, {
          name,
          lost: 0,
          count: 0,
          max: 0,
          got: 0,
          items: [],
        });
      const t = topics.get(name);
      if (p.mode === "full") {
        t.max += q.max;
        t.got += q.got;
      }
      if (q.max > q.got) {
        t.lost = round(t.lost + q.max - q.got);
        if (!missed.has(name)) t.count++;
        missed.add(name);
      }
      t.items.push({
        paper: p.name,
        date: p.date,
        no: q.no,
        got: q.got,
        max: q.max,
      });
    }
  }
  return [...topics.values()].sort(
    (a, b) => b.count - a.count || b.lost - a.lost,
  );
}
export function example() {
  return [
    [3, 5],
    [4, 2],
    [5, 5],
  ].map(([a, b], i) => ({
    name: "月考" + "一二三"[i],
    subject: "数学",
    date: "2026-0" + (i + 3) + "-15",
    score: a + b,
    max: 10,
    mode: "full",
    questions: [a, b].map((got, j) => ({
      no: String(j + 1),
      got,
      max: 5,
      topic: ["一次函数", "几何证明"][j],
      summary: ["求一次函数的解析式", "判定三角形全等"][j],
      reason: "",
      tests: [],
    })),
  }));
}
