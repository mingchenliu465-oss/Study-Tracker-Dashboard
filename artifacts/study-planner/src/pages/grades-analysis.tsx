import { useQuery } from "@tanstack/react-query";
import { TrendingUp, TrendingDown, AlertCircle, BookOpen, Lightbulb } from "lucide-react";
import {
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend,
} from "recharts";

import { Layout } from "@/components/layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { gradesApi, SUBJECTS, MAX_SCORES } from "@/lib/grades-client";

const SUBJECT_COLORS: Record<string, string> = {
  语文: "#6366f1", 数学: "#f59e0b", 英语: "#10b981",
  物理: "#3b82f6", 化学: "#ef4444", 生物: "#8b5cf6",
};

export default function GradesAnalysis() {
  const { data: stats, isLoading: loadingStats } = useQuery({
    queryKey: ["grades-stats"],
    queryFn: gradesApi.getStats,
  });

  const { data: analysis, isLoading: loadingAnalysis } = useQuery({
    queryKey: ["grades-analysis"],
    queryFn: gradesApi.getAnalysis,
  });

  const isLoading = loadingStats || loadingAnalysis;

  // Prepare chart data — each exam as a point for each subject
  const chartData = stats?.exams.map(e => ({
    name: e.name.replace("年", "").replace("考试", "").replace("月考", "月"),
    ...Object.fromEntries((stats?.subjects.map(x=>x.subject)??[]).map(s => [s, e.grades[s] ?? null])),
  })) ?? [];

  // Rank trend data
  const rankData = stats?.exams
    .filter(e => e.class_rank != null)
    .map(e => ({
      name: e.name.replace("年", "").replace("考试", "").replace("月考", "月"),
      排名: e.class_rank,
    })) ?? [];

  return (
    <Layout>
      <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
        <header>
          <h1 className="text-3xl font-medium tracking-tight mb-1">成绩分析</h1>
          <p className="text-muted-foreground">深度分析各科趋势、找出薄弱环节并给出学习建议。</p>
        </header>

        {/* 各科趋势折线图 */}
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle className="text-base font-medium">各科成绩趋势</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? <Skeleton className="h-64 w-full" /> : chartData.length < 2 ? (
              <div className="h-64 flex items-center justify-center text-sm text-muted-foreground">至少需要两次考试数据</div>
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="name" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} width={30} />
                    <Tooltip
                      contentStyle={{ borderRadius: "0.5rem", border: "1px solid hsl(var(--border))", background: "hsl(var(--card))", fontSize: "0.8rem" }}
                    />
                    <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
                    {(stats?.subjects.map(x=>x.subject)??[]).map(s => (
                      <Line key={s} type="monotone" dataKey={s} stroke={SUBJECT_COLORS[s]} strokeWidth={2} dot={{ r: 3 }} activeDot={{ r: 5 }} connectNulls />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        {/* 排名趋势 */}
        {rankData.length >= 2 && (
          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle className="text-base font-medium">班级排名走势</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={rankData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="name" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                    <YAxis reversed tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} width={30} label={{ value: "名次", angle: -90, position: "insideLeft", style: { fontSize: 10 } }} />
                    <Tooltip
                      formatter={(v: number) => [`第 ${v} 名`, "班级排名"]}
                      contentStyle={{ borderRadius: "0.5rem", border: "1px solid hsl(var(--border))", background: "hsl(var(--card))", fontSize: "0.8rem" }}
                    />
                    <Line type="monotone" dataKey="排名" stroke="hsl(var(--primary))" strokeWidth={2.5} dot={{ r: 4 }} activeDot={{ r: 6 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <p className="text-xs text-muted-foreground mt-2 text-center">纵轴越低表示排名越靠前</p>
            </CardContent>
          </Card>
        )}

        {/* 各科详细统计 */}
        <div>
          <h2 className="text-xl font-serif font-medium mb-4">各科详细统计</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {isLoading
              ? Array(6).fill(0).map((_, i) => <Skeleton key={i} className="h-36 w-full rounded-xl" />)
              : !stats?.subjects || stats.subjects.length === 0
              ? (
                <div className="col-span-full py-14 flex flex-col items-center gap-3 text-center text-muted-foreground">
                  <BookOpen className="h-10 w-10 opacity-20" />
                  <div>
                    <p className="font-medium">还没有考试数据</p>
                    <p className="text-sm mt-1">在「考试记录」页面录入成绩后，这里会显示各科分析。</p>
                  </div>
                </div>
              )
              : stats?.subjects.map(s => {
                  const pct = Math.round((s.latest / s.max_score) * 100);
                  const isWeak = analysis?.weak.some(w => w.subject === s.subject);
                  const isImproving = analysis?.improving.some(im => im.subject === s.subject);
                  const isDeclining = analysis?.declining.some(d => d.subject === s.subject);
                  return (
                    <Card key={s.subject} className={`shadow-sm hover-elevate ${isWeak ? "border-red-200" : isImproving ? "border-green-200" : ""}`}>
                      <CardContent className="p-5">
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center gap-2">
                            <span className="h-3 w-3 rounded-full" style={{ backgroundColor: SUBJECT_COLORS[s.subject] }} />
                            <span className="font-medium">{s.subject}</span>
                          </div>
                          <div className="flex items-center gap-1">
                            {isImproving && <TrendingUp className="h-4 w-4 text-green-500" />}
                            {isDeclining && <TrendingDown className="h-4 w-4 text-red-400" />}
                            {isWeak && <AlertCircle className="h-4 w-4 text-amber-500" />}
                          </div>
                        </div>
                        <div className="grid grid-cols-3 gap-2 text-center text-sm mb-3">
                          <div>
                            <div className="text-muted-foreground text-xs mb-0.5">最新</div>
                            <div className="font-serif text-lg" style={{ color: SUBJECT_COLORS[s.subject] }}>{s.latest}</div>
                          </div>
                          <div>
                            <div className="text-muted-foreground text-xs mb-0.5">平均</div>
                            <div className="font-serif text-lg">{s.avg}</div>
                          </div>
                          <div>
                            <div className="text-muted-foreground text-xs mb-0.5">较上次</div>
                            <div className={`font-serif text-lg ${s.trend > 0 ? "text-green-600" : s.trend < 0 ? "text-red-500" : "text-muted-foreground"}`}>
                              {s.trend > 0 ? `+${s.trend}` : s.trend}
                            </div>
                          </div>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                          <div className="h-full rounded-full transition-all duration-700" style={{ width: `${pct}%`, backgroundColor: SUBJECT_COLORS[s.subject] }} />
                        </div>
                        <div className="text-xs text-muted-foreground mt-1 text-right">{pct}% · 满分 {s.max_score}</div>
                      </CardContent>
                    </Card>
                  );
                })
            }
          </div>
        </div>

        {/* 学习建议 */}
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle className="text-base font-medium flex items-center gap-2">
              <Lightbulb className="h-4 w-4 text-amber-500" /> 个性化学习建议
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {isLoading ? Array(4).fill(0).map((_, i) => <Skeleton key={i} className="h-10 w-full" />) :
              analysis?.suggestions.map((s, i) => (
                <div key={i} className="flex gap-3 p-3 rounded-lg bg-muted/40 border text-sm">
                  <span className="mt-0.5 h-5 w-5 shrink-0 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-bold">{i + 1}</span>
                  <p className="text-foreground leading-relaxed">{s}</p>
                </div>
              ))
            }
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
