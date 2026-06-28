import { useState, useEffect, useRef, useCallback } from "react";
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
import { Badge } from "@/components/ui/badge";

import {
  useListSubjects,
  useCreateSession,
  getListSessionsQueryKey,
  getGetStatsOverviewQueryKey,
  getGetTodayStatsQueryKey,
  getGetSubjectStatsQueryKey,
  getGetDailyStatsQueryKey,
} from "@workspace/api-client-react";

type Mode = "focus" | "short" | "long";

const DURATIONS: Record<Mode, number> = {
  focus: 25 * 60,
  short: 5 * 60,
  long: 15 * 60,
};

const MODE_LABELS: Record<Mode, string> = {
  focus: "Focus",
  short: "Short Break",
  long: "Long Break",
};

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60).toString().padStart(2, "0");
  const s = (seconds % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

export default function Timer() {
  const queryClient = useQueryClient();

  const [mode, setMode] = useState<Mode>("focus");
  const [secondsLeft, setSecondsLeft] = useState(DURATIONS.focus);
  const [running, setRunning] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [sessionStart, setSessionStart] = useState<Date | null>(null);
  const [subjectId, setSubjectId] = useState<string>("none");
  const [notes, setNotes] = useState("");
  const [saveDialogOpen, setSaveDialogOpen] = useState(false);
  const [pomodoroCount, setPomodoroCount] = useState(0);

  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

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

  const stop = useCallback(() => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    intervalRef.current = null;
    setRunning(false);
  }, []);

  const handleFinish = useCallback(() => {
    stop();
    setCompleted(true);
    if (mode === "focus") {
      setPomodoroCount(c => c + 1);
      setSaveDialogOpen(true);
    }
  }, [stop, mode]);

  useEffect(() => {
    if (running) {
      intervalRef.current = setInterval(() => {
        setSecondsLeft(prev => {
          if (prev <= 1) {
            handleFinish();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [running, handleFinish]);

  function switchMode(m: Mode) {
    stop();
    setMode(m);
    setSecondsLeft(DURATIONS[m]);
    setCompleted(false);
    setSessionStart(null);
  }

  function handleStart() {
    if (!running) {
      if (!sessionStart && mode === "focus") setSessionStart(new Date());
      setCompleted(false);
      setRunning(true);
    } else {
      stop();
    }
  }

  function handleReset() {
    stop();
    setSecondsLeft(DURATIONS[mode]);
    setCompleted(false);
    setSessionStart(null);
  }

  function handleSave() {
    const elapsed = Math.round(DURATIONS.focus / 60);
    createSession.mutate({
      data: {
        subjectId: subjectId && subjectId !== "none" ? Number(subjectId) : undefined,
        durationMinutes: elapsed,
        notes: notes || undefined,
        startedAt: (sessionStart ?? new Date()).toISOString(),
      },
    });
  }

  function handleSkipSave() {
    setSaveDialogOpen(false);
    setNotes("");
  }

  const progress = 1 - secondsLeft / DURATIONS[mode];
  const circumference = 2 * Math.PI * 120;
  const dashOffset = circumference * (1 - progress);

  const modeColor = mode === "focus" ? "hsl(var(--primary))" : mode === "short" ? "#22c55e" : "#3b82f6";

  return (
    <Layout>
      <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700 max-w-2xl mx-auto">
        <header>
          <h1 className="text-3xl font-medium tracking-tight mb-1">Focus Timer</h1>
          <p className="text-muted-foreground">
            Stay in the zone with Pomodoro-style sessions.
            {pomodoroCount > 0 && <span className="ml-2 font-medium text-primary">{pomodoroCount} session{pomodoroCount > 1 ? "s" : ""} completed today</span>}
          </p>
        </header>

        {/* Mode Tabs */}
        <div className="flex items-center gap-2 p-1 bg-muted rounded-full w-fit">
          {(["focus", "short", "long"] as Mode[]).map(m => (
            <button
              key={m}
              onClick={() => switchMode(m)}
              className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all duration-200 ${
                mode === m ? "bg-card shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {m === "focus" ? <span className="flex items-center gap-1.5"><Brain className="h-3.5 w-3.5" />{MODE_LABELS[m]}</span> : 
               m === "short" ? <span className="flex items-center gap-1.5"><Coffee className="h-3.5 w-3.5" />Short Break</span> :
               <span className="flex items-center gap-1.5"><Coffee className="h-3.5 w-3.5" />Long Break</span>}
            </button>
          ))}
        </div>

        {/* Timer Circle */}
        <Card className="shadow-sm overflow-hidden">
          <CardContent className="p-10 flex flex-col items-center gap-8">
            <div className="relative">
              <svg width="280" height="280" className="-rotate-90">
                <circle
                  cx="140" cy="140" r="120"
                  fill="none"
                  stroke="hsl(var(--muted))"
                  strokeWidth="8"
                />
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
                    <span className="text-lg font-medium text-primary">Done!</span>
                  </div>
                ) : (
                  <>
                    <span className="text-6xl font-serif font-light tracking-tight tabular-nums" style={{ color: modeColor }}>
                      {formatTime(secondsLeft)}
                    </span>
                    <span className="text-sm text-muted-foreground mt-1 font-medium uppercase tracking-widest">
                      {MODE_LABELS[mode]}
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Controls */}
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                size="icon"
                className="h-10 w-10 rounded-full"
                onClick={handleReset}
                title="Reset"
              >
                <RotateCcw className="h-4 w-4" />
              </Button>

              <Button
                size="lg"
                className="h-14 w-32 rounded-full text-base font-medium shadow-md"
                onClick={handleStart}
                style={{ backgroundColor: modeColor, borderColor: modeColor }}
              >
                {running ? <><Pause className="mr-2 h-5 w-5" />Pause</> : <><Play className="mr-2 h-5 w-5" />Start</>}
              </Button>

              <div className="h-10 w-10" />
            </div>
          </CardContent>
        </Card>

        {/* Subject Selector */}
        {mode === "focus" && (
          <Card className="shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-medium">Session Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label className="text-sm">Studying subject</Label>
                <Select value={subjectId} onValueChange={setSubjectId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select a subject (optional)" />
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
            </CardContent>
          </Card>
        )}

        {/* Tips */}
        {!running && !completed && (
          <div className="text-sm text-muted-foreground space-y-1 p-4 rounded-xl bg-muted/40 border border-dashed">
            <p className="font-medium text-foreground mb-2">How it works</p>
            <p>Work for 25 minutes, then take a 5-minute short break. After 4 focus sessions, take a 15-minute long break.</p>
          </div>
        )}
      </div>

      {/* Save Session Dialog */}
      <Dialog open={saveDialogOpen} onOpenChange={setSaveDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif flex items-center gap-2">
              <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
                <Check className="h-4 w-4 text-primary" />
              </div>
              Session Complete!
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <p className="text-sm text-muted-foreground">
              Great work! You completed a 25-minute focus session. Save it to track your progress.
            </p>
            <div className="space-y-1.5">
              <Label>Subject</Label>
              <Select value={subjectId} onValueChange={setSubjectId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a subject" />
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
            <div className="space-y-1.5">
              <Label>Session notes (optional)</Label>
              <Textarea
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder="What did you cover? Any thoughts..."
                rows={3}
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={handleSkipSave}>Skip</Button>
            <Button onClick={handleSave} disabled={createSession.isPending}>
              Save Session
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
