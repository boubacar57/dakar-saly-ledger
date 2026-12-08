import { createFileRoute, Link, Outlet, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  ArrowLeftRight,
  BarChart3,
  BookOpen,
  FileText,
  HandCoins,
  LayoutDashboard,
  LogOut,
  Menu,
  Percent,
  ReceiptText,
  ScrollText,
  Settings,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useMe, type Me } from "@/lib/acc-data";
import { ROLE_LABELS } from "@/lib/money";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "Comptabilité · SOMUST Admin" },
      { name: "description", content: "Module comptable SOMUST et SO ICY." },
      { property: "og:title", content: "Comptabilité · SOMUST Admin" },
      { property: "og:description", content: "Module comptable SOMUST et SO ICY." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminLayout,
});

type Item = { to: string; label: string; icon: typeof LayoutDashboard; show: (m: Me) => boolean };
const manage = (m: Me) => m.canManage;
const groups: Array<{ title: string; items: Item[] }> = [
  {
    title: "Comptabilité",
    items: [
      { to: "/admin", label: "Tableau de bord", icon: LayoutDashboard, show: manage },
      { to: "/admin/encaissements", label: "Encaissements", icon: HandCoins, show: (m) => m.canManage || m.isCashier || m.isDriver },
      { to: "/admin/entrees", label: "Entrées", icon: TrendingUp, show: manage },
      { to: "/admin/depenses", label: "Dépenses", icon: ReceiptText, show: manage },
      { to: "/admin/comptes", label: "Caisses et comptes", icon: ArrowLeftRight, show: manage },
      { to: "/admin/tva", label: "TVA", icon: Percent, show: manage },
      { to: "/admin/journal-quotidien", label: "Journal quotidien", icon: FileText, show: (m) => m.canManage || m.isCashier },
      { to: "/admin/journal", label: "Journal comptable", icon: BookOpen, show: manage },
      { to: "/admin/rapports", label: "Rapports et exports", icon: BarChart3, show: manage },
      { to: "/admin/parametres", label: "Paramètres comptables", icon: Settings, show: (m) => m.isOwner },
    ],
  },
  {
    title: "Administration",
    items: [
      { to: "/admin/personnel", label: "Personnel et accès", icon: Users, show: (m) => m.isOwner },
      { to: "/admin/activite", label: "Journal d'activité", icon: ScrollText, show: (m) => m.isOwner },
    ],
  },
];

function AdminLayout() {
  const { data: me, isLoading } = useMe();
  const [open, setOpen] = useState(false);
  const qc = useQueryClient();
  const navigate = useNavigate();

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  if (isLoading || !me) {
    return <div className="flex min-h-screen items-center justify-center text-muted-foreground">Chargement…</div>;
  }

  const nav = (
    <nav aria-label="Navigation principale" className="flex flex-col gap-6">
      {groups.map((g) => {
        const items = g.items.filter((i) => i.show(me));
        if (!items.length) return null;
        return (
          <div key={g.title}>
            <div className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">{g.title}</div>
            <ul className="flex flex-col gap-0.5">
              {items.map((i) => (
                <li key={i.to}>
                  <Link
                    to={i.to}
                    activeOptions={{ exact: i.to === "/admin" }}
                    onClick={() => setOpen(false)}
                    className="flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 text-sm text-sidebar-foreground transition-colors hover:bg-sidebar-accent"
                    activeProps={{ className: "bg-primary text-primary-foreground font-semibold shadow-sm hover:bg-primary/90" }}
                  >
                    <i.icon className="size-4 shrink-0" />
                    {i.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </nav>
  );

  const footer = (
    <div className="border-t border-sidebar-border pt-4">
      <div className="truncate px-3 text-sm font-medium">{me.email}</div>
      <div className="px-3 text-xs text-muted-foreground">
        {me.roles.length ? me.roles.map((r) => ROLE_LABELS[r]).join(", ") : "Aucun rôle"}
      </div>
      <button
        type="button"
        onClick={signOut}
        className="mt-3 flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-sidebar-accent hover:text-foreground"
      >
        <LogOut className="size-4" /> Se déconnecter
      </button>
    </div>
  );

  const brand = (
    <div className="flex items-center gap-2 px-3">
      <div className="flex size-8 items-center justify-center rounded-md bg-primary font-black text-primary-foreground">S</div>
      <div>
        <div className="text-sm font-bold leading-tight">SOMUST Admin</div>
        <div className="text-[11px] text-muted-foreground">Dakar · Saly</div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background lg:grid lg:grid-cols-[250px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-screen flex-col justify-between gap-6 overflow-y-auto border-r border-sidebar-border bg-sidebar p-4 lg:flex print:hidden">
        <div className="flex flex-col gap-8">
          {brand}
          {nav}
        </div>
        {footer}
      </aside>
      <header className="sticky top-0 z-30 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border bg-sidebar px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))] lg:hidden print:hidden">
        {brand}
        <button type="button" aria-label="Menu" onClick={() => setOpen(true)} className="rounded-md p-2 hover:bg-sidebar-accent">
          <Menu className="size-5" />
        </button>
      </header>
      {open && (
        <div className="fixed inset-0 z-40 bg-black/60 lg:hidden" onClick={() => setOpen(false)}>
          <aside
            className="flex h-full w-72 flex-col justify-between gap-6 overflow-y-auto bg-sidebar p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-col gap-8">
              <div className="flex items-center justify-between">
                {brand}
                <button type="button" aria-label="Fermer" onClick={() => setOpen(false)} className="p-2">
                  <X className="size-5" />
                </button>
              </div>
              {nav}
            </div>
            {footer}
          </aside>
        </div>
      )}
      <main className={cn("min-w-0 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:p-6 lg:p-8")}>
        <div className="mx-auto w-full max-w-[1600px]">
          {me.roles.length === 0 ? <NoAccess /> : <Outlet />}
        </div>
      </main>
    </div>
  );
}

function NoAccess() {
  return (
    <div className="mx-auto mt-16 max-w-md rounded-lg border border-border bg-card p-8 text-center">
      <FileText className="mx-auto size-10 text-primary" />
      <h1 className="mt-4 text-xl font-bold">Accès en attente</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Votre compte est créé. Le propriétaire doit vous attribuer un rôle et une ville dans « Personnel et accès ».
      </p>
    </div>
  );
}
