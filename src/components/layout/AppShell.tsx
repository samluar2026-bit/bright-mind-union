import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { APP_NAV, ADMIN_NAV } from "./nav";
import { useIsAdmin } from "@/lib/queries";
import { AdSlot } from "@/components/common/AdSlot";
import { cn } from "@/lib/utils";

export function AppShell({ children, admin = false, wide = false }: { children: ReactNode; admin?: boolean; wide?: boolean }) {
  const { data: isAdmin } = useIsAdmin();
  const items = admin ? ADMIN_NAV : APP_NAV;
  return (
    <div className="mx-auto flex w-full max-w-[1400px] gap-6 px-3 py-5 sm:px-5 lg:py-8">
      <aside className="sticky top-20 hidden h-[calc(100dvh-6rem)] w-56 shrink-0 flex-col gap-1 overflow-y-auto lg:flex">
        {admin && <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-widest text-neon">Administración</p>}
        {items.map((n) => (
          <Link key={n.to} to={n.to} activeOptions={{ exact: n.to === "/admin" }} className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground" activeProps={{ className: "!bg-accent !text-foreground font-semibold" }}>
            <n.icon className="h-4 w-4" /> {n.label}
          </Link>
        ))}
        {!admin && isAdmin && (
          <Link to="/admin" className="mt-2 flex items-center gap-3 rounded-xl border border-glass-border px-3 py-2 text-sm text-neon hover:bg-accent">Panel administrador</Link>
        )}
        {admin && <Link to="/dashboard" className="mt-2 rounded-xl px-3 py-2 text-sm text-muted-foreground hover:bg-accent">← Volver a mi cuenta</Link>}
        {!admin && <AdSlot placement="sidebar" className="mt-auto" />}
      </aside>
      <div className="min-w-0 flex-1">
        <div className="-mx-3 mb-4 flex gap-1 overflow-x-auto px-3 pb-1 lg:hidden">
          {items.map((n) => (
            <Link key={n.to} to={n.to} activeOptions={{ exact: n.to === "/admin" }} className="flex shrink-0 items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs text-muted-foreground" activeProps={{ className: "!border-primary !text-foreground bg-accent" }}>
              <n.icon className="h-3.5 w-3.5" /> {n.label}
            </Link>
          ))}
        </div>
        <div className={cn(!wide && "max-w-5xl")}>{children}</div>
      </div>
    </div>
  );
}
