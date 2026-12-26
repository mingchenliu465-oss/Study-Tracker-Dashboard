import { analyze, example, round, today, validate } from "./core.mjs";
const local = document.body.hasAttribute("data-local"),
  key = "study-os-2",
  $ = (s) => document.querySelector(s);
const app = $("#app"),
  modal = $("#dialog"),
  fmt = (x) =>
    String(x ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
const btn = (title, action, i = "", style = "") =>
  '<button type="button" data-action="' +
  action +
  '" data-id="' +
  i +
  '" class="' +
  style +
  '">' +
  fmt(title) +
  "</button>";
const choose = (id, items, current) =>
  '<select aria-label="' +
  id +
  '" id="' +
  id +
  '">' +
  items
    .map(
      (s) =>
        "<option " +
        (s === current ? "selected" : "") +
        ">" +
        fmt(s) +
        "</option>",
    )
    .join("") +
  "</select>";
let papers = [],
  tasks = [],
  reports = {},
  ai = false,
  tab = 0,
  subject = "数学",
  filter = "",
  demo = false,
  entries = [],
  draft,
  images = [],
  pending = [],
  timer;
const tabs = ["学习概览", "试卷库", "错题本", "复习任务"];
function notice(msg) {
  if (modal.open) {
    $("#error").textContent = msg;
    $("#error").scrollIntoView({ block: "nearest" });
    return;
  }
  clearTimeout(timer);
  $("#toast").hidden = false;
  $("#toast").textContent = msg;
  timer = setTimeout(() => ($("#toast").hidden = true), 3800);
}
async function api(path = "", data, method = "POST") {
  const r = await fetch(
    path.startsWith("/api/") ? path : "/grades-api/review" + path,
    data
      ? {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        }
      : {},
  );
  if (r.status === 401) throw Error("请先登录 StudyOS 后重新进入复盘页");
  if (r.status === 403) throw Error("访客只能查看，请登录个人账户");
  if (!r.ok)
    throw Error(
      (await r.json().catch(() => ({}))).error || "服务不可用，请稍后重试",
    );
  return r.json();
}
async function load() {
  if (local) {
    const saved = JSON.parse(localStorage.getItem(key) || "null");
    demo = !saved;
    papers = saved?.papers ?? example();
    tasks = saved?.tasks ?? [];
  } else {
    const r = await api();
    reports = r.reports;
    papers = r.papers;
    ai = r.ai;
    tasks = (await api("/api/tasks")).filter((t) =>
      t.title.startsWith("复习 · "),
    );
  }
  render();
}
function store(ps, ts) {
  localStorage.setItem(key, JSON.stringify({ papers: ps, tasks: ts }));
}
async function save(batch) {
  batch.forEach(validate);
  if (local) {
    if (demo && !confirm("保存个人数据会移除示例，是否继续？")) return;
    const next = demo ? [] : [...papers];
    for (const p of batch) {
      const idx = next.findIndex((x) => same(x, p));
      if (idx >= 0) next[idx] = p;
      else next.push(p);
    }
    store(next, demo ? [] : tasks);
  } else await api("", batch);
  subject = batch[0].subject;
  filter = "";
  modal.close();
  await load();
}
const same = (a, b) =>
  a.name === b.name && a.date === b.date && a.subject === b.subject;
function render() {
  const subjects = [...new Set(papers.map((p) => p.subject))];
  if (!subjects.includes(subject)) subject = subjects[0] || "数学";
  $("#links").innerHTML = local
    ? '<a class="primary" href="./StudyOS-v2.zip" download>下载源码 ZIP ↓</a>'
    : '<a target="_top" href="/">返回首页</a>';
  $("#nav").innerHTML = tabs
    .map((t, i) => btn(t, "tab", i, i === tab ? "active" : ""))
    .join("");
  const all = papers
    .filter((p) => p.subject === subject)
    .sort((a, b) => b.date.localeCompare(a.date));
  const ts = local ? analyze(all, subject) : reports[subject] || [];
  const focus = ts.find((t) => t.count > 0);
  entries = all.flatMap((p) =>
    p.questions.filter((q) => q.got < q.max).map((q) => ({ p, q })),
  );
  let html =
    '<div class="row"><div><h1>' +
    tabs[tab] +
    "</h1><p>" +
    (local
      ? demo
        ? "示例数据 · 体验记录仅保存在本机"
        : "本机数据 · 仅当前浏览器可见"
      : "个人账户 · 已同步") +
    '</p></div><div class="actions">' +
    (subjects.length && tab !== 3 ? choose("科目", subjects, subject) : "") +
    btn("导入成绩", "import") +
    btn("＋ 录入试卷", "add", "", "primary") +
    "</div></div>";
  if (local)
    html +=
      '<div id="notice" class="row">' +
      (demo
        ? "这是三次月考样例。添加个人试卷前请清空示例。"
        : "本地体验版不上传图片。请定期导出备份。") +
      '<div class="actions">' +
      btn("导出记录", "backup") +
      btn(demo ? "清空示例" : "清空本机数据", "clear") +
      '<a href="downloads.html">全部下载 ↗</a></div></div>';
  if (tab === 0) {
    const chart = all
      .filter((p) => p.mode !== "absent" && p.max)
      .slice(0, 5)
      .reverse();
    html +=
      '<div class="grid"><section class="hero"><svg viewBox="0 0 200 220" fill="none" stroke="#ffffff40"><g transform="rotate(-28 110 110)">' +
      Array.from(
        { length: 11 },
        (_, i) =>
          '<ellipse cx="' +
          (100 + i * 4) +
          '" cy="110" rx="' +
          (32 + i * 3) +
          '" ry="' +
          (64 + i * 4) +
          '" stroke-width="1.4"/>',
      ).join("") +
      '</g><path stroke="white" stroke-width="3" d="M56 133l37-36 26 15 44-51m-23 1 23-1-1 23"/></svg><small>今日优先复习 · ' +
      fmt(subject) +
      "</small><h2>" +
      fmt(focus?.name || "开始试卷复盘") +
      "</h2><p>" +
      (focus
        ? "有 " +
          focus.count +
          " 次失分记录，累计失 " +
          focus.lost +
          " 分。先独立重做一次，再核对解题过程。"
        : "录入题号和得分，查看哪些知识点反复失分。") +
      "</p>" +
      (focus ? btn("加入复习任务 ＋", "task", 0) : btn("录入试卷 →", "add")) +
      '</section><section><h2>考试得分率</h2><small>最近五次有满分记录的考试</small><div class="chart">' +
      (chart
        .map(
          (p) =>
            '<div class="col"><b>' +
            Math.round((100 * p.score) / p.max) +
            '%</b><div style="height:' +
            Math.min(65, (p.score / p.max) * 65) +
            '%"></div><small>' +
            fmt(p.name) +
            "</small></div>",
        )
        .join("") || "<p>暂无考试</p>") +
      "</div></section></div>";
    html +=
      '<div class="grid"><section><h2>知识点分析</h2><p>最近三次有逐题记录的考试 · 得分率仅含整卷</p>' +
      ts
        .map(
          (t, i) =>
            '<details class="item"><summary><b>' +
            fmt(t.name) +
            '</b>　<span class="tag ' +
            (t.count >= 2 ? "" : "ok") +
            '">' +
            (t.count >= 2 ? "反复失分" : t.count ? "待观察" : "未见失分") +
            "</span>　" +
            (t.max ? round((100 * t.got) / t.max) + "%" : "仅错题") +
            '</summary><div class="evidence">' +
            t.items
              .map(
                (v) =>
                  "<p>" +
                  fmt(v.date) +
                  " · " +
                  fmt(v.paper) +
                  " · 第 " +
                  fmt(v.no) +
                  " 题　" +
                  v.got +
                  " / " +
                  v.max +
                  "</p>",
              )
              .join("") +
            btn("加入任务", "task", i) +
            "</div></details>",
        )
        .join("") +
      (!ts.length ? '<p class="empty">补充逐题记录后显示</p>' : "") +
      '</section><section><div class="row"><h2>最近错题 · ' +
      entries.length +
      "</h2>" +
      btn("全部 →", "tab", 2, "soft") +
      "</div>" +
      entries
        .slice(0, 3)
        .map(
          ({ p, q }, i) =>
            '<div class="item row"><div><b>' +
            fmt(q.topic) +
            "</b><p>" +
            fmt(p.name) +
            " · 第 " +
            fmt(q.no) +
            " 题</p></div>" +
            btn("复测", "test", i) +
            "</div>",
        )
        .join("") +
      (!entries.length ? '<p class="empty">暂无错题</p>' : "") +
      "</section></div>";
  } else if (tab === 1) {
    html +=
      "<section><h2>" +
      fmt(subject) +
      " · " +
      all.length +
      " 份记录</h2>" +
      all
        .map(
          (p) =>
            '<div class="item row"><div><b>' +
            fmt(p.name) +
            "</b>　" +
            (p.mode === "absent"
              ? "缺考"
              : p.score + " / " + (p.max || "待确认")) +
            "<p>" +
            fmt(p.date) +
            " · " +
            p.questions.length +
            ' 道题</p></div><div class="actions">' +
            btn("查看 / 修改", "edit", papers.indexOf(p)) +
            (local ? btn("删除", "remove", papers.indexOf(p), "danger") : "") +
            "</div></div>",
        )
        .join("") +
      "</section>";
  } else if (tab === 2) {
    html +=
      '<section><div class="row"><h2>错题本</h2><input id="filter" style="max-width:260px" placeholder="按试卷、知识点、错因或复测结果搜索" value="' +
      fmt(filter) +
      '"></div><div id="results"></div></section>';
  } else {
    html +=
      "<section><h2>复习任务</h2><p>完成练习后，去错题本记录独立复测结果。</p>" +
      tasks
        .map(
          (t, i) =>
            '<div class="row item"><span>' +
            fmt(t.title) +
            "<p>" +
            fmt(t.date) +
            "</p></span>" +
            btn(
              t.completed ? "已完成 · 撤销" : "标记完成",
              "toggle",
              i,
              t.completed ? "" : "soft",
            ) +
            "</div>",
        )
        .join("") +
      (!tasks.length
        ? '<p class="empty">从知识点分析中添加第一项复习任务。</p>'
        : "") +
      "</section>";
  }
  app.innerHTML = html;
  if (tab === 2) {
    results();
    $("#filter").oninput = (e) => {
      filter = e.target.value;
      results();
    };
  }
  if ($("#科目"))
    $("#科目").onchange = (e) => {
      subject = e.target.value;
      filter = "";
      render();
    };
}
function results() {
  $("#results").innerHTML =
    entries
      .map(({ p, q }, i) => {
        const status = q.tests.at(-1)?.result || "未复测";
        if (![p.name, q.topic, q.reason, status].join(" ").includes(filter))
          return "";
        return (
          '<div class="item"><div class="row"><h3>' +
          fmt(q.topic) +
          " · " +
          q.got +
          " / " +
          q.max +
          '</h3><span class="tag">' +
          fmt(status) +
          "</span></div><p>" +
          fmt(p.name) +
          " · 第 " +
          fmt(q.no) +
          " 题 · " +
          fmt(q.summary) +
          "</p><p>已确认错因：" +
          fmt(q.reason || "未填写") +
          '</p><div class="actions gap">' +
          btn("记录复测", "test", i, "primary") +
          btn("查看试卷", "edit", papers.indexOf(p)) +
          (ai ? btn("AI 提示", "coach", i) : "") +
          "</div>" +
          q.tests
            .map((t) => "<small>" + fmt(t.date + " " + t.result) + "</small>　")
            .join("") +
          "</div>"
        );
      })
      .join("") || '<p class="empty">没有匹配的错题</p>';
}
function openBox(title, body) {
  modal.innerHTML =
    '<div class="row"><h2>' +
    fmt(title) +
    "</h2>" +
    btn("关闭", "close") +
    "</div>" +
    body +
    '<p id="error" class="error gap" role="alert"></p>';
  modal.showModal();
}
const field = (label, key, value, type = "text", lock = false) =>
  "<label>" +
  label +
  "<input " +
  (lock ? "disabled " : "") +
  'data-key="' +
  key +
  '" type="' +
  type +
  '" ' +
  (type === "number" ? 'min="0" step="any"' : "") +
  ' value="' +
  fmt(value) +
  '"></label>';
function edit(p) {
  images = [];
  modal.oninput = null;
  draft = p
    ? { ...structuredClone(p), localId: true }
    : {
        name: "",
        date: today(),
        subject,
        mode: "full",
        score: "",
        max: "",
        questions: [],
      };
  const d = draft;
  openBox(
    "核对试卷",
    '<div class="fields" id="meta">' +
      field("考试名称", "name", d.name, "text", !!p) +
      field("日期", "date", d.date, "date", !!p) +
      field("科目（可自定义）", "subject", d.subject, "text", !!p) +
      field("考试得分", "score", d.score, "number") +
      field("满分", "max", d.max, "number") +
      "<label>录入范围" +
      choose(
        "范围",
        ["整卷", "部分 / 仅错题", "缺考"],
        { full: "整卷", partial: "部分 / 仅错题", absent: "缺考" }[d.mode],
      ) +
      '</label></div><p class="gap">请先遮挡姓名和考号。最多 4 页，共 8 MB。' +
      (ai
        ? "点击识别后将发送至已配置的模型服务，结果需人工确认。"
        : "当前仅支持图片对照录入，未连接 AI 服务。") +
      '</p><div class="actions gap"><label class="file">选择试卷照片<input type="file" id="photos" accept="image/png,image/jpeg" multiple></label>' +
      (ai ? btn("AI 识别草稿", "ocr") : "") +
      '</div><div class="actions" id="previews"></div><div id="questions"></div><div class="actions gap">' +
      btn("＋ 添加题目", "question") +
      btn("使用逐题合计", "sum") +
      btn("确认并保存", "confirm", "", "primary") +
      "</div>",
  );
  modal.oninput = (e) => {
    const el = e.target;
    if (el.dataset.key) {
      const q = el.closest("article");
      const target = q ? draft.questions[Number(q.dataset.index)] : draft;
      target[el.dataset.key] =
        el.type === "number" && el.value !== "" ? Number(el.value) : el.value;
    }
    if (el.id === "范围")
      d.mode = ["full", "partial", "absent"][el.selectedIndex];
  };
  $("#photos").onchange = async (e) => {
    const fs = [...e.target.files];
    if (
      fs.length > 4 ||
      fs.reduce((n, f) => n + f.size, 0) > 8e6 ||
      fs.some((f) => !["image/jpeg", "image/png"].includes(f.type))
    )
      return notice("请选择 1～4 张 PNG / JPG，合计不超过 8 MB");
    try {
      images = await Promise.all(
        fs.map(
          (f) =>
            new Promise((resolve, reject) => {
              const r = new FileReader();
              r.onload = () => resolve(r.result);
              r.onerror = reject;
              r.readAsDataURL(f);
            }),
        ),
      );
      photos();
    } catch {
      notice("图片读取失败");
    }
  };
  questions();
}
function photos() {
  $("#previews").innerHTML = images
    .map(
      (url, i) =>
        '<div><img alt="第' +
        (i + 1) +
        '页" class="preview" src="' +
        url +
        '"><br>' +
        btn("放大", "zoom", i) +
        (i ? btn("前移", "move", i) : "") +
        "</div>",
    )
    .join("");
}
function questions() {
  $("#questions").innerHTML = draft.questions
    .map(
      (q, i) =>
        '<article data-index="' +
        i +
        '"><div class="row"><b>题目 ' +
        (i + 1) +
        "</b>" +
        btn("移除", "delq", i) +
        '</div><div class="fields">' +
        field("题号", "no", q.no) +
        field("得分", "got", q.got, "number") +
        field("满分", "max", q.max, "number") +
        field("主知识点", "topic", q.topic) +
        field("确认错因", "reason", q.reason) +
        field("页码", "page", q.page) +
        "</div>" +
        field("题干摘要", "summary", q.summary) +
        (q.hint ? "<p>AI 推测（待确认）：" + fmt(q.hint) + "</p>" : "") +
        "<small>已记录 " +
        q.tests.length +
        " 次复测</small></article>",
    )
    .join("");
}
function importer() {
  openBox(
    "批量导入成绩",
    '<p class="gap">支持 UTF-8 CSV 和 XLSX 首张表。以同名、同日、同科识别重复项。缺考请填“缺考”，留空表示未录入。</p><div class="actions gap"><a href="./template.csv" download>下载模板 ↓</a><label class="file">选择表格<input type="file" accept=".csv,.xlsx" id="sheet"></label></div><div id="rows"></div>',
  );
  $("#sheet").onchange = async (e) => {
    try {
      const file = e.target.files[0];
      if (!file || file.size > 2e6) throw Error("文件不得超过 2 MB");
      const { read, csv } = await import("./io.mjs");
      const rows = file.name.toLowerCase().endsWith(".xlsx")
        ? await read(file)
        : csv.parse(await file.text(), { skipEmptyLines: true }).data;
      if (
        rows.shift()?.slice(0, 5).join(",") !==
          "考试名称,日期,科目,得分,满分" ||
        !rows.length ||
        rows.length > 300
      )
        throw Error("请使用模板列名，每次导入 1～300 行");
      pending = [];
      $("#rows").innerHTML =
        rows
          .map(([n, d, s, a, b], i) => {
            const p = {
              name: String(n ?? "").trim(),
              date:
                d instanceof Date ? d.toISOString().slice(0, 10) : String(d),
              subject: String(s ?? "").trim(),
              score: a === "缺考" ? 0 : Number(a),
              max: Number(b),
              mode: a === "缺考" ? "absent" : "partial",
              questions: [],
            };
            try {
              if (!String(a ?? "").trim()) throw Error("未录入，跳过");
              validate(p);
              if (pending.some((x) => same(x, p)))
                throw Error("表内重复，跳过");
              const old = !demo && papers.find((x) => same(x, p));
              if (old?.questions.length)
                throw Error("已有逐题记录，请在试卷库核对");
              const idx = pending.push(old ? { ...old, ...p } : p) - 1;
              return (
                '<div class="item"><label><input style="width:auto;display:inline" type="checkbox" value="' +
                idx +
                '" ' +
                (old ? "" : "checked") +
                "> " +
                fmt([p.name, p.date, s, a + "/" + b].join(" · ")) +
                (old ? "（已存在，勾选将更新）" : "") +
                "</label></div>"
              );
            } catch (err) {
              return (
                '<p class="error">第 ' +
                (i + 2) +
                " 行：" +
                fmt(err.message) +
                "</p>"
              );
            }
          })
          .join("") + btn("导入所选行", "batch", "", "primary");
    } catch (err) {
      $("#rows").innerHTML = "";
      notice(err.message);
    }
  };
}
async function action(a, i) {
  switch (a) {
    case "tab":
      tab = i;
      render();
      break;
    case "close":
      modal.close();
      break;
    case "add":
      edit();
      break;
    case "edit":
      edit(papers[i]);
      break;
    case "question":
      draft.questions.push({
        no: String(draft.questions.length + 1),
        got: "",
        max: "",
        topic: "",
        tests: [],
      });
      questions();
      break;
    case "delq":
      if (confirm("移除此题及关联复测？保存试卷后生效。")) {
        draft.questions.splice(i, 1);
        questions();
      }
      break;
    case "zoom": {
      const x = $("#previews").querySelectorAll("img")[i];
      x.style.width = x.style.width ? "" : "100%";
      x.style.height = "auto";
      break;
    }
    case "move":
      [images[i - 1], images[i]] = [images[i], images[i - 1]];
      photos();
      break;
    case "ocr": {
      if (!images.length) return notice("请先选取照片");
      const d = draft;
      const result = await api("/ai", { images });
      if (d === draft && modal.open) {
        d.questions.push(...result.questions);
        questions();
        notice("已添加识别草稿。请核对后再保存。");
      }
      break;
    }
    case "sum":
      if (
        !draft.questions.length ||
        draft.questions.some(
          (q) => !Number.isFinite(q.got) || !Number.isFinite(q.max),
        )
      )
        return notice("请先完整填写逐题得分和满分");
      for (const k of ["max", "score"])
        $("#meta [data-key=" + k + "]").value = draft[k] = round(
          draft.questions.reduce(
            (sum, q) => sum + q[k === "score" ? "got" : "max"],
            0,
          ),
        );
      break;
    case "confirm":
      draft.name = draft.name.trim();
      draft.subject = draft.subject.trim();
      if (draft.mode === "absent") draft.score = 0;
      if (!draft.id && !demo && !local && papers.some((p) => same(p, draft)))
        return notice("已有同名记录，请在试卷库编辑");
      if (
        local &&
        !draft.localId &&
        !demo &&
        papers.some((p) => same(p, draft))
      )
        return notice("已有同名记录，请在试卷库编辑");
      validate(draft);
      if (demo && draft.localId && papers.some((p) => same(p, draft))) {
        store(
          papers.map((p) => (same(p, draft) ? draft : p)),
          tasks,
        );
        modal.close();
        await load();
      } else await save([draft]);
      notice("已保存");
      break;
    case "remove":
      if (confirm("删除此份试卷和关联复测？")) {
        store(
          papers.filter((_, n) => n !== i),
          tasks,
        );
        await load();
      }
      break;
    case "clear":
      if (confirm("确认清空本机试卷、任务和复测记录？")) {
        store([], []);
        await load();
      }
      break;
    case "import":
      importer();
      break;
    case "batch": {
      const list = [...modal.querySelectorAll("input:checked")].map(
        (x) => pending[Number(x.value)],
      );
      if (!list.length) return notice("请选择有效行");
      await save(list);
      notice("已导入 " + list.length + " 条成绩");
      break;
    }
    case "task": {
      const topic = analyze(papers, subject)[i];
      const title = "复习 · " + subject + " · " + topic.name;
      if (tasks.some((t) => !t.completed && t.title === title))
        return notice("已有待完成的复习任务");
      const task = { title, priority: "high", date: today() };
      if (local) store(papers, [...tasks, task]);
      else await api("/api/tasks", task);
      await load();
      notice("已加入复习任务");
      break;
    }
    case "toggle":
      if (local)
        store(
          papers,
          tasks.map((t, n) =>
            n === i ? { ...t, completed: !t.completed } : t,
          ),
        );
      else
        await api(
          "/api/tasks/" + tasks[i].id + "/complete",
          { completed: !tasks[i].completed },
          "PATCH",
        );
      await load();
      break;
    case "test": {
      const { p, q } = entries[i];
      openBox(
        "记录复测",
        "<p>" +
          fmt(p.name) +
          " · " +
          fmt(q.topic) +
          " 第 " +
          fmt(q.no) +
          ' 题</p><p class="gap">' +
          fmt(q.summary) +
          '</p><div class="actions gap">' +
          ["独立答对", "提示后答对", "仍有错误"]
            .map((s, j) => btn(s, "record", j))
            .join("") +
          "</div>",
      );
      draft = { p, q };
      break;
    }
    case "record": {
      const { p, q } = draft;
      const result = ["独立答对", "提示后答对", "仍有错误"][i];
      const updated = {
        ...p,
        questions: p.questions.map((x) =>
          x === q
            ? { ...x, tests: [...x.tests, { date: today(), result }] }
            : x,
        ),
      };
      if (demo) {
        store(
          papers.map((x) => (x === p ? updated : x)),
          tasks,
        );
        modal.close();
        await load();
      } else await save([updated]);
      notice("复测已记录");
      break;
    }
    case "coach": {
      const { p, q } = entries[i];
      const data = await api("/ai", { evidence: { paper: p.name, ...q } });
      openBox(
        "AI 辅导建议",
        '<p style="white-space:pre-wrap">' + fmt(data.advice) + "</p>",
      );
      break;
    }
    case "backup": {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(
        new Blob([JSON.stringify({ papers, tasks }, null, 2)], {
          type: "application/json",
        }),
      );
      a.download = "StudyOS-" + today() + ".json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      break;
    }
  }
}
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-action]");
  if (!b) return;
  b.disabled = true;
  try {
    await action(b.dataset.action, Number(b.dataset.id));
  } catch (err) {
    notice(err.message);
  } finally {
    b.disabled = false;
  }
});
load().catch((e) => {
  app.textContent = e.message;
  $("#links").innerHTML = '<a target="_top" href="/">返回首页</a>';
});
