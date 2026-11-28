import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export function useAccount() {
  const [user, setUser] = useState<User | null>(null);
  const [penName, setPenName] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const load = async (u: User | null) => {
      setUser(u);
      if (u) {
        const { data } = await supabase.from("profiles").select("pen_name").eq("id", u.id).maybeSingle();
        setPenName(data?.pen_name || u.email?.split("@")[0] || "作者");
      } else setPenName("");
      setReady(true);
    };
    supabase.auth.getUser().then(({ data }) => load(data.user));
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") void load(session?.user ?? null);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const savePenName = async (name: string) => {
    if (!user) return false;
    const { error } = await supabase.from("profiles").upsert({ id: user.id, pen_name: name, updated_at: new Date().toISOString() });
    if (!error) setPenName(name);
    return !error;
  };

  return { user, penName, ready, savePenName };
}
