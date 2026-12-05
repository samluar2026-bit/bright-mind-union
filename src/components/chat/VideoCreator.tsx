import { useEffect, useRef, useState } from "react";
import { Download, Loader2, Video, WandSparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

type Props = { code: string };

function makeDocument(code: string) {
  const safeCode = JSON.stringify(code);
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>*{box-sizing:border-box}html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#102b68}canvas{display:block;width:100%;height:100%}</style></head><body><canvas id="scene" width="1280" height="720"></canvas><script>
(async()=>{
 const canvas=document.getElementById("scene"),ctx=canvas.getContext("2d");
 const source=${safeCode};
 let draw;
 try{draw=new Function("ctx","canvas","time",source)}catch(e){parent.postMessage({type:"bright-video-error",message:"No se pudo preparar la animación."},"*");return}
 const stream=canvas.captureStream(24);
 const mime=["video/webm;codecs=vp9","video/webm;codecs=vp8","video/webm"].find(x=>MediaRecorder.isTypeSupported(x));
 if(!mime||!window.MediaRecorder){parent.postMessage({type:"bright-video-error",message:"Este navegador no permite grabar el vídeo."},"*");return}
 const recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:3500000});
 const chunks=[];
 recorder.ondataavailable=e=>{if(e.data&&e.data.size)chunks.push(e.data)};
 recorder.onerror=()=>parent.postMessage({type:"bright-video-error",message:"La grabación del vídeo falló."},"*");
 recorder.onstop=async()=>{
   const blob=new Blob(chunks,{type:mime});
   const reader=new FileReader();
   reader.onload=()=>parent.postMessage({type:"bright-video-ready",data:String(reader.result).split(",")[1],mime},"*");
   reader.onerror=()=>parent.postMessage({type:"bright-video-error",message:"No se pudo preparar el archivo final."},"*");
   reader.readAsDataURL(blob);stream.getTracks().forEach(t=>t.stop());
 };
 let start=performance.now(),raf=0;
 const render=now=>{
   const time=(now-start)/1000;
   try{ctx.clearRect(0,0,canvas.width,canvas.height);draw(ctx,canvas,time)}catch(e){cancelAnimationFrame(raf);recorder.stop();parent.postMessage({type:"bright-video-error",message:"La animación generada contiene un error."},"*");return}
   if(time<6){raf=requestAnimationFrame(render)}else{cancelAnimationFrame(raf);recorder.stop()}
 };
 recorder.start(250);raf=requestAnimationFrame(render);
})();</script></body></html>`;
}

export function VideoCreator({ code }: Props) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [videoUrl, setVideoUrl] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== frameRef.current?.contentWindow || !event.data || typeof event.data !== "object") return;
      if (event.data.type === "bright-video-ready" && typeof event.data.data === "string") {
        try {
          const binary = atob(event.data.data);
          const bytes = new Uint8Array(binary.length);
          for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
          const blob = new Blob([bytes], { type: "video/webm" });
          setVideoUrl(URL.createObjectURL(blob));
          setBusy(false);
        } catch {
          setError("No se pudo abrir el vídeo generado.");
          setBusy(false);
        }
      } else if (event.data.type === "bright-video-error") {
        setError(typeof event.data.message === "string" ? event.data.message : "No se pudo crear el vídeo.");
        setBusy(false);
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  useEffect(() => () => { if (videoUrl) URL.revokeObjectURL(videoUrl); }, [videoUrl]);

  return (
    <section className="my-3 overflow-hidden rounded-2xl border border-border bg-card" aria-label="Vídeo creado por Bright">
      <div className="flex items-center gap-2 border-b border-border px-3 py-2 text-sm font-medium">
        <Video className="h-4 w-4 text-primary" /> Vídeo creado por Bright
        {busy && <Loader2 className="ml-auto h-4 w-4 animate-spin text-primary" />}
      </div>
      {busy && (
        <div className="relative aspect-video overflow-hidden bg-[#173d91] text-white">
          <iframe ref={frameRef} title="Generación de vídeo" srcDoc={makeDocument(code)} sandbox="allow-scripts" className="absolute inset-0 h-full w-full border-0 opacity-0" />
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
            <WandSparkles className="h-9 w-9" />
            <p className="font-semibold">Creando tu vídeo...</p>
            <Loader2 className="h-6 w-6 animate-spin" />
            <p className="text-xs text-blue-100">Preparando y grabando la animación</p>
          </div>
        </div>
      )}
      {!busy && videoUrl && (
        <div className="space-y-3 p-3">
          <video src={videoUrl} controls playsInline autoPlay className="aspect-video w-full rounded-lg bg-black" />
          <a href={videoUrl} download="bright-video.webm" className="inline-flex">
            <Button type="button" variant="outline" size="sm"><Download className="mr-2 h-4 w-4" /> Descargar vídeo WebM</Button>
          </a>
        </div>
      )}
      {!busy && error && <p className="p-4 text-sm text-destructive">{error}</p>}
    </section>
  );
}
