import { memo, useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import "highlight.js/styles/github-dark.css";
import { Check, Copy, Eye, X } from "lucide-react";
import { GeneratedImage } from "@/components/chat/GeneratedImage";
import { supabase } from "@/integrations/supabase/client";
import { ReactPreview } from "@/components/chat/ReactPreview";
import { VideoCreator } from "@/components/chat/VideoCreator";
import { limitMarkdownImages } from "@/lib/chat-media";
import type { Source } from "@/lib/ai-client";

function textOf(node: ReactNode): string {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (typeof node === "object" && "props" in node)
    return textOf((node as { props: { children?: ReactNode } }).props.children);
  return "";
}

/** True when a code block holds a renderable HTML page or snippet. */
export function isPreviewableHtml(lang: string, code: string) {
  if (lang === "html" || lang === "htm" || lang === "svg") return true;
  if (lang === "xml" || lang === "código")
    return /<!doctype html|<html[\s>]|<body[\s>]|<svg[\s>]/i.test(code);
  return false;
}

/** Full-screen live preview of AI-generated HTML, isolated in a sandboxed frame. */
function HtmlPreview({ code, onClose }: { code: string; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);
  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex flex-col bg-background"
      role="dialog"
      aria-modal="true"
      aria-label="Vista previa"
    >
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-border px-3">
        <span className="flex items-center gap-2 text-sm font-medium">
          <Eye className="h-4 w-4 text-neon" /> Vista previa
        </span>
        <button
          type="button"
          onClick={onClose}
          className="grid h-9 w-9 place-items-center rounded-lg hover:bg-accent"
          aria-label="Cerrar vista previa"
        >
          <X className="h-5 w-5" />
        </button>
      </div>
      <iframe
        title="Vista previa del código HTML"
        srcDoc={code}
        sandbox="allow-scripts allow-forms allow-modals allow-popups"
        className="min-h-0 w-full flex-1 border-0"
        style={{ background: "white", colorScheme: "light" }}
      />
    </div>,
    document.body,
  );
}

function StoredImage({ path, alt }: { path: string; alt: string }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    let active = true;
    supabase.storage.from("attachments").createSignedUrl(path, 60 * 60).then(({ data }) => {
      if (active) setUrl(data?.signedUrl ?? "");
    });
    return () => { active = false; };
  }, [path]);
  if (!url) return <span className="my-3 block aspect-square max-h-96 w-full animate-pulse rounded-lg bg-muted" aria-label="Cargando imagen editada" />;
  return <img src={url} alt={alt} loading="lazy" decoding="async" className="max-h-96 w-full rounded-lg border border-border object-contain" />;
}

function CodeBlock({
  children,
  className,
}: {
  children?: ReactNode;
  className?: string | undefined;
}) {
  const [copied, setCopied] = useState(false);
  const lang = /language-(\w+)/.exec(className ?? "")?.[1] ?? "código";
  const code = textOf(children);
  const [previewing, setPreviewing] = useState(false);
  const canPreview = isPreviewableHtml(lang, code);
  if (className?.includes("language-bright-image")) return <GeneratedImage code={code} />;
  if (className?.includes("language-bright-react")) return <ReactPreview code={code} />;
  if (className?.includes("language-bright-video")) return <VideoCreator code={code} />;
  return (
    <div className="my-3 overflow-hidden rounded-xl border border-border bg-[oklch(0.16_0.02_265)] text-[oklch(0.93_0.01_255)]">
      <div className="flex items-center justify-between border-b border-[oklch(1_0_0/8%)] px-3 py-1.5 text-xs text-[oklch(0.72_0.03_260)]">
        <span className="font-mono">{lang}</span>
        <span className="flex items-center gap-1">
          {canPreview && (
            <button
              type="button"
              onClick={() => setPreviewing(true)}
              className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 hover:bg-[oklch(1_0_0/8%)]"
              aria-label="Ver vista previa"
            >
              <Eye className="h-3.5 w-3.5" /> Vista previa
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(code);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
            className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 hover:bg-[oklch(1_0_0/8%)]"
            aria-label="Copiar código"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? "Copiado" : "Copiar"}
          </button>
        </span>
      </div>
      {previewing && <HtmlPreview code={code} onClose={() => setPreviewing(false)} />}
      <pre className="overflow-x-auto p-3 text-[13px] leading-relaxed">
        <code className={className}>{children}</code>
      </pre>
    </div>
  );
}

export const Markdown = memo(function Markdown({ children, sources = [] }: { children: string; sources?: Source[] }) {
  return (
    <div className="prose-ai">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[[rehypeHighlight, { detect: true, ignoreMissing: true }]]}
        components={{
          img: ({ src, alt }) => {
            const id = src?.startsWith("https://bright.image/") ? src.slice("https://bright.image/".length) : null;
            const image = sources.find((s) => s.id === id && (s.storagePath || s.imageUrl));
            if (id && !image) return null;
            return <span className="my-3 block max-w-lg">{image?.storagePath ? <StoredImage path={image.storagePath} alt={alt ?? image.title} /> : <a href={image?.url ?? src} target="_blank" rel="noopener noreferrer nofollow" className="block"><img src={image?.imageUrl ?? src} alt={alt ?? image?.title ?? "Imagen"} loading="lazy" decoding="async" referrerPolicy="strict-origin-when-cross-origin" onError={(event) => { const element = event.currentTarget; const fallback = image?.originalImageUrl; if (fallback && element.dataset["originalFallback"] !== "used") { element.dataset["originalFallback"] = "used"; element.src = fallback; return; } element.style.display = "none"; }} className="max-h-96 w-full rounded-lg border border-border object-contain" /></a>}{image && image.license && <span className="mt-1 block text-xs text-muted-foreground"><a href={image.url} target="_blank" rel="noopener noreferrer nofollow">Wikimedia Commons</a> · {image.license}</span>}</span>;
          },
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noopener noreferrer nofollow">
              {children}
            </a>
          ),
          pre: ({ children }) => <>{children}</>,
          code: ({ className, children, ...rest }) => {
            const inline = !className && !String(textOf(children)).includes("\n");
            if (inline) return <code {...rest}>{children}</code>;
            return <CodeBlock className={className}>{children}</CodeBlock>;
          },
        }}
      >
        {limitMarkdownImages(children)}
      </ReactMarkdown>
    </div>
  );
});
