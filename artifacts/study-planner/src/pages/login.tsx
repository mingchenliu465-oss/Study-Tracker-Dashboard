import { useState } from "react";
import { BookOpen, Lock, User, Sparkles, ArrowRight, Eye, EyeOff } from "lucide-react";
import { useAuth } from "@/context/auth-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";

export default function LoginPage() {
  const { login, loginAsGuest } = useAuth();
  const [showForm, setShowForm] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(username, password);
    } catch (err: any) {
      setError(err.message ?? "登录失败，请重试");
    } finally {
      setLoading(false);
    }
  };

  const handleGuest = async () => {
    setLoading(true);
    try {
      await loginAsGuest();
    } catch {
      setError("Demo 模式暂时不可用");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[100dvh] flex flex-col items-center justify-center bg-background px-4 py-12">
      {/* Brand */}
      <div className="flex flex-col items-center gap-4 mb-10">
        <div className="h-16 w-16 rounded-2xl bg-primary flex items-center justify-center shadow-lg">
          <BookOpen className="h-9 w-9 text-primary-foreground" />
        </div>
        <div className="text-center">
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-foreground">学习计划</h1>
          <p className="text-sm text-muted-foreground mt-1">StudyOS · 个人学习管理系统</p>
        </div>
      </div>

      <div className="w-full max-w-sm space-y-3">
        {!showForm ? (
          <>
            {/* Primary action */}
            <Button
              className="w-full h-12 text-base gap-2"
              onClick={() => setShowForm(true)}
            >
              <Lock className="h-4 w-4" />
              登录我的 StudyOS
              <ArrowRight className="h-4 w-4 ml-auto" />
            </Button>

            {/* Divider */}
            <div className="flex items-center gap-3 py-1">
              <div className="flex-1 h-px bg-border" />
              <span className="text-xs text-muted-foreground">或</span>
              <div className="flex-1 h-px bg-border" />
            </div>

            {/* Guest demo */}
            <Button
              variant="outline"
              className="w-full h-12 text-base gap-2"
              onClick={handleGuest}
              disabled={loading}
            >
              <Sparkles className="h-4 w-4 text-amber-500" />
              体验 Demo 版本
              <span className="ml-auto text-xs text-muted-foreground font-normal">无需注册</span>
            </Button>

            {error && <p className="text-sm text-destructive text-center pt-1">{error}</p>}
          </>
        ) : (
          <Card className="shadow-sm">
            <CardContent className="pt-6 pb-5">
              <form onSubmit={handleLogin} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="username">用户名</Label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="username"
                      className="pl-9"
                      placeholder="输入用户名"
                      value={username}
                      onChange={e => setUsername(e.target.value)}
                      autoFocus
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="password">密码</Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="password"
                      type={showPw ? "text" : "password"}
                      className="pl-9 pr-10"
                      placeholder="输入密码"
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPw(v => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                {error && <p className="text-sm text-destructive">{error}</p>}

                <div className="flex gap-2 pt-1">
                  <Button type="button" variant="ghost" className="flex-1" onClick={() => { setShowForm(false); setError(""); }}>
                    返回
                  </Button>
                  <Button type="submit" className="flex-1" disabled={loading}>
                    {loading ? "登录中…" : "登录"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}
      </div>

      <p className="mt-10 text-xs text-muted-foreground text-center max-w-xs">
        Demo 模式可体验完整功能，数据为示例数据，不影响真实账号
      </p>
    </div>
  );
}
