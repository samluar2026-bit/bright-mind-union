import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Bell, LogOut, Menu, Moon, Search, Shield, Sun, User, LayoutDashboard, Settings, Crown } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useTheme } from "@/lib/theme";
import { useAuth, useSignOut } from "@/hooks/use-auth";
import { useCurrentPlan, useIsAdmin, useProfile, useUnreadCount } from "@/lib/queries";
import { PUBLIC_NAV, APP_NAV, ADMIN_NAV } from "./nav";
import { GlobalSearch } from "./GlobalSearch";

export function SiteHeader() {
  const { theme, toggle } = useTheme();
  const { user, loading } = useAuth();
  const { data: profile } = useProfile();
  const { data: isAdmin } = useIsAdmin();
  const { data: unread } = useUnreadCount();
  const { plan } = useCurrentPlan();
  const signOut = useSignOut();
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const name = profile?.display_name || user?.email?.split("@")[0] || "";

  return (
    <header className="sticky top-0 z-40 h-14 border-b border-border/60 bg-background/75 backdrop-blur-xl">
      <div className="mx-auto flex h-full max-w-[1400px] items-center gap-2 px-3 sm:px-5">
        <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Abrir menú">
              <Menu />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-[290px] overflow-y-auto p-0">
            <SheetHeader className="border-b p-4">
              <SheetTitle><Logo /></SheetTitle>
            </SheetHeader>
            <nav className="grid gap-1 p-3">
              {(user ? APP_NAV : PUBLIC_NAV).map((n) => (
                <Link key={n.to} to={n.to} onClick={() => setMenuOpen(false)} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm hover:bg-accent" activeProps={{ className: "bg-accent text-accent-foreground font-semibold" }}>
                  <n.icon className="h-4 w-4" /> {n.label}
                </Link>
              ))}
              {user && (
                <>
                  <Link to="/models" onClick={() => setMenuOpen(false)} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm hover:bg-accent">Modelos</Link>
                  <Link to="/help" onClick={() => setMenuOpen(false)} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm hover:bg-accent">Centro de ayuda</Link>
                </>
              )}
              {isAdmin && (
                <div className="mt-3 border-t pt-3">
                  <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Administración</p>
                  {ADMIN_NAV.map((n) => (
                    <Link key={n.to} to={n.to} onClick={() => setMenuOpen(false)} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm hover:bg-accent">
                      <n.icon className="h-4 w-4" /> {n.label}
                    </Link>
                  ))}
                </div>
              )}
            </nav>
          </SheetContent>
        </Sheet>

        <Link to="/" className="mr-2 shrink-0" aria-label="POWERFUL AI, inicio">
          <Logo className="hidden sm:inline-flex" />
          <Logo compact className="sm:hidden" />
        </Link>

        <nav className="hidden items-center gap-1 lg:flex">
          {PUBLIC_NAV.map((n) => (
            <Link key={n.to} to={n.to} className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground" activeProps={{ className: "text-foreground bg-accent/60" }}>
              <n.icon className="h-4 w-4" /> {n.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-1">
          <Button variant="ghost" className="hidden h-9 gap-2 px-3 text-muted-foreground md:inline-flex" onClick={() => setSearchOpen(true)}>
            <Search /> <span className="text-xs">Buscar</span>
            <kbd className="rounded border bg-muted px-1.5 text-[10px]">Ctrl K</kbd>
          </Button>
          <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setSearchOpen(true)} aria-label="Buscar">
            <Search />
          </Button>
          <Button variant="ghost" size="icon" onClick={toggle} aria-label={theme === "dark" ? "Modo claro" : "Modo oscuro"}>
            {theme === "dark" ? <Sun /> : <Moon />}
          </Button>
          {user ? (
            <>
              <Button asChild variant="ghost" size="icon" className="relative" aria-label="Notificaciones">
                <Link to="/notifications">
                  <Bell />
                  {!!unread && <span className="absolute right-1.5 top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-neon px-1 text-[10px] font-bold text-background">{unread > 9 ? "9+" : unread}</span>}
                </Link>
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="ml-1 rounded-full ring-2 ring-transparent transition hover:ring-primary/40" aria-label="Menú de cuenta">
                    <Avatar className="h-8 w-8">
                      {profile?.avatar_url && <AvatarImage src={profile.avatar_url} alt="" />}
                      <AvatarFallback className="bg-brand text-xs font-bold text-primary-foreground">{name.slice(0, 2).toUpperCase()}</AvatarFallback>
                    </Avatar>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel>
                    <p className="truncate text-sm">{name}</p>
                    <p className="truncate text-xs font-normal text-muted-foreground">{user.email}</p>
                    {plan && <p className="mt-1 text-[11px] font-semibold text-neon">Plan {plan.name}</p>}
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild><Link to="/dashboard"><LayoutDashboard className="mr-2 h-4 w-4" />Dashboard</Link></DropdownMenuItem>
                  <DropdownMenuItem asChild><Link to="/profile"><User className="mr-2 h-4 w-4" />Perfil</Link></DropdownMenuItem>
                  <DropdownMenuItem asChild><Link to="/subscription"><Crown className="mr-2 h-4 w-4" />Suscripción</Link></DropdownMenuItem>
                  <DropdownMenuItem asChild><Link to="/settings"><Settings className="mr-2 h-4 w-4" />Configuración</Link></DropdownMenuItem>
                  {isAdmin && <DropdownMenuItem asChild><Link to="/admin"><Shield className="mr-2 h-4 w-4" />Administración</Link></DropdownMenuItem>}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={signOut}><LogOut className="mr-2 h-4 w-4" />Cerrar sesión</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          ) : (
            !loading && (
              <>
                <Button asChild variant="ghost" className="hidden sm:inline-flex"><Link to="/auth">Iniciar sesión</Link></Button>
                <Button asChild variant="brand" size="sm"><Link to="/auth" search={{ mode: "signup" }}>Empezar ahora</Link></Button>
              </>
            )
          )}
        </div>
      </div>
      <GlobalSearch open={searchOpen} onOpenChange={setSearchOpen} />
    </header>
  );
}
