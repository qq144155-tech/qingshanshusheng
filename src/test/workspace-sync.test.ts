import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { currentChapter, makeWorkspace } from '@/lib/workspace';
import { createBook } from '@/lib/bookshelf';

const mocks = vi.hoisted(() => ({ account: { ready: true, user: { id: 'author-a' } as { id: string } | null }, read: vi.fn() }));
vi.mock('@/hooks/use-account', () => ({ useAccount: () => mocks.account }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve(mocks.read()) }) }) }) } }));
import { useWorkspace } from '@/hooks/use-workspace';

describe('account and first-offline synchronization safety', () => {
  beforeEach(() => {
    localStorage.clear(); mocks.account.user = { id: 'author-a' };
    mocks.read.mockReset(); mocks.read.mockReturnValue({ data: null, error: new Error('offline') });
  });
  afterEach(cleanup);
  it('rejects delayed manuscript mutations after switching to another novel', async () => {
    mocks.account.user = null;
    const { result } = renderHook(() => useWorkspace());
    await waitFor(() => expect(result.current.loaded).toBe(true));
    const previousWriter = result.current.setText;
    const book = createBook({title:'第二部小说',genre:'悬疑',description:'',penName:'作者',tone:'ok'});
    act(() => result.current.updateShelf(s => ({ ...s,books:[...s.books,book],activeId:book.id })));
    act(() => previousWriter('第一本小说的延迟 AI 输出'));
    expect(result.current.book.title).toBe('第二部小说');
    expect(result.current.text).toBe('');
    expect(result.current.workspace.relations.links).toEqual([]);
  });
  it('rejects a delayed mutation from the previous signed-in author after logout', async () => {
    const { result, rerender } = renderHook(() => useWorkspace());
    await waitFor(() => expect(result.current.loaded).toBe(true));
    const previousWriter = result.current.setText;
    act(() => result.current.setText('账号私稿，不得出现在游客工作区'));
    mocks.account.user = null; rerender();
    await waitFor(() => expect(result.current.owner).toBe(null));
    const guestBody = result.current.text;
    act(() => previousWriter('延迟返回的私人 AI 正文'));
    expect(result.current.text).toBe(guestBody);
    expect(result.current.text).not.toContain('私人 AI 正文');
    expect(localStorage.getItem('novelcraft:workspace:guest')).not.toContain('私人 AI 正文');
  });
  it('keeps the first offline draft and requires a conflict decision when cloud returns', async () => {
    const { result } = renderHook(() => useWorkspace());
    await waitFor(() => expect(result.current.loaded).toBe(true));
    act(() => result.current.setText('首次离线编辑的新稿件'));
    const cloud = makeWorkspace();
    mocks.read.mockReturnValue({ data: { payload: cloud, revision: 7 }, error: null });
    await act(async () => { await result.current.retry(); });
    expect(result.current.text).toBe('首次离线编辑的新稿件');
    expect(result.current.conflict?.revision).toBe(7);
    expect(currentChapter(result.current.conflict?.workspace.books[0]?.document ?? makeWorkspace())?.chapter.body).toBe(currentChapter(cloud)?.chapter.body);
  });
});