CREATE TABLE public.novel_workspaces (
  user_id uuid PRIMARY KEY,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  revision integer NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.novel_workspaces TO authenticated;
GRANT ALL ON public.novel_workspaces TO service_role;
ALTER TABLE public.novel_workspaces ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own workspace select" ON public.novel_workspaces FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Own workspace insert" ON public.novel_workspaces FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Own workspace update" ON public.novel_workspaces FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));