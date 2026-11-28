import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { BookOpen, Loader2 } from "lucide-react";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { supabase } from "@/integrations/supabase/client";
import { oauthReturnPath } from "@/lib/oauth-return-path";
import { lovable } from "@/integrations/lovable/index";

export const Route = createFileRoute("/auth")({
  head: () => ({ meta: [{ title: "登录作者账号 · NovelCraft AI" }, { name: "description", content: "注册或登录作者账号，安全保存笔名与小说稿件。" }, { property: "og:title", content: "登录作者账号 · NovelCraft AI" }, { property: "og:description", content: "注册或登录作者账号，安全保存笔名与小说稿件。" }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  validateSearch: (s: Record<string, unknown>): { next?: string } => ({ next: oauthReturnPath(s["next"]) }),
  component: AuthPage,
});

type Mode = "signin" | "signup" | "forgot";
const field = "w-full rounded-md border border-input bg-background px-3 py-2.5 text-sm outline-hidden focus:border-primary";
const social = "flex w-full items-center justify-center gap-2.5 rounded-md border px-3 py-2.5 text-sm font-medium";

function AuthPage() {
  const navigate = useNavigate();
  const next = oauthReturnPath(Route.useSearch().next);
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [penName, setPenName] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) { toast.error(error.message.includes("confirm") ? "邮箱尚未验证，请先点击邮件中的确认链接" : "邮箱或密码不正确"); return; }
        toast.success("登录成功");
        navigate({ href: next });
      } else if (mode === "signup") {
        if (password.length < 6) { toast.error("密码至少 6 位"); return; }
        const { error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: new URL(next, window.location.origin).href, data: { pen_name: penName.trim() } } });
        if (error) { toast.error(error.message.includes("registered") ? "该邮箱已注册，请直接登录" : "注册失败，请稍后重试"); return; }
        setSent("注册成功！我们已向你的邮箱发送确认邮件，点击邮件里的链接即可完成注册。");
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
        if (error) { toast.error("发送失败，请稍后重试"); return; }
        setSent("重置密码邮件已发送，请查收邮箱。");
      }
    } finally { setBusy(false); }
  };

  const oauth = async (p: "google" | "lovable") => {
    const r = await lovable.auth.signInWithOAuth(p, { redirect_uri: new URL(next, window.location.origin).href });
    if (r.error) { toast.error("登录失败，请重试"); return; }
    if (r.redirected) return;
    navigate({ href: next });
  };

  const title = mode === "signin" ? "登录作者账号" : mode === "signup" ? "注册作者账号" : "找回密码";

  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-sm">
        <Link to="/" className="mb-6 flex items-center justify-center gap-2 text-foreground"><BookOpen className="h-6 w-6 text-primary" /><span className="font-serif text-xl font-bold">NovelCraft AI</span></Link>
        <div className="rounded-xl border border-border bg-panel p-6">
          <h1 className="text-lg font-semibold">{title}</h1>
          {sent ? (
            <div className="mt-4 space-y-4 text-sm text-muted-foreground">
              <p>{sent}</p>
              <button onClick={() => { setSent(""); setMode("signin"); }} className="w-full rounded-md bg-primary py-2.5 text-sm font-semibold text-primary-foreground">返回登录</button>
            </div>
          ) : (
            <>
              <form onSubmit={submit} className="mt-4 space-y-3">
                {mode === "signup" && <input aria-label="笔名" placeholder="笔名（如：青山书生）" value={penName} maxLength={40} onChange={(e) => setPenName(e.target.value)} className={field} />}
                <input aria-label="邮箱" type="email" required autoComplete="email" placeholder="邮箱" value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
                {mode !== "forgot" && <input aria-label="密码" type="password" required autoComplete={mode === "signup" ? "new-password" : "current-password"} placeholder="密码" value={password} onChange={(e) => setPassword(e.target.value)} className={field} />}
                <button type="submit" disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-md bg-primary py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-60">
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}{mode === "signin" ? "登录" : mode === "signup" ? "注册" : "发送重置邮件"}
                </button>
              </form>
              {mode !== "forgot" && (
                <>
                  <div className="my-4 flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />或<span className="h-px flex-1 bg-border" /></div>
                  <div className="space-y-2">
                    <button type="button" onClick={() => oauth("google")} className={`${social} border-[#8E918F] bg-[#131314] text-[#E3E3E3]`}>
                      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>
                      使用 Google 继续
                    </button>
                    <button type="button" onClick={() => oauth("lovable")} className={`${social} border-border text-foreground hover:bg-secondary`}><LovableMark className="h-[18px] w-[18px]" />使用 Lovable 继续</button>
                  </div>
                </>
              )}
              <div className="mt-5 flex justify-between text-xs text-muted-foreground">
                {mode === "signin" ? (
                  <><button onClick={() => setMode("signup")} className="hover:text-primary">没有账号？注册</button><button onClick={() => setMode("forgot")} className="hover:text-primary">忘记密码</button></>
                ) : (
                  <button onClick={() => setMode("signin")} className="hover:text-primary">已有账号？登录</button>
                )}
              </div>
            </>
          )}
        </div>
        <Link to="/" className="mt-4 block text-center text-xs text-muted-foreground hover:text-foreground">先不登录，返回工作台</Link>
      </div>
    </main>
  );
}
