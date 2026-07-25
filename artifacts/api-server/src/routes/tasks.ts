import { Router } from "express";
import { db, tasksTable, subjectsTable } from "@workspace/db";
import { eq, and, sql } from "drizzle-orm";
import {
  CreateTaskBody,
  UpdateTaskBody,
  UpdateTaskParams,
  DeleteTaskParams,
  GetTaskParams,
  ToggleTaskCompleteBody,
  ToggleTaskCompleteParams,
  ListTasksQueryParams,
} from "@workspace/api-zod";
import { requireAuth, requireNotGuest } from "../middlewares/auth";

const router = Router();

function formatTask(task: typeof tasksTable.$inferSelect, subject?: typeof subjectsTable.$inferSelect | null) {
  return {
    id: task.id,
    title: task.title,
    description: task.description ?? null,
    date: task.date,
    completed: task.completed,
    priority: task.priority,
    subjectId: task.subjectId ?? null,
    subjectName: subject?.name ?? null,
    subjectColor: subject?.color ?? null,
    createdAt: task.createdAt.toISOString(),
  };
}

router.get("/tasks", requireAuth, async (req, res) => {
  const userId = req.currentUser!.id;
  const parsed = ListTasksQueryParams.safeParse({
    date: req.query.date,
    subject_id: req.query.subject_id ? Number(req.query.subject_id) : undefined,
  });

  const rows = await db
    .select({ task: tasksTable, subject: subjectsTable })
    .from(tasksTable)
    .leftJoin(subjectsTable, eq(tasksTable.subjectId, subjectsTable.id))
    .where(
      and(
        eq(tasksTable.userId, userId),
        parsed.success && parsed.data.date ? eq(tasksTable.date, parsed.data.date) : undefined,
        parsed.success && parsed.data.subject_id ? eq(tasksTable.subjectId, parsed.data.subject_id) : undefined,
      )
    )
    .orderBy(tasksTable.createdAt);

  res.json(rows.map(r => formatTask(r.task, r.subject)));
});

router.post("/tasks", requireAuth, requireNotGuest, async (req, res) => {
  const userId = req.currentUser!.id;
  const parsed = CreateTaskBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }
  const { title, description, date, priority, subjectId } = parsed.data;
  const [task] = await db.insert(tasksTable).values({
    userId,
    title,
    description: description ?? undefined,
    date,
    priority: priority ?? "medium",
    subjectId: subjectId ?? undefined,
  }).returning();

  let subject = null;
  if (task.subjectId) {
    [subject] = await db.select().from(subjectsTable).where(eq(subjectsTable.id, task.subjectId));
  }

  res.status(201).json(formatTask(task, subject));
});

router.get("/tasks/:id", requireAuth, async (req, res) => {
  const userId = req.currentUser!.id;
  const parsed = GetTaskParams.safeParse({ id: Number(req.params.id) });
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }
  const [row] = await db
    .select({ task: tasksTable, subject: subjectsTable })
    .from(tasksTable)
    .leftJoin(subjectsTable, eq(tasksTable.subjectId, subjectsTable.id))
    .where(and(eq(tasksTable.id, parsed.data.id), eq(tasksTable.userId, userId)));

  if (!row) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  res.json(formatTask(row.task, row.subject));
});

router.patch("/tasks/:id", requireAuth, requireNotGuest, async (req, res) => {
  const userId = req.currentUser!.id;
  const parsedParams = UpdateTaskParams.safeParse({ id: Number(req.params.id) });
  const parsedBody = UpdateTaskBody.safeParse(req.body);
  if (!parsedParams.success || !parsedBody.success) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }

  const updates: Record<string, unknown> = {};
  const body = parsedBody.data;
  if (body.title !== undefined) updates.title = body.title;
  if (body.description !== undefined) updates.description = body.description;
  if (body.date !== undefined) updates.date = body.date;
  if (body.priority !== undefined) updates.priority = body.priority;
  if ("subjectId" in body) updates.subjectId = body.subjectId;

  // Guard: nothing to update
  if (Object.keys(updates).length === 0) {
    res.status(400).json({ error: "No fields to update" });
    return;
  }

  const [task] = await db.update(tasksTable).set(updates)
    .where(and(eq(tasksTable.id, parsedParams.data.id), eq(tasksTable.userId, userId)))
    .returning();
  if (!task) {
    res.status(404).json({ error: "Not found" });
    return;
  }

  let subject = null;
  if (task.subjectId) {
    [subject] = await db.select().from(subjectsTable).where(eq(subjectsTable.id, task.subjectId));
  }
  res.json(formatTask(task, subject));
});

router.delete("/tasks/:id", requireAuth, requireNotGuest, async (req, res) => {
  const userId = req.currentUser!.id;
  const parsed = DeleteTaskParams.safeParse({ id: Number(req.params.id) });
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }
  await db.delete(tasksTable).where(and(eq(tasksTable.id, parsed.data.id), eq(tasksTable.userId, userId)));
  res.status(204).end();
});

router.patch("/tasks/:id/complete", requireAuth, requireNotGuest, async (req, res) => {
  const userId = req.currentUser!.id;
  const parsedParams = ToggleTaskCompleteParams.safeParse({ id: Number(req.params.id) });
  const parsedBody = ToggleTaskCompleteBody.safeParse(req.body);
  if (!parsedParams.success || !parsedBody.success) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }

  const [task] = await db
    .update(tasksTable)
    .set({ completed: parsedBody.data.completed })
    .where(and(eq(tasksTable.id, parsedParams.data.id), eq(tasksTable.userId, userId)))
    .returning();

  if (!task) {
    res.status(404).json({ error: "Not found" });
    return;
  }

  let subject = null;
  if (task.subjectId) {
    [subject] = await db.select().from(subjectsTable).where(eq(subjectsTable.id, task.subjectId));
  }
  res.json(formatTask(task, subject));
});

export default router;
