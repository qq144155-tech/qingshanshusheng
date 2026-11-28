import { describe, expect, it } from 'vitest';
import { oauthReturnPath } from '@/lib/oauth-return-path';
import { makeShelf } from '@/lib/bookshelf';
import { bookPage, chapterPage, chapterText } from '@/lib/mcp/catalog';
import { supabaseForUser } from '@/lib/mcp/supabase';
import { ToolContext } from '@lovable.dev/mcp-js';
describe('assistant boundaries', () => {
  it('preserves authorization query and fragment through login', () => expect(oauthReturnPath('/.lovable/oauth/consent?authorization_id=abc#confirm')).toBe('/.lovable/oauth/consent?authorization_id=abc#confirm'));
  it.each(['//outside.example','/\\outside.example','https://outside.example','/\nredirect'])('rejects external or malformed login return %s', value => expect(oauthReturnPath(value)).toBe('/'));
  it('does not expose archived or deleted books', () => { const s = makeShelf(); const b = s.books[0]; if (!b) throw new Error('fixture'); b.archived = true; expect(bookPage(s, 0)).toBe('没有可用作品'); expect(() => chapterPage(s,b.id,0)).toThrow(); b.archived = false; b.deletedAt='deleted'; expect(() => chapterText(s,b.id,'c15',0,5)).toThrow(); });
  it('bounds chapter output and refuses recycled chapters', () => { const s=makeShelf(); const b=s.books[0]; const c=b?.document.volumes[0]?.chapters[0]; if (!b || !c) throw new Error('fixture'); c.body='abcdefghijkl'; expect(chapterText(s,b.id,c.id,2,4)).toContain('cdef'); expect(chapterText(s,b.id,c.id,2,4)).not.toContain('ghij'); c.deletedAt='deleted'; expect(() => chapterText(s,b.id,c.id,0,4)).toThrow(); });
  it('rejects an unauthenticated tool context before connecting to data', () => expect(() => supabaseForUser(new ToolContext(undefined))).toThrow());
});
