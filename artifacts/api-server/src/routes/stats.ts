import { Router } from "express";
import { db, studySessionsTable, tasksTable, subjectsTable } from "@workspace/db";
import { eq, sql, and, gte, count } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth";

const router = Router();

router.get("/stats/overview", requireAuth, async (req, res) => {
  const userId = req.currentUser!.id;

  const [sessionStats] = await db
    .select({
      totalMinutes: sql<number>`coalesce(sum(${studySessionsTable.durationMinutes}), 0)`,
      totalSessions: count(studySessionsTable.id),
    })
    .from(studySessionsTable)
    .where(eq(studySessionsTable.userId, userId));

  const [taskStats] = await db
    .select({
      totalCompleted: sql<number>`coalesce(sum(case when ${tasksTable.completed} then 1 else 0 end), 0)`,
      totalPending: sql<number>`coalesce(sum(case when not ${tasksTable.completed} then 1 else 0 end), 0)`,
    })
    .from(tasksTable)
    .where(eq(tasksTable.userId, userId));

  const streakRows = await db
    .select({ date: sql<string>`date(${studySessionsTable.startedAt})` })
    .from(studySessionsTable)
    .where(eq(studySessionsTable.userId, userId))
    .groupBy(sql`date(${studySessionsTable.startedAt})`)
    .orderBy(sql`date(${studySessionsTable.startedAt}) desc`);

  let streak = 0;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  for (let i = 0; i < streakRows.length; i++) {
    const rowDate = new Date(streakRows[i].date);
    rowDate.setHours(0, 0, 0, 0);
    const expected = new Date(today);
    expected.setDate(today.getDate() - i);
    if (rowDate.getTime() === expected.getTime()) streak++;
    else break;
  }

  res.json({
    totalStudyMinutes: Number(sessionStats?.totalMinutes ?? 0),
    totalSessions: Number(sessionStats?.totalSessions ?? 0),
    totalTasksCompleted: Number(taskStats?.totalCompleted ?? 0),
    totalTasksPending: Number(taskStats?.totalPending ?? 0),
    currentStreak: streak,
  });
});

router.get("/stats/subjects", requireAuth, async (req, res) => {
  const userId = req.currentUser!.id;

  const sessionStats = await db
    .select({
      subjectId: studySessionsTable.subjectId,
      totalMinutes: sql<number>`coalesce(sum(${studySessionsTable.durationMinutes}), 0)`,
      sessionCount: count(studySessionsTable.id),
    })
    .from(studySessionsTable)
    .where(and(eq(studySessionsTable.userId, userId), sql`${studySessionsTable.subjectId} is not null`))
    .groupBy(studySessionsTable.subjectId);

  const taskStats = await db
    .select({
      subjectId: tasksTable.subjectId,
      tasksCompleted: sql<number>`coalesce(sum(case when ${tasksTable.completed} then 1 else 0 end), 0)`,
    })
    .from(tasksTable)
    .where(and(eq(tasksTable.userId, userId), sql`${tasksTable.subjectId} is not null`))
    .groupBy(tasksTable.subjectId);

  const subjects = await db.select().from(subjectsTable).where(eq(subjectsTable.userId, userId));

  const result = subjects.map(subject => {
    const sess = sessionStats.find(s => s.subjectId === subject.id);
    const task = taskStats.find(t => t.subjectId === subject.id);
    return {
      subjectId: subject.id,
      subjectName: subject.name,
      subjectColor: subject.color,
      totalMinutes: Number(sess?.totalMinutes ?? 0),
      sessionCount: Number(sess?.sessionCount ?? 0),
      tasksCompleted: Number(task?.tasksCompleted ?? 0),
    };
  }).filter(s => s.totalMinutes > 0 || s.tasksCompleted > 0 || s.sessionCount > 0);

  res.json(result);
});

router.get("/stats/daily", requireAuth, async (req, res) => {
  const userId = req.currentUser!.id;

  const rows = await db
    .select({
      date: sql<string>`date(${studySessionsTable.startedAt})`,
      totalMinutes: sql<number>`coalesce(sum(${studySessionsTable.durationMinutes}), 0)`,
      sessionCount: count(studySessionsTable.id),
    })
    .from(studySessionsTable)
    .where(
      and(
        eq(studySessionsTable.userId, userId),
        gte(studySessionsTable.startedAt, sql`now() - interval '7 days'`)
      )
    )
    .groupBy(sql`date(${studySessionsTable.startedAt})`)
    .orderBy(sql`date(${studySessionsTable.startedAt})`);

  const result = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split("T")[0];
    const row = rows.find(r => r.date === dateStr);
    result.push({ date: dateStr, totalMinutes: row ? Number(row.totalMinutes) : 0, sessionCount: row ? Number(row.sessionCount) : 0 });
  }

  res.json(result);
});

router.get("/stats/today", requireAuth, async (req, res) => {
  const userId = req.currentUser!.id;
  const todayStr = new Date().toISOString().split("T")[0];

  const [taskStats] = await db
    .select({
      tasksTotal: count(tasksTable.id),
      tasksCompleted: sql<number>`coalesce(sum(case when ${tasksTable.completed} then 1 else 0 end), 0)`,
    })
    .from(tasksTable)
    .where(and(eq(tasksTable.userId, userId), eq(tasksTable.date, todayStr)));

  const [sessionStats] = await db
    .select({
      studyMinutesToday: sql<number>`coalesce(sum(${studySessionsTable.durationMinutes}), 0)`,
      sessionsToday: count(studySessionsTable.id),
    })
    .from(studySessionsTable)
    .where(and(eq(studySessionsTable.userId, userId), sql`date(${studySessionsTable.startedAt}) = ${todayStr}`));

  res.json({
    tasksTotal: Number(taskStats?.tasksTotal ?? 0),
    tasksCompleted: Number(taskStats?.tasksCompleted ?? 0),
    studyMinutesToday: Number(sessionStats?.studyMinutesToday ?? 0),
    sessionsToday: Number(sessionStats?.sessionsToday ?? 0),
  });
});

export default router;
