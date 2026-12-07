import { formatFCFA } from "@/lib/money";
import { CHANNEL_LABELS, JOURNAL_STATUS_LABELS, LINE_TYPE_LABELS, SUPPORT_LABELS, formatPct } from "@/lib/journal";
import type { Establishment } from "@/lib/acc-data";
import type { JournalBundle } from "@/lib/journal";

/** A4 sheet shown only when printing (browser "Print → Save as PDF"). */
export function JournalPrintSheet({
  bundle,
  establishment,
  blank = false,
}: {
  bundle: JournalBundle;
  establishment: Establishment | undefined;
  blank?: boolean;
}) {
  const a = bundle.analysis;
  const v = (n: number) => (blank ? 0 : n);
  const money = (n: number) => formatFCFA(blank ? 0 : n);

  return (
    <div className="journal-print hidden print:block">
      <div className="journal-print__band">
        SO MUST &amp; SO ICY — Fast-food • Glacier • Crêperie
      </div>

      <table className="journal-print__meta">
        <tbody>
          <tr>
            <td>Date</td>
            <td>{bundle.journal.journal_date}</td>
            <td>PDV</td>
            <td>{establishment?.name ?? "—"}</td>
          </tr>
          <tr>
            <td>Gérante</td>
            <td>{establishment?.manager_name ?? "—"}</td>
            <td>Direction</td>
            <td>{establishment?.director_name ?? "—"}</td>
          </tr>
          <tr>
            <td>Devise</td>
            <td>FCFA</td>
            <td>Statut</td>
            <td>{JOURNAL_STATUS_LABELS[bundle.journal.status]}</td>
          </tr>
        </tbody>
      </table>

      <h2 className="journal-print__title">Ventes et tiroir-caisse par service</h2>
      <table className="journal-print__table">
        <thead>
          <tr>
            <th>Service</th>
            <th>Période</th>
            <th>Ouvreur / Fermeur</th>
            <th className="num">Brutes</th>
            <th className="num">Réductions</th>
            <th className="num">Nettes</th>
            <th className="num">Espèces</th>
            <th className="num">Wave</th>
            <th className="num">Orange Money</th>
            <th className="num">Carte</th>
            <th className="num">Caisse départ</th>
            <th className="num">Caisse réelle</th>
            <th className="num">Écart</th>
          </tr>
        </thead>
        <tbody>
          {bundle.services.map((s) => {
            const sa = bundle.serviceAnalysis.find((x) => x.service_id === s.id);
            return (
              <tr key={s.id}>
                <td>{s.name}</td>
                <td>
                  {s.starts_at ? new Date(s.starts_at).toLocaleString("fr-FR") : "—"} →{" "}
                  {s.ends_at ? new Date(s.ends_at).toLocaleString("fr-FR") : "—"}
                </td>
                <td>
                  {s.opener_name ?? "—"} / {s.closer_name ?? "—"}
                </td>
                <td className="num">{money(s.gross_sales)}</td>
                <td className="num">{money(s.discounts)}</td>
                <td className="num">{money(s.gross_sales - s.discounts)}</td>
                <td className="num">{money(s.ch_cash)}</td>
                <td className="num">{money(s.ch_wave)}</td>
                <td className="num">{money(s.ch_om)}</td>
                <td className="num">{money(s.ch_card)}</td>
                <td className="num">{money(s.cash_start)}</td>
                <td className="num">{s.cash_counted === null ? "—" : money(s.cash_counted)}</td>
                <td className="num">{money(sa?.cash_variance ?? 0)}</td>
              </tr>
            );
          })}
          <tr className="journal-print__total">
            <td colSpan={3}>Total du jour</td>
            <td className="num">{money(a.gross_sales)}</td>
            <td className="num">
              {money(a.discounts)} ({formatPct(a.discount_rate)})
            </td>
            <td className="num">{money(a.net_sales)}</td>
            {(a.channels ?? []).map((c) => (
              <td key={c.channel} className="num">
                {money(c.amount)} ({formatPct(c.pct)})
              </td>
            ))}
            <td className="num">{money(a.cash_start)}</td>
            <td className="num">{money(a.cash_counted)}</td>
            <td className="num">{money(a.cash_variance)}</td>
          </tr>
        </tbody>
      </table>

      <h2 className="journal-print__title">Achats, charges, salaires et règlements fournisseurs</h2>
      <table className="journal-print__table">
        <thead>
          <tr>
            <th>Type</th>
            <th>Fournisseur / bénéficiaire</th>
            <th>Pièce</th>
            <th>Support</th>
            <th>Désignation</th>
            <th className="num">TTC</th>
            <th className="num">TVA</th>
            <th className="num">HT retenu</th>
          </tr>
        </thead>
        <tbody>
          {bundle.lines.map((l) => (
            <tr key={l.id}>
              <td>{LINE_TYPE_LABELS[l.line_type]}</td>
              <td>{l.beneficiary}</td>
              <td>{l.piece_ref ?? "—"}</td>
              <td>{SUPPORT_LABELS[l.support]}</td>
              <td>{l.designation}</td>
              <td className="num">{money(l.amount_ttc)}</td>
              <td className="num">{money(l.vat_amount)}</td>
              <td className="num">{money(l.amount_ht)}</td>
            </tr>
          ))}
          {!bundle.lines.length && (
            <tr>
              <td colSpan={8} className="journal-print__empty">
                Aucune ligne saisie.
              </td>
            </tr>
          )}
          <tr className="journal-print__total">
            <td colSpan={5}>Total général des décaissements documentés</td>
            <td className="num">{money(a.total_disbursements)}</td>
            <td className="num" />
            <td className="num">{money(a.stock_ht)}</td>
          </tr>
        </tbody>
      </table>

      <h2 className="journal-print__title">Analyse financière</h2>
      <table className="journal-print__table">
        <tbody>
          <tr>
            <td>Ventes nettes encaissées</td>
            <td className="num">{money(v(a.net_sales))}</td>
            <td>Seuil de rentabilité</td>
            <td className="num">
              {money(v(a.break_even))} — {a.break_even_reached ? "Atteint" : "Non atteint"}
            </td>
          </tr>
          <tr>
            <td>Taux de remises</td>
            <td className="num">{formatPct(a.discount_rate)}</td>
            <td>Écart vs seuil</td>
            <td className="num">{formatPct(a.break_even_gap_pct)}</td>
          </tr>
          <tr>
            <td>Achats courants et charges</td>
            <td className="num">
              {money(v(a.purchases_charges))} ({formatPct(a.purchases_charges_pct)})
            </td>
            <td>Salaires / arriérés</td>
            <td className="num">{money(v(a.salaries))}</td>
          </tr>
          <tr>
            <td>Solde net propre au jour</td>
            <td className="num">{money(v(a.net_day))}</td>
            <td>Apurement commandes stock (HT)</td>
            <td className="num">{money(v(a.stock_ht))}</td>
          </tr>
          <tr>
            <td>Solde net global de trésorerie</td>
            <td className="num">{money(v(a.net_global))}</td>
            <td>Solde antérieur</td>
            <td className="num">{money(v(a.previous_balance))}</td>
          </tr>
          <tr className="journal-print__total">
            <td>Cumul</td>
            <td className="num">{money(v(a.cumulative))}</td>
            <td>Montant non justifié (POS)</td>
            <td className="num">{money(v(a.pos_unjustified))}</td>
          </tr>
        </tbody>
      </table>

      <div className="journal-print__visas">
        <div>
          <div className="journal-print__visa-title">Visa Gérante — {establishment?.manager_name ?? "—"}</div>
          {bundle.journal.manager_signature?.startsWith("data:image") ? (
            <img className="journal-print__sig" src={bundle.journal.manager_signature} alt="Signature Gérante" />
          ) : (
            <div className="journal-print__sig-line">{bundle.journal.manager_signature || " "}</div>
          )}
          <div className="journal-print__sig-date">
            {bundle.journal.manager_visa_at ? new Date(bundle.journal.manager_visa_at).toLocaleString("fr-FR") : "—"}
          </div>
        </div>
        <div>
          <div className="journal-print__visa-title">Visa Direction — {establishment?.director_name ?? "—"}</div>
          {bundle.journal.director_signature?.startsWith("data:image") ? (
            <img className="journal-print__sig" src={bundle.journal.director_signature} alt="Signature Direction" />
          ) : (
            <div className="journal-print__sig-line">{bundle.journal.director_signature || " "}</div>
          )}
          <div className="journal-print__sig-date">
            {bundle.journal.director_visa_at ? new Date(bundle.journal.director_visa_at).toLocaleString("fr-FR") : "—"}
          </div>
        </div>
      </div>

      {blank && <div className="journal-print__blank">Modèle vierge — remis à zéro</div>}

      <footer className="journal-print__foot">
        {establishment?.name ?? "SOMUST"} · {bundle.journal.journal_date} · Devise FCFA
      </footer>
    </div>
  );
}

