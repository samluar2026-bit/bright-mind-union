import { useEffect } from "react";
import { createPortal } from "react-dom";
import { Code2, Maximize2, X } from "lucide-react";
import { useState } from "react";

function buildReactDocument(code: string) {
  const safeCode = JSON.stringify(code).replace(/</g, "\\u003c");
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover" />
<style>
*{box-sizing:border-box}html,body,#root{margin:0;min-height:100%;width:100%;font-family:Inter,system-ui,sans-serif}
body{overflow:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
#bright-error{padding:20px;color:#b91c1c;font:14px/1.5 system-ui}
</style>
<script>
window.__brightFail = function(message) {
  var root = document.getElementById("root");
  if (root) root.innerHTML = "";
  var error = document.createElement("div");
  error.id = "bright-error";
  error.textContent = message;
  if (root) root.appendChild(error);
};
</script>
<script crossorigin src="https://unpkg.com/react@18.3.1/umd/react.production.min.js" onerror="window.__brightFail('No se pudo cargar React desde el CDN.')"></script>
<script crossorigin src="https://unpkg.com/react-dom@18.3.1/umd/react-dom.production.min.js" onerror="window.__brightFail('No se pudo cargar ReactDOM desde el CDN.')"></script>
<script src="https://unpkg.com/@babel/standalone@7.26.10/babel.min.js" onerror="window.__brightFail('No se pudo cargar el compilador JSX.')"></script>
</head>
<body>
<div id="root"><div style="padding:20px;color:#64748b;font:14px system-ui">Cargando vista previa…</div></div>
<script>
window.__brightFail = function(message) {
  var root = document.getElementById("root");
  if (root) root.innerHTML = "";
  var error = document.createElement("div");
  error.id = "bright-error";
  error.textContent = message;
  if (root) root.appendChild(error);
};
window.__BRIGHT_SOURCE__ = ${safeCode};
window.addEventListener("error", function(event) {
  var root = document.getElementById("root");
  if (root && !root.childElementCount) root.innerHTML = '<div id="bright-error">No se pudo cargar esta vista previa. Revisa el JSX generado.</div>';
});
window.addEventListener("unhandledrejection", function() {
  var root = document.getElementById("root");
  if (root && !root.childElementCount) root.innerHTML = '<div id="bright-error">La vista previa encontró un error al iniciar.</div>';
});
try {
  if (!window.React || !window.ReactDOM || !window.Babel) throw new Error("No se pudieron cargar las dependencias React.");
  var transformed = Babel.transform(window.__BRIGHT_SOURCE__, { presets: ["env", "react"] }).code;
  var appScript = document.createElement("script");
  appScript.onerror = function() { window.__brightFail("El código React generado no se pudo ejecutar."); };
  appScript.textContent = transformed + "\\nwindow.__BrightApp = typeof App === 'function' ? App : null;";
  document.body.appendChild(appScript);
  if (typeof window.__BrightApp !== "function") throw new Error("Falta function App().");
  class BrightErrorBoundary extends React.Component {
    constructor(props) { super(props); this.state = { failed: false }; }
    static getDerivedStateFromError() { return { failed: true }; }
    componentDidCatch(error) { window.__brightFail(error && error.message ? error.message : "Error al dibujar la web React."); }
    render() { return this.state.failed ? null : this.props.children; }
  }
  ReactDOM.createRoot(document.getElementById("root")).render(React.createElement(BrightErrorBoundary, null, React.createElement(window.__BrightApp)));
} catch (error) {
  window.__brightFail(error && error.message ? error.message : "No se pudo iniciar la vista previa.");
}
</script>
</body>
</html>`;
}

function ReactFrame({ code, interactive, fullscreen = false }: { code: string; interactive: boolean; fullscreen?: boolean }) {
  return (
    <iframe
      title="Vista previa de la web creada con React"
      srcDoc={buildReactDocument(code)}
      sandbox="allow-scripts"
      referrerPolicy="no-referrer"
      loading="lazy"
      className={fullscreen ? "h-full w-full flex-1 border-0 bg-white" : "h-[230px] w-full border-0 bg-white"}
      style={{ pointerEvents: interactive ? "auto" : "none", touchAction: "pan-x pan-y" }}
    />
  );
}

export function ReactPreview({ code }: { code: string }) {
  const [opened, setOpened] = useState(false);

  useEffect(() => {
    if (!opened) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpened(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [opened]);

  return (
    <>
      <section className="my-4 overflow-hidden rounded-2xl border border-border bg-card shadow-card">
        <div className="flex items-center justify-between gap-3 border-b border-border px-3 py-2.5">
          <span className="flex min-w-0 items-center gap-2 text-sm font-semibold">
            <Code2 className="h-4 w-4 shrink-0 text-neon" />
            <span className="truncate">Web creada con React</span>
          </span>
          <span className="shrink-0 text-[11px] text-muted-foreground">Vista previa</span>
        </div>
        <div className="relative overflow-hidden bg-white">
          <ReactFrame code={code} interactive={false} />
          <button
            type="button"
            onClick={() => setOpened(true)}
            className="absolute inset-0 flex items-end justify-center bg-transparent p-3 text-white transition hover:bg-black/5"
            aria-label="Abrir y probar la web interactiva"
          >
            <span className="inline-flex items-center gap-2 rounded-full bg-slate-950/90 px-4 py-2 text-sm font-semibold shadow-lg">
              <Maximize2 className="h-4 w-4" />
              Toca para probar la web
            </span>
          </button>
        </div>
      </section>
      {opened && createPortal(
        <div className="fixed inset-0 z-[120] flex flex-col overscroll-contain bg-background" role="dialog" aria-modal="true" aria-label="Web interactiva">
          <header className="flex h-12 shrink-0 items-center justify-between border-b border-border px-3">
            <span className="flex items-center gap-2 text-sm font-semibold"><Code2 className="h-4 w-4 text-neon" /> Web interactiva</span>
            <button type="button" onClick={() => setOpened(false)} className="grid h-9 w-9 place-items-center rounded-lg hover:bg-accent" aria-label="Cerrar web interactiva">
              <X className="h-5 w-5" />
            </button>
          </header>
          <div className="min-h-0 flex-1 overflow-hidden overscroll-contain" style={{ touchAction: "pan-x pan-y" }}>
            <ReactFrame code={code} interactive fullscreen />
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
