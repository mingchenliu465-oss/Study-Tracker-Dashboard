import { Router } from "express";
import { db, studySessionsTable, subjectsTable } from "@workspace/db";
import { eq, desc, and } from "drizzle-orm";
import {
  CreateSessionBody,
  DeleteSessionParams,
  ListSessionsQueryParams,
} from "@workspace/api-zod";
import { requireAuth, requireNotGuest } from "../middlewares/auth";

const router = Router();

function formatSession(session: typeof studySessionsTable.$inferSelect, subject?: typeof subjectsTable.$inferSelect | null) {
  return {
    id: session.id,
    subjectId: session.subjectId ?? null,
    subjectName: subject?.name ?? null,
    subjectColor: subject?.color ?? null,
    durationMinutes: session.durationMinutes,
    notes: session.notes ?? null,
    startedAt: session.startedAt.toISOString(),
    createdAt: session.createdAt.toISOString(),
  };
}

router.get("/sessions", requireAuth, async (req, res) => {
  const userId = req.currentUser!.id;
  const parsed = ListSessionsQueryParams.safeParse({
    subject_id: req.query.subject_id ? Number(req.query.subject_id) : undefined,
    limit: req.query.limit ? Number(req.query.limit) : undefined,
  });

  let query = db
    .select({ session: studySessionsTable, subject: subjectsTable })
    .from(studySessionsTable)
    .leftJoin(subjectsTable, eq(studySessionsTable.subjectId, subjectsTable.id))
    .orderBy(desc(studySessionsTable.startedAt))
    .$dynamic();

  const conditions = [eq(studySessionsTable.userId, userId)];
  if (parsed.success && parsed.data.subject_id) {
    conditions.push(eq(studySessionsTable.subjectId, parsed.data.subject_id) as any);
  }
  query = query.where(and(...conditions));

  if (parsed.success && parsed.data.limit) {
    query = query.limit(parsed.data.limit);
  }

  const rows = await query;
  res.json(rows.map(r => formatSession(r.session, r.subject)));
});

router.post("/sessions", requireAuth, requireNotGuest, async (req, res) => {
  const userId = req.currentUser!.id;
  const parsed = CreateSessionBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }
  const { subjectId, durationMinutes, notes, startedAt } = parsed.data;
  const [session] = await db.insert(studySessionsTable).values({
    userId,
    subjectId: subjectId ?? undefined,
    durationMinutes,
    notes: notes ?? undefined,
    startedAt: new Date(startedAt),
  }).returning();

  let subject = null;
  if (session.subjectId) {
    [subject] = await db.select().from(subjectsTable).where(eq(subjectsTable.id, session.subjectId));
  }
  res.status(201).json(formatSession(session, subject));
});

router.delete("/sessions/:id", requireAuth, requireNotGuest, async (req, res) => {
  const userId = req.currentUser!.id;
  const parsed = DeleteSessionParams.safeParse({ id: Number(req.params.id) });
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }
  await db.delete(studySessionsTable).where(
    and(eq(studySessionsTable.id, parsed.data.id), eq(studySessionsTable.userId, userId))
  );
  res.status(204).end();
});

export default router;
