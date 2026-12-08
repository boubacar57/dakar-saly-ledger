import { useState, type ReactNode } from "react";
import { AlertCircle, CheckCircle2, Clock3, Info, LockKeyhole, Table2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export function Carte({ children, className }: { children: ReactNode; className?: string }) {
  return <Card className={cn("min-w-0 p-5", className)}>{children}</Card>;
}
export function Aide({ text }: { text: string }) {
  return <Tooltip><TooltipTrigger asChild><Button variant="ghost" size="icon" className="h-11 w-11 shrink-0" aria-label={text}><Info className="size-4" /></Button></TooltipTrigger><TooltipContent className="max-w-64 border-inverse bg-inverse text-inverse-foreground">{text}</TooltipContent></Tooltip>;
}
export function Etat({ label, tone = "neutral" }: { label: string; tone?: "neutral" | "pending" | "valid" | "error" | "locked" }) {
  const Icon = tone === "locked" ? LockKeyhole : tone === "valid" ? CheckCircle2 : tone === "error" ? AlertCircle : Clock3;
  return <span className={cn("inline-flex min-h-6 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold", tone === "neutral" && "bg-muted text-foreground", tone === "pending" && "bg-brand-soft text-primary-foreground", tone === "valid" && "bg-success-soft text-success", tone === "error" && "bg-danger-soft text-destructive", tone === "locked" && "bg-inverse text-inverse-foreground")}><Icon className="size-3.5 shrink-0" />{label}</span>;
}
export function CarteGraphique({ title, subtitle, children, table }: { title: string; subtitle: string; children: ReactNode; table: ReactNode }) {
  const [tabular, setTabular] = useState(false);
  return <Carte><div className="mb-5 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2"><div className="min-w-0"><h2>{title}</h2><p className="mt-1 text-xs text-muted-foreground">{subtitle}</p></div><Button variant="ghost" size="icon" aria-label={tabular ? `Voir le graphique : ${title}` : `Voir en tableau : ${title}`} title={tabular ? "Voir le graphique" : "Voir en tableau"} onClick={() => setTabular(!tabular)}><Table2 /></Button></div>{tabular ? <div className="max-h-72 overflow-auto">{table}</div> : children}</Carte>;
}
export function TableauGraphique({ data, columns }: { data: Array<Record<string, string | number>>; columns: string[] }) {
  return <table aria-label="Données du graphique" className="text-xs"><thead><tr>{columns.map(c => <th key={c} className="px-2 py-3 text-left">{c}</th>)}</tr></thead><tbody>{data.map((row,i) => <tr key={i} className="border-b border-border">{columns.map(c => <td key={c} className="px-2 py-2">{row[c]}</td>)}</tr>)}</tbody></table>;
}
export function EtatVide({ children }: { children: ReactNode }) {
  return <div className="grid min-h-40 place-content-center gap-3 text-center"><span className="mx-auto grid size-11 place-items-center rounded-full bg-brand-soft text-primary-foreground"><Table2 className="size-5" /></span><p className="text-sm text-muted-foreground">{children}</p></div>;
}
