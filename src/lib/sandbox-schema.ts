import { z } from 'zod';

export const HookStatus = z.enum(['planted', 'mentioned', 'resolved']);
export const StateSchema = z.object({ name: z.string(), location: z.string(), health: z.string(), durability: z.string(), consumed: z.number().int().nonnegative().nullable() });
const RelationProposal = z.object({ from: z.string(), to: z.string(), affinity: z.number().int().min(0).max(100).nullable(), delta: z.number().int().min(-100).max(100).nullable(), note: z.string() });
// All response fields are required for strict structured output; null means unknown, never zero.
export const ProposalSchema = z.object({
  kind: z.enum(['entity', 'conflict', 'gap', 'state', 'hook', 'relation']),
  chapterId: z.string(), evidence: z.string().min(1), name: z.string().min(1), detail: z.string(),
  category: z.enum(['realm', 'faction', 'character', 'artifact']),
  role: z.enum(['main', 'supporting', 'unknown']), taboo: z.string(),
  suggestions: z.array(z.string()).max(2), targetId: z.string(),
  state: StateSchema.nullable(), hookStatus: HookStatus.nullable(), relation: RelationProposal.nullable(),
});
export const ExtractionSchema = z.object({ summary: z.string(), proposals: z.array(ProposalSchema).max(30) });
export const SandboxItemSchema = ProposalSchema.extend({ id: z.string(), sourceHash: z.string(), baseline: z.string(), relation: RelationProposal.nullable().default(null) });
export type Proposal = z.infer<typeof ProposalSchema>;
export type SandboxItem = z.infer<typeof SandboxItemSchema>;
export type StoryState = z.infer<typeof StateSchema>;
export type Extraction = z.infer<typeof ExtractionSchema>;
export const SANDBOX_LABELS = { entity: '待确认设定', conflict: '冲突预警', gap: '待完善脑洞', state: '状态变更', hook: '伏笔推进', relation: '人物关系' };
export function sourceHash(text: string): string {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  return `${text.length}:${hash >>> 0}`;
}