import { Router } from "express";
import { db, subjectsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { CreateSubjectBody, UpdateSubjectBody, UpdateSubjectParams, DeleteSubjectParams } from "@workspace/api-zod";

const router = Router();

router.get("/subjects", async (req, res) => {
  const subjects = await db.select().from(subjectsTable).orderBy(subjectsTable.name);
  res.json(subjects.map(s => ({
    id: s.id,
    name: s.name,
    color: s.color,
    createdAt: s.createdAt.toISOString(),
  })));
});

router.post("/subjects", async (req, res) => {
  const parsed = CreateSubjectBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }
  const { name, color } = parsed.data;
  const [subject] = await db.insert(subjectsTable).values({ name, color }).returning();
  res.status(201).json({
    id: subject.id,
    name: subject.name,
    color: subject.color,
    createdAt: subject.createdAt.toISOString(),
  });
});

router.patch("/subjects/:id", async (req, res) => {
  const parsedParams = UpdateSubjectParams.safeParse({ id: Number(req.params.id) });
  const parsedBody = UpdateSubjectBody.safeParse(req.body);
  if (!parsedParams.success || !parsedBody.success) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }
  const { id } = parsedParams.data;
  const updates = parsedBody.data;
  const [subject] = await db.update(subjectsTable).set(updates).where(eq(subjectsTable.id, id)).returning();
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

router.delete("/subjects/:id", async (req, res) => {
  const parsedParams = DeleteSubjectParams.safeParse({ id: Number(req.params.id) });
  if (!parsedParams.success) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }
  await db.delete(subjectsTable).where(eq(subjectsTable.id, parsedParams.data.id));
  res.status(204).end();
});

export default router;
