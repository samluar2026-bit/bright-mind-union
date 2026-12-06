import { supabase } from "@/integrations/supabase/client";

/** Creates a real anonymous Cloud account whose session and conversations persist. */
export async function signInAsGuest() {
  const { data, error } = await supabase.auth.signInAnonymously({
    options: { data: { display_name: "Invitado" } },
  });
  if (error) throw error;
  if (!data.user || !data.session) {
    throw new Error("No se pudo crear la cuenta de invitado. Inténtalo de nuevo.");
  }
  return { user: data.user, session: data.session };
}
