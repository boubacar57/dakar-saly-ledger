import { useState } from "react";
import { ChevronLeft, ChevronRight, Download, Paperclip, Search } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCategories, useEstablishments, useMe, type Entry } from "@/lib/acc-data";
import { KIND_LABELS, METHOD_LABELS, entryNumber, formatFCFA, toCSV } from "@/lib/money";
import { ReverseButton, reversedSet } from "./actions";
import { Empty, NativeSelect, downloadFile } from "./ui";

export function Ledger({ rows }: { rows: Entry[] }) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [kind, setKind] = useState("");
  const { data: establishments = [] } = useEstablishments();
  const { data: categories = [] } = useCategories();
  const { data: me } = useMe();
  const names = new Map(establishments.map((establishment) => [establishment.id, establishment.name]));
  const category = new Map(categories.map((item) => [item.id, item.name]));
  const reversed = reversedSet(rows);
  const filtered = rows.filter(
    (entry) =>
      (!kind || entry.kind === kind) &&
      `${entryNumber(entry.seq)} ${entry.description ?? ""} ${entry.supplier ?? ""} ${entry.order_ref ?? ""} ${entry.transaction_ref ?? ""}`
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  const max = Math.max(0, Math.ceil(filtered.length / 20) - 1);
  const current = Math.min(page, max);
  const visible = filtered.slice(current * 20, current * 20 + 20);

  async function receipt(path: string) {
    const { data, error } = await supabase.storage.from("receipts").download(path);
    if (error) {
      toast.error("Accès au justificatif refusé");
      return;
    }
    const url = URL.createObjectURL(data);
    const link = document.createElement("a");
    link.href = url;
    link.download = path.split("/").at(-1) ?? "justificatif";
    link.click();
    URL.revokeObjectURL(url);
  }

  function exportCSV() {
    const header = ["Numéro", "Date", "Établissement", "Type", "Description", "Montant TTC", "HT", "TVA", "Paiement", "Statut"];
    downloadFile(
      "journal-comptable.csv",
      toCSV(
        filtered.map((entry) => ({
          Numéro: entryNumber(entry.seq),
          Date: entry.entry_date,
          Établissement: names.get(entry.establishment_id ?? "") ?? "Commun",
          Type: KIND_LABELS[entry.kind] ?? entry.kind,
          Description: entry.description ?? "",
          "Montant TTC": entry.amount,
          HT: entry.amount_ht,
          TVA: entry.vat_amount,
          Paiement: METHOD_LABELS[entry.payment_method ?? ""] ?? "",
          Statut: entry.status === "due" ? "À payer" : "Payé",
        })),
        header,
      ),
    );
  }

  function entryActions(entry: Entry) {
    return (
      <div className="flex shrink-0 items-center">
        {entry.receipt_path && (
          <Button variant="ghost" size="icon" title="Télécharger le justificatif" aria-label="Télécharger le justificatif" onClick={() => receipt(entry.receipt_path ?? "")}>
            <Paperclip />
          </Button>
        )}
        {me?.canManage && <ReverseButton entry={entry} reversedIds={reversed} />}
      </div>
    );
  }

  return (
    <div className="min-w-0">
      <div className="mb-3 grid grid-cols-[minmax(0,1fr)_auto] gap-2 print:hidden sm:flex sm:flex-wrap">
        <div className="relative col-span-2 min-w-0 sm:col-span-1 sm:min-w-48 sm:flex-1">
          <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />
          <Input
            aria-label="Rechercher dans le journal"
            className="pl-9"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(0);
            }}
            placeholder="Rechercher une écriture…"
          />
        </div>
        <NativeSelect
          className="min-w-0 sm:w-40"
          aria-label="Filtrer par type"
          value={kind}
          onChange={(event) => {
            setKind(event.target.value);
            setPage(0);
          }}
        >
          <option value="">Tous les types</option>
          {Object.entries(KIND_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </NativeSelect>
        <Button variant="outline" onClick={exportCSV}><Download />CSV</Button>
      </div>

      {!filtered.length ? (
        <Empty>Aucune écriture pour cette sélection.</Empty>
      ) : (
        <>
          <ul className="divide-y divide-border rounded-xl border border-border bg-card md:hidden">
            {visible.map((entry) => (
              <li key={entry.id} className="p-3.5">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-muted-foreground">{entryNumber(entry.seq)} · {entry.entry_date}</p>
                    <p className="mt-1 break-words text-sm font-semibold">{entry.description ?? (entry.order_ref ? `Commande ${entry.order_ref}` : KIND_LABELS[entry.kind])}</p>
                    <p className="mt-1 truncate text-xs text-muted-foreground">
                      {names.get(entry.establishment_id ?? "") ?? "Commun"} · {KIND_LABELS[entry.kind]}
                    </p>
                  </div>
                  {entryActions(entry)}
                </div>
                <div className="mt-3 flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <span className="text-base font-bold">{formatFCFA(entry.amount)}</span>
                    <span className="ml-2 text-[11px] text-muted-foreground">TVA {formatFCFA(entry.vat_amount)}</span>
                  </div>
                  <div className="text-right text-xs">
                    {entry.status === "due" ? <span className="text-destructive">À payer {entry.due_date}</span> : <span className="text-success">Payé</span>}
                    {entry.to_remit && !entry.remitted_at && <div className="text-destructive">À reverser</div>}
                  </div>
                </div>
                {(entry.supplier || category.get(entry.category_id ?? "")) && (
                  <p className="mt-2 text-xs text-muted-foreground">{entry.supplier ?? category.get(entry.category_id ?? "")}</p>
                )}
              </li>
            ))}
          </ul>

          <div className="hidden overflow-x-auto border-y border-border md:block">
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-muted-foreground">
                <tr>{["Écriture", "Établissement", "Description", "TTC", "TVA", "Statut", ""].map((heading, index) => <th key={index} className="whitespace-nowrap px-3 py-3 font-medium">{heading}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-border">
                {visible.map((entry) => (
                  <tr key={entry.id} className="hover:bg-muted/40">
                    <td className="whitespace-nowrap px-3 py-3">
                      <div className="font-medium">{entryNumber(entry.seq)}</div>
                      <div className="text-xs text-muted-foreground">{entry.entry_date} · {KIND_LABELS[entry.kind]}</div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">{names.get(entry.establishment_id ?? "") ?? "Commun"}</td>
                    <td className="min-w-44 px-3 py-3">
                      <div>{entry.description ?? (entry.order_ref ? `Commande ${entry.order_ref}` : "—")}</div>
                      <div className="text-xs text-muted-foreground">{entry.supplier ?? category.get(entry.category_id ?? "") ?? ""}</div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 font-semibold">{formatFCFA(entry.amount)}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-muted-foreground">{formatFCFA(entry.vat_amount)}</td>
                    <td className="px-3 py-3 text-xs">
                      {entry.status === "due" ? <span className="text-destructive">À payer {entry.due_date}</span> : <span className="text-success">Payé</span>}
                      {entry.to_remit && !entry.remitted_at && <div className="text-destructive">À reverser</div>}
                    </td>
                    <td className="px-2 py-3 print:hidden">{entryActions(entry)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <div className="mt-3 flex items-center justify-between gap-2 text-xs text-muted-foreground print:hidden">
        <span>{filtered.length} écriture(s) · Page {current + 1}/{max + 1}</span>
        <div className="flex shrink-0 gap-1">
          <Button variant="outline" size="icon" aria-label="Page précédente" disabled={!current} onClick={() => setPage(current - 1)}><ChevronLeft /></Button>
          <Button variant="outline" size="icon" aria-label="Page suivante" disabled={current >= max} onClick={() => setPage(current + 1)}><ChevronRight /></Button>
        </div>
      </div>
    </div>
  );
}
