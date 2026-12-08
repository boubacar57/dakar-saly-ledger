import { createFileRoute, Link, Outlet, useNavigate, useLocation } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useState, useEffect } from "react";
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
  Moon,
  Sun,
  Search,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { TooltipProvider, Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { AddMenu } from "@/components/acc/add-menu";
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
  const [theme, setTheme] = useState("light");
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState("");
  const location = useLocation();
  useEffect(() => { setTheme(localStorage.getItem("somust-compta-theme") === "dark" ? "dark" : "light"); }, []);
  function toggleTheme() { const next = theme === "dark" ? "light" : "dark"; setTheme(next); localStorage.setItem("somust-compta-theme", next); }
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
            <div className="mb-3 hidden px-3 text-xs font-semibold uppercase text-inverse-muted xl:block">{g.title}</div>
            <ul className="flex flex-col gap-0.5">
              {items.map((i) => (
                <li key={i.to}>
                  <Tooltip><TooltipTrigger asChild><Link
                    to={i.to}
                    aria-label={i.label}
                    activeOptions={{ exact: i.to === "/admin" }}
                    onClick={() => setOpen(false)}
                    className="nav-item flex h-11 items-center gap-3 rounded-xl px-3 text-sm text-sidebar-foreground transition-colors hover:bg-sidebar-accent"
                  >
                    <i.icon className="size-5 shrink-0" />
                    <span className={open ? "inline" : "hidden xl:inline"}>{i.label}</span>
                  </Link></TooltipTrigger><TooltipContent side="right" className="border-inverse bg-inverse text-inverse-foreground xl:hidden">{i.label}</TooltipContent></Tooltip>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </nav>
  );

  const visibleItems = groups.flatMap(g => g.items).filter(i => i.show(me));
  const current = visibleItems.find(i => i.to === location.pathname.replace(/\/$/, ""));
  const name = me.email.split("@")[0] ?? "SOMUST";
  const initials = name.slice(0, 2).toUpperCase();
  const footer = <div className="border-t border-sidebar-border pt-4"><div className="flex min-w-0 items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary font-bold text-primary-foreground">{initials}</span><div className={cn("min-w-0", !open && "hidden xl:block")}><p className="truncate text-sm font-semibold text-sidebar-foreground" title={me.email}>{name}</p><p className="truncate text-xs text-inverse-muted">{me.roles.map(r => ROLE_LABELS[r]).join(", ") || "Aucun rôle"}</p></div></div><Button variant="ghost" onClick={signOut} aria-label="Se déconnecter" title="Se déconnecter" className="mt-3 w-full justify-start px-2 text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground"><LogOut /><span className={open ? "inline" : "hidden xl:inline"}>Se déconnecter</span></Button></div>;
  const brand = <div className="flex min-w-0 items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary text-xl font-extrabold text-primary-foreground">S<span className="sr-only">SOMUST</span></span><div className={open ? "block" : "hidden xl:block"}><p className="text-base font-extrabold text-sidebar-foreground">SOMUST<span className="text-primary">.</span></p><p className="text-xs text-inverse-muted">Compta · SO ICY</p></div></div>;
  const home = me.canManage ? "/admin" : "/admin/encaissements";
  return <TooltipProvider delayDuration={150}><div className="compta-theme min-h-screen bg-background text-foreground" data-theme={theme}>
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-[72px] flex-col justify-between overflow-y-auto border-r border-sidebar-border bg-sidebar px-3 py-6 md:flex xl:w-64 xl:px-4 print:hidden"><div className="flex flex-col gap-8">{brand}{nav}</div>{footer}</aside>
    <div className="min-w-0 md:ml-[72px] xl:ml-64">
      <header className="sticky top-0 z-30 grid h-[72px] grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b border-border bg-card px-4 sm:px-6 print:hidden"><div className="min-w-0"><p className="truncate text-base font-bold sm:text-lg">{me.isCashier && !me.canManage ? "Ma caisse" : current?.label ?? "SOMUST Compta"}</p><p className="text-xs text-muted-foreground">SOMUST / SO ICY <span className="hidden sm:inline">· Dakar & Saly / Mbour</span></p></div><div className="flex shrink-0 items-center gap-1 sm:gap-2"><Button variant="ghost" size="icon" aria-label="Rechercher une page" onClick={() => setSearchOpen(true)}><Search /></Button><Button variant="ghost" size="icon" aria-label={theme === "dark" ? "Activer le mode clair" : "Activer le mode sombre"} title={theme === "dark" ? "Mode clair" : "Mode sombre"} onClick={toggleTheme}>{theme === "dark" ? <Sun /> : <Moon />}</Button><span className="hidden md:block"><AddMenu me={me} /></span></div></header>
      <main className="min-w-0 px-4 py-6 pb-28 sm:px-6 md:pb-6"><div className="mx-auto w-full max-w-[1440px]">{me.roles.length === 0 ? <NoAccess /> : <Outlet />}</div></main>
    </div>
    <nav aria-label="Navigation mobile" className="mobile-nav fixed inset-x-0 bottom-0 z-40 grid h-[calc(64px+env(safe-area-inset-bottom))] grid-cols-5 items-start bg-sidebar px-2 pb-[env(safe-area-inset-bottom)] text-sidebar-foreground md:hidden print:hidden">
      <Link to={home} activeOptions={{ exact: true }} className="flex h-16 flex-col items-center justify-center gap-1 text-[10px]"><LayoutDashboard className="size-5" />Accueil</Link>
      {(me.canManage || me.isCashier) ? <Link to="/admin/journal-quotidien" className="flex h-16 flex-col items-center justify-center gap-1 text-[10px]"><BookOpen className="size-5" />Journal</Link> : <Link to="/admin/encaissements" className="flex h-16 flex-col items-center justify-center gap-1 text-[10px]"><HandCoins className="size-5" />Saisies</Link>}
      <div className="flex h-16 flex-col items-center gap-1"><AddMenu me={me} mobile /><span className="text-[10px]">Ajouter</span></div>
      <Link to={me.canManage ? "/admin/comptes" : "/admin/encaissements"} className="flex h-16 flex-col items-center justify-center gap-1 text-[10px]"><ArrowLeftRight className="size-5" />Caisse</Link>
      <Button variant="ghost" aria-label="Plus de pages" onClick={() => setOpen(true)} className="h-16 flex-col gap-1 rounded-none px-1 text-[10px] hover:bg-sidebar-accent hover:text-sidebar-foreground"><Menu />Plus</Button>
    </nav>
    <Sheet open={open} onOpenChange={setOpen}><SheetContent side="left" className="max-w-xs overflow-auto bg-sidebar text-sidebar-foreground"><SheetTitle className="sr-only">Menu SOMUST Compta</SheetTitle><SheetDescription className="sr-only">Toutes vos pages autorisées</SheetDescription><div className="mb-8">{brand}</div>{nav}<div className="mt-8">{footer}</div></SheetContent></Sheet>
    <Sheet open={searchOpen} onOpenChange={setSearchOpen}><SheetContent className="overflow-auto"><SheetTitle>Rechercher une page</SheetTitle><SheetDescription>Pages disponibles dans votre espace</SheetDescription><Input aria-label="Nom de la page" placeholder="Journal, dépenses, comptes…" value={search} onChange={e => setSearch(e.target.value)} className="my-6" /><nav aria-label="Résultats de recherche">{visibleItems.filter(i => i.label.toLocaleLowerCase("fr").includes(search.toLocaleLowerCase("fr"))).map(i => <Link key={i.to} to={i.to} onClick={() => setSearchOpen(false)} className="flex min-h-11 items-center gap-3 rounded-xl px-3 hover:bg-accent"><i.icon className="size-5" />{i.label}</Link>)}</nav></SheetContent></Sheet>
  </div></TooltipProvider>;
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
