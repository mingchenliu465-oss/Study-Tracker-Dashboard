import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, Pencil, Trash2, Check, Palette } from "lucide-react";

import { Layout } from "@/components/layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

import {
  useListSubjects,
  useCreateSubject,
  useUpdateSubject,
  useDeleteSubject,
  getListSubjectsQueryKey,
} from "@workspace/api-client-react";

const PRESET_COLORS = [
  "#4F46E5", "#7C3AED", "#DB2777", "#DC2626",
  "#EA580C", "#D97706", "#16A34A", "#0891B2",
  "#0284C7", "#6366F1", "#8B5CF6", "#EC4899",
  "#F43F5E", "#10B981", "#14B8A6", "#64748B",
];

interface SubjectForm {
  name: string;
  color: string;
}

export default function Subjects() {
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [form, setForm] = useState<SubjectForm>({ name: "", color: "#4F46E5" });

  const { data: subjects, isLoading } = useListSubjects({
    query: { queryKey: getListSubjectsQueryKey() },
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: getListSubjectsQueryKey() });

  const createSubject = useCreateSubject({ mutation: { onSuccess: () => { invalidate(); closeDialog(); } } });
  const updateSubject = useUpdateSubject({ mutation: { onSuccess: () => { invalidate(); closeDialog(); } } });
  const deleteSubject = useDeleteSubject({ mutation: { onSuccess: () => { invalidate(); setDeleteId(null); } } });

  function openCreate() { setEditId(null); setForm({ name: "", color: "#4F46E5" }); setDialogOpen(true); }
  function openEdit(s: NonNullable<typeof subjects>[0]) { setEditId(s.id); setForm({ name: s.name, color: s.color }); setDialogOpen(true); }
  function closeDialog() { setDialogOpen(false); setEditId(null); }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) return;
    editId !== null
      ? updateSubject.mutate({ id: editId, data: { name: form.name, color: form.color } })
      : createSubject.mutate({ data: { name: form.name, color: form.color } });
  }

  const subjectToDelete = subjects?.find(s => s.id === deleteId);

  return (
    <Layout>
      <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700 max-w-2xl">
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-medium tracking-tight mb-1">科目管理</h1>
            <p className="text-muted-foreground">
              管理你学习的科目，为任务和专注记录打上标签，按科目追踪学习时长。
            </p>
          </div>
          <Button onClick={openCreate} size="lg" className="rounded-full shadow-sm shrink-0">
            <Plus className="mr-2 h-4 w-4" /> 添加科目
          </Button>
        </header>

        {isLoading ? (
          <div className="space-y-3">
            {Array(4).fill(0).map((_, i) => <Skeleton key={i} className="h-20 w-full rounded-xl" />)}
          </div>
        ) : !subjects || subjects.length === 0 ? (
          <Card className="border-dashed shadow-none bg-transparent">
            <CardContent className="py-16 text-center flex flex-col items-center gap-3 text-muted-foreground">
              <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center">
                <Palette className="h-6 w-6 opacity-30" />
              </div>
              <div>
                <p className="font-medium">还没有科目</p>
                <p className="text-sm mt-1">添加数学、物理、英语等你正在学的科目。</p>
              </div>
              <Button variant="outline" onClick={openCreate} className="mt-2">
                <Plus className="mr-2 h-4 w-4" /> 添加第一个科目
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-2">
            {subjects.map((s, i) => (
              <div
                key={s.id}
                className="group flex items-center justify-between p-4 rounded-xl border bg-card hover-elevate transition-all duration-200"
                style={{ animationDelay: `${i * 40}ms` }}
              >
                <div className="flex items-center gap-4">
                  <div
                    className="h-10 w-10 rounded-full shadow-sm flex items-center justify-center text-white font-serif font-medium text-base shrink-0"
                    style={{ backgroundColor: s.color }}
                  >
                    {s.name[0].toUpperCase()}
                  </div>
                  <div>
                    <p className="font-medium text-base">{s.name}</p>
                    <p className="text-xs text-muted-foreground font-mono">{s.color}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(s)}>
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => setDeleteId(s.id)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}

        {subjects && subjects.length > 0 && (
          <p className="text-sm text-muted-foreground pt-2 border-t">
            科目颜色会显示在任务标签、专注记录和进度图表中。
          </p>
        )}
      </div>

      {/* 新建 / 编辑弹窗 */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="font-serif">{editId ? "编辑科目" : "新建科目"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-1.5">
              <Label>科目名称</Label>
              <Input
                value={form.name}
                onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                placeholder="如：数学、物理、英语…"
                required
                autoFocus
              />
            </div>

            <div className="space-y-2">
              <Label>颜色</Label>
              <div className="grid grid-cols-8 gap-2">
                {PRESET_COLORS.map(color => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setForm(f => ({ ...f, color }))}
                    className="h-7 w-7 rounded-full transition-transform hover:scale-110 focus:outline-none"
                    style={{ backgroundColor: color }}
                    title={color}
                  >
                    {form.color === color && <Check className="h-3.5 w-3.5 text-white mx-auto drop-shadow" />}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2 mt-1">
                <div className="h-7 w-7 rounded-full shrink-0 border" style={{ backgroundColor: form.color }} />
                <Input
                  value={form.color}
                  onChange={e => setForm(f => ({ ...f, color: e.target.value }))}
                  placeholder="#4F46E5"
                  className="font-mono text-sm h-8"
                  maxLength={7}
                />
              </div>
            </div>

            {/* 预览 */}
            <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
              <div
                className="h-9 w-9 rounded-full flex items-center justify-center text-white font-serif font-medium shadow-sm"
                style={{ backgroundColor: form.color }}
              >
                {form.name ? form.name[0].toUpperCase() : "?"}
              </div>
              <span className="font-medium">{form.name || "科目名称预览"}</span>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={closeDialog}>取消</Button>
              <Button type="submit" disabled={createSubject.isPending || updateSubject.isPending || !form.name.trim()}>
                {editId ? "保存修改" : "添加科目"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* 删除确认 */}
      <AlertDialog open={deleteId !== null} onOpenChange={open => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>删除科目？</AlertDialogTitle>
            <AlertDialogDescription>
              将删除科目「{subjectToDelete?.name}」。已关联此科目的任务和专注记录不会被删除，但关联关系会解除。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => deleteId !== null && deleteSubject.mutate({ id: deleteId })}
              disabled={deleteSubject.isPending}
            >
              删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Layout>
  );
}
