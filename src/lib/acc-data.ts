import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type Entry = Database["public"]["Tables"]["entries"]["Row"];
export type Establishment = Database["public"]["Tables"]["establishments"]["Row"];
export type Account = Database["public"]["Views"]["account_balances"]["Row"];
export type Category = Database["public"]["Tables"]["categories"]["Row"];
export type Role = Database["public"]["Enums"]["app_role"];

export type Me = {
  userId: string;
  email: string;
  roles: Role[];
  isOwner: boolean;
  isAccountant: boolean;
  isCashier: boolean;
  isDriver: boolean;
  canManage: boolean;
};

export async function fetchMe(): Promise<Me> {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) throw new Error("Non connecté");
  const { data, error } = await supabase.from("user_roles").select("role").eq("user_id", u.user.id);
  if (error) throw error;
  const roles = (data ?? []).map((r) => r.role);
  const isOwner = roles.includes("owner");
  const isAccountant = roles.includes("accountant");
  return {
    userId: u.user.id,
    email: u.user.email ?? "",
    roles,
    isOwner,
    isAccountant,
    isCashier: roles.includes("cashier"),
    isDriver: roles.includes("driver"),
    canManage: isOwner || isAccountant,
  };
}

export function useMe() {
  return useQuery({ queryKey: ["me"], queryFn: fetchMe });
}

/** Establishments the server lets this user see (RLS filters by city / assignment). */
export function useEstablishments() {
  return useQuery({
    queryKey: ["establishments"],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from("establishments").select("*").order("city").order("name");
      if (error) throw error;
      return data;
    },
  });
}

export function useAccounts() {
  return useQuery({
    queryKey: ["accounts"],
    queryFn: async () => {
      const { data, error } = await supabase.from("account_balances").select("*").order("name");
      if (error) throw error;
      return data;
    },
  });
}

export function useCategories(kind?: "income" | "expense") {
  return useQuery({
    queryKey: ["categories", kind ?? "all"],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      let q = supabase.from("categories").select("*").order("name");
      if (kind) q = q.eq("kind", kind);
      const { data, error } = await q;
      if (error) throw error;
      return data;
    },
  });
}

export function useSettings() {
  return useQuery({
    queryKey: ["settings"],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from("settings").select("*").eq("id", 1).maybeSingle();
      if (error) throw error;
      return data ?? { id: 1, vat_enabled: true, vat_rate: 18, show_vat_on_receipts: false };
    },
  });
}

export type EntryFilter = {
  from?: string;
  to?: string;
  establishmentId?: string;
  kind?: string;
};

/** All entries in a period, fetched in pages of 1000 (RLS keeps them inside the user's scope). */
export async function fetchAllEntries(f: EntryFilter): Promise<Entry[]> {
  const out: Entry[] = [];
  for (let page = 0; ; page++) {
    let q = supabase.from("entries").select("*").order("seq", { ascending: false });
    if (f.from) q = q.gte("entry_date", f.from);
    if (f.to) q = q.lte("entry_date", f.to);
    if (f.establishmentId) q = q.eq("establishment_id", f.establishmentId);
    if (f.kind) q = q.eq("kind", f.kind);
    const { data, error } = await q.range(page * 1000, page * 1000 + 999);
    if (error) throw error;
    out.push(...data);
    if (data.length < 1000) break;
  }
  return out;
}

export function useEntries(f: EntryFilter) {
  return useQuery({ queryKey: ["entries", f], queryFn: () => fetchAllEntries(f) });
}

export function errorMessage(e: unknown): string {
  if (e && typeof e === "object" && "message" in e) return String((e as { message: unknown }).message);
  return "Une erreur est survenue";
}
