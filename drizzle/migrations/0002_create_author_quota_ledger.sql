CREATE TABLE public.author_quotas (
 user_id uuid PRIMARY KEY,
 plan text NOT NULL DEFAULT 'free' CHECK (plan IN ('free','signed','platinum')),
 balance integer NOT NULL DEFAULT 10000 CHECK (balance >= 0)
);
GRANT SELECT ON public.author_quotas TO authenticated;
GRANT ALL ON public.author_quotas TO service_role;
ALTER TABLE public.author_quotas ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authors read own quota" ON public.author_quotas FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE TABLE public.ai_usage (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL,
 task text NOT NULL,
 reserved integer NOT NULL DEFAULT 0,
 used integer NOT NULL DEFAULT 0,
 state text NOT NULL DEFAULT 'reserved' CHECK (state IN ('reserved','settled','grant')),
 created_at timestamptz NOT NULL DEFAULT now(),
 settled_at timestamptz
);
GRANT SELECT ON public.ai_usage TO authenticated;
GRANT ALL ON public.ai_usage TO service_role;
ALTER TABLE public.ai_usage ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authors read own usage" ON public.ai_usage FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE INDEX ai_usage_user_time_idx ON public.ai_usage(user_id, created_at DESC);
CREATE FUNCTION public.initialize_author_quota(p_user uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 INSERT INTO public.author_quotas(user_id) VALUES (p_user) ON CONFLICT DO NOTHING;
 IF FOUND THEN INSERT INTO public.ai_usage(user_id,task,used,state) VALUES (p_user,'trial',10000,'grant'); END IF;
END $$;
REVOKE ALL ON FUNCTION public.initialize_author_quota(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.initialize_author_quota(uuid) TO service_role;
CREATE FUNCTION public.reserve_ai_quota(p_user uuid,p_task text,p_max integer) RETURNS TABLE(request_id uuid,budget integer) LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE available integer; amount integer; rid uuid;
BEGIN
 PERFORM public.initialize_author_quota(p_user);
 SELECT balance INTO available FROM public.author_quotas WHERE user_id=p_user FOR UPDATE;
 amount := LEAST(available,GREATEST(1,LEAST(p_max,10000)));
 IF amount <= 0 THEN RAISE EXCEPTION 'QUOTA_EXHAUSTED'; END IF;
 UPDATE public.author_quotas SET balance=balance-amount WHERE user_id=p_user;
 INSERT INTO public.ai_usage(user_id,task,reserved) VALUES (p_user,p_task,amount) RETURNING id INTO rid;
 RETURN QUERY SELECT rid,amount;
END $$;
REVOKE ALL ON FUNCTION public.reserve_ai_quota(uuid,text,integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_ai_quota(uuid,text,integer) TO service_role;
CREATE FUNCTION public.settle_ai_quota(p_request uuid,p_used integer) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE entry public.ai_usage; actual integer;
BEGIN
 SELECT * INTO entry FROM public.ai_usage WHERE id=p_request FOR UPDATE;
 IF NOT FOUND OR entry.state <> 'reserved' THEN RETURN; END IF;
 actual := GREATEST(0,LEAST(p_used,entry.reserved));
 UPDATE public.author_quotas SET balance=balance+entry.reserved-actual WHERE user_id=entry.user_id;
 UPDATE public.ai_usage SET used=actual,state='settled',settled_at=now() WHERE id=p_request;
END $$;
REVOKE ALL ON FUNCTION public.settle_ai_quota(uuid,integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.settle_ai_quota(uuid,integer) TO service_role;