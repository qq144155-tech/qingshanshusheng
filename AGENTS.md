<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

- Plot continuation streams from src/routes/api/continue.ts via @lovable.dev/ai-gateway (openai/gpt-6-astra) as plain text; client typewriters it. Why: raw streaming response needs a server route.
- Workspaces persist locally under account-scoped keys (or guest); legacy chapter/lore keys are read only for initial import. Why: account switching must never leak private drafts into the guest workspace.
- One owner-only novel_workspaces row stores a version-2 bookshelf aggregate with independent per-book documents; migrate version-1 payloads on read, use compare-and-swap revisions and explicit conflict resolution. Why: atomic saves preserve old drafts and isolate books without partial multi-device imports.
- Keyword underline/hover uses a transparent mirror layer over an auto-height textarea inside one scroll container (LinkedEditor). Why: textarea can't style ranges; shared scroll avoids sync bugs.
- All streamed AI writing (continue/fight/refine) goes through /api/continue with a `task` field; cliffhanger options use /api/hooks (non-streaming JSON schema). Style + anti-AI prompts live in src/lib/craft-prompts.ts. Why: one prompt pipeline keeps lore rules and style applied everywhere.
- Pacing wave is computed locally (src/lib/pacing.ts, lexicon-based tension, phases by share of a 3000-word chapter). Why: instant, free, updates on every keystroke.
- Relations live inside each book document; legacy relation storage is read only on initial import. A/B branches stream in parallel with `variant`; fusion uses task "fuse". Why: character state cannot leak between novels or accounts.
- All AI routes, including BYOK, use meteredAI to validate the bearer, atomically reserve cloud quota and idempotently settle actual generated prose; quota and ledger are owner-readable and only service-writable. Why: browser storage resets and concurrent calls cannot grant or reuse quota.
- Import TXT/MD/Markdown/DOCX locally with the browser Mammoth build, preview splits, then append in one workspace mutation. Why: manuscripts stay local until cloud document sync and import never partially replaces existing chapters.
- Purchase buttons are display-only until the user enables real payments.
- Responsive: left panel is a Sheet below lg, right AI panel a Sheet below xl; panel JSX lives in leftPanel/rightPanel variables shared by aside and Sheet. Why: no horizontal scrolling on phones/tablets.
- Phone (<640px) editor: director bar is in normal flow (absolute only from sm), root height follows visualViewport, and pacing wave + font toolbar hide while the textarea is focused. Why: soft keyboard must never cover text, caret or the director input.
- Author accounts use Lovable Cloud auth (email/password, Google, Lovable) at public /auth; workbench stays public and shows AccountMenu. Pen name lives in public.profiles (owner-only RLS, created by signup trigger). Why: writing must work signed out; account data is server-side.
- Workspace documents are validated through src/lib/workspace.ts; OutlinePanel owns directory controls, StudioDialog owns author-reviewed AI reports, and /api/public/studio only processes caller-supplied data. Why: public AI tools must never read private workspace rows.
- Send all three outline levels to writing and studio prompts; writing selects relevant lore, confirmed state and up to two unresolved hooks while preserving every locked rule; AI suggestions require explicit adoption and exact-source checks. Why: long-form memory and stale-report protection avoid unwanted manuscript edits.
- Zen mode hides director, lore overlays, side panels, and refinement tools but keeps an always-visible exit control. Why: mobile editing must stay distraction-free without trapping the author.
- Bind workspace mutations to the current account and abort/clear AI drafts on identity changes; merge conflicting guest lore as unlocked alternate cards. Why: delayed AI output must not leak between accounts or silently replace locked rules.

- MCP exposes read-only owner-scoped cloud bookshelf tools with OAuth client-claim validation; browser WebMCP reads only the mounted editor. Why: assistant connections must not bypass RLS, consume quota, or mutate drafts.
- OAuth consent returns through a canonical same-origin next path across all login methods. Why: preserve authorization requests without open redirects.

- Sandbox extraction uses sequential bounded caller-supplied fragments through meteredAI; proposals carry exact chapter evidence, source fingerprints and target baselines, and only author-reviewed atomic deltas may change lore/state/hooks. Why: avoid hallucinated canon, stale edits, quota replays and account/book leakage.
- Workspace sandbox and state arrays default empty on legacy reads; hook status falls back to the legacy resolved flag and changes keep both synchronized. Why: old local and cloud manuscripts remain readable.
