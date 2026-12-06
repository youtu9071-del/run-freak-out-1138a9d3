import { supabase } from "@/integrations/supabase/client";

export async function getAdminChallengeCount(): Promise<number> {
  const { data, error } = await supabase.rpc("admin_challenge_count");
  if (error) throw error;
  if (data === null) throw new Error("Compteur des défis indisponible");
  return data;
}