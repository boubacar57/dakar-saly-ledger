import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { errorMessage } from "@/lib/acc-data";

export type Journal = Database["public"]["Tables"]["daily_journals"]["Row"];
export type JournalService = Database["public"]["Tables"]["journal_services"]["Row"];
export type JournalLine = Database["public"]["Tables"]["journal_lines"]["Row"];

export type JournalChannel = { channel: string; amount: number; pct: number };

export type JournalAnalysis = {
  gross_sales: number;
  discounts: number;
  discount_rate: number;
  net_sales: number;
  channels: JournalChannel[];
  channel_total: number;
  channel_gap: number;
  break_even: number;
  break_even_reached: boolean;
  break_even_gap_pct: number;
  purchases_charges: number;
  purchases_charges_pct: number;
  salaries: number;
  day_subtotal: number;
  stock_ht: number;
  total_disbursements: number;
  net_day: number;
  net_global: number;
  previous_balance: number;
  cumulative: number;
  cash_start: number;
  cash_out: number;
  cash_expected: number;
  cash_counted: number;
  cash_variance: number;
  pos_out: number;
  pos_unjustified: number;
  recorded_income: number;
  income_gap: number;
};

export type ServiceAnalysis = {
  service_id: string;
  service_position: number;
  name: string;
  gross_sales: number;
  discounts: number;
  net_sales: number;
  ch_cash: number;
  ch_wave: number;
  ch_om: number;
  ch_card: number;
  channel_total: number;
  channel_gap: number;
  cash_start: number;
  cash_out: number;
  cash_expected: number;
  cash_counted: number | null;
  cash_variance: number;
  pos_out_total: number;
};

export type JournalBundle = {
  journal: Journal;
  services: JournalService[];
  lines: JournalLine[];
  analysis: JournalAnalysis;
  serviceAnalysis: ServiceAnalysis[];
};

export const JOURNAL_STATUS_LABELS: Record<string, string> = {
  draft: "Brouillon",
  submitted: "Soumis",
  visa_manager: "Visé Gérante",
  visa_director: "Visé Direction · verrouillé",
};

export const CHANNEL_LABELS: Record<string, string> = {
  cash: "Espèces",
  wave: "Wave",
  orange_money: "Orange Money",
  card: "Carte",
};

export const SUPPORT_LABELS: Record<string, string> = {
  coffre: "Coffre",
  cash: "Espèces",
  wave: "Wave",
  orange_money: "Orange Money",
  card: "Carte",
  bank: "Banque",
};

export const LINE_TYPE_LABELS: Record<string, string> = {
  salary: "Salaires / arriérés",
  charge: "Charges et énergie",
  purchase: "Achats courants",
  stock_supplier: "Fournisseur de stock (apurement HT)",
};

/** Supports proposés en premier selon le type de ligne ; la liste complète reste disponible. */
export const SUPPORT_SUGGESTIONS: Record<string, string[]> = {
  salary: ["coffre", "wave", "orange_money", "bank"],
  charge: ["orange_money", "wave", "cash"],
  purchase: ["cash", "coffre", "wave", "orange_money"],
  stock_supplier: ["bank", "coffre", "wave", "orange_money"],
};

export const ALL_SUPPORTS = ["coffre", "cash", "wave", "orange_money", "card", "bank"];

export const PAY_STATUS_LABELS: Record<string, string> = {
  paid: "Payé",
  partial: "Partiel",
  due: "À payer",
};

/** 0 when the divisor is 0 — never NaN, never a crash. */
export function safePct(value: number, total: number): number {
  return total > 0 ? (value * 100) / total : 0;
}

export function formatPct(value: number | null | undefined): string {
  const n = Number(value ?? 0);
  return `${(Number.isFinite(n) ? n : 0).toFixed(1).replace(".", ",")} %`;
}

export function useJournals(from: string, to: string) {
  return useQuery({
    queryKey: ["daily-journals", from, to],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("daily_journals")
        .select("*")
        .gte("journal_date", from)
        .lte("journal_date", to)
        .order("journal_date", { ascending: false })
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

export function useJournal(id: string) {
  return useQuery({
    queryKey: ["daily-journal", id],
    queryFn: async (): Promise<JournalBundle> => {
      const [j, s, l, a, sa] = await Promise.all([
        supabase.from("daily_journals").select("*").eq("id", id).maybeSingle(),
        supabase.from("journal_services").select("*").eq("journal_id", id).order("service_position"),
        supabase.from("journal_lines").select("*").eq("journal_id", id).order("created_at"),
        supabase.rpc("journal_analysis", { p_journal: id }),
        supabase.rpc("journal_service_analysis", { p_journal: id }),
      ]);
      if (j.error) throw j.error;
      if (s.error) throw s.error;
      if (l.error) throw l.error;
      if (a.error) throw a.error;
      if (sa.error) throw sa.error;
      if (!j.data) throw new Error("Journal introuvable");
      return {
        journal: j.data,
        services: s.data ?? [],
        lines: l.data ?? [],
        analysis: (a.data ?? {}) as JournalAnalysis,
        serviceAnalysis: (sa.data ?? []) as ServiceAnalysis[],
      };
    },
  });
}

export function invalidateJournal(id: string) {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ["daily-journal", id] });
    qc.invalidateQueries({ queryKey: ["daily-journals"] });
    qc.invalidateQueries({ queryKey: ["accounts"] });
    qc.invalidateQueries({ queryKey: ["entries"] });
  };
}

/** Runs a write RPC, shows the French error from the database, and refreshes the fiche. */
export function useJournalRpc(id: string) {
  const refresh = invalidateJournal(id);
  return useMutation({
    mutationFn: async (call: { fn: string; args: Record<string, unknown> }) => {
      const { error } = await supabase.rpc(call.fn as never, call.args as never);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Enregistré");
      refresh();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
}

export async function fetchCarryBalance(establishmentId: string, date: string): Promise<number> {
  const { data, error } = await supabase.rpc("journal_carry_balance", { p_est: establishmentId, p_date: date });
  if (error) throw error;
  return Number(data ?? 0);
}

export async function createJournal(establishmentId: string, date: string, previousBalance: number): Promise<string> {
  const { data, error } = await supabase.rpc("save_journal", {
    p_est: establishmentId,
    p_date: date,
    p_previous_balance: previousBalance,
  });
  if (error) throw error;
  return String(data);
}
