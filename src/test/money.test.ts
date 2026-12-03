import { describe, expect, it } from "vitest";
import { formatFCFA, previousRange, vatSplit } from "@/lib/money";

describe("TVA", () => {
  it("10 000 FCFA TTC à 18 % = 8 475 HT + 1 525 de TVA", () => {
    expect(vatSplit(10000, 18)).toEqual({ ht: 8475, vat: 1525 });
  });
  it("HT + TVA = TTC", () => {
    const { ht, vat } = vatSplit(3333, 18);
    expect(ht + vat).toBe(3333);
  });
});

describe("format FCFA", () => {
  it("sans décimales, séparateur espace", () => {
    expect(formatFCFA(10000)).toBe("10 000 FCFA");
    expect(formatFCFA(-1525.4)).toBe("-1 525 FCFA");
  });
});

describe("période précédente", () => {
  it("mois de 31 jours → 31 jours avant", () => {
    expect(previousRange("2026-12-01", "2026-12-31")).toEqual({ from: "2026-10-31", to: "2026-11-30" });
  });
});

import { computeTotals } from "@/lib/totals";
const base = { amount_ht: 0, vat_amount: 0, vat_deductible: false, status: "paid", delivery_fee: 0 };
describe("annulation", () => {
  it("une commande payée puis annulée laisse un chiffre d'affaires nul", () => {
    const t = computeTotals([
      { ...base, kind: "collection", amount: 10000, amount_ht: 8475, vat_amount: 1525 },
      { ...base, kind: "collection", amount: -10000, amount_ht: -8475, vat_amount: -1525 },
    ]);
    expect(t.revenueTTC).toBe(0);
    expect(t.vatCollected).toBe(0);
  });
  it("TVA à reverser = collectée − déductible", () => {
    const t = computeTotals([
      { ...base, kind: "collection", amount: 10000, amount_ht: 8475, vat_amount: 1525 },
      { ...base, kind: "expense", amount: 5900, amount_ht: 5000, vat_amount: 900, vat_deductible: true },
    ]);
    expect(t.vatDue).toBe(625);
    expect(t.result).toBe(4100);
  });
});
