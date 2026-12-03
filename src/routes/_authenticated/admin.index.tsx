import { createFileRoute, Navigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { EstablishmentSelect, Field, NativeSelect, PageHeader, PeriodFilter, Stat, defaultPeriod, type Period } from "@/components/acc/ui";
import { useAccounts, useCategories, useEntries, useEstablishments, useMe, type Entry } from "@/lib/acc-data";
import { ACCOUNT_TYPE_LABELS, METHOD_LABELS, formatFCFA, previousRange } from "@/lib/money";
import { computeTotals } from "@/lib/totals";

export const Route = createFileRoute("/_authenticated/admin/")({
  component: Dashboard,
});

const COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)", "#a8a29e", "#f97316", "#84cc16"];
const tooltipStyle = { background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, color: "var(--foreground)" };

function delta(cur: number, prev: number): string {
  if (!prev) return "Période précédente : —";
  const p = Math.round(((cur - prev) / Math.abs(prev)) * 100);
  return `${p >= 0 ? "+" : ""}${p} % vs période précédente`;
}

function Dashboard() {
  const { data: me } = useMe();
  const [period, setPeriod] = useState<Period>(defaultPeriod);
  const [est, setEst] = useState("");
  const [concept, setConcept] = useState("");
  const { data: establishments = [] } = useEstablishments();
  const { data: accounts = [] } = useAccounts();
  const { data: categories = [] } = useCategories();
  const prev = previousRange(period.from, period.to);
  const cur = useEntries({ from: period.from, to: period.to, ...(est ? { establishmentId: est } : {}) });
  const old = useEntries({ from: prev.from, to: prev.to, ...(est ? { establishmentId: est } : {}) });

  const estById = useMemo(() => new Map(establishments.map((e) => [e.id, e])), [establishments]);
  const keep = (e: Entry) => !concept || (e.establishment_id && estById.get(e.establishment_id)?.concept === concept);
  const rows = (cur.data ?? []).filter(keep);
  const prevRows = (old.data ?? []).filter(keep);
  const t = computeTotals(rows);
  const p = computeTotals(prevRows);

  const scopedAccounts = accounts.filter(
    (a) => (!est || a.establishment_id === est) && (!concept || estById.get(a.establishment_id ?? "")?.concept === concept),
  );
  const toRemit = rows.filter((e) => e.kind === "collection" && e.to_remit && !e.remitted_at && e.amount > 0).reduce((s, e) => s + e.amount, 0);

  const byDay = useMemo(() => {
    const m = new Map<string, { date: string; Recettes: number; Dépenses: number }>();
    const monthly = period.preset === "year";
    for (const e of rows) {
      const k = monthly ? e.entry_date.slice(0, 7) : e.entry_date;
      const r = m.get(k) ?? { date: k, Recettes: 0, Dépenses: 0 };
      if (e.kind === "income" || e.kind === "collection") r.Recettes += e.amount;
      if (e.kind === "expense") r.Dépenses += e.amount;
      m.set(k, r);
    }
    return [...m.values()].sort((a, b) => a.date.localeCompare(b.date));
  }, [rows, period.preset]);

  const catName = new Map(categories.map((c) => [c.id, c.name]));
  const byCat = aggregate(rows.filter((e) => e.kind === "expense"), (e) => catName.get(e.category_id ?? "") ?? "Sans catégorie");
  const byMethod = aggregate(rows.filter((e) => e.kind === "income" || e.kind === "collection"), (e) => METHOD_LABELS[e.payment_method ?? ""] ?? "Autre");
  const byEst = establishments
    .filter((e) => !concept || e.concept === concept)
    .map((e) => {
      const tt = computeTotals(rows.filter((r) => r.establishment_id === e.id));
      return { name: e.name, Recettes: tt.revenueTTC, Dépenses: tt.expenses };
    });

  if (me && !me.canManage) return <Navigate to="/admin/encaissements" />;

  return (
    <div>
      <PageHeader title="Tableau de bord comptable" subtitle="Montants en FCFA, heure de Dakar." />
      <div className="mb-6 grid gap-4 rounded-lg border border-border bg-card p-4 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <PeriodFilter value={period} onChange={setPeriod} />
        <EstablishmentSelect establishments={establishments} value={est} onChange={setEst} allowAll />
        <Field label="Concept">
          <NativeSelect value={concept} onChange={(e) => setConcept(e.target.value)}>
            <option value="">Tous</option>
            <option value="SOMUST">SOMUST</option>
            <option value="SO ICY">SO ICY</option>
          </NativeSelect>
        </Field>
      </div>

      {cur.isLoading ? (
        <div className="text-muted-foreground">Chargement…</div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Chiffre d'affaires TTC" value={formatFCFA(t.revenueTTC)} tone="accent" sub={delta(t.revenueTTC, p.revenueTTC)} />
            <Stat label="Chiffre d'affaires HT" value={formatFCFA(t.revenueHT)} sub={`dont livraison ${formatFCFA(t.deliveryFees)}`} />
            <Stat label="Dépenses" value={formatFCFA(t.expenses)} sub={delta(t.expenses, p.expenses)} />
            <Stat label="Résultat" value={formatFCFA(t.result)} tone={t.result >= 0 ? "good" : "bad"} sub={delta(t.result, p.result)} />
            <Stat label="TVA à reverser" value={formatFCFA(t.vatDue)} sub={`Collectée ${formatFCFA(t.vatCollected)}`} />
            <Stat label="Factures à payer" value={formatFCFA(t.unpaid)} tone={t.unpaid ? "bad" : undefined} />
            <Stat label="À reverser (livreurs, caissières)" value={formatFCFA(toRemit)} tone={toRemit ? "bad" : undefined} />
            <Stat label="Trésorerie totale" value={formatFCFA(scopedAccounts.reduce((s, a) => s + (a.balance ?? 0), 0))} />
          </div>

          <div className="mt-6 grid gap-4 xl:grid-cols-2">
            <ChartCard title="Recettes et dépenses">
              <BarChart data={byDay}>
                <CartesianGrid stroke="var(--border)" vertical={false} />
                <XAxis dataKey="date" stroke="var(--muted-foreground)" fontSize={11} />
                <YAxis stroke="var(--muted-foreground)" fontSize={11} tickFormatter={(v: number) => `${Math.round(v / 1000)}k`} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => formatFCFA(v)} />
                <Legend />
                <Bar dataKey="Recettes" fill="var(--chart-1)" radius={[3, 3, 0, 0]} />
                <Bar dataKey="Dépenses" fill="var(--chart-3)" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ChartCard>
            <ChartCard title="Comparaison des établissements">
              <BarChart data={byEst}>
                <CartesianGrid stroke="var(--border)" vertical={false} />
                <XAxis dataKey="name" stroke="var(--muted-foreground)" fontSize={11} />
                <YAxis stroke="var(--muted-foreground)" fontSize={11} tickFormatter={(v: number) => `${Math.round(v / 1000)}k`} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => formatFCFA(v)} />
                <Legend />
                <Bar dataKey="Recettes" fill="var(--chart-1)" radius={[3, 3, 0, 0]} />
                <Bar dataKey="Dépenses" fill="var(--chart-3)" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ChartCard>
            <ChartCard title="Dépenses par catégorie">
              <PieChart>
                <Pie data={byCat} dataKey="value" nameKey="name" innerRadius={55} outerRadius={95}>
                  {byCat.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} stroke="var(--card)" />
                  ))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => formatFCFA(v)} />
                <Legend />
              </PieChart>
            </ChartCard>
            <ChartCard title="Ventes par mode de paiement">
              <PieChart>
                <Pie data={byMethod} dataKey="value" nameKey="name" innerRadius={55} outerRadius={95}>
                  {byMethod.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} stroke="var(--card)" />
                  ))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => formatFCFA(v)} />
                <Legend />
              </PieChart>
            </ChartCard>
          </div>

          <h2 className="mb-3 mt-8 text-lg font-semibold">Soldes des caisses et comptes</h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {establishments
              .filter((e) => (!est || e.id === est) && (!concept || e.concept === concept))
              .map((e) => (
                <div key={e.id} className="rounded-lg border border-border bg-card p-4">
                  <div className="mb-2 font-semibold">{e.name}</div>
                  {accounts
                    .filter((a) => a.establishment_id === e.id)
                    .map((a) => (
                      <div key={a.id} className="flex justify-between py-1 text-sm">
                        <span className="text-muted-foreground">{ACCOUNT_TYPE_LABELS[a.type ?? ""]}</span>
                        <span className="font-medium">{formatFCFA(a.balance)}</span>
                      </div>
                    ))}
                </div>
              ))}
          </div>
        </>
      )}
    </div>
  );
}

function aggregate(rows: Entry[], key: (e: Entry) => string) {
  const m = new Map<string, number>();
  for (const e of rows) m.set(key(e), (m.get(key(e)) ?? 0) + e.amount);
  return [...m.entries()].map(([name, value]) => ({ name, value })).filter((r) => r.value > 0).sort((a, b) => b.value - a.value);
}

function ChartCard({ title, children }: { title: string; children: React.ReactElement }) {
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <div className="mb-3 text-sm font-semibold">{title}</div>
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          {children}
        </ResponsiveContainer>
      </div>
    </div>
  );
}
