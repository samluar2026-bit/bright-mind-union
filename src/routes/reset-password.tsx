import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Nueva contraseña — POWERFUL AI" },
      { name: "description", content: "Establece una nueva contraseña para tu cuenta." },
      { property: "og:title", content: "Nueva contraseña — POWERFUL AI" },
      { property: "og:description", content: "Establece una nueva contraseña para tu cuenta." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResetPassword,
});

function ResetPassword() {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (window.location.hash.includes("type=recovery")) setReady(true);
    const { data } = supabase.auth.onAuthStateChange((e) => {
      if (e === "PASSWORD_RECOVERY") setReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pw.length < 8) {
      toast.error("Mínimo 8 caracteres.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Contraseña actualizada.");
    navigate({ to: "/dashboard" });
  };
  return (
    <div className="grid min-h-[70dvh] place-items-center px-4">
      <form onSubmit={submit} className="glass w-full max-w-sm rounded-2xl p-6">
        <h1 className="text-xl font-bold">Nueva contraseña</h1>
        {!ready ? (
          <p className="mt-3 text-sm text-muted-foreground">Abre esta página desde el enlace que te enviamos por correo.</p>
        ) : (
          <>
            <div className="mt-4 grid gap-1.5"><Label htmlFor="pw">Contraseña nueva</Label><Input id="pw" type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" /></div>
            <Button type="submit" variant="brand" className="mt-4 w-full" disabled={busy}>Guardar</Button>
          </>
        )}
      </form>
    </div>
  );
}
