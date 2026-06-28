import { format } from "date-fns";
import { zhCN } from "date-fns/locale";
import { Flame, Clock, CheckSquare, BookOpen, TrendingUp } from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";

import { Layout } from "@/components/layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

import {
  useGetStatsOverview,
  useGetSubjectStats,
  useGetDailyStats,
  getGetStatsOverviewQueryKey,
  getGetSubjectStatsQueryKey,
  getGetDailyStatsQueryKey,
} from "@workspace/api-client-react";
import { formatMinutesToHoursAndMinutes } from "@/lib/format";

function StatCard({
  icon: Icon,
  label,
  value,
  sub,
  accent,
  loading,
}: {
  icon: React.ElementType;
  label: string;
  value: string | number;
  sub?: string;
  accent?: string;
  loading?: boolean;
}) {
  return (
    <Card className="hover-elevate shadow-sm">
      <CardContent className="p-6">
        <div className="flex items-start justify-between mb-4">
          <div className="p-2 rounded-md" style={{ backgroundColor: accent ? `${accent}20` : "hsl(var(--primary) / 0.1)" }}>
            <Icon className="h-5 w-5" style={{ color: accent ?? "hsl(var(--primary))" }} />
          </div>
        </div>
        <p className="text-sm text-muted-foreground font-medium mb-1">{label}</p>
        {loading ? (
          <Skeleton className="h-9 w-24" />
        ) : (
          <>
            <div className="text-3xl font-serif">{value}</div>
            {sub && <p className="text-xs text-muted-foreground mt-1">{sub}</p>}
          </>
        )}
      </CardContent>
    </Card>
  );
}

export default function Progress() {
  const { data: overview, isLoading: loadingOverview } = useGetStatsOverview({
    query: { queryKey: getGetStatsOverviewQueryKey() },
  });

  const { data: subjectStats, isLoading: loadingSubjects } = useGetSubjectStats({
    query: { queryKey: getGetSubjectStatsQueryKey() },
  });

  const { data: dailyStats, isLoading: loadingDaily } = useGetDailyStats({
    query: { queryKey: getGetDailyStatsQueryKey() },
  });

  const maxMinutes = Math.max(...(dailyStats?.map(d => d.totalMinutes) ?? [0]), 1);

  const totalTasksDone = overview?.totalTasksCompleted ?? 0;
  const totalTasks = (overview?.totalTasksCompleted ?? 0) + (overview?.totalTasksPending ?? 0);
  const completionRate = totalTasks > 0 ? Math.round((totalTasksDone / totalTasks) * 100) : 0;

  return (
    <Layout>
      <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
        <header>
          <h1 className="text-3xl font-medium tracking-tight mb-1">学习进度</h1>
          <p className="text-muted-foreground">追踪你的学习旅程，看见每一点进步。</p>
        </header>

        {/* 总览统计 */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            icon={Clock}
            label="总专注时长"
            value={formatMinutesToHoursAndMinutes(overview?.totalStudyMinutes ?? 0)}
            sub={`共 ${overview?.totalSessions ?? 0} 次`}
            loading={loadingOverview}
          />
          <StatCard
            icon={Flame}
            label="当前连续天数"
            value={`${overview?.currentStreak ?? 0} 天`}
            sub="连续学习打卡"
            accent="#f97316"
            loading={loadingOverview}
          />
          <StatCard
            icon={CheckSquare}
            label="已完成任务"
            value={overview?.totalTasksCompleted ?? 0}
            sub={`待完成 ${overview?.totalTasksPending ?? 0}`}
            accent="#22c55e"
            loading={loadingOverview}
          />
          <StatCard
            icon={TrendingUp}
            label="任务完成率"
            value={`${completionRate}%`}
            sub={`${totalTasksDone} / ${totalTasks} 项`}
            accent="#8b5cf6"
            loading={loadingOverview}
          />
        </div>

        {/* 近7天图表 */}
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle className="text-base font-medium">近 7 天专注时长</CardTitle>
          </CardHeader>
          <CardContent>
            {loadingDaily ? (
              <Skeleton className="h-48 w-full" />
            ) : dailyStats?.every(d => d.totalMinutes === 0) ? (
              <div className="h-48 flex flex-col items-center justify-center text-muted-foreground text-sm gap-2">
                <BookOpen className="h-8 w-8 opacity-20" />
                <p>还没有学习记录，去开启第一次专注吧！</p>
              </div>
            ) : (
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dailyStats} barSize={32}>
                    <XAxis
                      dataKey="date"
                      tickFormatter={d => format(new Date(d + "T12:00:00"), "EEE", { locale: zhCN })}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }}
                    />
                    <YAxis
                      tickFormatter={v => `${v}m`}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                      width={36}
                    />
                    <Tooltip
                      formatter={(v: number) => [formatMinutesToHoursAndMinutes(v), "专注时长"]}
                      labelFormatter={d => format(new Date(d + "T12:00:00"), "M月d日 EEEE", { locale: zhCN })}
                      contentStyle={{
                        borderRadius: "0.5rem",
                        border: "1px solid hsl(var(--border))",
                        background: "hsl(var(--card))",
                        color: "hsl(var(--foreground))",
                        fontSize: "0.875rem",
                      }}
                    />
                    <Bar dataKey="totalMinutes" radius={[4, 4, 0, 0]}>
                      {dailyStats?.map((entry, i) => (
                        <Cell
                          key={i}
                          fill={entry.totalMinutes === maxMinutes ? "hsl(var(--primary))" : "hsl(var(--primary) / 0.35)"}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        {/* 按科目分析 */}
        <div className="space-y-4">
          <h2 className="text-xl font-serif font-medium">按科目分析</h2>
          {loadingSubjects ? (
            Array(4).fill(0).map((_, i) => <Skeleton key={i} className="h-20 w-full rounded-xl" />)
          ) : !subjectStats || subjectStats.length === 0 ? (
            <Card className="border-dashed shadow-none bg-transparent">
              <CardContent className="py-12 text-center text-muted-foreground">
                <BookOpen className="h-8 w-8 mx-auto mb-3 opacity-20" />
                <p>还没有科目数据。给任务和专注记录关联科目，就能看到细分分析了。</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {subjectStats
                .sort((a, b) => b.totalMinutes - a.totalMinutes)
                .map((s) => {
                  const topMinutes = subjectStats[0]?.totalMinutes ?? 1;
                  const pct = Math.round((s.totalMinutes / Math.max(topMinutes, 1)) * 100);
                  return (
                    <Card key={s.subjectId} className="shadow-sm hover-elevate">
                      <CardContent className="p-5">
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center gap-2.5">
                            <div
                              className="h-8 w-8 rounded-full flex items-center justify-center text-white font-serif text-sm font-medium shadow-sm"
                              style={{ backgroundColor: s.subjectColor }}
                            >
                              {s.subjectName[0].toUpperCase()}
                            </div>
                            <div>
                              <p className="font-medium">{s.subjectName}</p>
                              <p className="text-xs text-muted-foreground">
                                {s.sessionCount} 次专注 · 完成 {s.tasksCompleted} 项任务
                              </p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="font-serif font-medium">
                              {formatMinutesToHoursAndMinutes(s.totalMinutes)}
                            </p>
                          </div>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{ width: `${pct}%`, backgroundColor: s.subjectColor }}
                          />
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
