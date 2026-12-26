import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Pencil, Trash2, Trophy, ChevronDown, ChevronUp } from "lucide-react";
import { format } from "date-fns";
import { zhCN } from "date-fns/locale";

import { Layout } from "@/components/layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

import {
  gradesApi, SUBJECTS, MAX_SCORES, TOTAL_MAX, type Exam, type ExamCreatePayload,
} from "@/lib/grades-client";

const EXAM_TYPES = ["月考", "期中", "期末", "模拟", "联考", "其他"];

const SUBJECT_COLORS: Record<string, string> = {
  语文: "#6366f1", 数学: "#f59e0b", 英语: "#10b981",
  物理: "#3b82f6", 化学: "#ef4444", 生物: "#8b5cf6",
};

type FormScores = Record<string, string>;

interface FormState {
  name: string;
  date: string;
  exam_type: string;
  class_rank: string;
  grade_rank: string;
  notes: string;
  scores: FormScores;
}

const emptyForm = (): FormState => ({
  name: "",
  date: new Date().toISOString().slice(0, 10),
  exam_type: "月考",
  class_rank: "",
  grade_rank: "",
  notes: "",
  scores: Object.fromEntries(SUBJECTS.map(s => [s, ""])),
});

export default function GradesExams() {
  const qc = useQueryClient();
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["grades-exams"] });
    qc.invalidateQueries({ queryKey: ["grades-stats"] });
    qc.invalidateQueries({ queryKey: ["grades-analysis"] });
  };

  const { data: exams, isLoading } = useQuery({ queryKey: ["grades-exams"], queryFn: gradesApi.listExams });

  const createMut = useMutation({ mutationFn: gradesApi.createExam, onSuccess: () => { invalidate(); setOpen(false); } });
  const updateMut = useMutation({ mutationFn: ({ id, body }: { id: number; body: Partial<ExamCreatePayload> }) => gradesApi.updateExam(id, body), onSuccess: () => { invalidate(); setOpen(false); } });
  const deleteMut = useMutation({ mutationFn: gradesApi.deleteExam, onSuccess: () => { invalidate(); setDeleteId(null); } });

  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm());
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [expandedId, setExpandedId] = useState<number | null>(null);

  function openCreate() { setEditId(null); setForm(emptyForm()); setOpen(true); }
  function openEdit(e: Exam) {
    if(e.locked){window.location.assign("/review/index.html");return}
    setEditId(e.id);
    setForm({
      name: e.name, date: e.date, exam_type: e.exam_type,
      class_rank: e.class_rank != null ? String(e.class_rank) : "",
      grade_rank: e.grade_rank != null ? String(e.grade_rank) : "",
      notes: e.notes ?? "",
      scores: Object.fromEntries(SUBJECTS.map(s => [s, String(e.grades[s] ?? "")])),
    });
    setOpen(true);
  }

  function buildPayload(): ExamCreatePayload {
    return {
      name: form.name,
      date: form.date,
      exam_type: form.exam_type,
      class_rank: form.class_rank ? Number(form.class_rank) : null,
      grade_rank: form.grade_rank ? Number(form.grade_rank) : null,
      notes: form.notes || null,
      grades: SUBJECTS.filter(s=>form.scores[s]!=="").map(s => ({ subject: s, score: Number(form.scores[s] || 0) })),
    };
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const payload = buildPayload();
    if (editId !== null) { updateMut.mutate({ id: editId, body: payload }); }
    else { createMut.mutate(payload); }
  }

  const total = SUBJECTS.reduce((s, sub) => s + (Number(form.scores[sub]) || 0), 0);
  const toDelete = exams?.find(e => e.id === deleteId);

  return (
    <Layout>
      <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-medium tracking-tight mb-1">考试记录</h1>
            <p className="text-muted-foreground">共 {exams?.length ?? 0} 次考试记录</p>
          </div>
          <Button onClick={openCreate} size="lg" className="rounded-full shadow-sm shrink-0">
            <Plus className="mr-2 h-4 w-4" /> 录入成绩
          </Button>
        </header>

        <div className="space-y-3">
          {isLoading
            ? Array(4).fill(0).map((_, i) => <Skeleton key={i} className="h-24 w-full rounded-xl" />)
            : exams?.length === 0
            ? (
              <Card className="border-dashed shadow-none bg-transparent">
                <CardContent className="py-16 text-center flex flex-col items-center gap-3 text-muted-foreground">
                  <p className="font-medium">还没有考试记录</p>
                  <Button variant="outline" onClick={openCreate}><Plus className="mr-2 h-4 w-4" /> 录入第一次成绩</Button>
                </CardContent>
              </Card>
            )
            : exams?.map(exam => {
              const expanded = expandedId === exam.id;
              const pct = Math.round((exam.total / (exam.totalMax||1)) * 100);
              return (
                <Card key={exam.id} className="shadow-sm hover-elevate">
                  <CardContent className="p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-medium text-base">{exam.name}</span>
                          <span className="text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground">{exam.exam_type}</span>
                          {exam.class_rank != null && (
                            <span className="text-xs px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 flex items-center gap-1">
                              <Trophy className="h-3 w-3" /> 班级第 {exam.class_rank} 名
                            </span>
                          )}
                          {exam.grade_rank != null && (
                            <span className="text-xs px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 flex items-center gap-1">
                              <Trophy className="h-3 w-3" /> 年级第 {exam.grade_rank} 名
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground mt-0.5">
                          {format(new Date(exam.date + "T12:00:00"), "yyyy年M月d日", { locale: zhCN })}
                        </p>
                        {/* 总分 + 进度条 */}
                        <div className="mt-3 flex items-center gap-3">
                          <span className="text-2xl font-serif font-light">{exam.total}</span>
                          <span className="text-sm text-muted-foreground">/ {exam.totalMax}</span>
                          <div className="flex-1 h-1.5 rounded-full bg-muted overflow-hidden">
                            <div className="h-full rounded-full bg-primary transition-all duration-500" style={{ width: `${pct}%` }} />
                          </div>
                          <span className="text-xs text-muted-foreground">{pct}%</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(exam)}><Pencil className="h-3.5 w-3.5" /></Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => setDeleteId(exam.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setExpandedId(expanded ? null : exam.id)}>
                          {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                        </Button>
                      </div>
                    </div>

                    {/* 展开各科成绩 */}
                    {expanded && (
                      <div className="mt-4 pt-4 border-t grid grid-cols-3 sm:grid-cols-6 gap-3">
                        {Object.keys(exam.grades).map(s => {
                          const score = exam.grades[s] ?? 0;
                          const sp = Math.round((score / exam.maxima[s]) * 100);
                          return (
                            <div key={s} className="text-center">
                              <div className="text-xs text-muted-foreground mb-1">{s}</div>
                              <div className="text-lg font-serif" style={{ color: SUBJECT_COLORS[s] }}>{score}</div>
                              <div className="text-xs text-muted-foreground">{sp}%</div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
        </div>
      </div>

      {/* Add / Edit Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-serif">{editId ? "编辑考试" : "录入成绩"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2 space-y-1.5">
                <Label>考试名称</Label>
                <Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="如：2025年3月月考" required autoFocus />
              </div>
              <div className="space-y-1.5">
                <Label>考试日期</Label>
                <Input type="date" value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))} required />
              </div>
              <div className="space-y-1.5">
                <Label>考试类型</Label>
                <Select value={form.exam_type} onValueChange={v => setForm(f => ({ ...f, exam_type: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{EXAM_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>班级排名（可选）</Label>
                <Input type="number" min={1} value={form.class_rank} onChange={e => setForm(f => ({ ...f, class_rank: e.target.value }))} placeholder="第几名" />
              </div>
              <div className="space-y-1.5">
                <Label>年级排名（可选）</Label>
                <Input type="number" min={1} value={form.grade_rank} onChange={e => setForm(f => ({ ...f, grade_rank: e.target.value }))} placeholder="年级第几名" />
              </div>
              <div className="col-span-2 space-y-1.5">
                <Label>备注（可选）</Label>
                <Input value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} placeholder="如：状态不佳" />
              </div>
            </div>

            {/* 各科成绩输入 */}
            <div>
              <div className="flex justify-between items-center mb-2">
                <Label>各科成绩</Label>
                <span className="text-sm font-serif">
                  总分 <span className="text-primary font-medium">{total}</span> / {SUBJECTS.reduce((a,s)=>a+(form.scores[s]!==""?MAX_SCORES[s]:0),0)}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {SUBJECTS.map(s => (
                  <div key={s} className="space-y-1">
                    <div className="flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: SUBJECT_COLORS[s] }} />
                      <Label className="text-xs">{s} <span className="text-muted-foreground font-normal">（满分 {MAX_SCORES[s]}）</span></Label>
                    </div>
                    <Input
                      type="number" min={0} max={MAX_SCORES[s]} step={0.5}
                      value={form.scores[s]}
                      onChange={e => setForm(f => ({ ...f, scores: { ...f.scores, [s]: e.target.value } }))}
                      placeholder="未录入"
                    />
                  </div>
                ))}
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>取消</Button>
              <Button type="submit" disabled={createMut.isPending || updateMut.isPending}>
                {editId ? "保存修改" : "保存成绩"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm */}
      <AlertDialog open={deleteId !== null} onOpenChange={o => !o && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>删除考试记录？</AlertDialogTitle>
            <AlertDialogDescription>将永久删除「{toDelete?.name}」的所有成绩数据，此操作不可撤销。</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => deleteId !== null && deleteMut.mutate(deleteId)}
              disabled={deleteMut.isPending}>删除</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Layout>
  );
}
