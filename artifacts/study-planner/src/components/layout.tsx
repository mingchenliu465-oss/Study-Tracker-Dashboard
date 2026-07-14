import { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import {
  BookOpen,
  CheckSquare,
  Timer,
  BarChart3,
  Library,
  Palette,
  GraduationCap,
  ClipboardList,
  TrendingUp,
  GitCompare,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface LayoutProps {
  children: ReactNode;
}

export function Layout({ children }: LayoutProps) {
  const [location] = useLocation();

  const mainNav = [
    { href: "/", label: "首页", icon: Library },
    { href: "/tasks", label: "待办清单", icon: CheckSquare },
    { href: "/timer", label: "专注计时", icon: Timer },
    { href: "/progress", label: "学习进度", icon: BarChart3 },
  ];

  const gradesNav = [
    { href: "/grades", label: "成绩总览", icon: GraduationCap },
    { href: "/grades-exams", label: "考试记录", icon: ClipboardList },
    { href: "/grades-analysis", label: "成绩分析", icon: TrendingUp },
    { href: "/grades-compare", label: "成绩对比", icon: GitCompare },
  ];

  const secondaryNav = [
    { href: "/subjects", label: "科目管理", icon: Palette },
  ];

  function NavLink({ href, label, icon: Icon }: { href: string; label: string; icon: React.ElementType }) {
    const isActive = location === href || (href !== "/" && location.startsWith(href));
    return (
      <Link
        href={href}
        className={cn(
          "flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-all duration-150 shrink-0",
          "hover-elevate",
          isActive
            ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-sm"
            : "text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent/40"
        )}
      >
        <Icon className={cn("h-4 w-4 shrink-0", isActive ? "text-primary" : "text-sidebar-foreground/50")} />
        {label}
      </Link>
    );
  }

  return (
    <div className="min-h-[100dvh] flex flex-col md:flex-row bg-background">
      <aside className="w-full md:w-56 bg-sidebar border-b md:border-b-0 md:border-r border-sidebar-border shrink-0 md:h-[100dvh] md:sticky md:top-0 flex flex-col">
        {/* Logo */}
        <div className="p-5 flex items-center gap-3 shrink-0">
          <div className="h-8 w-8 rounded-md bg-primary flex items-center justify-center shadow-sm">
            <BookOpen className="h-5 w-5 text-primary-foreground" />
          </div>
          <span className="font-serif text-lg font-medium tracking-tight text-sidebar-foreground">
            学习计划
          </span>
        </div>

        {/* Main nav */}
        <nav className="flex-1 px-3 pb-2 md:py-2 flex md:flex-col gap-1 overflow-x-auto md:overflow-x-visible no-scrollbar">
          {mainNav.map(item => <NavLink key={item.href} {...item} />)}
        </nav>

        {/* Grades nav — desktop */}
        <div className="hidden md:block px-3 space-y-1">
          <div className="border-t border-sidebar-border my-3" />
          <p className="px-3 text-xs font-medium text-sidebar-foreground/40 uppercase tracking-widest mb-1">成绩管理</p>
          {gradesNav.map(item => <NavLink key={item.href} {...item} />)}
        </div>

        {/* Secondary nav — desktop */}
        <div className="hidden md:block px-3 pb-4 space-y-1">
          <div className="border-t border-sidebar-border my-3" />
          {secondaryNav.map(item => <NavLink key={item.href} {...item} />)}
        </div>

        {/* Grades + Secondary nav — mobile */}
        <div className="md:hidden px-3 pb-3 flex gap-1 overflow-x-auto no-scrollbar">
          {gradesNav.map(item => <NavLink key={item.href} {...item} />)}
          {secondaryNav.map(item => <NavLink key={item.href} {...item} />)}
        </div>
      </aside>

      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <div className="flex-1 p-6 md:p-10 lg:p-12 overflow-y-auto w-full max-w-5xl mx-auto">
          {children}
        </div>
      </main>
    </div>
  );
}
