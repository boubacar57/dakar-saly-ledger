// Totals shared by the dashboard, VAT page and reports so the figures always agree.
type E = {
  kind: string;
  amount: number;
  amount_ht: number;
  vat_amount: number;
  vat_deductible: boolean;
  status: string;
  delivery_fee: number;
};

export function computeTotals(entries: E[]) {
  let revenueTTC = 0,
    revenueHT = 0,
    vatCollected = 0,
    expenses = 0,
    vatDeductible = 0,
    unpaid = 0,
    deliveryFees = 0;
  for (const e of entries) {
    if (e.kind === "income" || e.kind === "collection") {
      revenueTTC += e.amount;
      revenueHT += e.amount_ht;
      vatCollected += e.vat_amount;
      deliveryFees += e.delivery_fee;
    } else if (e.kind === "expense") {
      expenses += e.amount;
      if (e.vat_deductible) vatDeductible += e.vat_amount;
      if (e.status === "due") unpaid += e.amount;
    }
  }
  return {
    revenueTTC,
    revenueHT,
    vatCollected,
    expenses,
    vatDeductible,
    vatDue: vatCollected - vatDeductible,
    result: revenueTTC - expenses,
    unpaid,
    deliveryFees,
  };
}
