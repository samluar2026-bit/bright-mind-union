import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import type { Database } from "@/integrations/supabase/types";

export type Plan = Database["public"]["Tables"]["plans"]["Row"];
export type Profile = Database["public"]["Tables"]["profiles"]["Row"];
export type MyUsage = {
  messages_month: number;
  tools_today: number;
  images_month: number;
  last_minute: number;
  daily: { day: string; count: number }[];
  plan_id: string;
};

export function usePlans() {
  return useQuery({
    queryKey: ["plans"],
    queryFn: async () => {
      const { data, error } = await supabase.from("plans").select("*").eq("is_active", true).order("rank");
      if (error) throw error;
      return data;
    },
    staleTime: 60_000,
  });
}

export function useSettings() {
  return useQuery({
    queryKey: ["settings"],
    queryFn: async () => {
      const { data, error } = await supabase.from("system_settings").select("key,value");
      if (error) throw error;
      const map: Record<string, unknown> = {};
      for (const r of data) map[r.key] = r.value;
      return map;
    },
    staleTime: 60_000,
  });
}

export function useProfile() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["profile", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("*").eq("id", user!.id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

export function useIsAdmin() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["is-admin", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("has_role", { _user_id: user!.id, _role: "admin" });
      if (error) throw error;
      return Boolean(data);
    },
  });
}

export function useMyUsage() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["my-usage", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("my_usage");
      if (error) throw error;
      return data as unknown as MyUsage;
    },
  });
}

/** Current plan: the active subscription's plan, otherwise FREE. */
export function useCurrentPlan() {
  const usage = useMyUsage();
  const plans = usePlans();
  const plan = plans.data?.find((p) => p.id === usage.data?.plan_id) ?? plans.data?.find((p) => p.slug === "free") ?? null;
  return { plan, usage: usage.data, isLoading: usage.isLoading || plans.isLoading, refetch: usage.refetch };
}

export function useToolOverrides() {
  return useQuery({
    queryKey: ["tool-overrides"],
    queryFn: async () => {
      const { data, error } = await supabase.from("tools").select("*");
      if (error) throw error;
      return Object.fromEntries(data.map((t) => [t.slug, t]));
    },
    staleTime: 60_000,
  });
}

export function useFavorites() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["favorites", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("favorites").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

export function useUnreadCount() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["unread", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { count, error } = await supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null);
      if (error) throw error;
      return count ?? 0;
    },
    refetchInterval: 60_000,
  });
}

export const fmtMoney = (n: number, currency = "USD") =>
  new Intl.NumberFormat("es", { style: "currency", currency, maximumFractionDigits: n % 1 ? 2 : 0 }).format(n);
