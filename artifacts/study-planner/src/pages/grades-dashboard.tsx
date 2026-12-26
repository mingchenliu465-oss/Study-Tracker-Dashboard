import { useQuery } from "@tanstack/react-query";
import { TrendingUp, TrendingDown, Award, BookOpen, BarChart2, AlertCircle } from "lucide-react";
import { Link } from "wouter";
import {
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend,
} from "recharts";

import { Layout } from "@/components/layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { gradesApi, SUBJECTS, MAX_SCORES, TOTAL_MAX } from "@/lib/grades-client";

const SUBJECT_COLORS: Record<string, string> = {
  语文: "#6366f1", 数学: "#f59e0b", 英语: "#10b981",
  物理: "#3b82f6", 化学: "#ef4444", 生物: "#8b5cf6",
};

export default function GradesDashboard() {
  const { data: stats, isLoading, error } = useQuery({
    queryKey: ["grades-stats"],
    queryFn: gradesApi.getStats,
  });

  const { data: analysis } = useQuery({
    queryKey: ["grades-analysis"],
    queryFn: gradesApi.getAnalysis,
  });

  if (error) {
    return (
      <Layout>
        <div className="flex flex-col items-center justify-center py-24 gap-4 text-muted-foreground">
          <AlertCircle className="h-10 w-10 opacity-40" />
          <p className="font-medium">无法连接成绩服务</p>
          <p className="text-sm">请确认后端服务正在运行（端口 8000）</p>
        </div>
      </Layout>
    );
  }

  const ov = stats?.overview;
  const trend = ov?.progress ?? 0;

  // Chart data — one point per exam, total score
  const chartData = stats?.exams.map(e => ({
    name: e.name.replace("年", "").replace("考试", "").replace("月考", "月"),
    总分: e.total,
    ...Object.fromEntries((stats?.subjects.map(x=>x.subject)??[]).map(s => [s, e.grades[s] ?? null])),
  })) ?? [];

  return (
    <Layout>
      <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-medium tracking-tight mb-1">成绩总览</h1>
            <p className="text-muted-foreground">
              {ov ? `共记录 ${ov.total_exams} 次考试 · 最近：${ov.latest_name}` : "追踪你的高中成绩变化"}
            </p>
          </div>
          <Button asChild size="lg" className="rounded-full shadow-sm shrink-0">
            <Link href="/grades-exams">查看所有考试</Link>
          </Button>
        </header>

        {/* 核心指标 */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {/* 最新总分 */}
          <Card className="hover-elevate shadow-sm col-span-2 lg:col-span-1">
            <CardContent className="p-6">
              <p className="text-sm text-muted-foreground font-medium mb-1">最新总分</p>
              {isLoading ? <Skeleton className="h-9 w-24" /> : (
                <>
                  <div className="text-4xl font-serif font-light">
                    {ov?.latest_total ?? "—"}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">满分 {ov?.total_max} 分</p>
                </>
              )}
            </CardContent>
          </Card>

          {/* 进退步 */}
          <Card className={`hover-elevate shadow-sm ${trend > 0 ? "border-green-200" : trend < 0 ? "border-red-200" : ""}`}>
            <CardContent className="p-6">
              <p className="text-sm text-muted-foreground font-medium mb-1">较上次</p>
              {isLoading ? <Skeleton className="h-9 w-24" /> : (
                <div className={`text-4xl font-serif font-light flex items-center gap-1 ${trend > 0 ? "text-green-600" : trend < 0 ? "text-red-500" : "text-muted-foreground"}`}>
                  {trend > 0 ? <TrendingUp className="h-6 w-6" /> : trend < 0 ? <TrendingDown className="h-6 w-6" /> : null}
                  {trend > 0 ? `+${trend}` : trend === 0 ? "持平" : trend}
                </div>
              )}
            </CardContent>
          </Card>

          {/* 排名 */}
          <Card className="hover-elevate shadow-sm">
            <CardContent className="p-6">
              <p className="text-sm text-muted-foreground font-medium mb-1">最近排名</p>
              {isLoading ? <Skeleton className="h-9 w-24" /> : (
                <>
                  {ov?.latest_rank != null ? (
                    <div className="text-3xl font-serif font-light">班 {ov.latest_rank} 名</div>
                  ) : (
                    <div className="text-4xl font-serif font-light text-muted-foreground">—</div>
                  )}
                  {ov?.latest_grade_rank != null && (
                    <p className="text-sm text-blue-600 mt-1">年级第 {ov.latest_grade_rank} 名</p>
                  )}
                </>
              )}
            </CardContent>
          </Card>

          {/* 薄弱科目 */}
          <Card className="hover-elevate shadow-sm">
            <CardContent className="p-6">
              <p className="text-sm text-muted-foreground font-medium mb-1">薄弱科目</p>
              {isLoading ? <Skeleton className="h-9 w-24" /> : (
                <div className="text-base font-medium mt-1">
                  {analysis?.weak.length
                    ? analysis.weak.map(w => (
                        <span key={w.subject} className="inline-flex items-center gap-1 mr-2">
                          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: SUBJECT_COLORS[w.subject] }} />
                          {w.subject}
                        </span>
                      ))
                    : <span className="text-green-600 text-sm">暂无薄弱科目 🎉</span>
                  }
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* 总分趋势图 */}
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle className="text-base font-medium">总分走势</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? <Skeleton className="h-52 w-full" /> : chartData.length < 2 ? (
              <div className="h-52 flex items-center justify-center text-sm text-muted-foreground">
                至少需要两次考试数据才能显示趋势
              </div>
            ) : (
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                    <YAxis domain={["auto", "auto"]} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} width={36} />
                    <Tooltip
                      contentStyle={{ borderRadius: "0.5rem", border: "1px solid hsl(var(--border))", background: "hsl(var(--card))", fontSize: "0.875rem" }}
                      formatter={(v: number) => [`${v} 分`, "总分"]}
                    />
                    <Line type="monotone" dataKey="总分" stroke="hsl(var(--primary))" strokeWidth={2.5} dot={{ r: 4 }} activeDot={{ r: 6 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        {/* 各科成绩对比 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* 各科最新得分率 */}
          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle className="text-base font-medium">各科得分率（最新）</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {isLoading ? Array(6).fill(0).map((_, i) => <Skeleton key={i} className="h-8 w-full" />) :
                stats?.subjects.map(s => {
                  const pct = Math.round((s.latest / s.max_score) * 100);
                  return (
                    <div key={s.subject}>
                      <div className="flex justify-between text-sm mb-1">
                        <div className="flex items-center gap-2">
                          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: SUBJECT_COLORS[s.subject] }} />
                          <span className="font-medium">{s.subject}</span>
                        </div>
                        <span className="text-muted-foreground">{s.latest} / {s.max_score} ({pct}%)</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                        <div className="h-full rounded-full transition-all duration-700" style={{ width: `${pct}%`, backgroundColor: SUBJECT_COLORS[s.subject] }} />
                      </div>
                    </div>
                  );
                })
              }
            </CardContent>
          </Card>

          {/* 学习建议 */}
          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle className="text-base font-medium flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-primary" /> 学习建议
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {isLoading ? Array(3).fill(0).map((_, i) => <Skeleton key={i} className="h-10 w-full" />) :
                analysis?.suggestions.length === 0 ? (
                  <p className="text-sm text-muted-foreground">暂无建议</p>
                ) :
                analysis?.suggestions.slice(0, 4).map((s, i) => (
                  <div key={i} className="flex gap-2 text-sm">
                    <span className="mt-0.5 h-4 w-4 shrink-0 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-bold">{i + 1}</span>
                    <p className="text-muted-foreground leading-relaxed">{s}</p>
                  </div>
                ))
              }
              <div className="pt-2">
                <Button variant="ghost" size="sm" asChild className="text-xs">
                  <Link href="/grades-analysis">查看完整分析 →</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </Layout>
  );
}
