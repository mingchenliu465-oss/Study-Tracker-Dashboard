import { jsonb, pgTable, serial, integer, text, real } from "drizzle-orm/pg-core";
import { examsTable } from "./exams";

export const examGradesTable = pgTable("grade_scores", {
  id: serial("id").primaryKey(),
  examId: integer("exam_id").notNull().references(() => examsTable.id, { onDelete: "cascade" }),
  subject: text("subject").notNull(),
  score: real("score").notNull(),
  maxScore: real("max_score"),
  review: jsonb("review"),
});

export type ExamGrade = typeof examGradesTable.$inferSelect;
export type NewExamGrade = typeof examGradesTable.$inferInsert;
