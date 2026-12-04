import {
  LayoutDashboard, MessageSquare, Wrench, Cpu, Crown, History, Star, Bell, User, Settings, CreditCard, Receipt,
  Shield, Users, Layers, Megaphone, Server, BarChart3, HelpCircle, Boxes, Bug,
  type LucideIcon,
} from "lucide-react";

export type NavItem = { to: string; label: string; icon: LucideIcon };

export const PUBLIC_NAV: NavItem[] = [
  { to: "/logs", label: "Logs de errores", icon: Bug },
  { to: "/chat", label: "Chat AI", icon: MessageSquare },
  { to: "/tools", label: "Herramientas", icon: Wrench },
  { to: "/models", label: "Modelos", icon: Cpu },
  { to: "/plans", label: "Planes", icon: Crown },
  { to: "/help", label: "Ayuda", icon: HelpCircle },
];

export const APP_NAV: NavItem[] = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/logs", label: "Logs de errores", icon: Bug },
  { to: "/chat", label: "Chat AI", icon: MessageSquare },
  { to: "/tools", label: "Herramientas", icon: Wrench },
  { to: "/history", label: "Historial", icon: History },
  { to: "/favorites", label: "Favoritos", icon: Star },
  { to: "/notifications", label: "Notificaciones", icon: Bell },
  { to: "/profile", label: "Perfil", icon: User },
  { to: "/settings", label: "Configuración", icon: Settings },
  { to: "/subscription", label: "Suscripción", icon: Crown },
  { to: "/billing", label: "Facturación", icon: Receipt },
];

export const ADMIN_NAV: NavItem[] = [
  { to: "/admin", label: "Resumen", icon: Shield },
  { to: "/admin/users", label: "Usuarios", icon: Users },
  { to: "/admin/plans", label: "Planes y precios", icon: Layers },
  { to: "/admin/tools", label: "Herramientas", icon: Boxes },
  { to: "/admin/ads", label: "Publicidad", icon: Megaphone },
  { to: "/admin/providers", label: "Proveedores IA", icon: Server },
  { to: "/admin/stats", label: "Estadísticas y registros", icon: BarChart3 },
];

export const EXTRA_PAGES: NavItem[] = [
  { to: "/pricing", label: "Precios y comparación", icon: CreditCard },
  { to: "/privacy", label: "Privacidad", icon: Shield },
  { to: "/terms", label: "Condiciones", icon: Receipt },
];
