import { Link } from "@tanstack/react-router";
import { Logo } from "@/components/brand/Logo";

export function SiteFooter() {
  const year = new Date().getFullYear();
  return (
    <footer className="border-t border-border/60 bg-background">
      <div className="mx-auto grid max-w-[1400px] gap-8 px-5 py-12 sm:grid-cols-2 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <Logo />
          <p className="mt-3 max-w-xs text-sm text-muted-foreground">UNLEASH THE POWER OF AI. Chat, búsqueda web real y decenas de herramientas de IA en un solo lugar.</p>
        </div>
        <div>
          <p className="mb-3 text-sm font-semibold">Producto</p>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li><Link to="/chat" className="hover:text-foreground">Chat AI</Link></li>
            <li><Link to="/tools" className="hover:text-foreground">Herramientas</Link></li>
            <li><Link to="/models" className="hover:text-foreground">Modelos</Link></li>
            <li><Link to="/plans" className="hover:text-foreground">Planes</Link></li>
            <li><Link to="/pricing" className="hover:text-foreground">Precios</Link></li>
          </ul>
        </div>
        <div>
          <p className="mb-3 text-sm font-semibold">Recursos</p>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li><Link to="/help" className="hover:text-foreground">Centro de ayuda</Link></li>
            <li><Link to="/dashboard" className="hover:text-foreground">Mi cuenta</Link></li>
          </ul>
        </div>
        <div>
          <p className="mb-3 text-sm font-semibold">Legal</p>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li><Link to="/privacy" className="hover:text-foreground">Privacidad</Link></li>
            <li><Link to="/terms" className="hover:text-foreground">Condiciones</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-border/60 py-5 text-center text-xs text-muted-foreground">© {year} POWERFUL AI. Todos los derechos reservados.</div>
    </footer>
  );
}
