import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { LogOut, PenLine, UserRound } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/hooks/use-account";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export function AccountMenu() {
  const { user, penName, ready, savePenName } = useAccount();
  const [editOpen, setEditOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const qc = useQueryClient();
  const navigate = useNavigate();

  if (!ready) return <span className="h-7 w-7 shrink-0" />;
  if (!user)
    return (
      <Link to="/auth" className="shrink-0 rounded-md border border-primary/50 px-2.5 py-1 text-xs text-primary hover:bg-primary/10">登录</Link>
    );

  const signOut = async () => {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    toast.success("已退出登录");
    navigate({ to: "/", replace: true });
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger aria-label="我的账号" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/20 text-xs font-bold text-primary">
          {penName.slice(0, 1) || <UserRound className="h-4 w-4" />}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuLabel className="truncate">{penName}<div className="truncate text-[11px] font-normal text-muted-foreground">{user.email}</div></DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => { setDraft(penName); setEditOpen(true); }}><PenLine className="h-4 w-4" />修改笔名</DropdownMenuItem>
          <DropdownMenuItem onSelect={signOut}><LogOut className="h-4 w-4" />退出登录</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-sm border-border bg-panel">
          <DialogHeader><DialogTitle>修改笔名</DialogTitle></DialogHeader>
          <input aria-label="笔名" value={draft} maxLength={40} onChange={(e) => setDraft(e.target.value)} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-hidden focus:border-primary" />
          <div className="flex justify-end gap-2">
            <button onClick={() => setEditOpen(false)} className="rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-secondary">取消</button>
            <button
              onClick={async () => {
                const n = draft.trim();
                if (!n) { toast.error("笔名不能为空"); return; }
                if (await savePenName(n)) { toast.success("笔名已保存"); setEditOpen(false); } else toast.error("保存失败，请稍后重试");
              }}
              className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
            >保存</button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
