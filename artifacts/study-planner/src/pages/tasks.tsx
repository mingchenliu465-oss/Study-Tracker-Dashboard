import { useState, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, Check, Trash2, Pencil, ArrowUpDown, SlidersHorizontal } from "lucide-react";

import { Layout } from "@/components/layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

import {
  useListTasks,
  useCreateTask,
  useUpdateTask,
  useDeleteTask,
  useToggleTaskComplete,
  useListSubjects,
  getListTasksQueryKey,
  getGetTodayStatsQueryKey,
} from "@workspace/api-client-react";
import { getTodayDateString } from "@/lib/format";

const PRIORITIES = [
  { value: "high", label: "高", color: "bg-red-100 text-red-700", dot: "#ef4444" },
  { value: "medium", label: "中", color: "bg-amber-100 text-amber-700", dot: "#f59e0b" },
  { value: "low", label: "低", color: "bg-blue-100 text-blue-700", dot: "#3b82f6" },
];

const PRIORITY_ORDER: Record<string, number> = { high: 0, medium: 1, low: 2 };

type SortKey = "priority" | "subject" | "created";
type StatusFilter = "all" | "pending" | "completed";

interface TaskFormData {
  title: string;
  description: string;
  date: string;
  priority: string;
  subjectId: string;
}

const emptyForm = (): TaskFormData => ({
  title: "",
  description: "",
  date: getTodayDateString(),
  priority: "medium",
  subjectId: "none",
});

