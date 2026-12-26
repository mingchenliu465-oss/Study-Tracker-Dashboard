import { randomUUID } from "node:crypto";
import { Router, Request, Response } from "express";
import bcrypt from "bcryptjs";
import { db, usersTable, tasksTable, subjectsTable, studySessionsTable, examsTable } from "@workspace/db";
import { eq, isNull } from "drizzle-orm";
import { logger } from "../lib/logger";

const router = Router();

// ── Seed: runs once at startup ─────────────────────────────────────────────────
// Creates owner + guest accounts and migrates all pre-existing data to owner.

const OWNER_USERNAME = "owner";
const OWNER_DEFAULT_PASSWORD = process.env.INITIAL_OWNER_PASSWORD || randomUUID();
const GUEST_USERNAME = "guest";
const GUEST_PASSWORD = "demo";

async function initializeSystem() {
  const existing = await db.select().from(usersTable).limit(1);
  if (existing.length > 0) return; // already initialized

  logger.info("First-run: initializing user accounts and migrating data…");

  // Create owner
  const ownerHash = await bcrypt.hash(OWNER_DEFAULT_PASSWORD, 10);
  const [owner] = await db.insert(usersTable).values({
    username: OWNER_USERNAME,
    passwordHash: ownerHash,
    role: "owner",
  }).returning();

  // Create guest
  const guestHash = await bcrypt.hash(GUEST_PASSWORD, 10);
  const [guest] = await db.insert(usersTable).values({
    username: GUEST_USERNAME,
    passwordHash: guestHash,
    role: "guest",
  }).returning();

  // ── Migrate all pre-existing data to owner ────────────────────────────────
  await db.update(subjectsTable).set({ userId: owner.id }).where(isNull(subjectsTable.userId));
  await db.update(tasksTable).set({ userId: owner.id }).where(isNull(tasksTable.userId));
  await db.update(studySessionsTable).set({ userId: owner.id }).where(isNull(studySessionsTable.userId));
  await db.update(examsTable).set({ userId: owner.id }).where(isNull(examsTable.userId));
  logger.info(`Migrated all existing data to owner (id=${owner.id})`);

  // ── Seed guest demo data ───────────────────────────────────────────────────
  const DEMO_SUBJECTS = [
    { name: "数学", color: "#4F46E5" },
    { name: "语文", color: "#EC4899" },
    { name: "英语", color: "#10B981" },
    { name: "物理", color: "#F59E0B" },
    { name: "化学", color: "#EF4444" },
    { name: "生物", color: "#8B5CF6" },
  ];

  const insertedSubjects = [];
  for (const s of DEMO_SUBJECTS) {
    const [sub] = await db.insert(subjectsTable).values({ ...s, userId: guest.id }).returning();
    insertedSubjects.push(sub);
  }
  const [math, chinese, english, physics] = insertedSubjects;

  // Demo tasks
  const today = new Date().toISOString().split("T")[0];
  const tomorrow = new Date(Date.now() + 86400000).toISOString().split("T")[0];
  await db.insert(tasksTable).values([
    { userId: guest.id, title: "完成数学导数练习题", date: today, priority: "high", subjectId: math.id },
    { userId: guest.id, title: "背英语Unit 5单词", date: today, priority: "medium", subjectId: english.id, completed: true },
    { userId: guest.id, title: "阅读语文古诗鉴赏", date: today, priority: "medium", subjectId: chinese.id },
    { userId: guest.id, title: "整理物理错题本", date: tomorrow, priority: "high", subjectId: physics.id },
    { userId: guest.id, title: "预习化学有机反应", date: tomorrow, priority: "low", subjectId: insertedSubjects[4].id },
    { userId: guest.id, title: "复习生物细胞分裂", date: tomorrow, priority: "medium", subjectId: insertedSubjects[5].id, completed: true },
  ]);

  // Demo study sessions (last 7 days)
  const daysAgo = (n: number) => new Date(Date.now() - n * 86400000);
  await db.insert(studySessionsTable).values([
    { userId: guest.id, subjectId: math.id, durationMinutes: 50, notes: "导数专项练习", startedAt: daysAgo(0) },
    { userId: guest.id, subjectId: english.id, durationMinutes: 25, notes: "听力训练", startedAt: daysAgo(1) },
    { userId: guest.id, subjectId: chinese.id, durationMinutes: 25, notes: "作文写作练习", startedAt: daysAgo(2) },
    { userId: guest.id, subjectId: physics.id, durationMinutes: 50, notes: "电磁感应", startedAt: daysAgo(3) },
    { userId: guest.id, subjectId: math.id, durationMinutes: 50, notes: "函数综合复习", startedAt: daysAgo(4) },
    { userId: guest.id, subjectId: english.id, durationMinutes: 25, notes: "阅读理解", startedAt: daysAgo(5) },
  ]);

  // Demo exam records
  const DEMO_EXAMS = [
    { name: "高一上期中考试", date: "2025-10-25", examType: "期中", classRank: 15, gradeRank: 180 },
    { name: "高一上期末考试", date: "2026-01-15", examType: "期末", classRank: 12, gradeRank: 145 },
    { name: "高一下第一次月考", date: "2026-03-20", examType: "月考", classRank: 10, gradeRank: 120 },
  ];
  const DEMO_SCORES = [
    [108, 112, 105, 78, 82, 76],
    [115, 128, 118, 85, 88, 80],
    [120, 135, 122, 88, 90, 85],
  ];
  const { examGradesTable } = await import("@workspace/db");
  const SUBJECTS_ORDER = ["语文", "数学", "英语", "物理", "化学", "生物"];
  for (let i = 0; i < DEMO_EXAMS.length; i++) {
    const [exam] = await db.insert(examsTable).values({ ...DEMO_EXAMS[i], userId: guest.id }).returning();
    for (let j = 0; j < SUBJECTS_ORDER.length; j++) {
      await db.insert(examGradesTable).values({ examId: exam.id, subject: SUBJECTS_ORDER[j], score: DEMO_SCORES[i][j] });
    }
  }

  logger.info(`Guest demo data seeded (id=${guest.id})`);
}

