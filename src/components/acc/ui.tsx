import type { ReactNode, SelectHTMLAttributes } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { dakarToday, presetRange, type Preset } from "@/lib/money";
import type { Establishment } from "@/lib/acc-data";

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 grid grid-cols-[minmax(0,1fr)] gap-3 sm:flex sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="break-words text-xl font-bold tracking-tight sm:text-2xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2 print:hidden">{actions}</div>}
    </div>
  );
}

export function NativeSelect({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...props}
      className={cn(
        "h-11 w-full rounded-xl border border-input bg-background px-3 text-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
    />
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm">
      <span className="font-medium text-foreground">{label}</span>
      {children}
      {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
    </label>
  );
}

export function Stat({ label, value, tone, sub }: { label: string; value: string; tone?: "good" | "bad" | "accent" | undefined; sub?: string }) {
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</div>
      <div
        className={cn(
          "mt-2 text-lg font-bold break-words",
          tone === "good" && "text-success",
          tone === "bad" && "text-destructive",
          tone === "accent" && "text-primary",
        )}
      >
        {value}
      </div>
      {sub && <div className="mt-1 text-xs text-muted-foreground">{sub}</div>}
    </div>
  );
}

export function EstablishmentSelect({
  establishments,
  value,
  onChange,
  allowAll,
  allowCommon,
  label = "Établissement",
}: {
  establishments: Establishment[];
  value: string;
  onChange: (v: string) => void;
  allowAll?: boolean;
  allowCommon?: boolean;
  label?: string;
}) {
  return (
    <Field label={label}>
      <NativeSelect value={value} onChange={(e) => onChange(e.target.value)}>
        {allowAll && <option value="">Tous mes établissements</option>}
        {allowCommon && <option value="common">Commun (deux villes)</option>}
        {!allowAll && !value && <option value="">Choisir…</option>}
        {establishments.map((e) => (
          <option key={e.id} value={e.id}>
            {e.name}
          </option>
        ))}
      </NativeSelect>
    </Field>
  );
}

export type Period = { preset: Preset; from: string; to: string };

export function defaultPeriod(): Period {
  return { preset: "month", ...presetRange("month") };
}

export function PeriodFilter({ value, onChange }: { value: Period; onChange: (p: Period) => void }) {
  const presets: Array<[Preset, string]> = [
    ["day", "Jour"],
    ["week", "Semaine"],
    ["month", "Mois"],
    ["year", "Année"],
    ["custom", "Période"],
  ];
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium">Période</span>
      <div className="flex flex-wrap gap-1">
        {presets.map(([p, l]) => (
          <Button
            variant={value.preset === p ? "default" : "outline"}
            key={p}
            type="button"
            onClick={() => onChange(p === "custom" ? { ...value, preset: p } : { preset: p, ...presetRange(p) })}
            className={cn(
              "h-11 min-w-0 rounded-xl border px-3 text-sm",
              value.preset === p ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:bg-accent",
            )}
          >
            {l}
          </Button>
        ))}
      </div>
      {value.preset === "custom" && (
        <div className="flex gap-2">
          <input
            type="date"
            aria-label="Du"
            value={value.from}
            max={value.to || dakarToday()}
            onChange={(e) => onChange({ ...value, from: e.target.value })}
            className="h-11 min-w-0 rounded-xl border border-input bg-background px-2 text-sm"
          />
          <input
            type="date"
            aria-label="Au"
            value={value.to}
            onChange={(e) => onChange({ ...value, to: e.target.value })}
            className="h-11 min-w-0 rounded-xl border border-input bg-background px-2 text-sm"
          />
        </div>
      )}
    </div>
  );
}

export function downloadFile(filename: string, content: string, mime = "text/csv;charset=utf-8") {
  const blob = new Blob(["\uFEFF" + content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">{children}</div>;
}

export function PrintHeader({ title, scope, period }: { title: string; scope: string; period: string }) {
  return (
    <div className="mb-4 hidden border-b border-print-ink pb-2 text-print-ink print:block">
      <div className="text-lg font-bold">{title}</div>
      <div className="text-sm">
        {scope} · {period}
      </div>
    </div>
  );
}
