import { createFileRoute } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Empty, EstablishmentSelect, Field, NativeSelect, PageHeader, Stat } from "@/components/acc/ui";
import { ReverseButton, reversedSet, useInvalidateAll } from "@/components/acc/actions";
import { errorMessage, useEntries, useEstablishments, useMe } from "@/lib/acc-data";
import { METHOD_LABELS, ROLE_LABELS, dakarToday, entryNumber, formatFCFA } from "@/lib/money";

export const Route = createFileRoute("/_authenticated/admin/encaissements")({
  component: Collections,
});

function Collections() {
  const { data: me } = useMe();
  const today = dakarToday();
  const [date, setDate] = useState(today);
  const { data: establishments = [] } = useEstablishments();
  const [est, setEst] = useState("");
  useEffect(() => {
    if (!est && establishments.length === 1 && establishments[0]) setEst(establishments[0].id);
  }, [establishments, est]);

  const viewDate = me?.canManage ? date : today;
  const { data: all = [], isLoading } = useEntries({ from: viewDate, to: viewDate, kind: "collection" });
  const rows = all.filter((e) => (!est || e.establishment_id === est) && (me?.isDriver && !me.canManage ? e.collector_id === me.userId : true));
  const reversed = reversedSet(all);
  const invalidate = useInvalidateAll();

  const [amount, setAmount] = useState("");
  const [fee, setFee] = useState("");
  const [method, setMethod] = useState("cash");
  const [ref, setRef] = useState("");
  const [orderRef, setOrderRef] = useState("");
  const [personal, setPersonal] = useState(false);

  const create = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("create_collection", {
        p_est: est,
        p_amount: Number(amount),
        p_delivery_fee: Number(fee || 0),
        p_method: method,
        p_ref: ref,
        p_order_ref: orderRef,
        p_personal: personal,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Encaissement enregistré");
      setAmount("");
      setFee("");
      setRef("");
      setOrderRef("");
      setPersonal(false);
      invalidate();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const remit = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc("remit_collection", { p_entry: id });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Reversement enregistré sur le compte de l'établissement");
      invalidate();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  function submit(e: FormEvent): void {
    e.preventDefault();
    if (!est) { toast.error("Choisissez l'établissement"); return; }
    if (!(Number(amount) > 0)) { toast.error("Saisissez un montant"); return; }
    if ((method === "wave" || method === "orange_money") && !ref.trim()) { toast.error("La référence de transaction est obligatoire"); return; }
    create.mutate();
  }

  const mobile = method === "wave" || method === "orange_money";
  const total = rows.reduce((s, e) => s + e.amount, 0);
  const pending = rows.filter((e) => e.to_remit && !e.remitted_at && !reversed.has(e.id) && e.amount > 0);
  const canRemit = me?.canManage || me?.isCashier;

  return (
    <div>
      <PageHeader
        title={me?.isDriver && !me.canManage ? "Mes encaissements" : me?.isCashier && !me.canManage ? "Ma caisse du jour" : "Encaissements"}
        subtitle="Chaque paiement reçu d'un client : qui, comment, combien."
      />
      <div className="grid gap-6 xl:grid-cols-[380px_minmax(0,1fr)]">
        <form onSubmit={submit} className="space-y-4 rounded-lg border border-border bg-card p-4">
          <h2 className="font-semibold">Nouvel encaissement</h2>
          <EstablishmentSelect establishments={establishments} value={est} onChange={setEst} />
          <Field label="Montant encaissé (TTC)">
            <Input inputMode="numeric" className="h-12 text-lg" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))} placeholder="10000" />
          </Field>
          <Field label="dont frais de livraison">
            <Input inputMode="numeric" value={fee} onChange={(e) => setFee(e.target.value.replace(/\D/g, ""))} placeholder="0" />
          </Field>
          <div className="grid grid-cols-2 gap-2">
            {(["cash", "wave", "orange_money", "card"] as const).map((m) => (
              <Button
                variant={method === m ? "default" : "outline"}
                key={m}
                type="button"
                onClick={() => setMethod(m)}
                className={`h-11 rounded-md border text-sm font-medium ${method === m ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background"}`}
              >
                {METHOD_LABELS[m]}
              </Button>
            ))}
          </div>
          {mobile && (
            <>
              <Field label="Référence de transaction" hint="Obligatoire. Une même référence ne peut être saisie qu'une fois.">
                <Input value={ref} onChange={(e) => setRef(e.target.value)} placeholder="Ex. T123ABC456" />
              </Field>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={personal} onChange={(e) => setPersonal(e.target.checked)} className="size-4 accent-primary" />
                Reçu sur mon numéro personnel (à reverser)
              </label>
            </>
          )}
          <Field label="N° de commande (facultatif)">
            <Input value={orderRef} onChange={(e) => setOrderRef(e.target.value)} />
          </Field>
          <Button type="submit" className="h-12 w-full text-base" disabled={create.isPending}>
            Enregistrer l'encaissement
          </Button>
        </form>

        <div className="min-w-0">
          <div className="mb-4 flex flex-wrap items-end gap-3">
            {me?.canManage && (
              <Field label="Jour">
                <Input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value || today)} />
              </Field>
            )}
          </div>
          <div className="mb-4 grid grid-cols-2 gap-3">
            <Stat label="Total encaissé" value={formatFCFA(total)} tone="accent" />
            <Stat label="À reverser" value={formatFCFA(pending.reduce((s, e) => s + e.amount, 0))} tone={pending.length ? "bad" : undefined} sub={`${pending.length} paiement(s)`} />
          </div>
          {isLoading ? (
            <div className="text-muted-foreground">Chargement…</div>
          ) : rows.length === 0 ? (
            <Empty>Aucun encaissement ce jour.</Empty>
          ) : (
            <ul className="divide-y divide-border rounded-lg border border-border bg-card">
              {rows.map((e) => {
                const isPending = e.to_remit && !e.remitted_at && !reversed.has(e.id) && e.amount > 0;
                return (
                  <li key={e.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 p-3">
                    <div className="min-w-0">
                      <div className="font-semibold">{formatFCFA(e.amount)}</div>
                      <div className="truncate text-xs text-muted-foreground">
                        {entryNumber(e.seq)} · {METHOD_LABELS[e.payment_method ?? ""]} · {ROLE_LABELS[e.collector_role ?? ""] ?? ""} ·{" "}
                        {new Date(e.created_at).toLocaleTimeString("fr-FR", { timeZone: "Africa/Dakar", hour: "2-digit", minute: "2-digit" })}
                        {e.transaction_ref ? ` · Réf. ${e.transaction_ref}` : ""}
                        {e.order_ref ? ` · Cmd ${e.order_ref}` : ""}
                      </div>
                      {isPending && <div className="mt-1 text-xs font-medium text-destructive">À reverser</div>}
                      {e.remitted_at && <div className="mt-1 text-xs text-success">Reversé</div>}
                    </div>
                    <div className="flex items-center gap-1">
                      {isPending && canRemit && (
                        <Button size="sm" variant="outline" disabled={remit.isPending} onClick={() => remit.mutate(e.id)}>
                          Reversé
                        </Button>
                      )}
                      {me?.canManage && <ReverseButton entry={e} reversedIds={reversed} />}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