// Non-blocking startup init
initializeSystem().catch((err) => logger.error(err, "Failed to initialize user system"));

// ── GET /api/auth/me ───────────────────────────────────────────────────────────
router.get("/me", (req: Request, res: Response) => {
  if (!req.currentUser) {
    res.status(401).json({ error: "Not logged in" });
    return;
  }
  res.json({ id: req.currentUser.id, username: req.currentUser.username, role: req.currentUser.role });
});

// ── POST /api/auth/login ───────────────────────────────────────────────────────
router.post("/login", async (req: Request, res: Response) => {
  const { username, password } = req.body as { username?: string; password?: string };
  if (!username || !password) {
    res.status(400).json({ error: "Username and password are required" });
    return;
  }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.username, username.trim()));
  if (!user) {
    res.status(401).json({ error: "用户名或密码错误" });
    return;
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    res.status(401).json({ error: "用户名或密码错误" });
    return;
  }

  // Set signed cookie — valid for 7 days
  res.cookie("uid", String(user.id), {
    signed: true,
    httpOnly: true,
    sameSite: "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  res.json({ id: user.id, username: user.username, role: user.role });
});

// ── POST /api/auth/register ───────────────────────────────────────────────────
router.post("/register", async (req: Request, res: Response) => {
  const { username, password } = req.body as { username?: string; password?: string };

  if (!username || !password) {
    res.status(400).json({ error: "用户名和密码不能为空" });
    return;
  }

  const trimmed = username.trim().toLowerCase();

  // Reserved usernames
  if (trimmed === "guest" || trimmed === "owner") {
    res.status(400).json({ error: "该用户名不可用，请换一个" });
    return;
  }

  if (trimmed.length < 2 || trimmed.length > 32) {
    res.status(400).json({ error: "用户名长度需在 2-32 个字符之间" });
    return;
  }

  if (password.length < 6) {
    res.status(400).json({ error: "密码至少需要 6 个字符" });
    return;
  }

  // Check uniqueness
  const [existing] = await db.select().from(usersTable).where(eq(usersTable.username, trimmed));
  if (existing) {
    res.status(409).json({ error: "用户名已被使用，请换一个" });
    return;
  }

  const hash = await bcrypt.hash(password, 10);
  const [newUser] = await db.insert(usersTable).values({
    username: trimmed,
    passwordHash: hash,
    role: "user",
  }).returning();

  // Auto-login after registration
  res.cookie("uid", String(newUser.id), {
    signed: true,
    httpOnly: true,
    sameSite: "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  res.status(201).json({ id: newUser.id, username: newUser.username, role: newUser.role });
});

// ── POST /api/auth/logout ──────────────────────────────────────────────────────
router.post("/logout", (_req: Request, res: Response) => {
  res.clearCookie("uid");
  res.json({ ok: true });
});

export default router;
