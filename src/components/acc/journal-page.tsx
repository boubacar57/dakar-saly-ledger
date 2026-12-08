import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Printer } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useEstablishments, useMe, errorMessage } from "@/lib/acc-data";
import { dakarToday, formatFCFA, toCSV } from "@/lib/money";
import {
  JOURNAL_STATUS_LABELS,
  createJournal,
  fetchCarryBalance,
  formatPct,
  useJournal,
  useJournals,
  type JournalAnalysis,
} from "@/lib/journal";
import { EstablishmentSelect, Field, PageHeader, PeriodFilter, defaultPeriod, downloadFile, Empty } from "./ui";
import { JournalFiche } from "./journal-fiche";
import { BlankJournalSheet } from "./journal-print";

export function JournalPage() {
  const { data: me } = useMe();
  const { data: est = [] } = useEstablishments();
  const [period, setPeriod] = useState(defaultPeriod);
  const [openId, setOpenId] = useState<string | null>(null);
  const [estId, setEstId] = useState("");
  const [date, setDate] = useState(dakarToday());
  const [blankFor, setBlankFor] = useState<string | null>(null);
  const qc = useQueryClient();
  const { data: journals = [] } = useJournals(period.from, period.to);

  const create = useMutation({
    mutationFn: async () => {
      if (!estId) throw new Error("Choisissez un établissement");
      const existing = journals.find((j) => j.establishment_id === estId && j.journal_date === date);
      if (existing) throw new Error("Un journal existe déjà pour cet établissement et cette date");
      const carry = me?.canManage ? await fetchCarryBalance(estId, date) : 0;
      return createJournal(estId, date, carry);
    },
    onSuccess: (id) => {
      toast.success("Journal créé");
      qc.invalidateQueries({ queryKey: ["daily-journals"] });
      setOpenId(id);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  async function exportPeriod() {
    try {
      const rows: Array<Record<string, string | number>> = [];
      for (const j of journals) {
        const { data, error } = await supabase.rpc("journal_analysis", { p_journal: j.id });
        if (error) throw error;
        const a = data as unknown as JournalAnalysis;
        const ch = Object.fromEntries((a.channels ?? []).map((c) => [c.channel, c.amount]));
        rows.push({
          Date: j.journal_date,
          PDV: est.find((e) => e.id === j.establishment_id)?.name ?? "",
          Statut: JOURNAL_STATUS_LABELS[j.status] ?? j.status,
          "Ventes brutes": a.gross_sales,
          Réductions: a.discounts,
          "Taux de remises": formatPct(a.discount_rate),
          "Ventes nettes": a.net_sales,
          Espèces: ch["cash"] ?? 0,
          Wave: ch["wave"] ?? 0,
          "Orange Money": ch["orange_money"] ?? 0,
          Carte: ch["card"] ?? 0,
          "Achats et charges": a.purchases_charges,
          Salaires: a.salaries,
          "Stock HT": a.stock_ht,
          "Total décaissements": a.total_disbursements,
          "Solde net propre": a.net_day,
          "Solde net global": a.net_global,
          "Solde antérieur": a.previous_balance,
          Cumul: a.cumulative,
          "Écart de caisse": a.cash_variance,
          "Non justifié POS": a.pos_unjustified,
        });
      }
      const header = Object.keys(rows[0] ?? { Date: "" });
      downloadFile(`journaux-${period.from}-${period.to}.csv`, toCSV(rows, header));
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  if (openId) return <OpenJournal id={openId} onBack={() => setOpenId(null)} />;

  if (blankFor !== null) {
    return (
      <div>
        <div className="mb-4 flex gap-2 print:hidden">
          <Button variant="outline" onClick={() => setBlankFor(null)}>Retour</Button>
          <Button onClick={() => window.print()}><Printer /> Imprimer</Button>
        </div>
        <p className="text-sm text-muted-foreground print:hidden">Aperçu prêt : utilisez « Imprimer » puis « Enregistrer en PDF ».</p>
        <BlankJournalSheet establishment={est.find((e) => e.id === blankFor)} />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Journal quotidien"
        subtitle="Une fiche par établissement et par jour, qui remplace le cahier papier."
        actions={
          <>
            <Button variant="outline" onClick={() => setBlankFor(estId || est[0]?.id || "")}>
              <Printer /> Imprimer un modèle vierge
            </Button>
            {me?.canManage && <Button variant="outline" onClick={exportPeriod}>Export Excel / CSV</Button>}
          </>
        }
      />

      <section className="mb-6 rounded-lg border border-border bg-card p-4">
        <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <EstablishmentSelect establishments={est} value={estId} onChange={setEstId} />
          <Field label="Date">
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Button onClick={() => create.mutate()} disabled={create.isPending}>
            <Plus /> Ouvrir le journal
          </Button>
        </div>
      </section>

      <div className="mb-4"><PeriodFilter value={period} onChange={setPeriod} /></div>

      {journals.length === 0 ? (
        <Empty>Aucun journal sur cette période.</Empty>
      ) : (
        <ul className="grid gap-2">
          {journals.map((j) => (
            <li key={j.id}>
              <button
                type="button"
                onClick={() => setOpenId(j.id)}
                className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-lg border border-border bg-card p-3 text-left hover:bg-accent"
              >
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{est.find((e) => e.id === j.establishment_id)?.name ?? "—"}</span>
                  <span className="text-xs text-muted-foreground">{j.journal_date.split("-").reverse().join("/")}</span>
                </span>
                <span className="shrink-0 rounded-full border border-border px-2 py-0.5 text-xs">{JOURNAL_STATUS_LABELS[j.status]}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-4 text-xs text-muted-foreground">Seuil par défaut : {formatFCFA(170000)} par jour, réglable par établissement.</p>
    </div>
  );
}

function OpenJournal({ id, onBack }: { id: string; onBack: () => void }) {
  const { data, isLoading, error } = useJournal(id);
  const { data: est = [] } = useEstablishments();
  if (isLoading) return <div className="text-muted-foreground">Chargement…</div>;
  if (error || !data) return <div className="text-destructive">{errorMessage(error)}</div>;
  return (
    <div>
      <Button variant="outline" className="mb-4 print:hidden" onClick={onBack}>Retour à la liste</Button>
      <JournalFiche bundle={data} establishment={est.find((e) => e.id === data.journal.establishment_id)} />
    </div>
  );
}
