import { Router } from "express";
import { db, examsTable, examGradesTable } from "@workspace/db";
import { eq, asc } from "drizzle-orm";

const router = Router();

const SUBJECTS = ["语文", "数学", "英语", "物理", "化学", "生物"] as const;
const MAX_SCORES: Record<string, number> = { 语文: 150, 数学: 150, 英语: 150, 物理: 100, 化学: 100, 生物: 100 };
const TOTAL_MAX = 750;

type GradeMap = Record<string, number>;

function buildExamResponse(
  exam: typeof examsTable.$inferSelect,
  gradeRows: { subject: string; score: number }[],
) {
  const grades: GradeMap = {};
  let total = 0;
  for (const g of gradeRows) {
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
    grades,
    total,
  };
}

async function seedIfEmpty() {
  const existing = await db.select().from(examsTable).limit(1);
  if (existing.length > 0) return;

  const seedExams = [
    { name: "2024年9月月考",   date: "2024-09-20", examType: "月考", classRank: 12, notes: "开学第一次月考" },
    { name: "2024年期中考试", date: "2024-10-25", examType: "期中", classRank:  8, notes: "期中考试" },
    { name: "2024年11月月考", date: "2024-11-22", examType: "月考", classRank: 10, notes: "期中后月考" },
    { name: "2024年12月月考", date: "2024-12-20", examType: "月考", classRank:  7, notes: "期末前月考" },
    { name: "2024年期末考试", date: "2025-01-15", examType: "期末", classRank:  6, notes: "期末考试" },
    { name: "2025年2月月考",  date: "2025-02-21", examType: "月考", classRank:  5, notes: "寒假后月考" },
  ] as const;

  const seedScores = [
    [108, 112, 105, 78, 82, 76],
    [115, 128, 118, 85, 88, 80],
    [112, 120, 112, 82, 85, 82],
    [118, 132, 120, 88, 90, 85],
    [120, 138, 125, 90, 92, 88],
    [122, 140, 128, 92, 94, 90],
  ];

  for (let i = 0; i < seedExams.length; i++) {
    const [inserted] = await db.insert(examsTable).values(seedExams[i]).returning();
    for (let j = 0; j < SUBJECTS.length; j++) {
      await db.insert(examGradesTable).values({
        examId: inserted.id,
        subject: SUBJECTS[j],
        score: seedScores[i][j],
      });
    }
  }
}

// Seed on startup (non-blocking)
seedIfEmpty().catch(console.error);

// ── GET /healthz ──────────────────────────────────────────────────────────────
router.get("/healthz", (_req, res) => { res.json({ status: "ok" }); });

// ── GET /exams ────────────────────────────────────────────────────────────────
router.get("/exams", async (_req, res) => {
  const exams = await db.select().from(examsTable).orderBy(asc(examsTable.date));
  const result = await Promise.all(
    exams.map(async (exam) => {
      const grades = await db.select().from(examGradesTable).where(eq(examGradesTable.examId, exam.id));
      return buildExamResponse(exam, grades);
    }),
  );
  res.json(result.reverse()); // newest first
});

// ── GET /exams/:id ────────────────────────────────────────────────────────────
router.get("/exams/:id", async (req, res) => {
  const id = Number(req.params.id);
  const [exam] = await db.select().from(examsTable).where(eq(examsTable.id, id));
  if (!exam) { res.status(404).json({ error: "Not found" }); return; }
  const grades = await db.select().from(examGradesTable).where(eq(examGradesTable.examId, id));
  res.json(buildExamResponse(exam, grades));
});

// ── POST /exams ───────────────────────────────────────────────────────────────
router.post("/exams", async (req, res) => {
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
    name, date,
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
router.put("/exams/:id", async (req, res) => {
  const id = Number(req.params.id);
  const { name, date, exam_type, class_rank, grade_rank, notes, grades } = req.body as {
    name?: string; date?: string; exam_type?: string;
    class_rank?: number | null; grade_rank?: number | null; notes?: string | null;
    grades?: { subject: string; score: number }[];
  };

  const [existing] = await db.select().from(examsTable).where(eq(examsTable.id, id));
  if (!existing) { res.status(404).json({ error: "Not found" }); return; }

  const updates: Partial<typeof examsTable.$inferInsert> = {};
  if (name !== undefined) updates.name = name;
  if (date !== undefined) updates.date = date;
  if (exam_type !== undefined) updates.examType = exam_type;
  if (class_rank !== undefined) updates.classRank = class_rank;
  if (grade_rank !== undefined) updates.gradeRank = grade_rank;
  if (notes !== undefined) updates.notes = notes;

  const [updated] = await db.update(examsTable).set(updates).where(eq(examsTable.id, id)).returning();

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
router.delete("/exams/:id", async (req, res) => {
  const id = Number(req.params.id);
  await db.delete(examGradesTable).where(eq(examGradesTable.examId, id));
  await db.delete(examsTable).where(eq(examsTable.id, id));
  res.json({ ok: true });
});

// ── GET /stats ────────────────────────────────────────────────────────────────
router.get("/stats", async (_req, res) => {
  const exams = await db.select().from(examsTable).orderBy(asc(examsTable.date));
  const examList = await Promise.all(
    exams.map(async (exam) => {
      const grades = await db.select().from(examGradesTable).where(eq(examGradesTable.examId, exam.id));
      return buildExamResponse(exam, grades);
    }),
  );

  const subjectStats = SUBJECTS.map((subj) => {
    const scores = examList.map(e => e.grades[subj]).filter((s): s is number => s != null);
    if (!scores.length) return null;
    const latest = scores[scores.length - 1];
    const prev = scores.length >= 2 ? scores[scores.length - 2] : null;
    return {
      subject: subj,
      max_score: MAX_SCORES[subj],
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
      total_max: TOTAL_MAX,
    },
  });
});

// ── GET /analysis ─────────────────────────────────────────────────────────────
router.get("/analysis", async (_req, res) => {
  const exams = await db.select().from(examsTable).orderBy(asc(examsTable.date));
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

  for (const subj of SUBJECTS) {
    const scores = examList.map(e => e.grades[subj]).filter((s): s is number => s != null);
    if (scores.length < 2) continue;
    const mx = MAX_SCORES[subj];
    const latest = scores[scores.length - 1];
    const prev = scores[scores.length - 2];
    const rate = latest / mx;
    const trend = Math.round((latest - prev) * 10) / 10;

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
