import { Router } from "express";
import { db, examsTable, examGradesTable } from "@workspace/db";
import { eq, asc, and } from "drizzle-orm";
import { requireAuth, requireNotGuest } from "../middlewares/auth";

const router = Router();

const SUBJECTS = ["语文", "数学", "英语", "物理", "化学", "生物"] as const;
const MAX_SCORES: Record<string, number> = { 语文: 150, 数学: 150, 英语: 150, 物理: 100, 化学: 100, 生物: 100 };
const TOTAL_MAX = 750;

type GradeMap = Record<string, number>;

function buildExamResponse(
  exam: typeof examsTable.$inferSelect,
  gradeRows: (typeof examGradesTable.$inferSelect)[],
) {
  const grades: GradeMap = Object.create(null);
  const maxima:GradeMap=Object.create(null); let locked=false;
  let total = 0;
  for (const g of gradeRows) {
    if(g.review) locked=true
    if((g.review as any)?.mode==="absent") continue
    maxima[g.subject]=g.maxScore??MAX_SCORES[g.subject]??0
    grades[g.subject] = g.score;
    total += g.score;
  }
  return {
    id: exam.id,
    name: exam.name,
    date: exam.date,
    exam_type: exam.examType,
    class_rank: exam.classRank ?? null,
    grade_rank: exam.gradeRank ?? null,
    notes: exam.notes ?? null,
    grades,maxima,locked,totalMax:Object.values(maxima).reduce((a,b)=>a+b,0),
    total,
  };
}

// ── GET /healthz ──────────────────────────────────────────────────────────────
router.get("/healthz", (_req, res) => { res.json({ status: "ok" }); });

// ── GET /exams ────────────────────────────────────────────────────────────────
router.get("/exams", requireAuth, async (req, res) => {
  const userId = req.currentUser!.id;
  const exams = await db.select().from(examsTable)
    .where(eq(examsTable.userId, userId))
    .orderBy(asc(examsTable.date));
  const result = await Promise.all(
    exams.map(async (exam) => {
      const grades = await db.select().from(examGradesTable).where(eq(examGradesTable.examId, exam.id));
      return buildExamResponse(exam, grades);
    }),
  );
  res.json(result.reverse()); // newest first
});

// ── GET /exams/:id ────────────────────────────────────────────────────────────
router.get("/exams/:id", requireAuth, async (req, res) => {
  const userId = req.currentUser!.id;
  const id = Number(req.params.id);
  const [exam] = await db.select().from(examsTable).where(and(eq(examsTable.id, id), eq(examsTable.userId, userId)));
  if (!exam) { res.status(404).json({ error: "Not found" }); return; }
  const grades = await db.select().from(examGradesTable).where(eq(examGradesTable.examId, id));
  res.json(buildExamResponse(exam, grades));
});

// ── POST /exams ───────────────────────────────────────────────────────────────
router.post("/exams", requireAuth, requireNotGuest, async (req, res) => {
  const userId = req.currentUser!.id;
  const { name, date, exam_type, class_rank, grade_rank, notes, grades } = req.body as {
    name: string; date: string; exam_type?: string;
    class_rank?: number | null; grade_rank?: number | null; notes?: string | null;
    grades: { subject: string; score: number }[];
  };
  if (!name || !date || !Array.isArray(grades)) {
    res.status(400).json({ error: "name, date, and grades are required" });
    return;
  }
  const [exam] = await db.insert(examsTable).values({
    userId, name, date,
    examType: exam_type ?? "月考",
    classRank: class_rank ?? null,
    gradeRank: grade_rank ?? null,
    notes: notes ?? null,
  }).returning();

  for (const g of grades) {
    await db.insert(examGradesTable).values({ examId: exam.id, subject: g.subject, score: g.score });
  }

  const gradeRows = await db.select().from(examGradesTable).where(eq(examGradesTable.examId, exam.id));
  res.status(201).json(buildExamResponse(exam, gradeRows));
});

// ── PUT /exams/:id ────────────────────────────────────────────────────────────
router.put("/exams/:id", requireAuth, requireNotGuest, async (req, res) => {
  const userId = req.currentUser!.id;
  const id = Number(req.params.id);
  const { name, date, exam_type, class_rank, grade_rank, notes, grades } = req.body as {
    name?: string; date?: string; exam_type?: string;
    class_rank?: number | null; grade_rank?: number | null; notes?: string | null;
    grades?: { subject: string; score: number }[];
  };

  const [existing] = await db.select().from(examsTable).where(and(eq(examsTable.id, id), eq(examsTable.userId, userId)));
  if (!existing) { res.status(404).json({ error: "Not found" }); return; }

  if(Array.isArray(grades)){
    const rows=await db.select().from(examGradesTable).where(eq(examGradesTable.examId,id))
    if(rows.some(r=>r.review||r.maxScore&&r.maxScore!==MAX_SCORES[r.subject])){res.status(409).json({error:"请在试卷复盘中修改"});return}
  }
  const updates: Partial<typeof examsTable.$inferInsert> = {};
  if (name !== undefined) updates.name = name;
  if (date !== undefined) updates.date = date;
  if (exam_type !== undefined) updates.examType = exam_type;
  if (class_rank !== undefined) updates.classRank = class_rank;
  if (grade_rank !== undefined) updates.gradeRank = grade_rank;
  if (notes !== undefined) updates.notes = notes;

  const [updated] = await db.update(examsTable).set(updates)
    .where(and(eq(examsTable.id, id), eq(examsTable.userId, userId)))
    .returning();

  if (Array.isArray(grades)) {
    await db.delete(examGradesTable).where(eq(examGradesTable.examId, id));
    for (const g of grades) {
      await db.insert(examGradesTable).values({ examId: id, subject: g.subject, score: g.score });
    }
  }

  const gradeRows = await db.select().from(examGradesTable).where(eq(examGradesTable.examId, id));
  res.json(buildExamResponse(updated, gradeRows));
});

