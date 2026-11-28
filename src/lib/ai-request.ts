import { supabase } from '@/integrations/supabase/client';
export async function aiHeaders(): Promise<Record<string,string>> {
  const { data } = await supabase.auth.getSession();
  return { 'Content-Type': 'application/json', ...(data.session ? { Authorization: `Bearer ${data.session.access_token}` } : {}) };
}
export const quotaChanged = () => window.dispatchEvent(new Event('novelcraft:quota-changed'));