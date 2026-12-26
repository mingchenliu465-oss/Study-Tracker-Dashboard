import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/context/auth-context";
import { TimerProvider } from "@/context/timer-context";
import NotFound from "@/pages/not-found";
import LoginPage from "@/pages/login";

import Dashboard from "@/pages/dashboard";
import Tasks from "@/pages/tasks";
import Timer from "@/pages/timer";
import Progress from "@/pages/progress";
import Subjects from "@/pages/subjects";
import GradesDashboard from "@/pages/grades-dashboard";
import GradesExams from "@/pages/grades-exams";
import GradesAnalysis from "@/pages/grades-analysis";
import GradesCompare from "@/pages/grades-compare";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failureCount, error: any) => {
        // Don't retry on 401/403
        if (error?.message?.includes("401") || error?.message?.includes("403")) return false;
        return failureCount < 2;
      },
    },
  },
});

function AppRouter() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 rounded-md bg-primary animate-pulse" />
          <p className="text-sm text-muted-foreground">加载中…</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  return (
    <Switch>
      <Route path="/" component={Dashboard} />
      <Route path="/tasks" component={Tasks} />
      <Route path="/timer" component={Timer} />
      <Route path="/progress" component={Progress} />
      <Route path="/subjects" component={Subjects} />
      <Route path="/review" component={()=> <iframe title="试卷复盘" className="w-full h-[100dvh] border-0" src="/review/index.html" />} />
      <Route path="/grades" component={GradesDashboard} />
      <Route path="/grades-exams" component={GradesExams} />
      <Route path="/grades-analysis" component={GradesAnalysis} />
      <Route path="/grades-compare" component={GradesCompare} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <AuthProvider>
          <TimerProvider>
            <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
              <AppRouter />
            </WouterRouter>
          </TimerProvider>
          <Toaster />
        </AuthProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
