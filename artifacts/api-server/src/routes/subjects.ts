import { Router } from "express";
import { db, subjectsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { CreateSubjectBody, UpdateSubjectBody, UpdateSubjectParams, DeleteSubjectParams } from "@workspace/api-zod";
import { requireAuth, requireNotGuest } from "../middlewares/auth";

const router = Router();

router.get("/subjects", requireAuth, async (req, res) => {
  const userId = req.currentUser!.id;
  const subjects = await db.select().from(subjectsTable)
    .where(eq(subjectsTable.userId, userId))
    .orderBy(subjectsTable.name);
  res.json(subjects.map(s => ({
    id: s.id,
    name: s.name,
    color: s.color,
    createdAt: s.createdAt.toISOString(),
  })));
});

router.post("/subjects", requireAuth, requireNotGuest, async (req, res) => {
  const userId = req.currentUser!.id;
  const parsed = CreateSubjectBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }
  const { name, color } = parsed.data;
  const [subject] = await db.insert(subjectsTable).values({ userId, name, color }).returning();
  res.status(201).json({
    id: subject.id,
    name: subject.name,
    color: subject.color,
    createdAt: subject.createdAt.toISOString(),
  });
});

router.patch("/subjects/:id", requireAuth, requireNotGuest, async (req, res) => {
  const userId = req.currentUser!.id;
  const parsedParams = UpdateSubjectParams.safeParse({ id: Number(req.params.id) });
  const parsedBody = UpdateSubjectBody.safeParse(req.body);
  if (!parsedParams.success || !parsedBody.success) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }
  const { id } = parsedParams.data;
  const updates = parsedBody.data;
  const [subject] = await db.update(subjectsTable).set(updates)
    .where(and(eq(subjectsTable.id, id), eq(subjectsTable.userId, userId)))
    .returning();
  if (!subject) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  res.json({
    id: subject.id,
    name: subject.name,
    color: subject.color,
    createdAt: subject.createdAt.toISOString(),
  });
});

router.delete("/subjects/:id", requireAuth, requireNotGuest, async (req, res) => {
  const userId = req.currentUser!.id;
  const parsedParams = DeleteSubjectParams.safeParse({ id: Number(req.params.id) });
  if (!parsedParams.success) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }
  await db.delete(subjectsTable).where(and(eq(subjectsTable.id, parsedParams.data.id), eq(subjectsTable.userId, userId)));
  res.status(204).end();
});

export default router;
