import { useEffect, useState } from "react";
import { ArrowRight, Heart } from "lucide-react";
import { LogoMark } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";

export function WelcomeScreen() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    try { setOpen(sessionStorage.getItem("bright-welcome") !== "seen"); } catch { setOpen(true); }
  }, []);
  if (!open) return null;
  return <div className="fixed inset-0 z-[150] flex min-h-dvh flex-col items-center justify-center bg-background px-6 text-center" role="dialog" aria-modal="true" aria-labelledby="welcome-title">
    <LogoMark className="mb-9 h-24 w-24" animated />
    <h1 id="welcome-title" className="font-display text-3xl font-bold sm:text-4xl">POWERFUL AI</h1>
    <p className="mt-6 max-w-md text-lg leading-relaxed text-muted-foreground">Esta IA está aquí para ayudarte.<br /><span className="text-foreground">Tú puedes ser la próxima meta.</span></p>
    <Heart className="mt-5 h-5 w-5 text-neon" />
    <Button variant="brand" size="lg" className="mt-10 gap-3" autoFocus onClick={() => { try { sessionStorage.setItem("bright-welcome", "seen"); } catch { /* still dismiss */ } setOpen(false); }}>Vamos, pe <ArrowRight className="h-4 w-4" /></Button>
  </div>;
}