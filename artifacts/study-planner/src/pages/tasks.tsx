import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { Plus, Check, Trash2, Pencil, X, ChevronDown } from "lucide-react";

import { Layout } from "@/components/layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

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
  { value: "low", label: "Low", color: "bg-blue-100 text-blue-700" },
  { value: "medium", label: "Medium", color: "bg-amber-100 text-amber-700" },
  { value: "high", label: "High", color: "bg-red-100 text-red-700" },
];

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
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState<TaskFormData>(emptyForm());

  const params = {
    date: filterDate || undefined,
    subject_id: filterSubject && filterSubject !== "none" ? Number(filterSubject) : undefined,
  };

  const { data: tasks, isLoading } = useListTasks(params, {
    query: { queryKey: getListTasksQueryKey(params) },
  });

  const { data: subjects } = useListSubjects();

  const createTask = useCreateTask({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListTasksQueryKey(params) });
        queryClient.invalidateQueries({ queryKey: getGetTodayStatsQueryKey() });
        setDialogOpen(false);
        setForm(emptyForm());
      },
    },
  });

  const updateTask = useUpdateTask({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListTasksQueryKey(params) });
        setDialogOpen(false);
        setForm(emptyForm());
        setEditId(null);
      },
    },
  });

  const deleteTask = useDeleteTask({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListTasksQueryKey(params) });
        queryClient.invalidateQueries({ queryKey: getGetTodayStatsQueryKey() });
      },
    },
  });

  const toggleTask = useToggleTaskComplete({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListTasksQueryKey(params) });
        queryClient.invalidateQueries({ queryKey: getGetTodayStatsQueryKey() });
      },
    },
  });

  function openCreate() {
    setEditId(null);
    setForm(emptyForm());
    setDialogOpen(true);
  }

  function openEdit(task: NonNullable<typeof tasks>[0]) {
    setEditId(task.id);
    setForm({
      title: task.title,
      description: task.description ?? "",
      date: task.date,
      priority: task.priority ?? "medium",
      subjectId: task.subjectId ? String(task.subjectId) : "none",
    });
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
    if (editId !== null) {
      updateTask.mutate({ id: editId, data });
    } else {
      createTask.mutate({ data });
    }
  }

  const priorityInfo = (p: string) => PRIORITIES.find(x => x.value === p) ?? PRIORITIES[1];

  const completedCount = tasks?.filter(t => t.completed).length ?? 0;
  const totalCount = tasks?.length ?? 0;

  return (
    <Layout>
      <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-medium tracking-tight mb-1">To-do List</h1>
            <p className="text-muted-foreground">
              {totalCount > 0
                ? `${completedCount} of ${totalCount} tasks completed`
                : "Add your study tasks for the day"}
            </p>
          </div>
          <Button onClick={openCreate} size="lg" className="rounded-full shadow-sm">
            <Plus className="mr-2 h-4 w-4" /> Add Task
          </Button>
        </header>

        {/* Filters */}
        <div className="flex flex-wrap gap-3 items-center">
          <div className="flex items-center gap-2">
            <Label className="text-sm font-medium text-muted-foreground">Date</Label>
            <Input
              type="date"
              value={filterDate}
              onChange={e => setFilterDate(e.target.value)}
              className="w-40 h-9 text-sm"
            />
          </div>
          <div className="flex items-center gap-2">
            <Label className="text-sm font-medium text-muted-foreground">Subject</Label>
            <Select value={filterSubject} onValueChange={setFilterSubject}>
              <SelectTrigger className="w-36 h-9 text-sm">
                <SelectValue placeholder="All subjects" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">All subjects</SelectItem>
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
          {filterDate !== today && (
            <Button variant="ghost" size="sm" onClick={() => setFilterDate(today)} className="h-9 text-xs text-muted-foreground">
              Back to today
            </Button>
          )}
        </div>

        {/* Task List */}
        <div className="space-y-2">
          {isLoading ? (
            Array(4).fill(0).map((_, i) => <Skeleton key={i} className="h-16 w-full rounded-xl" />)
          ) : tasks?.length === 0 ? (
            <Card className="border-dashed shadow-none bg-transparent">
              <CardContent className="py-16 text-center text-muted-foreground flex flex-col items-center gap-3">
                <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center">
                  <Check className="h-6 w-6 opacity-30" />
                </div>
                <div>
                  <p className="font-medium">No tasks for this day</p>
                  <p className="text-sm mt-1">Add a task to get started on your studies.</p>
                </div>
                <Button variant="outline" onClick={openCreate} className="mt-2">
                  <Plus className="mr-2 h-4 w-4" /> Add your first task
                </Button>
              </CardContent>
            </Card>
          ) : (
            tasks?.map((task, i) => {
              const pri = priorityInfo(task.priority ?? "medium");
              return (
                <div
                  key={task.id}
                  className="group flex items-center justify-between p-4 rounded-xl border bg-card hover-elevate transition-all duration-200"
                  style={{ animationDelay: `${i * 50}ms` }}
                >
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <button
                      onClick={() => toggleTask.mutate({ id: task.id, data: { completed: !task.completed } })}
                      disabled={toggleTask.isPending}
                      className={`h-6 w-6 shrink-0 rounded-full border-2 flex items-center justify-center transition-all duration-200 ${
                        task.completed
                          ? "bg-primary border-primary text-primary-foreground scale-110"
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
                          <span className="text-xs text-muted-foreground truncate max-w-[200px]">{task.description}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity ml-2">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => openEdit(task)}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive hover:text-destructive"
                      onClick={() => deleteTask.mutate({ id: task.id })}
                      disabled={deleteTask.isPending}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Add/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif">{editId ? "Edit Task" : "New Task"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Title</Label>
              <Input
                value={form.title}
                onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                placeholder="What do you need to do?"
                required
                autoFocus
              />
            </div>
            <div className="space-y-1.5">
              <Label>Notes (optional)</Label>
              <Textarea
                value={form.description}
                onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                placeholder="Any details..."
                rows={2}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Date</Label>
                <Input
                  type="date"
                  value={form.date}
                  onChange={e => setForm(f => ({ ...f, date: e.target.value }))}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Priority</Label>
                <Select value={form.priority} onValueChange={v => setForm(f => ({ ...f, priority: v }))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PRIORITIES.map(p => (
                      <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Subject (optional)</Label>
              <Select value={form.subjectId} onValueChange={v => setForm(f => ({ ...f, subjectId: v }))}>
                <SelectTrigger>
                  <SelectValue placeholder="No subject" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No subject</SelectItem>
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
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={createTask.isPending || updateTask.isPending}>
                {editId ? "Save Changes" : "Add Task"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