/** Printable blank template: same layout, every value at 0. */
export function BlankJournalSheet({ establishment }: { establishment: Establishment | undefined }) {
  const empty = {
    journal: {
      id: "blank",
      establishment_id: establishment?.id ?? "",
      journal_date: new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Dakar" }).format(new Date()),
      status: "draft",
      previous_balance: 0,
      manager_visa_at: null,
      manager_visa_by: null,
      manager_signature: null,
      director_visa_at: null,
      director_visa_by: null,
      director_signature: null,
      reopen_reason: null,
      created_by: "",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    services: [],
    lines: [],
    analysis: {
      gross_sales: 0,
      discounts: 0,
      discount_rate: 0,
      net_sales: 0,
      channels: [
        { channel: "cash", amount: 0, pct: 0 },
        { channel: "wave", amount: 0, pct: 0 },
        { channel: "orange_money", amount: 0, pct: 0 },
        { channel: "card", amount: 0, pct: 0 },
      ],
      channel_total: 0,
      channel_gap: 0,
      break_even: establishment?.break_even_threshold ?? 170000,
      break_even_reached: false,
      break_even_gap_pct: 0,
      purchases_charges: 0,
      purchases_charges_pct: 0,
      salaries: 0,
      day_subtotal: 0,
      stock_ht: 0,
      total_disbursements: 0,
      net_day: 0,
      net_global: 0,
      previous_balance: 0,
      cumulative: 0,
      cash_start: 0,
      cash_out: 0,
      cash_expected: 0,
      cash_counted: 0,
      cash_variance: 0,
      pos_out: 0,
      pos_unjustified: 0,
      recorded_income: 0,
      income_gap: 0,
    },
    serviceAnalysis: [],
  };
  return <JournalPrintSheet bundle={empty} establishment={establishment} blank />;
}
