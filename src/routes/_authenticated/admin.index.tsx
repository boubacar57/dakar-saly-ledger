import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  HandCoins,
  Plus,
  ReceiptText,
  TrendingUp,
  WalletCards,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EstablishmentSelect,
  Field,
  NativeSelect,
  PeriodFilter,
  defaultPeriod,
  type Period,
} from "@/components/acc/ui";
import { useAccounts, useCategories, useEntries, useEstablishments, useMe, type Entry } from "@/lib/acc-data";
import { ACCOUNT_TYPE_LABELS, KIND_LABELS, METHOD_LABELS, entryNumber, formatFCFA, previousRange } from "@/lib/money";
import { computeTotals } from "@/lib/totals";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/admin/")({
  component: Dashboard,
});

const COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];
const tooltipStyle = {
  background: "var(--popover)",
  border: "1px solid var(--border)",
  borderRadius: 10,
  color: "var(--foreground)",
  fontSize: 12,
};

function variation(current: number, previous: number): number | null {
  if (!previous) return null;
  return Math.round(((current - previous) / Math.abs(previous)) * 100);
}

function MoneyValue({ value }: { value: number }) {
  const amount = formatFCFA(value).replace(" FCFA", "");
  return (
    <div className="mt-3 flex flex-wrap items-baseline gap-x-1.5 leading-none">
      <span className="text-xl font-extrabold tracking-tight sm:text-2xl">{amount}</span>
      <span className="text-[10px] font-semibold text-muted-foreground sm:text-xs">FCFA</span>
    </div>
  );
}

