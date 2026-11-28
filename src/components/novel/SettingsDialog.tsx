import { useEffect, useState } from "react";
import { KeyRound } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { BYOK_PRESETS, type Byok } from "@/lib/quota";

type Props = { open: boolean; onOpenChange: (o: boolean) => void; value: Byok; onSave: (b: Byok) => void };

const field = "w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-hidden focus:border-primary";

export function SettingsDialog({ open, onOpenChange, value, onSave }: Props) {
  const [f, setF] = useState<Byok>(value);
  useEffect(() => { if (open) setF(value); }, [open, value]);

  const pick = (provider: Byok["provider"]) =>
    setF({ ...f, provider, baseUrl: provider === "builtin" ? "" : f.baseUrl && f.provider !== "builtin" && BYOK_PRESETS[f.provider as Exclude<Byok["provider"], "builtin">]?.baseUrl !== f.baseUrl ? f.baseUrl : BYOK_PRESETS[provider].baseUrl });

  const save = () => {
    if (f.provider !== "builtin") {
      if (f.apiKey.trim().length < 8) { toast.error("请填写有效的 API Key"); return; }
      if (!/^https:\/\//.test(f.baseUrl.trim())) { toast.error("接口地址需以 https:// 开头"); return; }
    }
    onSave({ ...f, apiKey: f.apiKey.trim(), baseUrl: f.baseUrl.trim() });
    onOpenChange(false);
    toast.success(f.provider === "builtin" ? "已切换为内置模型" : `已启用自定义模型：${BYOK_PRESETS[f.provider].label}`);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg border-border bg-panel">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><KeyRound className="h-5 w-5 text-primary" />系统设置 · 自定义大模型接入</DialogTitle>
          <DialogDescription>使用自己的 Key 时，推演、打戏、精修与融词走你的账户，不扣本站额度。配置仅保存在本机浏览器。</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div role="radiogroup" aria-label="模型来源" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {([["builtin", "内置模型"], ...Object.entries(BYOK_PRESETS).map(([k, v]) => [k, v.label])] as [Byok["provider"], string][]).map(([k, label]) => (
              <button key={k} role="radio" aria-checked={f.provider === k} onClick={() => pick(k)} className={`rounded-md border px-2 py-2 text-xs ${f.provider === k ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:text-foreground"}`}>{label}</button>
            ))}
          </div>
          {f.provider !== "builtin" && (
            <>
              <label className="block text-xs text-muted-foreground">API Key
                <input type="password" aria-label="API Key" autoComplete="off" value={f.apiKey} onChange={(e) => setF({ ...f, apiKey: e.target.value })} placeholder="sk-..." className={`${field} mt-1`} />
              </label>
              <label className="block text-xs text-muted-foreground">代理接口地址
                <input aria-label="代理接口地址" value={f.baseUrl} onChange={(e) => setF({ ...f, baseUrl: e.target.value })} className={`${field} mt-1`} />
              </label>
              <p className="text-[11px] text-muted-foreground">模型：{BYOK_PRESETS[f.provider].model}（OpenAI 兼容接口）。章末断章与人物关系分析仍使用内置模型。</p>
            </>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button onClick={() => onOpenChange(false)} className="rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-secondary">取消</button>
            <button onClick={save} className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">保存设置</button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
