// Pure accounting helpers shared by the UI and tests. The database recomputes every amount.

export function formatFCFA(value: number | null | undefined): string {
  const n = Math.round(value ?? 0);
  const abs = Math.abs(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${n < 0 ? "-" : ""}${abs} FCFA`;
}

/** Site prices are TTC: HT = round(TTC / (1 + rate)), VAT = TTC - HT. */
export function vatSplit(ttc: number, ratePercent: number): { ht: number; vat: number } {
  const ht = Math.round(ttc / (1 + ratePercent / 100));
  return { ht, vat: ttc - ht };
}

export const METHOD_LABELS: Record<string, string> = {
  cash: "Espèces",
  wave: "Wave",
  orange_money: "Orange Money",
  card: "Carte",
  bank: "Banque",
};

export const ACCOUNT_TYPE_LABELS: Record<string, string> = {
  cash: "Caisse espèces",
  wave: "Wave",
  orange_money: "Orange Money",
  bank: "Banque",
};

export const KIND_LABELS: Record<string, string> = {
  income: "Recette",
  expense: "Dépense",
  transfer: "Transfert",
  collection: "Encaissement",
};

export const ROLE_LABELS: Record<string, string> = {
  owner: "Propriétaire",
  accountant: "Comptable",
  cashier: "Caissière",
  driver: "Livreur",
};

export const CITY_LABELS: Record<string, string> = { dakar: "Dakar", saly: "Saly / Mbour" };

export function entryNumber(seq: number): string {
  return `EC-${String(seq).padStart(6, "0")}`;
}

export type Preset = "day" | "week" | "month" | "year" | "custom";

/** Today's date (YYYY-MM-DD) in Africa/Dakar. */
export function dakarToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Dakar" }).format(now);
}

function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function presetRange(preset: Exclude<Preset, "custom">, today = dakarToday()): { from: string; to: string } {
  const d = new Date(`${today}T00:00:00Z`);
  if (preset === "day") return { from: today, to: today };
  if (preset === "week") {
    const dow = (d.getUTCDay() + 6) % 7;
    const from = addDays(today, -dow);
    return { from, to: addDays(from, 6) };
  }
  if (preset === "month") {
    const from = `${today.slice(0, 7)}-01`;
    const next = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1));
    return { from, to: addDays(next.toISOString().slice(0, 10), -1) };
  }
  return { from: `${today.slice(0, 4)}-01-01`, to: `${today.slice(0, 4)}-12-31` };
}

/** Same-length period immediately before [from, to]. */
export function previousRange(from: string, to: string): { from: string; to: string } {
  const len = Math.round((Date.parse(to) - Date.parse(from)) / 86400000) + 1;
  return { from: addDays(from, -len), to: addDays(from, -1) };
}

export function toCSV(rows: Array<Record<string, string | number>>, header: string[]): string {
  const esc = (v: string | number) => {
    const s = String(v ?? "");
    return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [header.map(esc).join(";"), ...rows.map((r) => header.map((h) => esc(r[h] ?? "")).join(";"))].join("\n");
}
