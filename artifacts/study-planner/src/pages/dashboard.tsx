import { useQueryClient } from "@tanstack/react-query";
import { zhCN } from "date-fns/locale";
import { format } from "date-fns";
import { Check, Clock, ListTodo, Plus, Target } from "lucide-react";
import { Link } from "wouter";

import { Layout } from "@/components/layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";

import {
  useGetTodayStats,
  useListTasks,
  useListSessions,
  useToggleTaskComplete,
  getGetTodayStatsQueryKey,
  getListTasksQueryKey,
  getListSessionsQueryKey,
} from "@workspace/api-client-react";
import { getTodayDateString, formatMinutesToHoursAndMinutes } from "@/lib/format";

const PRIORITY_LABEL: Record<string, string> = {
  low: "低",
  medium: "中",
  high: "高",
};
const PRIORITY_COLOR: Record<string, string> = {
  low: "bg-blue-100 text-blue-700",
  medium: "bg-amber-100 text-amber-700",
  high: "bg-red-100 text-red-700",
};

export default function Dashboard() {
  const queryClient = useQueryClient();
  const today = getTodayDateString();

  const { data: todayStats, isLoading: isLoadingStats } = useGetTodayStats({
    query: { queryKey: getGetTodayStatsQueryKey() },
  });

  const { data: tasks, isLoading: isLoadingTasks } = useListTasks(
    { date: today },
    { query: { queryKey: getListTasksQueryKey({ date: today }) } }
  );

  const { data: sessions, isLoading: isLoadingSessions } = useListSessions(
    { limit: 5 },
    { query: { queryKey: getListSessionsQueryKey({ limit: 5 }) } }
  );

  const toggleTask = useToggleTaskComplete({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListTasksQueryKey({ date: today }) });
        queryClient.invalidateQueries({ queryKey: getGetTodayStatsQueryKey() });
      },
    },
  });

  const progressPercentage = todayStats?.tasksTotal
    ? Math.round((todayStats.tasksCompleted / todayStats.tasksTotal) * 100)
    : 0;

  const dateStr = format(new Date(), "M月d日 EEEE", { locale: zhCN });

  return (
    <Layout>
      <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
        <a href="/review/index.html" className="block rounded-lg bg-primary/10 p-4 text-primary">试卷复盘 · 导入成绩，查看本周优先复习项 →</a>
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-medium tracking-tight mb-1">{dateStr}</h1>
            <p className="text-muted-foreground">今天的学习概览</p>
          </div>
          <Button asChild size="lg" className="rounded-full shadow-sm hover-elevate group">
            <Link href="/timer">
              <TimerIcon className="mr-2 h-4 w-4 transition-transform group-hover:scale-110" />
              开始专注
            </Link>
          </Button>
        </header>

        {/* 快速统计 */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="hover-elevate shadow-sm">
            <CardContent className="p-6">
              <div className="flex justify-between items-start mb-4">
                <div className="bg-primary/10 p-2 rounded-md">
                  <Target className="h-5 w-5 text-primary" />
                </div>
              </div>
              <h3 className="font-medium text-muted-foreground text-sm mb-1">今日专注时长</h3>
              {isLoadingStats ? (
                <Skeleton className="h-9 w-24" />
              ) : (
                <div className="text-3xl font-serif">
                  {formatMinutesToHoursAndMinutes(todayStats?.studyMinutesToday || 0)}
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="hover-elevate shadow-sm">
            <CardContent className="p-6">
              <div className="flex justify-between items-start mb-4">
                <div className="bg-secondary/10 p-2 rounded-md">
                  <ListTodo className="h-5 w-5 text-secondary" />
                </div>
              </div>
              <h3 className="font-medium text-muted-foreground text-sm mb-1">任务完成数</h3>
              {isLoadingStats ? (
                <Skeleton className="h-9 w-24" />
              ) : (
                <div className="text-3xl font-serif">
                  {todayStats?.tasksCompleted || 0}{" "}
                  <span className="text-lg font-sans text-muted-foreground">
                    / {todayStats?.tasksTotal || 0}
                  </span>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="hover-elevate shadow-sm">
            <CardContent className="p-6">
              <div className="flex justify-between items-start mb-4">
                <div className="bg-accent-foreground/10 p-2 rounded-md">
                  <Clock className="h-5 w-5 text-accent-foreground" />
                </div>
              </div>
              <h3 className="font-medium text-muted-foreground text-sm mb-1">今日学习次数</h3>
              {isLoadingStats ? (
                <Skeleton className="h-9 w-24" />
              ) : (
                <div className="text-3xl font-serif">{todayStats?.sessionsToday || 0}</div>
              )}
            </CardContent>
          </Card>

          <Card className="hover-elevate shadow-sm bg-primary text-primary-foreground border-transparent">
            <CardContent className="p-6">
              <h3 className="font-medium text-primary-foreground/80 text-sm mb-4">任务进度</h3>
              {isLoadingStats ? (
                <Skeleton className="h-9 w-full bg-primary-foreground/20" />
              ) : (
                <>
                  <div className="text-3xl font-serif mb-2">{progressPercentage}%</div>
                  <Progress value={progressPercentage} className="h-2 bg-primary-foreground/20" />
                </>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* 今日任务 */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-serif font-medium">今日任务</h2>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/tasks">查看全部</Link>
              </Button>
            </div>

            <div className="space-y-2">
              {isLoadingTasks ? (
                Array(3)
                  .fill(0)
                  .map((_, i) => <Skeleton key={i} className="h-16 w-full rounded-xl" />)
              ) : tasks?.length === 0 ? (
                <Card className="border-dashed shadow-none bg-transparent">
                  <CardContent className="p-8 text-center text-muted-foreground flex flex-col items-center">
                    <Check className="h-8 w-8 mb-2 opacity-20" />
                    <p>今天暂无任务，去添加一个吧！</p>
                    <Button variant="outline" className="mt-4" asChild>
                      <Link href="/tasks">
                        <Plus className="mr-2 h-4 w-4" /> 添加任务
                      </Link>
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                tasks?.slice(0, 5).map((task) => (
                  <div
                    key={task.id}
                    className="group flex items-center justify-between p-4 rounded-xl border bg-card hover-elevate transition-all duration-200"
                  >
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <button
                        onClick={() =>
                          toggleTask.mutate({ id: task.id, data: { completed: !task.completed } })
                        }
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
                        <p
                          className={`font-medium truncate transition-all duration-200 ${
                            task.completed ? "text-muted-foreground line-through" : ""
                          }`}
                        >
                          {task.title}
                        </p>
                        <div className="flex items-center gap-2 mt-0.5">
                          {task.subjectName && (
                            <div className="flex items-center gap-1">
                              <span
                                className="h-2 w-2 rounded-full"
                                style={{ backgroundColor: task.subjectColor || "hsl(var(--primary))" }}
                              />
                              <span className="text-xs text-muted-foreground">{task.subjectName}</span>
                            </div>
                          )}
                          <span
                            className={`text-xs px-1.5 py-0.5 rounded-full font-medium ${
                              PRIORITY_COLOR[task.priority ?? "medium"]
                            }`}
                          >
                            {PRIORITY_LABEL[task.priority ?? "medium"]}优先
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* 最近学习记录 */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-serif font-medium">最近专注记录</h2>
            </div>

            <Card className="shadow-sm">
              <CardContent className="p-0 divide-y">
                {isLoadingSessions ? (
                  Array(3)
                    .fill(0)
                    .map((_, i) => (
                      <div key={i} className="p-4">
                        <Skeleton className="h-10 w-full" />
                      </div>
                    ))
                ) : sessions?.length === 0 ? (
                  <div className="p-8 text-center text-muted-foreground">
                    <p>暂无专注记录，开始第一次计时吧！</p>
                  </div>
                ) : (
                  sessions?.map((session) => (
                    <div
                      key={session.id}
                      className="p-4 flex items-center justify-between hover:bg-muted/50 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className="h-10 w-10 rounded-full flex items-center justify-center text-white font-serif shadow-sm text-sm font-medium"
                          style={{
                            backgroundColor:
                              session.subjectColor || "hsl(var(--primary))",
                          }}
                        >
                          {session.subjectName?.[0]?.toUpperCase() || "?"}
                        </div>
                        <div>
                          <p className="font-medium">
                            {session.subjectName || "未分类"}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {format(new Date(session.startedAt), "M月d日 HH:mm")}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-medium font-serif">
                          {session.durationMinutes} 分钟
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </Layout>
  );
}

function TimerIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  );
}
