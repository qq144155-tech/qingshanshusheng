import { countWords } from './novel-data';
/** Largest prefix that fits the generated-word budget, without breaking Unicode. */
export function withinBudget(text: string, budget: number): string {
  if (countWords(text) <= budget) return text;
  const chars = Array.from(text);
  let lo = 0, hi = chars.length;
  while (lo < hi) { const mid = Math.ceil((lo + hi) / 2); if (countWords(chars.slice(0,mid).join('')) <= budget) lo = mid; else hi = mid - 1; }
  return chars.slice(0,lo).join('');
}
export const AI_RESERVATION = 10000;
/** Count generated prose values, not JSON property names or schema enums. */
export function generatedWords(value: unknown): number {
  if (typeof value === 'string') return countWords(value);
  if (Array.isArray(value)) return value.reduce<number>((n,v) => n + generatedWords(v),0);
  if (value && typeof value === 'object') return Object.entries(value).reduce((n,[key,v]) => ['id','targetId','chapterId','category','severity','status','type','kind','role','hookStatus','sourceHash','baseline'].includes(key) ? n : n + generatedWords(v),0);
  return 0;
}