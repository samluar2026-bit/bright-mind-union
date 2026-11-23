import { supabase } from "@/integrations/supabase/client";

export type ImageAtt = { kind: "image"; name: string; path?: string; dataUrl?: string };
export type DocAtt = { kind: "doc"; name: string; size: number; text: string; truncated: boolean };
export type Attachment = ImageAtt | DocAtt;

/** Safety cap only: the server reads big files in parts, so this is far above any provider limit. */
export const MAX_DOC_CHARS = 2_000_000;
const MAX_IMAGE_SIDE = 1600;
const TEXT_EXT = /\.(txt|md|markdown|csv|tsv|json|xml|yml|yaml|html?|css|js|jsx|ts|tsx|py|java|c|cpp|cs|go|rs|php|rb|sql|sh|log|ini|toml|svg)$/i;

export const ACCEPT = "image/png,image/jpeg,image/webp,image/gif,.pdf,.txt,.md,.csv,.tsv,.json,.xml,.yml,.yaml,.html,.htm,.css,.js,.jsx,.ts,.tsx,.py,.java,.c,.cpp,.cs,.go,.rs,.php,.rb,.sql,.sh,.log,.ini,.toml,.svg";

const readAsDataUrl = (b: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(b);
  });

/** Downscales large photos so they fit the vision provider limits (GIFs are kept as-is). */
async function prepareImage(file: File): Promise<string> {
  if (file.type === "image/gif") return readAsDataUrl(file);
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.86);
}

function htmlToReadable(html: string) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc.querySelectorAll("script,style,noscript").forEach((n) => n.remove());
  const title = doc.title ? `Título: ${doc.title}\n` : "";
  const text = (doc.body?.innerText || doc.body?.textContent || "").replace(/\n{3,}/g, "\n\n").trim();
  // Include the source too so the AI can review structure/code, not only the visible text.
  return `${title}Texto visible:\n${text}\n\nCódigo fuente HTML:\n${html}`;
}

async function pdfToText(file: File) {
  const pdfjs = await import("pdfjs-dist");
  const worker = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
  pdfjs.GlobalWorkerOptions.workerSrc = worker;
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  let out = "";
  for (let i = 1; i <= pdf.numPages && out.length < MAX_DOC_CHARS; i++) {
    const page = await pdf.getPage(i);
    const tc = await page.getTextContent();
    out += `\n[Página ${i}]\n` + tc.items.map((it) => ("str" in it ? it.str : "")).join(" ");
  }
  return out.trim();
}

export async function fileToAttachment(file: File, maxMb: number): Promise<Attachment> {
  if (file.size > maxMb * 1024 * 1024) throw new Error(`"${file.name}" supera el máximo de ${maxMb} MB de tu plan.`);
  if (/^image\/(png|jpe?g|webp|gif)$/.test(file.type)) {
    return { kind: "image", name: file.name, dataUrl: await prepareImage(file) };
  }
  let text: string;
  if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) {
    text = await pdfToText(file);
    if (!text) throw new Error(`"${file.name}" no tiene texto legible (puede ser un PDF escaneado).`);
  } else if (file.type.startsWith("text/") || TEXT_EXT.test(file.name) || file.type === "application/json") {
    text = await file.text();
    if (/\.html?$/i.test(file.name) || file.type === "text/html") text = htmlToReadable(text);
  } else {
    throw new Error(`Formato no admitido: "${file.name}". Usa imágenes, PDF, HTML o archivos de texto/código.`);
  }
  const truncated = text.length > MAX_DOC_CHARS;
  return { kind: "doc", name: file.name, size: file.size, text: truncated ? text.slice(0, MAX_DOC_CHARS) : text, truncated };
}

export async function uploadImage(userId: string, att: ImageAtt): Promise<ImageAtt> {
  if (att.path || !att.dataUrl) return att;
  const blob = await (await fetch(att.dataUrl)).blob();
  const ext = blob.type === "image/gif" ? "gif" : "jpg";
  const path = `${userId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from("attachments").upload(path, blob, { contentType: blob.type });
  if (error) throw new Error("No se pudo subir la imagen.");
  return { ...att, path };
}

export async function imageDataUrl(att: ImageAtt): Promise<string | null> {
  if (att.dataUrl) return att.dataUrl;
  if (!att.path) return null;
  const { data } = await supabase.storage.from("attachments").download(att.path);
  return data ? readAsDataUrl(data) : null;
}

/** What gets stored in the database (no heavy data URLs). */
export const storable = (atts: Attachment[]) => atts.map((a) => (a.kind === "image" ? { kind: a.kind, name: a.name, path: a.path } : a));

/** Attached documents in the shape the AI endpoint expects. Older messages send a shorter excerpt. */
export function docsFor(atts: Attachment[], full: boolean) {
  return atts
    .filter((a): a is DocAtt => a.kind === "doc")
    .map((d) => ({ name: d.name, text: full || d.text.length <= 20_000 ? d.text : `${d.text.slice(0, 10_000)}\n…\n${d.text.slice(-10_000)}` }));
}

/** Message text sent to the AI, including the content of attached documents. */
export function contentWithDocs(content: string, atts: Attachment[]) {
  const docs = atts.filter((a): a is DocAtt => a.kind === "doc");
  if (!docs.length) return content;
  const blocks = docs.map((d) => `--- ARCHIVO ADJUNTO: ${d.name}${d.truncated ? " (recortado por tamaño)" : ""} ---\n${d.text}\n--- FIN DE ${d.name} ---`);
  return `${content}\n\n${blocks.join("\n\n")}`.trim();
}
