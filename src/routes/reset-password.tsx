import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({ meta: [{ title: "重置作者密码 · NovelCraft AI" }, { name: "description", content: "通过确认链接设置 NovelCraft AI 作者账号的新密码。" }, { property: "og:title", content: "重置作者密码 · NovelCraft AI" }, { property: "og:description", content: "通过确认链接设置 NovelCraft AI 作者账号的新密码。" }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  component: ResetPage,
});

function ResetPage() {
  const navigate = useNavigate();
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pw.length < 6) { toast.error("密码至少 6 位"); return; }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) { toast.error("重置链接已失效，请重新申请"); return; }
    toast.success("新密码已保存");
    navigate({ to: "/" });
  };
  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-4">
      <form onSubmit={save} className="w-full max-w-sm space-y-3 rounded-xl border border-border bg-panel p-6">
        <h1 className="text-lg font-semibold">设置新密码</h1>
        <input aria-label="新密码" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="新密码（至少 6 位）" className="w-full rounded-md border border-input bg-background px-3 py-2.5 text-sm outline-hidden focus:border-primary" />
        <button disabled={busy} className="w-full rounded-md bg-primary py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-60">保存新密码</button>
      </form>
    </main>
  );
}
