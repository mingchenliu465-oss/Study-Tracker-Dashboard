import { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { 
  BookOpen, 
  CheckSquare, 
  Timer, 
  BarChart3, 
  Library 
} from "lucide-react";
import { cn } from "@/lib/utils";

interface LayoutProps {
  children: ReactNode;
}

export function Layout({ children }: LayoutProps) {
  const [location] = useLocation();

  const navItems = [
    { href: "/", label: "Dashboard", icon: Library },
    { href: "/tasks", label: "To-do List", icon: CheckSquare },
    { href: "/timer", label: "Focus Timer", icon: Timer },
    { href: "/progress", label: "Progress", icon: BarChart3 },
  ];

  return (
    <div className="min-h-[100dvh] flex flex-col md:flex-row bg-background">
      {/* Sidebar Navigation */}
      <aside className="w-full md:w-64 bg-sidebar border-b md:border-b-0 md:border-r border-sidebar-border shrink-0 md:h-[100dvh] md:sticky md:top-0 flex flex-col">
        <div className="p-6 flex items-center gap-3">
          <div className="h-8 w-8 rounded-md bg-primary flex items-center justify-center shadow-sm">
            <BookOpen className="h-5 w-5 text-primary-foreground" />
          </div>
          <span className="font-serif text-xl font-medium tracking-tight text-sidebar-foreground">Study Planner</span>
        </div>
        
        <nav className="flex-1 px-4 pb-4 md:py-4 flex md:flex-col gap-1 overflow-x-auto md:overflow-x-visible no-scrollbar">
          {navItems.map((item) => {
            const isActive = location === item.href || (item.href !== "/" && location.startsWith(item.href));
            return (
              <Link 
                key={item.href} 
                href={item.href}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors shrink-0",
                  "hover-elevate",
                  isActive 
                    ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-sm" 
                    : "text-sidebar-foreground/70 hover:text-sidebar-foreground"
                )}
                data-testid={`nav-${item.label.toLowerCase().replace(/\s+/g, '-')}`}
              >
                <item.icon className={cn("h-4 w-4", isActive ? "text-primary" : "text-sidebar-foreground/50")} />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <div className="flex-1 p-6 md:p-10 lg:p-12 overflow-y-auto w-full max-w-5xl mx-auto">
          {children}
        </div>
      </main>
    </div>
  );
}
