import { Link } from "@tanstack/react-router";
import { Construction } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ComingSoon({ title }: { title: string }) {
  return (
    <div className="mx-auto max-w-xl px-5 py-20 text-center">
      <div className="glass rounded-2xl p-8">
        <Construction className="mx-auto h-10 w-10 text-neon" />
        <h1 className="mt-4 text-2xl font-bold">{title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">Esta sección se está construyendo en la siguiente fase y todavía no está disponible.</p>
        <Button asChild variant="brand" className="mt-6"><Link to="/">Volver al inicio</Link></Button>
      </div>
    </div>
  );
}
