import { Check, Crown, Fuel } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PLANS, TOPUP, formatQuota } from "@/lib/quota";
import { Button } from '@/components/ui/button';
import { Link } from '@tanstack/react-router';
import type { getQuota } from '@/lib/quota.functions';

type Props = { open: boolean; onOpenChange: (o: boolean) => void; quota: number; plan: string; history: Awaited<ReturnType<typeof getQuota>>['history']; signedIn: boolean; error: string; onRefresh: () => void };

const notReady = (what: string) =>
  toast.info(`「${what}」支付通道尚未开通`, { description: "上线收款后即可在此直接购买，当前额度不变。" });

export function PricingDialog({ open, onOpenChange, quota, plan, history, signedIn, error, onRefresh }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-4xl overflow-y-auto border-border bg-panel">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-serif text-xl"><Crown className="h-5 w-5 text-warn" />升级 VIP · 额度结算中心</DialogTitle>
          <DialogDescription>{signedIn ? <>当前云端剩余 <b className="text-primary">{formatQuota(quota)}</b> 字。生成前预留，完成后按产出结算，未用部分退回。</> : '登录后领取一次 1 万字 AI 试用；游客仍可写作、导入和导出。购买通道尚未开通。'}</DialogDescription>
        </DialogHeader>
        {!signedIn && <Button asChild><Link to="/auth">登录 / 注册领取试用</Link></Button>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <div className="grid gap-3 md:grid-cols-3">
          {PLANS.map((p) => (
            <div key={p.id} className={`relative flex flex-col rounded-xl border p-4 ${p.recommended ? "border-primary bg-primary/5 shadow-glow" : "border-border bg-card"}`}>
              {p.recommended && <span className="absolute -top-2.5 left-4 rounded-full bg-primary px-2 py-0.5 text-[11px] font-bold text-primary-foreground">推荐</span>}
              <h3 className="font-serif text-base font-bold">{p.name}</h3>
              <p className="mt-2"><span className="text-3xl font-bold">{p.price}</span><span className="text-sm text-muted-foreground">/月</span></p>
              <ul className="mt-3 flex-1 space-y-1.5 text-sm">
                {p.perks.map((x) => <li key={x} className="flex items-start gap-1.5"><Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />{x}</li>)}
              </ul>
              {p.id === plan ? (
                <Button disabled variant="outline" className="mt-4">当前方案</Button>
              ) : (
                <Button onClick={() => notReady(p.name)} variant={p.recommended ? 'default' : 'outline'} className="mt-4">查看开通状态</Button>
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
          <Button onClick={() => notReady(TOPUP.name)} variant="outline">购买 {TOPUP.price}</Button>
        </div>
        {signedIn && <section className="border-t border-border pt-4"><div className="flex items-center justify-between"><h3 className="text-sm font-semibold">额度变更明细 · 最近 50 条</h3><Button variant="ghost" size="sm" onClick={onRefresh}>刷新额度</Button></div><p className="mt-1 text-xs text-muted-foreground">暂无真实充值通道；明细包含试用发放、消费与生成中预留。自有 Key 调用同样计入生成额度。</p><ul className="mt-3 max-h-60 space-y-3 overflow-y-auto">{history.map(h => <li key={h.id} className="flex items-start justify-between gap-3 border-b border-border pb-2 text-xs"><div className="min-w-0"><p className="break-words">{({ trial:'账号试用发放',continue:'剧情续写',fight:'打戏渲染',refine:'局部精修',fuse:'分支融合',hooks:'章末断章',relations:'人物关系',extract:'设定逆向分析','lore-audit':'设定自检',worldbuild:'世界观拓建',outline:'细纲推演',logic:'剧情巡检',reader:'读者雷达',names:'灵感起名' } as Record<string,string>)[h.task] ?? 'AI 生成'}</p><p className="mt-1 text-muted-foreground">{new Date(h.created_at).toLocaleString('zh-CN')}</p></div><span className={`shrink-0 tabular-nums ${h.state==='grant'?'text-ok':h.state==='reserved'?'text-warn':'text-foreground'}`}>{h.state==='grant'?`+${h.used} 字`:h.state==='reserved'?`预留 ${h.reserved} 字`:`-${h.used} 字`}</span></li>)}</ul>{!history.length && <p className="py-4 text-sm text-muted-foreground">暂无额度记录</p>}</section>}
      </DialogContent>
    </Dialog>
  );
}
