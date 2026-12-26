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
  LogOut,
  Sparkles,
  LogIn,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/context/auth-context";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface LayoutProps {
  children: ReactNode;
}

export function Layout({ children }: LayoutProps) {
  const [location] = useLocation();
  const { user, logout } = useAuth();
  const isGuest = user?.role === "guest";

  const mainNav = [
    { href: "/", label: "首页", icon: Library },
    { href: "/tasks", label: "待办清单", icon: CheckSquare },
    { href: "/timer", label: "专注计时", icon: Timer },
    { href: "/progress", label: "学习进度", icon: BarChart3 },
  ];

  const gradesNav = [
    { href: "/grades", label: "成绩总览", icon: GraduationCap },
    { href: "/review", label: "试卷复盘", icon: ClipboardList },
    { href: "/grades-exams", label: "考试记录", icon: ClipboardList },
    { href: "/grades-analysis", label: "成绩分析", icon: TrendingUp },
    { href: "/grades-compare", label: "成绩对比", icon: GitCompare },
  ];

  const secondaryNav = [
    { href: "/subjects", label: "科目管理", icon: Palette },
  ];

  function NavLink({ href, label, icon: Icon }: { href: string; label: string; icon: React.ElementType }) {
    const isActive = location === href || (href !== "/" && location.startsWith(href + "/"));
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

        {/* Guest banner */}
        {isGuest && (
          <div className="mx-3 mb-2 px-3 py-2 rounded-md bg-amber-50 border border-amber-200 flex items-center gap-2">
            <Sparkles className="h-3.5 w-3.5 text-amber-500 shrink-0" />
            <span className="text-xs text-amber-700 font-medium flex-1">Demo 体验模式（只读）</span>
            <button
              onClick={logout}
              className="text-xs text-amber-600 hover:text-amber-800 underline underline-offset-2 shrink-0 font-medium"
            >
              退出
            </button>
          </div>
        )}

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
        <div className="hidden md:block px-3 space-y-1">
          <div className="border-t border-sidebar-border my-3" />
          {secondaryNav.map(item => <NavLink key={item.href} {...item} />)}
        </div>

        {/* Grades + Secondary nav — mobile */}
        <div className="md:hidden px-3 pb-1 flex gap-1 overflow-x-auto no-scrollbar">
          {gradesNav.map(item => <NavLink key={item.href} {...item} />)}
          {secondaryNav.map(item => <NavLink key={item.href} {...item} />)}
        </div>

        {/* Mobile logout */}
        <div className="md:hidden px-3 pb-3 pt-1 shrink-0">
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-start gap-2 text-sidebar-foreground/60 hover:text-sidebar-foreground h-8 px-2"
            onClick={logout}
          >
            {isGuest ? <LogIn className="h-3.5 w-3.5" /> : <LogOut className="h-3.5 w-3.5" />}
            {isGuest ? "退出 Demo / 登录账号" : "退出登录"}
          </Button>
        </div>

        {/* User info + logout — desktop only */}
        <div className="hidden md:flex flex-col px-3 pb-4">
          <div className="border-t border-sidebar-border my-3" />
          <div className="flex items-center gap-2 px-2 mb-2">
            <div className="h-6 w-6 rounded-full bg-primary/20 flex items-center justify-center shrink-0">
              <span className="text-xs font-semibold text-primary">
                {user?.username?.charAt(0).toUpperCase()}
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-sidebar-foreground truncate">{user?.username}</p>
              {isGuest ? (
                <Badge variant="secondary" className="text-[10px] h-4 px-1.5 mt-0.5">Demo</Badge>
              ) : (
                <p className="text-[10px] text-sidebar-foreground/40 capitalize">{user?.role}</p>
              )}
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-start gap-2 text-sidebar-foreground/60 hover:text-sidebar-foreground h-8 px-2"
            onClick={logout}
          >
            <LogOut className="h-3.5 w-3.5" />
            退出登录
          </Button>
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