function Sparkline({ values, color }: { values: number[]; color: string }) {
  const data = (values.length ? values : [0, 0]).map((value, index) => ({ index, value }));
  return (
    <div className="h-9 w-16 shrink-0 sm:w-20" aria-hidden="true">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <Line type="monotone" dataKey="value" stroke={color} strokeWidth={2} dot={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

function MetricCard({
  label,
  value,
  previous,
  values,
  color,
  icon: Icon,
  positiveIsGood = true,
  detail,
}: {
  label: string;
  value: number;
  previous?: number;
  values?: number[];
  color: string;
  icon: typeof TrendingUp;
  positiveIsGood?: boolean;
  detail?: string;
}) {
  const change = previous === undefined ? null : variation(value, previous);
  const good = change === null ? true : positiveIsGood ? change >= 0 : change <= 0;
  return (
    <article className="min-w-0 rounded-xl border border-border bg-card p-3.5 shadow-sm sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-[11px] font-medium text-muted-foreground sm:text-sm">{label}</p>
          <MoneyValue value={value} />
        </div>
        <div className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary sm:size-9">
          <Icon className="size-4" />
        </div>
      </div>
      <div className="mt-3 flex min-w-0 items-end justify-between gap-1">
        <div className="min-w-0">
          {change === null ? (
            <p className="text-[10px] text-muted-foreground sm:text-xs">Aucune comparaison</p>
          ) : (
            <p className={cn("flex items-center gap-0.5 text-[10px] font-semibold sm:text-xs", good ? "text-success" : "text-destructive")}>
              {change >= 0 ? <ArrowUpRight className="size-3 shrink-0" /> : <ArrowDownRight className="size-3 shrink-0" />}
              {change >= 0 ? "+" : ""}
              {change} %
            </p>
          )}
          <p className="mt-1 truncate text-[9px] text-muted-foreground sm:text-[11px]">{detail ?? "vs période précédente"}</p>
        </div>
        {values && <Sparkline values={values} color={color} />}
      </div>
    </article>
  );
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
  const treasury = scopedAccounts.reduce((sum, account) => sum + (account.balance ?? 0), 0);
  const toRemit = rows
    .filter((e) => e.kind === "collection" && e.to_remit && !e.remitted_at && e.amount > 0)
    .reduce((sum, e) => sum + e.amount, 0);

  const byDay = useMemo(() => {
    const grouped = new Map<string, { date: string; Recettes: number; Dépenses: number }>();
    const monthly = period.preset === "year";
    for (const entry of rows) {
      const key = monthly ? entry.entry_date.slice(0, 7) : entry.entry_date;
      const current = grouped.get(key) ?? { date: key, Recettes: 0, Dépenses: 0 };
      if (entry.kind === "income" || entry.kind === "collection") current.Recettes += entry.amount;
      if (entry.kind === "expense") current.Dépenses += entry.amount;
      grouped.set(key, current);
    }
    return [...grouped.values()].sort((a, b) => a.date.localeCompare(b.date));
  }, [rows, period.preset]);

  const catName = new Map(categories.map((category) => [category.id, category.name]));
  const byCat = aggregate(rows.filter((e) => e.kind === "expense"), (e) => catName.get(e.category_id ?? "") ?? "Sans catégorie");
  const byMethod = aggregate(
    rows.filter((e) => e.kind === "income" || e.kind === "collection"),
    (e) => METHOD_LABELS[e.payment_method ?? ""] ?? "Autre",
  );
  const byEst = establishments
    .filter((e) => !concept || e.concept === concept)
    .map((e) => {
      const totals = computeTotals(rows.filter((row) => row.establishment_id === e.id));
      return { name: e.name, Recettes: totals.revenueTTC, Dépenses: totals.expenses };
    });

  const recent = rows.filter((entry) => entry.kind !== "transfer").slice(0, 6);
  const marginRate = t.revenueTTC ? Math.round((t.result / t.revenueTTC) * 100) : 0;
  const gaugeValue = Math.max(0, Math.min(100, marginRate));
  const firstName = me?.email.split("@")[0]?.split(/[._-]/)[0] ?? "";
  const greeting = firstName ? `Bonjour, ${firstName.charAt(0).toUpperCase()}${firstName.slice(1)}` : "Bonjour";

  if (me && !me.canManage) return <Navigate to="/admin/encaissements" />;

  return (
    <div className="min-w-0">
      <header className="mb-5 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 sm:mb-7 sm:flex sm:justify-between">
        <div className="min-w-0">
          <h1 className="truncate text-xl font-extrabold tracking-tight sm:text-3xl">{greeting}</h1>
          <p className="mt-1 truncate text-xs text-muted-foreground sm:text-sm">Voici la situation de vos établissements.</p>
        </div>
        <Button asChild className="h-10 px-3 sm:px-4">
          <Link to="/admin/encaissements" aria-label="Nouvel encaissement">
            <Plus /> <span className="hidden min-[420px]:inline">Nouvel encaissement</span>
          </Link>
        </Button>
      </header>

      <section aria-label="Chiffres clés" className="grid grid-cols-2 gap-2.5 sm:gap-4 xl:grid-cols-4">
        <MetricCard
          label="Recettes TTC"
          value={t.revenueTTC}
          previous={p.revenueTTC}
          values={byDay.map((day) => day.Recettes)}
          color="var(--chart-1)"
          icon={TrendingUp}
          detail={`HT ${formatFCFA(t.revenueHT)}`}
        />
        <MetricCard
          label="Dépenses"
          value={t.expenses}
          previous={p.expenses}
          values={byDay.map((day) => day.Dépenses)}
          color="var(--chart-3)"
          icon={ReceiptText}
          positiveIsGood={false}
        />
        <MetricCard
          label="Résultat net"
          value={t.result}
          previous={p.result}
          values={byDay.map((day) => day.Recettes - day.Dépenses)}
          color="var(--chart-2)"
          icon={HandCoins}
        />
        <MetricCard
          label="Trésorerie totale"
          value={treasury}
          color="var(--chart-4)"
          icon={WalletCards}
          detail={`${scopedAccounts.length} caisse(s) et compte(s)`}
        />
      </section>

      <section aria-label="Filtres du tableau de bord" className="my-4 grid gap-4 rounded-xl border border-border bg-card p-4 sm:my-6 sm:grid-cols-2 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <PeriodFilter value={period} onChange={setPeriod} />
        <EstablishmentSelect establishments={establishments} value={est} onChange={setEst} allowAll />
        <Field label="Concept">
          <NativeSelect value={concept} onChange={(event) => setConcept(event.target.value)}>
            <option value="">Tous les concepts</option>
            <option value="SOMUST">SOMUST</option>
            <option value="SO ICY">SO ICY</option>
          </NativeSelect>
        </Field>
      </section>

      {cur.isLoading ? (
        <div className="rounded-xl border border-border bg-card p-10 text-center text-muted-foreground">Chargement…</div>
      ) : (
        <>
          <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(290px,0.85fr)]">
            <div className="flex min-w-0 flex-col gap-4">
              <ChartCard title="Vue d’ensemble financière" subtitle="Recettes et dépenses sur la période">
                {byDay.length ? (
                  <AreaChart data={byDay} margin={{ top: 8, right: 4, left: -16, bottom: 0 }}>
                    <defs>
                      <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.28} />
                        <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="var(--border)" vertical={false} strokeDasharray="3 3" />
                    <XAxis dataKey="date" stroke="var(--muted-foreground)" fontSize={10} tickLine={false} axisLine={false} />
                    <YAxis stroke="var(--muted-foreground)" fontSize={10} tickLine={false} axisLine={false} tickFormatter={(value: number) => `${Math.round(value / 1000)}k`} />
                    <Tooltip contentStyle={tooltipStyle} formatter={(value) => formatFCFA(Number(value))} />
                    <Legend iconType="circle" iconSize={7} wrapperStyle={{ fontSize: 12 }} />
                    <Area type="monotone" dataKey="Recettes" stroke="var(--chart-1)" strokeWidth={2.5} fill="url(#revenueFill)" />
                    <Area type="monotone" dataKey="Dépenses" stroke="var(--chart-3)" strokeWidth={2} fill="transparent" />
                  </AreaChart>
                ) : (
                  <ChartEmpty />
                )}
              </ChartCard>

              <ChartCard title="Comparaison des établissements" subtitle="Recettes et dépenses par point de vente">
                {byEst.some((item) => item.Recettes || item.Dépenses) ? (
                  <BarChart data={byEst} margin={{ top: 8, right: 4, left: -16, bottom: 0 }}>
                    <CartesianGrid stroke="var(--border)" vertical={false} />
                    <XAxis dataKey="name" stroke="var(--muted-foreground)" fontSize={9} tickLine={false} interval={0} />
                    <YAxis stroke="var(--muted-foreground)" fontSize={10} tickFormatter={(value: number) => `${Math.round(value / 1000)}k`} />
                    <Tooltip contentStyle={tooltipStyle} formatter={(value) => formatFCFA(Number(value))} />
                    <Legend iconType="circle" iconSize={7} wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="Recettes" fill="var(--chart-1)" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Dépenses" fill="var(--chart-3)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                ) : (
                  <ChartEmpty />
                )}
              </ChartCard>
            </div>

            <div className="flex min-w-0 flex-col gap-4">
              <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-semibold">Santé financière</h2>
                    <p className="mt-1 text-xs text-muted-foreground">Marge nette de la période</p>
                  </div>
                  <span className={cn("rounded-full px-2.5 py-1 text-[10px] font-semibold", t.result >= 0 ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive")}>
                    {t.result >= 0 ? "Bénéficiaire" : "Déficitaire"}
                  </span>
                </div>
                <div className="relative mx-auto mt-2 h-40 max-w-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={[{ name: "Marge", value: gaugeValue }, { name: "Reste", value: 100 - gaugeValue }]}
                        dataKey="value"
                        startAngle={210}
                        endAngle={-30}
                        innerRadius={54}
                        outerRadius={68}
                        stroke="none"
                        cornerRadius={6}
                      >
                        <Cell fill={t.result >= 0 ? "var(--success)" : "var(--destructive)"} />
                        <Cell fill="var(--muted)" />
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <strong className="text-3xl font-extrabold">{marginRate} %</strong>
                    <span className="text-[10px] text-muted-foreground">du chiffre d’affaires</span>
                  </div>
                </div>
                <dl className="mt-2 divide-y divide-border text-xs">
                  <HealthRow label="TVA à reverser" value={t.vatDue} />
                  <HealthRow label="Factures à payer" value={t.unpaid} alert={t.unpaid > 0} />
                  <HealthRow label="Sommes à reverser" value={toRemit} alert={toRemit > 0} />
                </dl>
              </section>

              <section className="min-w-0 rounded-xl border border-border bg-card p-4 sm:p-5">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="truncate font-semibold">Transactions récentes</h2>
                    <p className="mt-1 text-xs text-muted-foreground">Dernières écritures de la période</p>
                  </div>
                  <Button asChild variant="ghost" size="icon" aria-label="Voir le journal comptable">
                    <Link to="/admin/journal"><ArrowRight /></Link>
                  </Button>
                </div>
                {recent.length ? (
                  <ul className="divide-y divide-border">
                    {recent.map((entry) => (
                      <li key={entry.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg", entry.kind === "expense" ? "bg-destructive/10 text-destructive" : "bg-success/10 text-success")}>
                            {entry.kind === "expense" ? <ReceiptText className="size-4" /> : <HandCoins className="size-4" />}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold">{entry.description || (entry.order_ref ? `Commande ${entry.order_ref}` : KIND_LABELS[entry.kind])}</p>
                            <p className="mt-0.5 truncate text-[10px] text-muted-foreground">
                              {entryNumber(entry.seq)} · {estById.get(entry.establishment_id ?? "")?.name ?? "Commun"}
                            </p>
                          </div>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className={cn("whitespace-nowrap text-xs font-bold", entry.kind === "expense" ? "text-destructive" : "text-success")}>
                            {entry.kind === "expense" ? "−" : "+"} {formatFCFA(entry.amount)}
                          </p>
                          <p className="mt-0.5 text-[10px] text-muted-foreground">{entry.status === "due" ? "À payer" : "Enregistré"}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <Empty>Aucune transaction sur cette période.</Empty>
                )}
              </section>
            </div>
          </div>

          <div className="mt-4 grid min-w-0 gap-4 lg:grid-cols-2">
            <ChartCard title="Dépenses par catégorie" subtitle="Répartition des sorties d’argent">
              {byCat.length ? (
                <PieChart>
                  <Pie data={byCat} dataKey="value" nameKey="name" innerRadius={52} outerRadius={86} paddingAngle={2} stroke="var(--card)">
                    {byCat.map((item, index) => <Cell key={item.name} fill={COLORS[index % COLORS.length] ?? "var(--chart-1)"} />)}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} formatter={(value) => formatFCFA(Number(value))} />
                  <Legend iconType="circle" iconSize={7} wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              ) : <ChartEmpty />}
            </ChartCard>
            <ChartCard title="Recettes par mode de paiement" subtitle="Espèces, mobile money et autres moyens">
              {byMethod.length ? (
                <PieChart>
                  <Pie data={byMethod} dataKey="value" nameKey="name" innerRadius={52} outerRadius={86} paddingAngle={2} stroke="var(--card)">
                    {byMethod.map((item, index) => <Cell key={item.name} fill={COLORS[index % COLORS.length] ?? "var(--chart-1)"} />)}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} formatter={(value) => formatFCFA(Number(value))} />
                  <Legend iconType="circle" iconSize={7} wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              ) : <ChartEmpty />}
            </ChartCard>
          </div>

          <section className="mt-8">
            <div className="mb-3 flex items-end justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold">Soldes des caisses et comptes</h2>
                <p className="mt-1 text-xs text-muted-foreground">Situation actuelle, tous modes de paiement confondus.</p>
              </div>
              <Button asChild variant="outline" size="sm" className="shrink-0">
                <Link to="/admin/comptes">Gérer</Link>
              </Button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
              {establishments
                .filter((e) => (!est || e.id === est) && (!concept || e.concept === concept))
                .map((establishment) => (
                  <article key={establishment.id} className="rounded-xl border border-border bg-card p-4">
                    <h3 className="mb-2 truncate font-semibold">{establishment.name}</h3>
                    {accounts.filter((account) => account.establishment_id === establishment.id).map((account) => (
                      <div key={account.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 py-1.5 text-xs sm:text-sm">
                        <span className="truncate text-muted-foreground">{ACCOUNT_TYPE_LABELS[account.type ?? ""]}</span>
                        <span className="whitespace-nowrap font-semibold">{formatFCFA(account.balance)}</span>
                      </div>
                    ))}
                  </article>
                ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function HealthRow({ label, value, alert = false }: { label: string; value: number; alert?: boolean }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 py-2.5">
      <dt className="truncate text-muted-foreground">{label}</dt>
      <dd className={cn("whitespace-nowrap font-semibold", alert && "text-destructive")}>{formatFCFA(value)}</dd>
    </div>
  );
}

function aggregate(rows: Entry[], key: (entry: Entry) => string) {
  const totals = new Map<string, number>();
  for (const entry of rows) totals.set(key(entry), (totals.get(key(entry)) ?? 0) + entry.amount);
  return [...totals.entries()]
    .map(([name, value]) => ({ name, value }))
    .filter((row) => row.value > 0)
    .sort((a, b) => b.value - a.value);
}

function ChartEmpty() {
  return <div className="flex h-full items-center justify-center text-center text-xs text-muted-foreground">Aucune donnée pour cette sélection.</div>;
}

function ChartCard({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactElement }) {
  return (
    <section className="min-w-0 rounded-xl border border-border bg-card p-4 sm:p-5">
      <div className="mb-4">
        <h2 className="text-sm font-semibold sm:text-base">{title}</h2>
        <p className="mt-1 text-[11px] text-muted-foreground sm:text-xs">{subtitle}</p>
      </div>
      <div className="h-64 min-w-0 sm:h-72">
        <ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer>
      </div>
    </section>
  );
}
