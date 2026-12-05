import { useEffect, useState } from "react";
import { Download, Expand, Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { safeIllustration } from "@/lib/chat-media";

export function GeneratedImage({ code }: { code: string }) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const isIllustration = !code.trim().startsWith("data:image/");
  const resultLabel = isIllustration ? "Bright · Ilustración" : "Bright · Imagen";
  useEffect(() => {
    if (code.trim().startsWith("data:image/")) {
      setUrl(code.trim());
      setError("");
      return;
    }
    if (!code.includes("</svg>")) return;
    let cancelled = false;
    let svgUrl = "";
    let pngUrl = "";
    try {
      svgUrl = URL.createObjectURL(new Blob([safeIllustration(code.trim())], { type: "image/svg+xml" }));
      const image = new Image();
      image.onload = () => {
        if (cancelled) return;
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 1024;
        const ctx = canvas.getContext("2d");
        if (!ctx) { setError("Tu navegador no pudo dibujar la imagen."); return; }
        ctx.drawImage(image, 0, 0, 1024, 1024);
        canvas.toBlob((blob) => {
          if (cancelled || !blob) return;
          pngUrl = URL.createObjectURL(blob);
          setUrl(pngUrl);
        }, "image/png");
      };
      image.onerror = () => { if (!cancelled) setError("No se pudo dibujar la ilustración."); };
      image.src = svgUrl;
    } catch (e) { setError(e instanceof Error ? e.message : "No se pudo crear la ilustración."); }
    return () => { cancelled = true; URL.revokeObjectURL(svgUrl); URL.revokeObjectURL(pngUrl); };
  }, [code]);
  return (
    <div className="my-4 max-w-lg overflow-hidden rounded-lg border border-border bg-card">
      {url ? <img src={url} alt="Imagen creada por Bright" className="aspect-square w-full object-contain" /> : <div className="flex aspect-square flex-col items-center justify-center gap-3 bg-primary/10 text-primary"><Sparkles className="h-12 w-12 motion-safe:animate-pulse" />{error ? <p className="px-6 text-sm text-destructive">{error}</p> : <><Loader2 className="h-5 w-5 animate-spin" /><span className="text-sm">Creando imagen…</span></>}</div>}
      <div className="flex items-center justify-between gap-2 border-t border-border px-3 py-2"><span className="text-xs text-muted-foreground">{resultLabel}</span><div className="flex gap-1"><Button size="icon" variant="ghost" disabled={!url} title="Ver imagen" aria-label="Ver imagen creada" onClick={() => setOpen(true)}><Expand className="h-4 w-4" /></Button>{url && <Button asChild size="icon" variant="ghost"><a href={url} download="bright-imagen.png" title="Descargar PNG" aria-label="Descargar imagen PNG"><Download className="h-4 w-4" /></a></Button>}</div></div>
      <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-w-3xl"><DialogHeader><DialogTitle>Imagen de Bright</DialogTitle></DialogHeader><img src={url} alt="Imagen creada por Bright" className="max-h-[75dvh] w-full object-contain" /></DialogContent></Dialog>
    </div>
  );
}