// ── DELETE /exams/:id ─────────────────────────────────────────────────────────
router.delete("/exams/:id", requireAuth, requireNotGuest, async (req, res) => {
  const userId = req.currentUser!.id;
  const id = Number(req.params.id);
  const [existing] = await db.select().from(examsTable).where(and(eq(examsTable.id, id), eq(examsTable.userId, userId)));
  if (!existing) { res.status(404).json({ error: "Not found" }); return; }
  await db.delete(examGradesTable).where(eq(examGradesTable.examId, id));
  await db.delete(examsTable).where(eq(examsTable.id, id));
  res.json({ ok: true });
});

// ── GET /stats ────────────────────────────────────────────────────────────────
router.get("/stats", requireAuth, async (req, res) => {
  const userId = req.currentUser!.id;
  const exams = await db.select().from(examsTable)
    .where(eq(examsTable.userId, userId))
    .orderBy(asc(examsTable.date));
  const examList = await Promise.all(
    exams.map(async (exam) => {
      const grades = await db.select().from(examGradesTable).where(eq(examGradesTable.examId, exam.id));
      return buildExamResponse(exam, grades);
    }),
  );

  const subjectStats = [...new Set(examList.flatMap(e=>Object.keys(e.grades)))].map((subj) => {
    const scores = examList.map(e => e.grades[subj]).filter((s): s is number => s != null);
    if (!scores.length) return null;
    const latest = scores[scores.length - 1];
    const prev = scores.length >= 2 ? scores[scores.length - 2] : null;
    return {
      subject: subj,
      max_score: examList.filter(e=>e.grades[subj]!=null).at(-1)!.maxima[subj],
      scores,
      avg: Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10,
      max: Math.max(...scores),
      min: Math.min(...scores),
      latest,
      trend: prev != null ? Math.round((latest - prev) * 10) / 10 : 0,
    };
  }).filter(Boolean);

  const latest = examList[examList.length - 1] ?? null;
  const prev = examList.length >= 2 ? examList[examList.length - 2] : null;

  res.json({
    exams: examList,
    subjects: subjectStats,
    overview: {
      total_exams: examList.length,
      latest_total: latest?.total ?? 0,
      latest_name: latest?.name ?? "",
      latest_date: latest?.date ?? "",
      latest_rank: latest?.class_rank ?? null,
      latest_grade_rank: latest?.grade_rank ?? null,
      prev_total: prev?.total ?? null,
      progress: latest && prev ? Math.round((latest.total - prev.total) * 10) / 10 : 0,
      total_max: latest?.totalMax??0,
    },
  });
});

// ── GET /analysis ─────────────────────────────────────────────────────────────
router.get("/analysis", requireAuth, async (req, res) => {
  const userId = req.currentUser!.id;
  const exams = await db.select().from(examsTable)
    .where(eq(examsTable.userId, userId))
    .orderBy(asc(examsTable.date));
  const examList = await Promise.all(
    exams.map(async (exam) => {
      const grades = await db.select().from(examGradesTable).where(eq(examGradesTable.examId, exam.id));
      return buildExamResponse(exam, grades);
    }),
  );

  if (examList.length < 2) {
    res.json({ suggestions: ["数据不足，至少需要两次考试才能分析趋势。"], weak: [], improving: [], declining: [] });
    return;
  }

  const suggestions: string[] = [];
  const weak: { subject: string; score: number; max: number; rate: number }[] = [];
  const improving: { subject: string; trend: number }[] = [];
  const declining: { subject: string; trend: number }[] = [];

  for (const subj of new Set(examList.flatMap(e=>Object.keys(e.grades)))) {
    const scores = examList.map(e => e.grades[subj]).filter((s): s is number => s != null);
    if (scores.length < 2) continue;
    const samples=examList.filter(e=>e.grades[subj]!=null);const mx=samples.at(-1)!.maxima[subj];if(!mx)continue;
    const latest = scores[scores.length - 1];
    const prev = scores[scores.length - 2];
    const rate = latest / mx;
    const trend = mx===samples.at(-2)!.maxima[subj]? Math.round((latest - prev) * 10) / 10:0;

    if (rate < 0.75) {
      weak.push({ subject: subj, score: latest, max: mx, rate: Math.round(rate * 100) });
      suggestions.push(`【${subj}】得分率仅 ${Math.round(rate * 100)}%，建议多做专项练习，整理易错题。`);
    }
    if (trend > 3) {
      improving.push({ subject: subj, trend });
      if (trend > 8) suggestions.push(`【${subj}】大幅提升 +${trend} 分，保持节奏！`);
    } else if (trend < -3) {
      declining.push({ subject: subj, trend });
      suggestions.push(`【${subj}】下降了 ${Math.abs(trend)} 分，需回顾近期知识点，找出薄弱环节。`);
    }
  }

  if (!suggestions.length) suggestions.push("成绩整体稳定，继续保持！可针对薄弱科目进行专项强化。");

  res.json({ suggestions, weak, improving, declining });
});

export default router;
