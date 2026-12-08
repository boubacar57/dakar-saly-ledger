import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Plus, Printer, Trash2, Lock, Unlock, Check } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useMe, useSettings, errorMessage, type Establishment } from "@/lib/acc-data";
import { formatFCFA, toCSV } from "@/lib/money";
import { downloadFile, Field, NativeSelect, Stat } from "@/components/acc/ui";
import {
  ALL_SUPPORTS,
  CHANNEL_LABELS,
  JOURNAL_STATUS_LABELS,
  LINE_TYPE_LABELS,
  PAY_STATUS_LABELS,
  SUPPORT_LABELS,
  SUPPORT_SUGGESTIONS,
  formatPct,
  invalidateJournal,
  type JournalBundle,
  type JournalLine,
  type JournalService,
  type ServiceAnalysis,
} from "@/lib/journal";
import { JournalPrintSheet } from "@/components/acc/journal-print";

/** Dakar is UTC+0 all year, so a wall-clock string is the same instant in UTC. */
function toIso(local: string): string | null {
  if (!local) return null;
  const d = new Date(`${local}:00Z`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function toLocalInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Dakar",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(d);
  const get = (t: string) => parts.find((x) => x.type === t)?.value ?? "00";
  const hour = get("hour") === "24" ? "00" : get("hour");
  return `${get("year")}-${get("month")}-${get("day")}T${hour}:${get("minute")}`;
}

function num(v: string): number {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

type ServiceForm = {
  name: string;
  starts_at: string;
  ends_at: string;
  opener_name: string;
  closer_name: string;
  gross_sales: string;
  discounts: string;
  ch_cash: string;
  ch_wave: string;
  ch_om: string;
  ch_card: string;
  cash_start: string;
  cash_start_reason: string;
  cash_counted: string;
  pos_out_total: string;
};

const EMPTY_SERVICE: ServiceForm = {
  name: "",
  starts_at: "",
  ends_at: "",
  opener_name: "",
  closer_name: "",
  gross_sales: "",
  discounts: "",
  ch_cash: "",
  ch_wave: "",
  ch_om: "",
  ch_card: "",
  cash_start: "",
  cash_start_reason: "",
  cash_counted: "",
  pos_out_total: "",
};

function fromService(s: JournalService): ServiceForm {
  return {
    name: s.name,
    starts_at: toLocalInput(s.starts_at),
    ends_at: toLocalInput(s.ends_at),
    opener_name: s.opener_name ?? "",
    closer_name: s.closer_name ?? "",
    gross_sales: String(s.gross_sales),
    discounts: String(s.discounts),
    ch_cash: String(s.ch_cash),
    ch_wave: String(s.ch_wave),
    ch_om: String(s.ch_om),
    ch_card: String(s.ch_card),
    cash_start: String(s.cash_start),
    cash_start_reason: s.cash_start_reason ?? "",
    cash_counted: s.cash_counted === null ? "" : String(s.cash_counted),
    pos_out_total: String(s.pos_out_total),
  };
}

function ServiceCard({
  journalId,
  position,
  service,
  analysis,
  locked,
  onSaved,
}: {
  journalId: string;
  position: number;
  service: JournalService | undefined;
  analysis: ServiceAnalysis | undefined;
  locked: boolean;
  onSaved: () => void;
}) {
  const [form, setForm] = useState<ServiceForm>(() =>
    service ? fromService(service) : { ...EMPTY_SERVICE, name: position === 1 ? "Service Journée" : "Service Soir / Nuit" },
  );
  const set = (k: keyof ServiceForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const gross = num(form.gross_sales);
  const disc = num(form.discounts);
  const net = gross - disc;
  const channels = num(form.ch_cash) + num(form.ch_wave) + num(form.ch_om) + num(form.ch_card);
  const gap = channels - net;

  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("save_journal_service", {
        p_journal: journalId,
        p_position: position,
        p_name: form.name,
        p_starts_at: toIso(form.starts_at)!,
        p_ends_at: toIso(form.ends_at)!,
        p_opener: form.opener_name,
        p_closer: form.closer_name,
        p_gross: gross,
        p_disc: disc,
        p_cash: num(form.ch_cash),
        p_wave: num(form.ch_wave),
        p_om: num(form.ch_om),
        p_card: num(form.ch_card),
        p_cash_start: num(form.cash_start),
        p_cash_start_reason: form.cash_start_reason,
        p_cash_counted: (form.cash_counted === "" ? null : num(form.cash_counted))!,
        p_pos_out: num(form.pos_out_total),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(`Service ${position} enregistré`);
      onSaved();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <section className="rounded-lg border border-border bg-card p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold">
          Service {position} — {form.name || "sans nom"}
        </h3>
        {analysis && (
          <span className="text-xs text-muted-foreground">
            Nettes {formatFCFA(analysis.net_sales)} · écart caisse {formatFCFA(analysis.cash_variance)}
          </span>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Nom du service">
          <Input value={form.name} onChange={set("name")} disabled={locked} placeholder="Service Journée" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Début">
            <Input type="datetime-local" value={form.starts_at} onChange={set("starts_at")} disabled={locked} />
          </Field>
          <Field label="Fin">
            <Input type="datetime-local" value={form.ends_at} onChange={set("ends_at")} disabled={locked} />
          </Field>
        </div>
        <Field label="Ouvreur">
          <Input value={form.opener_name} onChange={set("opener_name")} disabled={locked} />
        </Field>
        <Field label="Fermeur">
          <Input value={form.closer_name} onChange={set("closer_name")} disabled={locked} />
        </Field>
        <Field label="Ventes brutes (FCFA)">
          <Input type="number" min="0" step="1" value={form.gross_sales} onChange={set("gross_sales")} disabled={locked} />
        </Field>
        <Field label="Réductions (FCFA)">
          <Input type="number" min="0" step="1" value={form.discounts} onChange={set("discounts")} disabled={locked} />
        </Field>
      </div>

      <div className="mt-3 rounded-md border border-border bg-background p-3">
        <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Ventilation des ventes nettes
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {(["ch_cash", "ch_wave", "ch_om", "ch_card"] as const).map((k) => (
            <Field key={k} label={CHANNEL_LABELS[k === "ch_om" ? "orange_money" : k === "ch_card" ? "card" : k === "ch_wave" ? "wave" : "cash"] ?? k}>
              <Input type="number" min="0" step="1" value={form[k]} onChange={set(k)} disabled={locked} />
            </Field>
          ))}
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="text-muted-foreground">
            Nettes {formatFCFA(net)} · canaux {formatFCFA(channels)}
          </span>
          {gap !== 0 ? (
            <span className="font-semibold text-destructive">Écart {formatFCFA(gap)} — la soumission est bloquée</span>
          ) : (
            <span className="font-semibold text-success">Ventilation équilibrée</span>
          )}
        </div>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <Field label="Caisse départ (FCFA)">
          <Input type="number" min="0" step="1" value={form.cash_start} onChange={set("cash_start")} disabled={locked} />
        </Field>
        <Field label="Motif si la caisse départ est modifiée">
          <Input value={form.cash_start_reason} onChange={set("cash_start_reason")} disabled={locked} />
        </Field>
        <Field label="Caisse réelle comptée (FCFA)">
          <Input type="number" min="0" step="1" value={form.cash_counted} onChange={set("cash_counted")} disabled={locked} />
        </Field>
        <Field label="Sorties POS enregistrées (FCFA)">
          <Input type="number" min="0" step="1" value={form.pos_out_total} onChange={set("pos_out_total")} disabled={locked} />
        </Field>
      </div>

      {analysis && (
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Espèces encaissées" value={formatFCFA(analysis.ch_cash)} />
          <Stat label="Sorties de caisse" value={formatFCFA(analysis.cash_out)} />
          <Stat label="Caisse prévue" value={formatFCFA(analysis.cash_expected)} />
          <Stat
            label="Écart de caisse"
            value={formatFCFA(analysis.cash_variance)}
            tone={analysis.cash_variance < 0 ? "bad" : analysis.cash_variance > 0 ? "accent" : "good"}
          />
        </div>
      )}

      {!locked && (
        <Button className="mt-3 w-full sm:w-auto" onClick={() => save.mutate()} disabled={save.isPending}>
          {save.isPending ? "Enregistrement…" : "Enregistrer le service"}
        </Button>
      )}
    </section>
  );
}

type LineForm = {
  line_type: string;
  beneficiary: string;
  piece_ref: string;
  support: string;
  designation: string;
  amount_ttc: string;
  order_ref: string;
  due_date: string;
  pay_status: string;
  service_id: string;
};

const EMPTY_LINE: LineForm = {
  line_type: "purchase",
  beneficiary: "",
  piece_ref: "",
  support: "",
  designation: "",
  amount_ttc: "",
  order_ref: "",
  due_date: "",
  pay_status: "paid",
  service_id: "",
};

function LinesSection({
  journalId,
  lines,
  services,
  locked,
  vatRate,
  onSaved,
}: {
  journalId: string;
  lines: JournalLine[];
  services: JournalService[];
  locked: boolean;
  vatRate: number;
  onSaved: () => void;
}) {
  const [form, setForm] = useState<LineForm>(EMPTY_LINE);
  const [editing, setEditing] = useState<string | null>(null);
  const set = (k: keyof LineForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const suggestions = SUPPORT_SUGGESTIONS[form.line_type] ?? [];
  const supports = [...suggestions, ...ALL_SUPPORTS.filter((s) => !suggestions.includes(s))];

  const ttc = num(form.amount_ttc);
  const vat = form.line_type === "stock_supplier" ? Math.round((ttc * vatRate) / (100 + vatRate)) : 0;
  const ht = ttc - vat;

  const save = useMutation({
    mutationFn: async () => {
      if (!form.support) throw new Error("Le support de règlement est obligatoire pour chaque ligne");
      const { error } = await supabase.rpc("save_journal_line", {
        p_journal: journalId,
        p_line: editing!,
        p_service: (form.service_id || null)!,
        p_type: form.line_type,
        p_beneficiary: form.beneficiary,
        p_piece: form.piece_ref,
        p_support: form.support,
        p_designation: form.designation,
        p_amount_ttc: ttc,
        p_order_ref: form.order_ref,
        p_due_date: (form.due_date || null)!,
        p_pay_status: form.pay_status,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Ligne enregistrée");
      setForm(EMPTY_LINE);
      setEditing(null);
      onSaved();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc("delete_journal_line", { p_line: id });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Ligne supprimée");
      onSaved();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <section className="rounded-lg border border-border bg-card p-4">
      <h2 className="mb-3 text-base font-bold">Achats, charges, salaires et fournisseurs de stock</h2>

      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="Type de ligne">
          <NativeSelect value={form.line_type} onChange={set("line_type")} disabled={locked}>
            {Object.entries(LINE_TYPE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Fournisseur ou bénéficiaire">
          <Input value={form.beneficiary} onChange={set("beneficiary")} disabled={locked} />
        </Field>
        <Field label="Référence de la pièce">
          <Input value={form.piece_ref} onChange={set("piece_ref")} disabled={locked} placeholder="Ticket N°, facture…" />
        </Field>
        <Field label="Support de règlement (obligatoire)">
          <NativeSelect value={form.support} onChange={set("support")} disabled={locked}>
            <option value="">Choisir…</option>
            {supports.map((s) => (
              <option key={s} value={s}>
                {SUPPORT_LABELS[s]}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Désignation et détail">
          <Input value={form.designation} onChange={set("designation")} disabled={locked} />
        </Field>
        <Field label="Montant TTC (FCFA)">
          <Input type="number" min="1" step="1" value={form.amount_ttc} onChange={set("amount_ttc")} disabled={locked} />
        </Field>
        {form.line_type === "stock_supplier" && (
          <>
            <Field label="Numéro de commande">
              <Input value={form.order_ref} onChange={set("order_ref")} disabled={locked} />
            </Field>
            <Field label="Échéance">
              <Input type="date" value={form.due_date} onChange={set("due_date")} disabled={locked} />
            </Field>
            <Field label="État">
              <NativeSelect value={form.pay_status} onChange={set("pay_status")} disabled={locked}>
                {Object.entries(PAY_STATUS_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <div className="text-sm text-muted-foreground">
              TTC {formatFCFA(ttc)} · TVA {formatFCFA(vat)} · HT retenu {formatFCFA(ht)}
            </div>
          </>
        )}
        <Field label="Rattaché au service">
          <NativeSelect value={form.service_id} onChange={set("service_id")} disabled={locked}>
            <option value="">Journée entière</option>
            {services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.service_position}. {s.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </div>

      {!locked && (
        <div className="mb-4 flex flex-wrap gap-2">
          <Button onClick={() => save.mutate()} disabled={save.isPending}>
            <Plus />
            {editing ? "Modifier la ligne" : "Ajouter la ligne"}
          </Button>
          {editing && (
            <Button
              variant="outline"
              onClick={() => {
                setEditing(null);
                setForm(EMPTY_LINE);
              }}
            >
              Annuler
            </Button>
          )}
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
              <th className="py-2 pr-3">Type</th>
              <th className="py-2 pr-3">Fournisseur</th>
              <th className="py-2 pr-3">Pièce</th>
              <th className="py-2 pr-3">Support</th>
              <th className="py-2 pr-3">Désignation</th>
              <th className="py-2 pr-3 text-right">TTC</th>
              <th className="py-2 pr-3 text-right">HT retenu</th>
              <th className="py-2" />
            </tr>
          </thead>
          <tbody>
            {lines.map((l) => (
              <tr key={l.id} className="border-b border-border/60">
                <td className="py-2 pr-3">{LINE_TYPE_LABELS[l.line_type]}</td>
                <td className="py-2 pr-3">{l.beneficiary}</td>
                <td className="py-2 pr-3 text-muted-foreground">{l.piece_ref ?? "—"}</td>
                <td className="py-2 pr-3">{SUPPORT_LABELS[l.support]}</td>
                <td className="py-2 pr-3">{l.designation}</td>
                <td className="py-2 pr-3 text-right">{formatFCFA(l.amount_ttc)}</td>
                <td className="py-2 pr-3 text-right">{formatFCFA(l.amount_ht)}</td>
                <td className="py-2 text-right">
                  {!locked && (
                    <div className="flex justify-end gap-1">
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label="Modifier"
                        onClick={() => {
                          setEditing(l.id);
                          setForm({
                            line_type: l.line_type,
                            beneficiary: l.beneficiary,
                            piece_ref: l.piece_ref ?? "",
                            support: l.support,
                            designation: l.designation,
                            amount_ttc: String(l.amount_ttc),
                            order_ref: l.order_ref ?? "",
                            due_date: l.due_date ?? "",
                            pay_status: l.pay_status,
                            service_id: l.service_id ?? "",
                          });
                        }}
                      >
                        <Check />
                      </Button>
                      <Button size="icon" variant="ghost" aria-label="Supprimer" onClick={() => remove.mutate(l.id)}>
                        <Trash2 />
                      </Button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
            {!lines.length && (
              <tr>
                <td colSpan={8} className="py-6 text-center text-muted-foreground">
                  Aucune ligne saisie.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function SignaturePad({ value, onChange, disabled }: { value: string; onChange: (v: string) => void; disabled: boolean }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const drawing = useRef(false);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    if (value.startsWith("data:image")) {
      const img = new Image();
      img.onload = () => ctx.drawImage(img, 0, 0, c.width, c.height);
      img.src = value;
    }
  }, [value]);

  function point(e: React.PointerEvent<HTMLCanvasElement>) {
    const c = ref.current;
    if (!c) return null;
    const r = c.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * c.width, y: ((e.clientY - r.top) / r.height) * c.height };
  }

  return (
    <div className="flex flex-col gap-2">
      <canvas
        ref={ref}
        width={420}
        height={120}
        className="w-full touch-none rounded-md border border-input bg-background"
        onPointerDown={(e) => {
          if (disabled) return;
          drawing.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          const ctx = ref.current?.getContext("2d");
          const p = point(e);
          if (ctx && p) {
            ctx.strokeStyle = "currentColor";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
          }
        }}
        onPointerMove={(e) => {
          if (!drawing.current || disabled) return;
          const ctx = ref.current?.getContext("2d");
          const p = point(e);
          if (ctx && p) {
            ctx.lineTo(p.x, p.y);
            ctx.stroke();
          }
        }}
        onPointerUp={() => {
          if (!drawing.current) return;
          drawing.current = false;
          const c = ref.current;
          if (c) onChange(c.toDataURL("image/png"));
        }}
      />
      <div className="flex gap-2">
        <Input
          placeholder="ou tapez votre nom"
          value={value.startsWith("data:image") ? "" : value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
        />
        <Button type="button" variant="outline" disabled={disabled} onClick={() => onChange("")}>
          Effacer
        </Button>
      </div>
    </div>
  );
}

export function JournalFiche({ bundle, establishment }: { bundle: JournalBundle; establishment: Establishment | undefined }) {
  const { data: me } = useMe();
  const { data: settings } = useSettings();
  const refresh = invalidateJournal(bundle.journal.id);
  const [managerSig, setManagerSig] = useState("");
  const [managerComment, setManagerComment] = useState("");
  const [directorSig, setDirectorSig] = useState("");
  const [directorComment, setDirectorComment] = useState("");

  const locked = bundle.journal.status === "visa_director";
  const canManage = !!me?.canManage;
  const vatRate = settings?.vat_enabled ? Number(settings.vat_rate) : 0;
  const a = bundle.analysis;

  const action = useMutation({
    mutationFn: async (call: { fn: string; args: Record<string, unknown>; ok: string }) => {
      const { error } = await supabase.rpc(call.fn as never, call.args as never);
      if (error) throw error;
      return call.ok;
    },
    onSuccess: (ok) => {
      toast.success(ok);
      refresh();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  // Existing services, plus one empty card to add the next one. A brand-new
  // journal starts with the two default services.
  const positions = useMemo(() => {
    const used = bundle.services.map((s) => s.service_position).sort((x, y) => x - y);
    if (!used.length) return [1, 2];
    const next = Math.max(...used) + 1;
    return locked ? used : [...used, next];
  }, [bundle.services, locked]);

  function exportCSV() {
    const rows = bundle.services.map((s) => ({
      Etablissement: establishment?.name ?? "",
      Date: bundle.journal.journal_date,
      Service: s.name,
      "Ventes brutes": s.gross_sales,
      Réductions: s.discounts,
      "Ventes nettes": s.gross_sales - s.discounts,
      Espèces: s.ch_cash,
      Wave: s.ch_wave,
      "Orange Money": s.ch_om,
      Carte: s.ch_card,
      "Caisse départ": s.cash_start,
      "Caisse réelle": s.cash_counted ?? "",
      "Sorties POS": s.pos_out_total,
    }));
    downloadFile(
      `journal-${establishment?.name ?? "etablissement"}-${bundle.journal.journal_date}.csv`,
      toCSV(rows, [
        "Etablissement",
        "Date",
        "Service",
        "Ventes brutes",
        "Réductions",
        "Ventes nettes",
        "Espèces",
        "Wave",
        "Orange Money",
        "Carte",
        "Caisse départ",
        "Caisse réelle",
        "Sorties POS",
      ]),
    );
  }

  return (
    <>
    <div className="space-y-6 print:hidden">
      <div className="print:hidden">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-bold sm:text-2xl">
              Journal quotidien · {establishment?.name ?? "Établissement"}
            </h1>
            <p className="text-sm text-muted-foreground">
              {bundle.journal.journal_date} · Gérante {establishment?.manager_name ?? "—"} · Direction{" "}
              {establishment?.director_name ?? "—"} · Devise FCFA
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => window.print()}>
              <Printer /> Imprimer / PDF
            </Button>
            <Button variant="outline" onClick={exportCSV}>
              Export Excel / CSV
            </Button>
          </div>
        </div>

        <div className="mb-4 flex flex-wrap items-center gap-2">
          <span className="rounded-full border border-border bg-card px-3 py-1 text-xs font-semibold">
            {JOURNAL_STATUS_LABELS[bundle.journal.status]}
          </span>
          {locked && canManage && me?.isOwner && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                const reason = window.prompt("Motif de la réouverture du journal verrouillé");
                if (reason) action.mutate({ fn: "reopen_journal", args: { p_journal: bundle.journal.id, p_reason: reason }, ok: "Journal rouvert" });
              }}
            >
              <Unlock /> Rouvrir
            </Button>
          )}
          {!locked && (
            <Button
              size="sm"
              onClick={() =>
                action.mutate({ fn: "submit_journal", args: { p_journal: bundle.journal.id }, ok: "Journal soumis" })
              }
              disabled={action.isPending}
            >
              Soumettre
            </Button>
          )}
        </div>
      </div>

      <div className="space-y-4">
        {positions.map((p) => (
          <ServiceCard
            key={p}
            journalId={bundle.journal.id}
            position={p}
            service={bundle.services.find((s) => s.service_position === p)}
            analysis={bundle.serviceAnalysis.find((s) => s.service_position === p)}
            locked={locked}
            onSaved={refresh}
          />
        ))}
      </div>

      {canManage && (
        <LinesSection
          journalId={bundle.journal.id}
          lines={bundle.lines}
          services={bundle.services}
          locked={locked}
          vatRate={vatRate}
          onSaved={refresh}
        />
      )}

      {canManage && (
        <section className="rounded-lg border border-border bg-card p-4">
          <h2 className="mb-3 text-base font-bold">Analyse financière du jour</h2>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Ventes nettes" value={formatFCFA(a.net_sales)} tone="accent" />
            <Stat
              label="Seuil de rentabilité"
              value={formatFCFA(a.break_even)}
              sub={a.break_even_reached ? "Atteint" : "Non atteint"}
              tone={a.break_even_reached ? "good" : "bad"}
            />
            <Stat label="Écart vs seuil" value={formatPct(a.break_even_gap_pct)} />
            <Stat label="Taux de remises" value={formatPct(a.discount_rate)} />
            <Stat label="Achats courants et charges" value={formatFCFA(a.purchases_charges)} sub={formatPct(a.purchases_charges_pct)} />
            <Stat label="Salaires / arriérés" value={formatFCFA(a.salaries)} />
            <Stat label="Sous-total du jour" value={formatFCFA(a.day_subtotal)} />
            <Stat label="Apurement stock (HT)" value={formatFCFA(a.stock_ht)} />
            <Stat label="Solde net propre au jour" value={formatFCFA(a.net_day)} tone={a.net_day < 0 ? "bad" : "good"} />
            <Stat label="Solde net global" value={formatFCFA(a.net_global)} tone={a.net_global < 0 ? "bad" : "good"} />
            <Stat label="Solde antérieur" value={formatFCFA(a.previous_balance)} tone={a.previous_balance < 0 ? "bad" : undefined} />
            <Stat label="Cumul" value={formatFCFA(a.cumulative)} tone={a.cumulative < 0 ? "bad" : "good"} />
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-md border border-border bg-background p-3">
              <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Structure par canal
              </div>
              {(a.channels ?? []).map((c) => (
                <div key={c.channel} className="flex justify-between py-1 text-sm">
                  <span>{CHANNEL_LABELS[c.channel] ?? c.channel}</span>
                  <span>
                    {formatFCFA(c.amount)} · {formatPct(c.pct)}
                  </span>
                </div>
              ))}
            </div>
            <div className="rounded-md border border-border bg-background p-3">
              <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Caisse et sorties POS
              </div>
              <div className="flex justify-between py-1 text-sm">
                <span>Caisse prévue</span>
                <span>{formatFCFA(a.cash_expected)}</span>
              </div>
              <div className="flex justify-between py-1 text-sm">
                <span>Caisse réelle</span>
                <span>{formatFCFA(a.cash_counted)}</span>
              </div>
              <div className="flex justify-between py-1 text-sm">
                <span>Écart de caisse</span>
                <span className={a.cash_variance < 0 ? "text-destructive" : a.cash_variance > 0 ? "text-primary" : "text-success"}>
                  {formatFCFA(a.cash_variance)}
                </span>
              </div>
              <div className="flex justify-between py-1 text-sm">
                <span>Sorties POS</span>
                <span>{formatFCFA(a.pos_out)}</span>
              </div>
              <div className="flex justify-between py-1 text-sm">
                <span>Montant non justifié</span>
                <span className={a.pos_unjustified > 0 ? "font-semibold text-destructive" : "text-success"}>
                  {formatFCFA(a.pos_unjustified)}
                </span>
              </div>
              <div className="mt-2 border-t border-border pt-2 text-xs text-muted-foreground">
                Recettes déjà enregistrées dans la plateforme : {formatFCFA(a.recorded_income)} · écart{" "}
                {formatFCFA(a.income_gap)}
              </div>
            </div>
          </div>
        </section>
      )}

      <section className="rounded-lg border border-border bg-card p-4 print:break-inside-avoid">
        <h2 className="mb-3 text-base font-bold">Visas</h2>
        <div className="grid gap-4 lg:grid-cols-2">
          <div>
            <div className="mb-2 text-sm font-semibold">Visa Gérante ({establishment?.manager_name ?? "—"})</div>
            <SignaturePad value={managerSig} onChange={setManagerSig} disabled={locked || bundle.journal.status !== "submitted"} />
            <Input
              className="mt-2"
              placeholder="Commentaire (facultatif)"
              value={managerComment}
              onChange={(e) => setManagerComment(e.target.value)}
              disabled={locked || bundle.journal.status !== "submitted"}
            />
            <Button
              className="mt-2 w-full"
              disabled={locked || bundle.journal.status !== "submitted" || action.isPending}
              onClick={() =>
                action.mutate({
                  fn: "visa_journal",
                  args: { p_journal: bundle.journal.id, p_role: "manager", p_signature: managerSig, p_comment: managerComment },
                  ok: "Visa Gérante donné",
                })
              }
            >
              <Lock /> Donner le visa Gérante
            </Button>
            {bundle.journal.manager_visa_at && (
              <div className="mt-2 text-xs text-muted-foreground">
                Visé le {new Date(bundle.journal.manager_visa_at).toLocaleString("fr-FR")}
              </div>
            )}
          </div>

          <div>
            <div className="mb-2 text-sm font-semibold">Visa Direction ({establishment?.director_name ?? "—"})</div>
            <SignaturePad
              value={directorSig}
              onChange={setDirectorSig}
              disabled={locked || bundle.journal.status !== "visa_manager" || !me?.isOwner}
            />
            <Input
              className="mt-2"
              placeholder="Commentaire obligatoire si un montant reste non justifié"
              value={directorComment}
              onChange={(e) => setDirectorComment(e.target.value)}
              disabled={locked || bundle.journal.status !== "visa_manager" || !me?.isOwner}
            />
            <Button
              className="mt-2 w-full"
              disabled={locked || bundle.journal.status !== "visa_manager" || !me?.isOwner || action.isPending}
              onClick={() =>
                action.mutate({
                  fn: "visa_journal",
                  args: {
                    p_journal: bundle.journal.id,
                    p_role: "director",
                    p_signature: directorSig,
                    p_comment: directorComment,
                  },
                  ok: "Journal verrouillé",
                })
              }
            >
              <Lock /> Donner le visa Direction et verrouiller
            </Button>
            {bundle.journal.director_visa_at && (
              <div className="mt-2 text-xs text-muted-foreground">
                Verrouillé le {new Date(bundle.journal.director_visa_at).toLocaleString("fr-FR")}
              </div>
            )}
          </div>
        </div>
      </section>

    </div>
    <JournalPrintSheet bundle={bundle} establishment={establishment} />
    </>
  );
}
