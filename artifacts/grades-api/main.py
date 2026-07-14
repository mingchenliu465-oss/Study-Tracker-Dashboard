from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional
import sqlite3
import os

app = FastAPI(title="Grades API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

DB_PATH = os.path.join(os.path.dirname(__file__), "grades.db")

SUBJECTS = ["语文", "数学", "英语", "物理", "化学", "生物"]
MAX_SCORES = {"语文": 150, "数学": 150, "英语": 150, "物理": 100, "化学": 100, "生物": 100}
TOTAL_MAX = sum(MAX_SCORES.values())  # 750


def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def init_db():
    conn = get_db()
    conn.executescript("""
        CREATE TABLE IF NOT EXISTS exams (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            date TEXT NOT NULL,
            exam_type TEXT NOT NULL DEFAULT '月考',
            class_rank INTEGER,
            notes TEXT,
            created_at TEXT DEFAULT (datetime('now'))
        );
        CREATE TABLE IF NOT EXISTS grades (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            exam_id INTEGER NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
            subject TEXT NOT NULL,
            score REAL NOT NULL
        );
    """)
    conn.commit()
    count = conn.execute("SELECT COUNT(*) FROM exams").fetchone()[0]
    if count == 0:
        _seed(conn)
    conn.close()


def _seed(conn):
    exams = [
        ("2024年9月月考",   "2024-09-20", "月考", 12, "开学第一次月考"),
        ("2024年期中考试", "2024-10-25", "期中",  8,  "期中考试"),
        ("2024年11月月考", "2024-11-22", "月考", 10,  "期中后月考"),
        ("2024年12月月考", "2024-12-20", "月考",  7,  "期末前月考"),
        ("2024年期末考试", "2025-01-15", "期末",  6,  "期末考试"),
        ("2025年2月月考",  "2025-02-21", "月考",  5,  "寒假后月考"),
    ]
    scores = [
        [108, 112, 105, 78, 82, 76],
        [115, 128, 118, 85, 88, 80],
        [112, 120, 112, 82, 85, 82],
        [118, 132, 120, 88, 90, 85],
        [120, 138, 125, 90, 92, 88],
        [122, 140, 128, 92, 94, 90],
    ]
    for i, exam in enumerate(exams):
        cur = conn.execute(
            "INSERT INTO exams (name, date, exam_type, class_rank, notes) VALUES (?,?,?,?,?)", exam
        )
        eid = cur.lastrowid
        for j, subj in enumerate(SUBJECTS):
            conn.execute("INSERT INTO grades (exam_id, subject, score) VALUES (?,?,?)", (eid, subj, scores[i][j]))
    conn.commit()


def _row(exam, grade_rows):
    d = dict(exam)
    d["grades"] = {g["subject"]: g["score"] for g in grade_rows}
    d["total"] = sum(g["score"] for g in grade_rows)
    return d


# ── startup ──────────────────────────────────────────────────────────────────
@app.on_event("startup")
def startup():
    init_db()


# ── health ───────────────────────────────────────────────────────────────────
@app.get("/grades-api/healthz")
def healthz():
    return {"status": "ok"}


# ── exams ────────────────────────────────────────────────────────────────────
@app.get("/grades-api/exams")
def list_exams():
    conn = get_db()
    exams = conn.execute("SELECT * FROM exams ORDER BY date DESC").fetchall()
    result = []
    for e in exams:
        gs = conn.execute("SELECT subject, score FROM grades WHERE exam_id=?", (e["id"],)).fetchall()
        result.append(_row(e, gs))
    conn.close()
    return result


@app.get("/grades-api/exams/{eid}")
def get_exam(eid: int):
    conn = get_db()
    e = conn.execute("SELECT * FROM exams WHERE id=?", (eid,)).fetchone()
    if not e:
        raise HTTPException(404, "Not found")
    gs = conn.execute("SELECT subject, score FROM grades WHERE exam_id=?", (eid,)).fetchall()
    conn.close()
    return _row(e, gs)


class GradeIn(BaseModel):
    subject: str
    score: float


class ExamCreate(BaseModel):
    name: str
    date: str
    exam_type: str = "月考"
    class_rank: Optional[int] = None
    notes: Optional[str] = None
    grades: list[GradeIn]


class ExamUpdate(BaseModel):
    name: Optional[str] = None
    date: Optional[str] = None
    exam_type: Optional[str] = None
    class_rank: Optional[int] = None
    notes: Optional[str] = None
    grades: Optional[list[GradeIn]] = None


@app.post("/grades-api/exams", status_code=201)
def create_exam(body: ExamCreate):
    conn = get_db()
    cur = conn.execute(
        "INSERT INTO exams (name, date, exam_type, class_rank, notes) VALUES (?,?,?,?,?)",
        (body.name, body.date, body.exam_type, body.class_rank, body.notes),
    )
    eid = cur.lastrowid
    for g in body.grades:
        conn.execute("INSERT INTO grades (exam_id, subject, score) VALUES (?,?,?)", (eid, g.subject, g.score))
    conn.commit()
    e = conn.execute("SELECT * FROM exams WHERE id=?", (eid,)).fetchone()
    gs = conn.execute("SELECT subject, score FROM grades WHERE exam_id=?", (eid,)).fetchall()
    conn.close()
    return _row(e, gs)


@app.put("/grades-api/exams/{eid}")
def update_exam(eid: int, body: ExamUpdate):
    conn = get_db()
    if not conn.execute("SELECT id FROM exams WHERE id=?", (eid,)).fetchone():
        raise HTTPException(404, "Not found")
    upd = {k: v for k, v in body.model_dump(exclude={"grades"}).items() if v is not None}
    if upd:
        sets = ", ".join(f"{k}=?" for k in upd)
        conn.execute(f"UPDATE exams SET {sets} WHERE id=?", (*upd.values(), eid))
    if body.grades is not None:
        conn.execute("DELETE FROM grades WHERE exam_id=?", (eid,))
        for g in body.grades:
            conn.execute("INSERT INTO grades (exam_id, subject, score) VALUES (?,?,?)", (eid, g.subject, g.score))
    conn.commit()
    e = conn.execute("SELECT * FROM exams WHERE id=?", (eid,)).fetchone()
    gs = conn.execute("SELECT subject, score FROM grades WHERE exam_id=?", (eid,)).fetchall()
    conn.close()
    return _row(e, gs)


@app.delete("/grades-api/exams/{eid}")
def delete_exam(eid: int):
    conn = get_db()
    conn.execute("DELETE FROM grades WHERE exam_id=?", (eid,))
    conn.execute("DELETE FROM exams WHERE id=?", (eid,))
    conn.commit()
    conn.close()
    return {"ok": True}


# ── stats ─────────────────────────────────────────────────────────────────────
@app.get("/grades-api/stats")
def get_stats():
    conn = get_db()
    exams = conn.execute("SELECT * FROM exams ORDER BY date ASC").fetchall()
    exam_list = []
    for e in exams:
        gs = conn.execute("SELECT subject, score FROM grades WHERE exam_id=?", (e["id"],)).fetchall()
        exam_list.append(_row(e, gs))
    conn.close()

    subject_stats = []
    for subj in SUBJECTS:
        scores = [ex["grades"].get(subj) for ex in exam_list if subj in ex["grades"]]
        if not scores:
            continue
        subject_stats.append({
            "subject": subj,
            "max_score": MAX_SCORES[subj],
            "scores": scores,
            "avg": round(sum(scores) / len(scores), 1),
            "max": max(scores),
            "min": min(scores),
            "latest": scores[-1],
            "trend": round(scores[-1] - scores[-2], 1) if len(scores) >= 2 else 0,
        })

    latest = exam_list[-1] if exam_list else None
    prev = exam_list[-2] if len(exam_list) >= 2 else None

    return {
        "exams": exam_list,
        "subjects": subject_stats,
        "overview": {
            "total_exams": len(exam_list),
            "latest_total": latest["total"] if latest else 0,
            "latest_name": latest["name"] if latest else "",
            "latest_date": latest["date"] if latest else "",
            "latest_rank": latest.get("class_rank") if latest else None,
            "prev_total": prev["total"] if prev else None,
            "progress": round(latest["total"] - prev["total"], 1) if (latest and prev) else 0,
            "total_max": TOTAL_MAX,
        },
    }


# ── analysis ──────────────────────────────────────────────────────────────────
@app.get("/grades-api/analysis")
def get_analysis():
    conn = get_db()
    exams = conn.execute("SELECT * FROM exams ORDER BY date ASC").fetchall()
    exam_list = []
    for e in exams:
        gs = conn.execute("SELECT subject, score FROM grades WHERE exam_id=?", (e["id"],)).fetchall()
        exam_list.append(_row(e, gs))
    conn.close()

    if len(exam_list) < 2:
        return {"suggestions": ["数据不足，至少需要两次考试才能分析趋势。"], "weak": [], "improving": [], "declining": []}

    suggestions, weak, improving, declining = [], [], [], []

    for subj in SUBJECTS:
        scores = [ex["grades"].get(subj) for ex in exam_list if subj in ex["grades"]]
        if len(scores) < 2:
            continue
        mx = MAX_SCORES[subj]
        rate = scores[-1] / mx
        trend = scores[-1] - scores[-2]

        if rate < 0.75:
            weak.append({"subject": subj, "score": scores[-1], "max": mx, "rate": round(rate * 100)})
            suggestions.append(f"【{subj}】得分率仅 {round(rate*100)}%，建议多做专项练习，整理易错题。")

        if trend > 3:
            improving.append({"subject": subj, "trend": round(trend, 1)})
            if trend > 8:
                suggestions.append(f"【{subj}】大幅提升 +{round(trend,1)} 分，保持节奏！")
        elif trend < -3:
            declining.append({"subject": subj, "trend": round(trend, 1)})
            suggestions.append(f"【{subj}】下降了 {abs(round(trend,1))} 分，需回顾近期知识点，找出薄弱环节。")

    if not suggestions:
        suggestions.append("成绩整体稳定，继续保持！可针对薄弱科目进行专项强化。")

    return {"suggestions": suggestions, "weak": weak, "improving": improving, "declining": declining}