export default function Tasks() {
  const queryClient = useQueryClient();
  const today = getTodayDateString();

  const [filterDate, setFilterDate] = useState(today);
  const [filterSubject, setFilterSubject] = useState<string>("none");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [sortKey, setSortKey] = useState<SortKey>("priority");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [form, setForm] = useState<TaskFormData>(emptyForm());

  // Quick-add
  const [quickTitle, setQuickTitle] = useState("");
  const quickInputRef = useRef<HTMLInputElement>(null);

  const params = {
    date: filterDate || undefined,
    subject_id: filterSubject && filterSubject !== "none" ? Number(filterSubject) : undefined,
  };

  const { data: rawTasks, isLoading } = useListTasks(params, {
    query: { queryKey: getListTasksQueryKey(params) },
  });

  const { data: subjects } = useListSubjects();

  const invalidateTasks = () => {
    queryClient.invalidateQueries({ queryKey: getListTasksQueryKey(params) });
    queryClient.invalidateQueries({ queryKey: getGetTodayStatsQueryKey() });
  };

  const createTask = useCreateTask({ mutation: { onSuccess: () => { invalidateTasks(); setDialogOpen(false); setForm(emptyForm()); } } });
  const updateTask = useUpdateTask({ mutation: { onSuccess: () => { invalidateTasks(); setDialogOpen(false); setForm(emptyForm()); setEditId(null); } } });
  const deleteTask = useDeleteTask({ mutation: { onSuccess: invalidateTasks } });
  const toggleTask = useToggleTaskComplete({ mutation: { onSuccess: invalidateTasks } });

  function openCreate() { setEditId(null); setForm(emptyForm()); setDialogOpen(true); }
  function openEdit(task: NonNullable<typeof rawTasks>[0]) {
    setEditId(task.id);
    setForm({ title: task.title, description: task.description ?? "", date: task.date, priority: task.priority ?? "medium", subjectId: task.subjectId ? String(task.subjectId) : "none" });
    setDialogOpen(true);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const data = {
      title: form.title,
      description: form.description || undefined,
      date: form.date,
      priority: form.priority as "low" | "medium" | "high",
      subjectId: form.subjectId && form.subjectId !== "none" ? Number(form.subjectId) : undefined,
    };
    editId !== null ? updateTask.mutate({ id: editId, data }) : createTask.mutate({ data });
  }

  function handleQuickAdd(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key !== "Enter" || !quickTitle.trim()) return;
    createTask.mutate({
      data: { title: quickTitle.trim(), date: filterDate || today, priority: "medium" },
    });
    setQuickTitle("");
  }

  // Filter + sort
  const tasks = (rawTasks ?? [])
    .filter(t => {
      if (statusFilter === "pending") return !t.completed;
      if (statusFilter === "completed") return t.completed;
      return true;
    })
    .sort((a, b) => {
      if (sortKey === "priority") return (PRIORITY_ORDER[a.priority ?? "medium"] ?? 1) - (PRIORITY_ORDER[b.priority ?? "medium"] ?? 1);
      if (sortKey === "subject") return (a.subjectName ?? "").localeCompare(b.subjectName ?? "");
      return 0; // created: API already returns by createdAt
    });

  const pendingCount = (rawTasks ?? []).filter(t => !t.completed).length;
  const completedCount = (rawTasks ?? []).filter(t => t.completed).length;
  const totalCount = rawTasks?.length ?? 0;

  const priorityInfo = (p: string) => PRIORITIES.find(x => x.value === p) ?? PRIORITIES[1];
  const taskToDelete = rawTasks?.find(t => t.id === deleteId);

  return (
    <Layout>
      <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
        {/* Header */}
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-medium tracking-tight mb-1">待办清单</h1>
            <p className="text-muted-foreground">
              {totalCount > 0
                ? `共 ${totalCount} 项 · 待完成 ${pendingCount} · 已完成 ${completedCount}`
                : "添加今日学习任务"}
            </p>
          </div>
          <Button onClick={openCreate} size="lg" className="rounded-full shadow-sm shrink-0">
            <Plus className="mr-2 h-4 w-4" /> 新建任务
          </Button>
        </header>

        {/* Quick add */}
        <div className="flex items-center gap-2 p-3 rounded-xl border bg-card shadow-sm">
          <Plus className="h-4 w-4 text-muted-foreground shrink-0" />
          <Input
            ref={quickInputRef}
            value={quickTitle}
            onChange={e => setQuickTitle(e.target.value)}
            onKeyDown={handleQuickAdd}
            placeholder="快速添加任务，按 Enter 确认…"
            className="border-0 shadow-none focus-visible:ring-0 p-0 h-auto text-sm bg-transparent"
            disabled={createTask.isPending}
          />
        </div>

        {/* Filters + Sort bar */}
        <div className="flex flex-wrap gap-3 items-center">
          <Tabs value={statusFilter} onValueChange={v => setStatusFilter(v as StatusFilter)}>
            <TabsList className="h-8">
              <TabsTrigger value="all" className="text-xs px-3">全部</TabsTrigger>
              <TabsTrigger value="pending" className="text-xs px-3">待完成</TabsTrigger>
              <TabsTrigger value="completed" className="text-xs px-3">已完成</TabsTrigger>
            </TabsList>
          </Tabs>

          <div className="flex items-center gap-2 ml-auto">
            <Label className="text-xs text-muted-foreground shrink-0">日期</Label>
            <Input
              type="date"
              value={filterDate}
              onChange={e => setFilterDate(e.target.value)}
              className="w-36 h-8 text-xs"
            />
          </div>

          <div className="flex items-center gap-2">
            <Label className="text-xs text-muted-foreground shrink-0">科目</Label>
            <Select value={filterSubject} onValueChange={setFilterSubject}>
              <SelectTrigger className="w-28 h-8 text-xs">
                <SelectValue placeholder="全部科目" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">全部科目</SelectItem>
                {subjects?.map(s => (
                  <SelectItem key={s.id} value={String(s.id)}>
                    <span className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full inline-block" style={{ backgroundColor: s.color }} />
                      {s.name}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-3.5 w-3.5 text-muted-foreground" />
            <Select value={sortKey} onValueChange={v => setSortKey(v as SortKey)}>
              <SelectTrigger className="w-24 h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="priority">优先级</SelectItem>
                <SelectItem value="subject">科目</SelectItem>
                <SelectItem value="created">创建时间</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {filterDate !== today && (
            <Button variant="ghost" size="sm" onClick={() => setFilterDate(today)} className="h-8 text-xs text-muted-foreground px-2">
              回到今天
            </Button>
          )}
        </div>

        {/* Task List */}
        <div className="space-y-2">
          {isLoading ? (
            Array(4).fill(0).map((_, i) => <Skeleton key={i} className="h-16 w-full rounded-xl" />)
          ) : tasks.length === 0 ? (
            <Card className="border-dashed shadow-none bg-transparent">
              <CardContent className="py-14 text-center text-muted-foreground flex flex-col items-center gap-3">
                <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center">
                  <Check className="h-6 w-6 opacity-30" />
                </div>
                <div>
                  <p className="font-medium">
                    {statusFilter === "completed" ? "还没有已完成的任务" :
                     statusFilter === "pending" ? "没有待完成的任务，很棒！" :
                     "这天还没有任务"}
                  </p>
                  <p className="text-sm mt-1">
                    {statusFilter === "all" ? "点击「新建任务」或在上方快速输入" : ""}
                  </p>
                </div>
                {statusFilter === "all" && (
                  <Button variant="outline" onClick={openCreate} className="mt-1">
                    <Plus className="mr-2 h-4 w-4" /> 新建第一个任务
                  </Button>
                )}
              </CardContent>
            </Card>
          ) : (
            <>
              {/* Pending group */}
              {statusFilter !== "completed" && tasks.filter(t => !t.completed).length > 0 && (
                <div className="space-y-2">
                  {statusFilter === "all" && (
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide px-1 pt-1">
                      待完成 · {tasks.filter(t => !t.completed).length}
                    </p>
                  )}
                  {tasks.filter(t => !t.completed).map((task, i) => (
                    <TaskRow key={task.id} task={task} index={i}
                      onToggle={() => toggleTask.mutate({ id: task.id, data: { completed: true } })}
                      onEdit={() => openEdit(task)}
                      onDelete={() => setDeleteId(task.id)}
                      priorityInfo={priorityInfo}
                    />
                  ))}
                </div>
              )}

              {/* Completed group */}
              {statusFilter !== "pending" && tasks.filter(t => t.completed).length > 0 && (
                <div className="space-y-2 mt-4">
                  {statusFilter === "all" && (
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide px-1 pt-2">
                      已完成 · {tasks.filter(t => t.completed).length}
                    </p>
                  )}
                  {tasks.filter(t => t.completed).map((task, i) => (
                    <TaskRow key={task.id} task={task} index={i}
                      onToggle={() => toggleTask.mutate({ id: task.id, data: { completed: false } })}
                      onEdit={() => openEdit(task)}
                      onDelete={() => setDeleteId(task.id)}
                      priorityInfo={priorityInfo}
                      dimmed
                    />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Add / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif">{editId ? "编辑任务" : "新建任务"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label>任务名称</Label>
              <Input
                value={form.title}
                onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                placeholder="要完成什么？"
                required
                autoFocus
              />
            </div>
            <div className="space-y-1.5">
              <Label>备注（可选）</Label>
              <Textarea
                value={form.description}
                onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                placeholder="补充说明…"
                rows={2}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>日期</Label>
                <Input
                  type="date"
                  value={form.date}
                  onChange={e => setForm(f => ({ ...f, date: e.target.value }))}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>优先级</Label>
                <Select value={form.priority} onValueChange={v => setForm(f => ({ ...f, priority: v }))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PRIORITIES.map(p => (
                      <SelectItem key={p.value} value={p.value}>
                        <span className="flex items-center gap-2">
                          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: p.dot }} />
                          {p.label}优先
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>科目（可选）</Label>
              <Select value={form.subjectId} onValueChange={v => setForm(f => ({ ...f, subjectId: v }))}>
                <SelectTrigger>
                  <SelectValue placeholder="不选科目" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">不选科目</SelectItem>
                  {subjects?.map(s => (
                    <SelectItem key={s.id} value={String(s.id)}>
                      <span className="flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full inline-block" style={{ backgroundColor: s.color }} />
                        {s.name}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>取消</Button>
              <Button type="submit" disabled={createTask.isPending || updateTask.isPending}>
                {editId ? "保存修改" : "添加任务"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm */}
      <AlertDialog open={deleteId !== null} onOpenChange={open => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>删除任务？</AlertDialogTitle>
            <AlertDialogDescription>
              将永久删除「{taskToDelete?.title}」，此操作不可撤销。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => { if (deleteId !== null) { deleteTask.mutate({ id: deleteId }); setDeleteId(null); } }}
              disabled={deleteTask.isPending}
            >
              删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Layout>
  );
}

function TaskRow({
  task,
  index,
  onToggle,
  onEdit,
  onDelete,
  priorityInfo,
  dimmed = false,
}: {
  task: any;
  index: number;
  onToggle: () => void;
  onEdit: () => void;
  onDelete: () => void;
  priorityInfo: (p: string) => typeof PRIORITIES[0];
  dimmed?: boolean;
}) {
  const pri = priorityInfo(task.priority ?? "medium");
  return (
    <div
      className={`relative group flex items-center justify-between px-4 py-3 rounded-xl border bg-card hover-elevate transition-all duration-200 ${dimmed ? "opacity-60" : ""}`}
      style={{ animationDelay: `${index * 40}ms` }}
    >
      {/* Priority indicator strip */}
      <div
        className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 rounded-r-full opacity-60"
        style={{ backgroundColor: pri.dot }}
      />

      <div className="flex items-center gap-3 flex-1 min-w-0">
        <button
          onClick={onToggle}
          className={`h-6 w-6 shrink-0 rounded-full border-2 flex items-center justify-center transition-all duration-200 ${
            task.completed
              ? "bg-primary border-primary text-primary-foreground"
              : "border-muted-foreground/30 hover:border-primary"
          }`}
        >
          {task.completed && <Check className="h-3.5 w-3.5" />}
        </button>

        <div className="flex-1 min-w-0">
          <p className={`font-medium truncate transition-all duration-200 ${task.completed ? "text-muted-foreground line-through" : ""}`}>
            {task.title}
          </p>
          <div className="flex items-center gap-2 mt-0.5 flex-wrap">
            {task.subjectName && (
              <div className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: task.subjectColor ?? "#888" }} />
                <span className="text-xs text-muted-foreground">{task.subjectName}</span>
              </div>
            )}
            <span className={`text-xs px-1.5 py-0.5 rounded-full font-medium ${pri.color}`}>
              {pri.label}
            </span>
            {task.description && (
              <span className="text-xs text-muted-foreground truncate max-w-[180px]">{task.description}</span>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity ml-2">
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onEdit}>
          <Pencil className="h-3.5 w-3.5" />
        </Button>
        <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" onClick={onDelete}>
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}
