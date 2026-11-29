import { z } from 'zod';
import { LoreSchema } from './workspace';
export const StudioTask = z.enum(['lore-audit', 'worldbuild', 'outline', 'logic', 'reader', 'names']);
export type StudioTaskId = z.infer<typeof StudioTask>;
export const STUDIO_LABELS: Record<StudioTaskId, string> = { 'lore-audit': 'AI 逻辑自检', worldbuild: '世界观沙盘拓建', outline: 'AI 细纲推演', logic: '剧情自洽巡检', reader: '读者心理雷达', names: '网文灵感起名器' };
export const StudioResult = z.object({ summary: z.string(), score: z.number().min(0).max(100), issues: z.array(z.object({ title: z.string(), severity: z.enum(['high','medium','low']), evidence: z.string(), reason: z.string(), suggestion: z.string(), targetId: z.string(), replacement: z.string() })), entries: z.array(LoreSchema.omit({ characterRole: true, taboo: true })), chapters: z.array(z.object({ title: z.string(), outline: z.string() })) });
export type StudioReport = z.infer<typeof StudioResult>;
export const STUDIO_PROMPTS: Record<StudioTaskId, string> = {
  'lore-audit': '交叉审查全部设定之间的境界跨度、寿元与时间线、宗门恩怨、能力和法宝代价规则。区分确定冲突与缺少信息，不捏造原设定。issues.evidence 必须是对应设定desc中的连续原文，targetId填写设定id，replacement为仅替换该原文的修正文案，不改变锁定铁律。无冲突则issues为空，不为了输出而找茬。',
  worldbuild: '按作者脑洞拓建一套境界阶梯、宗门制衡、角色和法宝代价法则。输出6至12个entries，category只能realm/faction/character/artifact。保持现有世界观和锁定规则，不覆盖同名设定。desc写出明确能力、限制和冲突抓手；需要铁律的条目提供rule但locked=false由作者决定。',
  outline: '根据全书总纲、本卷主线、已有章节与未回收伏笔，生成作者指定数量（5至10）的未来章节细纲。每章写明目标、人物、核心冲突、节奏节拍、伏笔推进及章末钩子，chapter.title为简短章名。只规划未来，不重复现有章节，不提前强行回收全部伏笔。',
  logic: '审查本章正文和已有设定/前章摘要/大纲：吃设定、战力无铺垫越级、状态与动机矛盾、角色强行降智。每个issue必须引用本章正文的连续原文evidence；targetId为空；replacement只改该段原文、修复原因且保留上下文。证据不足则建议核对，不断言违规、不提供可采纳replacement。',
  reader: '从中国网文读者视角评估本章憋屈期、期待感、人物一致性、爽点兑现和章末追读。score为主观追读期待估分0-100，不是实际留存数据。禁止把某类人设一概判为毒点，结合作者题材和铺垫分析。issues提供连续原文证据、原因和改善建议；replacement为空，不自动改正文。',
  names: '根据作者关键词与题材，输出8个可用的角色名/道号、功法神兵或宗门古地entries，category对应character/artifact/faction。每项给出有辨识度的名字及一句设定，不重复现有词条，不抄袭知名作品专名，locked=false。',
};
