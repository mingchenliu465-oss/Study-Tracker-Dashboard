import { useState, useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Play, Pause, RotateCcw, Check, Coffee, Brain } from "lucide-react";

import { Layout } from "@/components/layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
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
  useListSubjects,
  useCreateSession,
  getListSessionsQueryKey,
  getGetStatsOverviewQueryKey,
  getGetTodayStatsQueryKey,
  getGetSubjectStatsQueryKey,
  getGetDailyStatsQueryKey,
} from "@workspace/api-client-react";

import {
  useTimer,
  TIMER_DURATIONS,
  type TimerMode,
} from "@/context/timer-context";

type Mode = TimerMode;

const DURATIONS = TIMER_DURATIONS;

const MODE_LABELS: Record<Mode, string> = {
  focus: "专注",
  short: "短休息",
  long: "长休息",
};

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60).toString().padStart(2, "0");
  const s = (seconds % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

export default function Timer() {
  const queryClient = useQueryClient();
  const timer = useTimer();

  const mode = timer.mode;
  const secondsLeft = timer.secondsLeft;
  const running = timer.status === "running";
  const completed = timer.status === "done";
  const sessionStart = timer.startedAt ? new Date(timer.startedAt) : null;
  const pomodoroCount = timer.pomodoroCount;

  const [subjectId, setSubjectId] = useState<string>("none");
  const [notes, setNotes] = useState("");
  const [saveDialogOpen, setSaveDialogOpen] = useState(false);
  const [pendingMode, setPendingMode] = useState<Mode | null>(null);
  const handledDoneRef = useRef<number | null>(null);

  const { data: subjects } = useListSubjects();
  const createSession = useCreateSession({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListSessionsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetTodayStatsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetStatsOverviewQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetSubjectStatsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetDailyStatsQueryKey() });
        setSaveDialogOpen(false);
        setNotes("");
      },
    },
  });

  // 专注到点后弹保存框；同一次完成只弹一次，切页面回来也不会重复弹
  useEffect(() => {
    if (
      timer.status === "done" &&
      timer.mode === "focus" &&
      timer.doneAt &&
      handledDoneRef.current !== timer.doneAt
    ) {
      handledDoneRef.current = timer.doneAt;
      setSaveDialogOpen(true);
    }
  }, [timer.status, timer.mode, timer.doneAt]);

  // 点模式按钮的入口：当前模式不响应；有进行中的计时时先弹确认，
  // 避免误触短休息/长休息把正在跑的进度直接清零。
  function requestSwitchMode(m: Mode) {
    if (m === mode) return;
    const inProgress =
      !completed &&
      (running || sessionStart !== null || secondsLeft !== DURATIONS[mode]);
    if (inProgress) {
      setPendingMode(m);
      return;
    }
    timer.switchMode(m);
  }

  function confirmSwitchMode() {
    if (pendingMode) timer.switchMode(pendingMode);
    setPendingMode(null);
  }

  function handleStart() {
    timer.toggle();
  }

  function handleReset() {
    timer.reset();
  }

  function handleSave() {
    const elapsed = Math.max(1, Math.round((DURATIONS.focus - secondsLeft) / 60));
    createSession.mutate({
      data: {
        subjectId: subjectId && subjectId !== "none" ? Number(subjectId) : undefined,
        durationMinutes: elapsed,
        notes: notes || undefined,
        startedAt: (sessionStart ?? new Date()).toISOString(),
      },
    });
  }

  function handleSkipSave() { setSaveDialogOpen(false); setNotes(""); }

  const progress = 1 - secondsLeft / DURATIONS[mode];
  const circumference = 2 * Math.PI * 120;
  const dashOffset = circumference * (1 - progress);
  const modeColor = mode === "focus" ? "hsl(var(--primary))" : mode === "short" ? "#22c55e" : "#3b82f6";

  return (
    <Layout>
      <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700 max-w-2xl mx-auto">
        <header>
          <h1 className="text-3xl font-medium tracking-tight mb-1">专注计时器</h1>
          <p className="text-muted-foreground">
            用番茄工作法保持高效专注。
            {pomodoroCount > 0 && (
              <span className="ml-2 font-medium text-primary">
                今天已完成 {pomodoroCount} 个番茄
              </span>
            )}
          </p>
        </header>

        {/* 模式切换 */}
        <div className="flex items-center gap-2 p-1 bg-muted rounded-full w-fit">
          {(["focus", "short", "long"] as Mode[]).map(m => (
            <button
              key={m}
              onClick={() => requestSwitchMode(m)}
              className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all duration-200 ${
                mode === m ? "bg-card shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {m === "focus" ? (
                <span className="flex items-center gap-1.5"><Brain className="h-3.5 w-3.5" />专注</span>
              ) : m === "short" ? (
                <span className="flex items-center gap-1.5"><Coffee className="h-3.5 w-3.5" />短休息</span>
              ) : (
                <span className="flex items-center gap-1.5"><Coffee className="h-3.5 w-3.5" />长休息</span>
              )}
            </button>
          ))}
        </div>

        {/* 计时圆环 */}
        <Card className="shadow-sm overflow-hidden">
          <CardContent className="p-10 flex flex-col items-center gap-8">
            <div className="relative">
              <svg width="280" height="280" className="-rotate-90">
                <circle cx="140" cy="140" r="120" fill="none" stroke="hsl(var(--muted))" strokeWidth="8" />
                <circle
                  cx="140" cy="140" r="120"
                  fill="none"
                  stroke={modeColor}
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  style={{ transition: "stroke-dashoffset 0.5s ease, stroke 0.3s ease" }}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                {completed && mode === "focus" ? (
                  <div className="flex flex-col items-center gap-1 animate-in zoom-in duration-300">
                    <div className="h-12 w-12 rounded-full bg-primary flex items-center justify-center text-primary-foreground mb-1">
                      <Check className="h-6 w-6" />
                    </div>
                    <span className="text-lg font-medium text-primary">完成！</span>
                  </div>
                ) : (
                  <>
                    <span className="text-6xl font-serif font-light tracking-tight tabular-nums" style={{ color: modeColor }}>
                      {formatTime(secondsLeft)}
                    </span>
                    <span className="text-sm text-muted-foreground mt-1 font-medium tracking-widest">
                      {MODE_LABELS[mode]}
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Button variant="outline" size="icon" className="h-10 w-10 rounded-full" onClick={handleReset} title="重置">
                <RotateCcw className="h-4 w-4" />
              </Button>
              <Button
                size="lg"
                className="h-14 w-32 rounded-full text-base font-medium shadow-md"
                onClick={handleStart}
                style={{ backgroundColor: modeColor, borderColor: modeColor }}
              >
                {running ? <><Pause className="mr-2 h-5 w-5" />暂停</> : <><Play className="mr-2 h-5 w-5" />开始</>}
              </Button>
              <div className="h-10 w-10" />
            </div>
          </CardContent>
        </Card>

        {/* 科目选择 */}
        {mode === "focus" && (
          <Card className="shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-medium">本次专注设置</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label className="text-sm">学习科目</Label>
                <Select value={subjectId} onValueChange={setSubjectId}>
                  <SelectTrigger>
                    <SelectValue placeholder="选择科目（可选）" />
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
            </CardContent>
          </Card>
        )}

        {/* 使用说明 */}
        {!running && !completed && (
          <div className="text-sm text-muted-foreground p-4 rounded-xl bg-muted/40 border border-dashed">
            <p className="font-medium text-foreground mb-1">如何使用</p>
            <p>专注 25 分钟，然后短休息 5 分钟。连续完成 4 个番茄后，进行 15 分钟长休息。</p>
          </div>
        )}
      </div>

      {/* 切换模式确认弹窗 */}
      <Dialog open={pendingMode !== null} onOpenChange={open => { if (!open) setPendingMode(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>要放弃这次计时吗？</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            当前{ MODE_LABELS[mode] }还没结束，切换到{pendingMode ? MODE_LABELS[pendingMode] : ""}会把这次的进度清零。
          </p>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setPendingMode(null)}>继续计时</Button>
            <Button variant="destructive" onClick={confirmSwitchMode}>放弃并切换</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 保存记录弹窗 */}
      <Dialog open={saveDialogOpen} onOpenChange={setSaveDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif flex items-center gap-2">
              <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
                <Check className="h-4 w-4 text-primary" />
              </div>
              专注完成！
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <p className="text-sm text-muted-foreground">
              你刚完成了一个 25 分钟的专注，记录下来追踪进度吧。
            </p>
            <div className="space-y-1.5">
              <Label>科目</Label>
              <Select value={subjectId} onValueChange={setSubjectId}>
                <SelectTrigger>
                  <SelectValue placeholder="选择科目" />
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
            <div className="space-y-1.5">
              <Label>学习笔记（可选）</Label>
              <Textarea
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder="这次专注学了什么？有什么收获…"
                rows={3}
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={handleSkipSave}>跳过</Button>
            <Button onClick={handleSave} disabled={createSession.isPending}>保存记录</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
