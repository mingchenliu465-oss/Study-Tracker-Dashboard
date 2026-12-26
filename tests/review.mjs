import assert from "node:assert/strict";
import {
  example,
  analyze,
  validate,
  today,
} from "../artifacts/study-planner/public/review/core.mjs";
const all = example();
all.forEach(validate);
const calc = () => analyze(all, "数学");
assert.deepEqual(
  calc().map((t) => [t.name, t.count, t.got / t.max, t.lost]),
  [
    ["一次函数", 2, 0.8, 3],
    ["几何证明", 1, 0.8, 3],
  ],
);
all[1].questions[0].got = 5;
assert.throws(() => validate(all[1]));
all[1].score = 7;
validate(all[1]);
assert.ok(calc().every((t) => t.count === 1));
all.forEach((p) => (p.mode = "partial"));
assert.ok(calc().every((t) => !t.max));
assert.throws(() => validate({ ...all[0], score: -1 }));
console.log("OK: statistics, corrections, partial papers and invalid scores");
if (!process.env.TEST_PORT) process.exit(0);
const root = "http://127.0.0.1:" + Number(process.env.TEST_PORT);
const path = "/grades-api/review";
async function call(url, cookie = "", data, method = "POST") {
  const r = await fetch(root + url, {
    headers: { cookie, "Content-Type": "application/json" },
    ...(data ? { method, body: JSON.stringify(data) } : {}),
  });
  const body = await r.json();
  return {
    status: r.status,
    body,
    cookie: r.headers.get("set-cookie")?.split(";")[0],
  };
}
const register = async () =>
  (
    await call("/api/auth/register", "", {
      username: crypto.randomUUID().slice(0, 16),
      password: crypto.randomUUID(),
    })
  ).cookie;
const a = await register(),
  b = await register();
assert.ok(a && b);
assert.equal((await call(path)).status, 401);
assert.equal((await call(path, a, example())).status, 200);
assert.equal((await call(path, a, example())).status, 409);
const { papers, reports } = (await call(path, a)).body;
assert.equal(papers.length, 3);
assert.equal(reports.数学[0].count, 2);
assert.equal((await call(path, b)).body.papers.length, 0);
assert.equal((await call(path, b, papers)).status, 409);
const guest = (
  await call("/api/auth/login", "", { username: "guest", password: "demo" })
).cookie;
assert.equal((await call(path, guest, papers)).status, 403);
papers[0].questions[0].tests.push({ date: today(), result: "独立答对" });
assert.equal((await call(path, a, papers)).status, 200);
assert.equal(
  (await call(path, a)).body.papers.find((p) => p.id === papers[0].id)
    .questions[0].tests.length,
  1,
);
assert.equal((await call("/grades-api/stats", a)).body.overview.total_max, 10);
const task = await call("/api/tasks", a, {
  title: "复习 · 数学 · 一次函数",
  priority: "high",
  date: today(),
});
assert.ok(task.body.id);
assert.equal(
  (
    await call(
      "/api/tasks/" + task.body.id + "/complete",
      a,
      { completed: true },
      "PATCH",
    )
  ).body.completed,
  true,
);
console.log(
  "OK: duplicate prevention, two accounts, guest, retests, totals and tasks",
);
