import { Check, Crown, Fuel } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PLANS, TOPUP, formatQuota } from "@/lib/quota";

type Props = { open: boolean; onOpenChange: (o: boolean) => void; quota: number };

const notReady = (what: string) =>
  toast.info(`「${what}」支付通道尚未开通`, { description: "上线收款后即可在此直接购买，当前额度不变。" });

export function PricingDialog({ open, onOpenChange, quota }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-4xl overflow-y-auto border-border bg-panel">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-serif text-xl"><Crown className="h-5 w-5 text-warn" />升级 VIP · 额度结算中心</DialogTitle>
          <DialogDescription>当前剩余 <b className="text-primary">{formatQuota(quota)}</b> 字 AI 生成额度。每次 AI 生成按实际产出字数扣减。</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 md:grid-cols-3">
          {PLANS.map((p) => (
            <div key={p.id} className={`relative flex flex-col rounded-xl border p-4 ${p.recommended ? "border-primary bg-primary/5 shadow-glow" : "border-border bg-card"}`}>
              {p.recommended && <span className="absolute -top-2.5 left-4 rounded-full bg-primary px-2 py-0.5 text-[11px] font-bold text-primary-foreground">推荐</span>}
              <h3 className="font-serif text-base font-bold">{p.name}</h3>
              <p className="mt-2"><span className="text-3xl font-bold">{p.price}</span><span className="text-sm text-muted-foreground">/月</span></p>
              <ul className="mt-3 flex-1 space-y-1.5 text-sm">
                {p.perks.map((x) => <li key={x} className="flex items-start gap-1.5"><Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />{x}</li>)}
              </ul>
              {p.id === "free" ? (
                <button disabled className="mt-4 rounded-lg border border-border py-2 text-sm text-muted-foreground">当前方案</button>
              ) : (
                <button onClick={() => notReady(p.name)} className={`mt-4 rounded-lg py-2 text-sm font-semibold ${p.recommended ? "bg-primary text-primary-foreground hover:bg-primary/90" : "border border-primary/50 text-primary hover:bg-primary/10"}`}>立即开通</button>
              )}
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-3 rounded-xl border border-warn/40 bg-warn/5 p-4 sm:flex-row sm:items-center">
          <Fuel className="h-8 w-8 shrink-0 text-warn" />
          <div className="flex-1">
            <h3 className="font-semibold">{TOPUP.name}</h3>
            <p className="text-sm text-muted-foreground">{TOPUP.price} / {TOPUP.quota / 10000} 万字，永久有效，额度用完随时补充。</p>
          </div>
          <button onClick={() => notReady(TOPUP.name)} className="rounded-lg bg-warn px-4 py-2 text-sm font-semibold text-primary-foreground">购买 {TOPUP.price}</button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
