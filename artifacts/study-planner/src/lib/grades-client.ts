const BASE = "/grades-api";

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...init,
  });
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
  return res.json() as Promise<T>;
}

export const SUBJECTS = ["语文", "数学", "英语", "物理", "化学", "生物"] as const;
export type Subject = string;

export const MAX_SCORES: Record<Subject, number> = {
  语文: 150, 数学: 150, 英语: 150,
  物理: 100, 化学: 100, 生物: 100,
};
export const TOTAL_MAX = 750;

export type GradeMap = Record<Subject, number>;

export interface Exam {
  maxima:GradeMap; totalMax:number; locked:boolean;
  id: number;
  name: string;
  date: string;
  exam_type: string;
  class_rank: number | null;
  grade_rank: number | null;
  notes: string | null;
  grades: GradeMap;
  total: number;
}

export interface SubjectStat {
  subject: Subject;
  max_score: number;
  scores: number[];
  avg: number;
  max: number;
  min: number;
  latest: number;
  trend: number;
}

export interface StatsResponse {
  exams: Exam[];
  subjects: SubjectStat[];
  overview: {
    total_exams: number;
    latest_total: number;
    latest_name: string;
    latest_date: string;
    latest_rank: number | null;
    latest_grade_rank: number | null;
    prev_total: number | null;
    progress: number;
    total_max: number;
  };
}

export interface AnalysisResponse {
  suggestions: string[];
  weak: { subject: string; score: number; max: number; rate: number }[];
  improving: { subject: string; trend: number }[];
  declining: { subject: string; trend: number }[];
}

export interface ExamCreatePayload {
  name: string;
  date: string;
  exam_type: string;
  class_rank?: number | null;
  grade_rank?: number | null;
  notes?: string | null;
  grades: { subject: string; score: number }[];
}

// ── API calls ────────────────────────────────────────────────────────────────
export const gradesApi = {
  listExams: () => req<Exam[]>("/exams"),
  getExam: (id: number) => req<Exam>(`/exams/${id}`),
  createExam: (body: ExamCreatePayload) =>
    req<Exam>("/exams", { method: "POST", body: JSON.stringify(body) }),
  updateExam: (id: number, body: Partial<ExamCreatePayload>) =>
    req<Exam>(`/exams/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  deleteExam: (id: number) => req<{ ok: boolean }>(`/exams/${id}`, { method: "DELETE" }),
  getStats: () => req<StatsResponse>("/stats"),
  getAnalysis: () => req<AnalysisResponse>("/analysis"),
};
