import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { TrendingUp, TrendingDown, Minus, BarChart2 } from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend, Cell,
} from "recharts";

import { Layout } from "@/components/layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { gradesApi, SUBJECTS, MAX_SCORES, TOTAL_MAX, type Exam } from "@/lib/grades-client";

const SUBJECT_COLORS: Record<string, string> = {
  语文: "#6366f1", 数学: "#f59e0b", 英语: "#10b981",
  物理: "#3b82f6", 化学: "#ef4444", 生物: "#8b5cf6",
};

function DeltaBadge({ delta }: { delta: number }) {
  if (delta > 0) return (
    <span className="inline-flex items-center gap-0.5 text-green-600 font-medium text-sm">
      <TrendingUp className="h-3.5 w-3.5" /> +{delta}
    </span>
  );
  if (delta < 0) return (
    <span className="inline-flex items-center gap-0.5 text-red-500 font-medium text-sm">
      <TrendingDown className="h-3.5 w-3.5" /> {delta}
    </span>
  );
  return (
    <span className="inline-flex items-center gap-0.5 text-muted-foreground text-sm">
      <Minus className="h-3.5 w-3.5" /> 持平
    </span>
  );
}

export default function GradesCompare() {
  const { data: exams, isLoading } = useQuery({
    queryKey: ["grades-exams"],
    queryFn: gradesApi.listExams,
  });

  const [idA, setIdA] = useState<string>("none");
  const [idB, setIdB] = useState<string>("none");

  const examA = exams?.find(e => e.id === Number(idA)) ?? null;
  const examB = exams?.find(e => e.id === Number(idB)) ?? null;

  // Chart data — side by side bars per subject
  const common=Object.keys(examA?.grades??{}).filter(s=>examB?.grades[s]!=null);
  const chartData = common.map(s => ({
    subject: s,
    [examA?.name ?? "考试A"]: examA?.grades[s] ?? 0,
    [examB?.name ?? "考试B"]: examB?.grades[s] ?? 0,
    max: MAX_SCORES[s],
  }));

  const totalA = examA?.total ?? 0;
  const totalB = examB?.total ?? 0;
  const totalDelta = totalB - totalA;

  const canCompare = examA !== null && examB !== null && idA !== "none" && idB !== "none" && idA !== idB;

  return (
    <Layout>
      <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
        <header>
          <h1 className="text-3xl font-medium tracking-tight mb-1">成绩对比</h1>
          <p className="text-muted-foreground">选择两次考试，逐科对比进退步情况。</p>
        </header>

        {/* 选择考试 */}
        <Card className="shadow-sm">
          <CardContent className="p-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="space-y-2">
                <p className="text-sm font-medium text-muted-foreground">基准考试（对比起点）</p>
                {isLoading ? <Skeleton className="h-10 w-full" /> : (
                  <Select value={idA} onValueChange={setIdA}>
                    <SelectTrigger className="bg-background">
                      <SelectValue placeholder="选择考试…" />
                    </SelectTrigger>
                    <SelectContent>
                      {exams?.map(e => (
                        <SelectItem key={e.id} value={String(e.id)} disabled={String(e.id) === idB}>
                          {e.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                {examA && (
                  <p className="text-xs text-muted-foreground">{examA.date} · 总分 {examA.total}</p>
                )}
              </div>

              <div className="space-y-2">
                <p className="text-sm font-medium text-muted-foreground">对比考试（目标）</p>
                {isLoading ? <Skeleton className="h-10 w-full" /> : (
                  <Select value={idB} onValueChange={setIdB}>
                    <SelectTrigger className="bg-background">
                      <SelectValue placeholder="选择考试…" />
                    </SelectTrigger>
                    <SelectContent>
                      {exams?.map(e => (
                        <SelectItem key={e.id} value={String(e.id)} disabled={String(e.id) === idA}>
                          {e.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                {examB && (
                  <p className="text-xs text-muted-foreground">{examB.date} · 总分 {examB.total}</p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 占位提示 */}
        {!canCompare && (
          <div className="flex flex-col items-center justify-center py-20 gap-3 text-muted-foreground">
            <BarChart2 className="h-12 w-12 opacity-20" />
            <p className="font-medium">请选择两次不同的考试</p>
            <p className="text-sm">选好后将自动显示逐科对比结果</p>
          </div>
        )}

        {canCompare && (
          <>
            {/* 总分对比横幅 */}
            <div className="grid grid-cols-3 gap-4 text-center">
              <Card className="shadow-sm">
                <CardContent className="p-5">
                  <p className="text-xs text-muted-foreground mb-1 truncate">{examA.name}</p>
                  <div className="text-4xl font-serif font-light">{totalA}</div>
                  <p className="text-xs text-muted-foreground mt-1">/ {examA?.totalMax}</p>
                </CardContent>
              </Card>

              <Card className={`shadow-sm flex items-center justify-center ${totalDelta > 0 ? "border-green-200 bg-green-50/50" : totalDelta < 0 ? "border-red-200 bg-red-50/50" : ""}`}>
                <CardContent className="p-5 flex flex-col items-center justify-center">
                  <p className="text-xs text-muted-foreground mb-2">总分变化</p>
                  <div className={`text-3xl font-serif font-light ${totalDelta > 0 ? "text-green-600" : totalDelta < 0 ? "text-red-500" : "text-muted-foreground"}`}>
                    {totalDelta > 0 ? `+${totalDelta}` : totalDelta === 0 ? "持平" : totalDelta}
                  </div>
                  {totalDelta !== 0 && (
                    <p className="text-xs text-muted-foreground mt-1">
                      {totalDelta > 0 ? "进步了" : "退步了"} {Math.abs(totalDelta)} 分
                    </p>
                  )}
                </CardContent>
              </Card>

              <Card className="shadow-sm">
                <CardContent className="p-5">
                  <p className="text-xs text-muted-foreground mb-1 truncate">{examB.name}</p>
                  <div className="text-4xl font-serif font-light">{totalB}</div>
                  <p className="text-xs text-muted-foreground mt-1">/ {examB?.totalMax}</p>
                </CardContent>
              </Card>
            </div>

            {/* 柱状图对比 */}
            <Card className="shadow-sm">
              <CardHeader>
                <CardTitle className="text-base font-medium">各科得分对比</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} barCategoryGap="30%">
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                      <XAxis dataKey="subject" tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} width={30} />
                      <Tooltip
                        contentStyle={{ borderRadius: "0.5rem", border: "1px solid hsl(var(--border))", background: "hsl(var(--card))", fontSize: "0.85rem" }}
                        formatter={(v: number, name: string) => [`${v} 分`, name]}
                      />
                      <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
                      <Bar dataKey={examA.name} radius={[4, 4, 0, 0]} maxBarSize={32} fill="hsl(var(--muted-foreground)/0.5)">
                        {chartData.map((entry) => (
                          <Cell key={entry.subject} fill={SUBJECT_COLORS[entry.subject] + "88"} />
                        ))}
                      </Bar>
                      <Bar dataKey={examB.name} radius={[4, 4, 0, 0]} maxBarSize={32}>
                        {chartData.map((entry) => (
                          <Cell key={entry.subject} fill={SUBJECT_COLORS[entry.subject]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex items-center gap-6 justify-center mt-2 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm bg-muted-foreground/40" />{examA.name}（浅色）</span>
                  <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm bg-primary" />{examB.name}（深色）</span>
                </div>
              </CardContent>
            </Card>

            {/* 逐科对比表格 */}
            <Card className="shadow-sm">
              <CardHeader>
                <CardTitle className="text-base font-medium">共同科目对比（分差为原始分）</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {common.map(s => {
                    const scoreA = examA.grades[s] ?? 0;
                    const scoreB = examB.grades[s] ?? 0;
                    const delta = Math.round((scoreB - scoreA) * 10) / 10;
                    const maxS = MAX_SCORES[s];
                    const pctA = Math.round((scoreA / examA.maxima[s]) * 100);
                    const pctB = Math.round((scoreB / examB.maxima[s]) * 100);

                    return (
                      <div key={s} className="grid grid-cols-[1fr_auto_1fr] items-center gap-4 py-3 border-b last:border-0">
                        {/* 左：基准考试 */}
                        <div className="text-right">
                          <div className="text-xl font-serif" style={{ color: SUBJECT_COLORS[s] }}>{scoreA}</div>
                          <div className="text-xs text-muted-foreground">{pctA}%</div>
                          <div className="mt-1 h-1 w-full rounded-full bg-muted overflow-hidden">
                            <div className="h-full rounded-full opacity-50" style={{ width: `${pctA}%`, backgroundColor: SUBJECT_COLORS[s] }} />
                          </div>
                        </div>

                        {/* 中：科目名 + 涨跌 */}
                        <div className="flex flex-col items-center gap-1 min-w-[72px]">
                          <div className="flex items-center gap-1.5">
                            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: SUBJECT_COLORS[s] }} />
                            <span className="text-sm font-medium">{s}</span>
                          </div>
                          <DeltaBadge delta={delta} />
                        </div>

                        {/* 右：对比考试 */}
                        <div className="text-left">
                          <div className="text-xl font-serif" style={{ color: SUBJECT_COLORS[s] }}>{scoreB}</div>
                          <div className="text-xs text-muted-foreground">{pctB}%</div>
                          <div className="mt-1 h-1 w-full rounded-full bg-muted overflow-hidden">
                            <div className="h-full rounded-full" style={{ width: `${pctB}%`, backgroundColor: SUBJECT_COLORS[s] }} />
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {/* 总分行 */}
                  <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4 pt-3">
                    <div className="text-right">
                      <div className="text-2xl font-serif font-medium">{totalA}</div>
                      <div className="text-xs text-muted-foreground">/ {examA?.totalMax}</div>
                    </div>
                    <div className="flex flex-col items-center gap-1 min-w-[72px]">
                      <span className="text-sm font-medium text-muted-foreground">总分</span>
                      <DeltaBadge delta={totalDelta} />
                    </div>
                    <div className="text-left">
                      <div className="text-2xl font-serif font-medium">{totalB}</div>
                      <div className="text-xs text-muted-foreground">/ {examB?.totalMax}</div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* 小结 */}
            {(() => {
              const improved = SUBJECTS.filter(s => (examB.grades[s] ?? 0) > (examA.grades[s] ?? 0));
              const declined = SUBJECTS.filter(s => (examB.grades[s] ?? 0) < (examA.grades[s] ?? 0));
              const stable = SUBJECTS.filter(s => (examB.grades[s] ?? 0) === (examA.grades[s] ?? 0));
              return (
                <Card className="shadow-sm border-primary/20 bg-primary/5">
                  <CardContent className="p-5">
                    <p className="text-sm font-medium mb-3">对比小结</p>
                    <div className="flex flex-wrap gap-4 text-sm">
                      {improved.length > 0 && (
                        <div className="flex items-center gap-2">
                          <TrendingUp className="h-4 w-4 text-green-600 shrink-0" />
                          <span className="text-green-700"><b>进步科目：</b>{improved.join("、")}</span>
                        </div>
                      )}
                      {declined.length > 0 && (
                        <div className="flex items-center gap-2">
                          <TrendingDown className="h-4 w-4 text-red-500 shrink-0" />
                          <span className="text-red-700"><b>退步科目：</b>{declined.join("、")}</span>
                        </div>
                      )}
                      {stable.length > 0 && (
                        <div className="flex items-center gap-2">
                          <Minus className="h-4 w-4 text-muted-foreground shrink-0" />
                          <span className="text-muted-foreground"><b>持平科目：</b>{stable.join("、")}</span>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })()}
          </>
        )}
      </div>
    </Layout>
  );
}
