import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";

import Dashboard from "@/pages/dashboard";
import Tasks from "@/pages/tasks";
import Timer from "@/pages/timer";
import Progress from "@/pages/progress";
import Subjects from "@/pages/subjects";
import GradesDashboard from "@/pages/grades-dashboard";
import GradesExams from "@/pages/grades-exams";
import GradesAnalysis from "@/pages/grades-analysis";
import GradesCompare from "@/pages/grades-compare";

const queryClient = new QueryClient();

function Router() {
  return (
    <Switch>
      <Route path="/" component={Dashboard} />
      <Route path="/tasks" component={Tasks} />
      <Route path="/timer" component={Timer} />
      <Route path="/progress" component={Progress} />
      <Route path="/subjects" component={Subjects} />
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
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
