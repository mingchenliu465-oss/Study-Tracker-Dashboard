import { pgTable, text, serial, timestamp, integer } from "drizzle-orm/pg-core";

export const examsTable = pgTable("grade_exams", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  date: text("date").notNull(),
  examType: text("exam_type").notNull().default("月考"),
  classRank: integer("class_rank"),
  gradeRank: integer("grade_rank"),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type Exam = typeof examsTable.$inferSelect;
export type NewExam = typeof examsTable.$inferInsert;
