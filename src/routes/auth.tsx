import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { Bot, Loader2, MailCheck, UserRound } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LogoMark } from "@/components/brand/Logo";

type Search = { mode?: "signin" | "signup" | undefined; redirect?: string | undefined };

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): Search => ({
    mode: s["mode"] === "signup" ? "signup" : s["mode"] === "signin" ? "signin" : undefined,
    redirect: typeof s["redirect"] === "string" && s["redirect"].startsWith("/") && !s["redirect"].startsWith("//") ? s["redirect"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Iniciar sesión — POWERFUL AI" },
      { name: "description", content: "Entra o crea tu cuenta de POWERFUL AI." },
      { property: "og:title", content: "Iniciar sesión — POWERFUL AI" },
      { property: "og:description", content: "Entra o crea tu cuenta de POWERFUL AI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

const GoogleG = () => (
  <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>
);

function AuthPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const [mode, setMode] = useState<"signin" | "signup" | "forgot">(search.mode ?? "signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [guestBusy, setGuestBusy] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const [isLinux, setIsLinux] = useState(false);

  useEffect(() => {
    const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
    const platform = nav.userAgentData?.platform || navigator.platform || "";
    const ua = navigator.userAgent || "";
    const android = /Android/i.test(ua);
    const chromeOS = /CrOS/i.test(ua) || /Chrome OS/i.test(platform);
    setIsLinux(!android && !chromeOS && /^Linux/i.test(platform));
  }, []);
  const target = search.redirect ?? "/dashboard";

  useEffect(() => {
    if (!loading && user) navigate({ to: user.is_anonymous ? "/chat" : target, replace: true });
  }, [user, loading, navigate, target]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else if (mode === "signup") {
        if (password.length < 8) throw new Error("La contraseña debe tener al menos 8 caracteres.");
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin + target, data: { display_name: name || email.split("@")[0] } },
        });
        if (error) throw error;
        if (!data.session) setSent("Te enviamos un correo para confirmar tu cuenta. Revisa tu bandeja de entrada (y spam).");
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
        if (error) throw error;
        setSent("Te enviamos un enlace para restablecer tu contraseña.");
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Error";
      toast.error(msg.includes("Invalid login") ? "Correo o contraseña incorrectos." : msg.includes("already registered") ? "Ese correo ya tiene cuenta. Inicia sesión." : msg);
    } finally {
      setBusy(false);
    }
  };

  const enterAsGuest = async () => {
    setGuestBusy(true);
    try {
      const { error } = await supabase.auth.signInAnonymously();
      if (error) {
        if (/anonymous.*(disabled|not enabled)|anonymous_provider_disabled/i.test(error.message)) {
          throw new Error("El acceso anónimo todavía no está activado en Supabase. Activa Anonymous Sign-Ins en Authentication → Sign In / Providers.");
        }
        throw error;
      }
      await navigate({ to: "/chat", replace: true });
    } catch (err) {
      const message = err instanceof Error ? err.message : "No se pudo iniciar como invitado.";
      toast.error(message);
    } finally {
      setGuestBusy(false);
    }
  };

  const oauth = async (provider: "google" | "lovable") => {
    if (search.redirect) sessionStorage.setItem("pai-after-login", search.redirect);
    const result = await lovable.auth.signInWithOAuth(provider, { redirect_uri: window.location.origin + "/auth" });
    if (result.error) toast.error("No se pudo iniciar sesión. Inténtalo de nuevo.");
  };

  useEffect(() => {
    if (user) {
      const after = sessionStorage.getItem("pai-after-login");
      if (after) {
        sessionStorage.removeItem("pai-after-login");
        navigate({ to: after, replace: true });
      }
    }
  }, [user, navigate]);

  return (
    <div className="relative grid min-h-[calc(100dvh-3.5rem)] place-items-center overflow-hidden px-4 py-10">
      <div className="absolute inset-0 bg-hero" />
      <div className="glass glow-border relative w-full max-w-md rounded-3xl p-6 sm:p-8">
        <div className="mb-6 text-center">
          <LogoMark className="mx-auto h-12 w-12" />
          <h1 className="mt-3 text-2xl font-bold">{mode === "signup" ? "Crea tu cuenta" : mode === "forgot" ? "Recuperar contraseña" : "Bienvenido de nuevo"}</h1>
          <p className="mt-1 text-sm text-muted-foreground">UNLEASH THE POWER OF AI</p>
        </div>

        {sent ? (
          <div className="text-center">
            <MailCheck className="mx-auto h-10 w-10 text-neon" />
            <p className="mt-3 text-sm">{sent}</p>
            <Button variant="outline" className="mt-5" onClick={() => { setSent(null); setMode("signin"); }}>Volver a iniciar sesión</Button>
          </div>
        ) : (
          <>
            {mode !== "forgot" && (
              <div className="grid gap-2">
                <Button type="button" onClick={() => oauth("google")} className="h-11 w-full border border-[#747775] bg-white text-[#1F1F1F] hover:bg-white/90 dark:border-[#8E918F] dark:bg-[#131314] dark:text-[#E3E3E3]">
                  <GoogleG /> Continuar con Google
                </Button>
                <Button type="button" variant="outline" className="h-11 w-full" onClick={() => oauth("lovable")}>
                  <LovableMark /> Continuar con Lovable
                </Button>
                <div className="my-3 flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />o con tu correo<span className="h-px flex-1 bg-border" /></div>
              </div>
            )}
            <form onSubmit={submit} className="grid gap-3">
              {mode === "signup" && (
                <div className="grid gap-1.5"><Label htmlFor="name">Nombre</Label><Input id="name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></div>
              )}
              <div className="grid gap-1.5"><Label htmlFor="email">Correo</Label><Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></div>
              {mode !== "forgot" && (
                <div className="grid gap-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="password">Contraseña</Label>
                    {mode === "signin" && <button type="button" onClick={() => setMode("forgot")} className="text-xs text-primary hover:underline">¿La olvidaste?</button>}
                  </div>
                  <Input id="password" type="password" required minLength={mode === "signup" ? 8 : 1} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === "signup" ? "new-password" : "current-password"} />
                </div>
              )}
              <Button type="submit" variant="brand" className="mt-2 h-11" disabled={busy}>
                {busy && <Loader2 className="animate-spin" />}
                {mode === "signup" ? "Crear cuenta" : mode === "forgot" ? "Enviar enlace" : "Iniciar sesión"}
              </Button>
            </form>
            {mode === "signin" && (
              <div className="mt-4 border-t border-border pt-4">
                <Button type="button" variant="outline" className="h-11 w-full gap-2" onClick={enterAsGuest} disabled={guestBusy || busy}>
                  {guestBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserRound className="h-4 w-4" />}
                  Entrar como invitado
                </Button>
                <p className="mt-2 text-center text-xs text-muted-foreground">Prueba el chat sin crear una cuenta. Tus conversaciones de invitado quedan separadas de otras cuentas.</p>
              </div>
            )}
            {isLinux && mode === "signin" && (
              <div className="mt-4 border-t border-border pt-4">
                <Button asChild type="button" variant="outline" className="h-11 w-full gap-2">
                  <Link to="/test-bot"><Bot className="h-4 w-4" /> Test Bot <span className="text-xs text-muted-foreground">· Linux</span></Link>
                </Button>
                <p className="mt-2 text-center text-xs text-muted-foreground">Acceso de prueba en Linux sin cuenta personal. Usa un saldo independiente de créditos de prueba.</p>
              </div>
            )}
            <p className="mt-5 text-center text-sm text-muted-foreground">
              {mode === "signin" ? (
                <>¿No tienes cuenta? <button onClick={() => setMode("signup")} className="font-semibold text-primary hover:underline">Regístrate</button></>
              ) : (
                <>¿Ya tienes cuenta? <button onClick={() => setMode("signin")} className="font-semibold text-primary hover:underline">Inicia sesión</button></>
              )}
            </p>
            {mode === "signup" && <p className="mt-3 text-center text-xs text-muted-foreground">Al registrarte aceptas las <Link to="/terms" className="underline">Condiciones</Link> y la <Link to="/privacy" className="underline">Privacidad</Link>.</p>}
          </>
        )}
      </div>
    </div>
  );
}
