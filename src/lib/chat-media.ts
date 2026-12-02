export const MAX_WEB_IMAGES = 80;
export type WebImage = { id: string; title: string; url: string; imageUrl: string; originalImageUrl: string; license: string };

export function limitMarkdownImages(text: string) {
  let count = 0;
  return text.replace(/!\[[^\]]*\]\([^\n)]*\)/g, (match) => ++count <= MAX_WEB_IMAGES ? match : "");
}

/** SVG is used as an inert image, never injected as HTML or executable code. */
export function safeIllustration(source: string) {
  if (source.length > 200_000) throw new Error("La ilustración es demasiado compleja.");
  const doc = new DOMParser().parseFromString(source, "image/svg+xml");
  const root = doc.documentElement;
  if (root.localName !== "svg" || doc.querySelector("parsererror")) throw new Error("La ilustración no se pudo dibujar.");
  const allowed = new Set(["svg", "g", "path", "rect", "circle", "ellipse", "polygon", "polyline", "line", "text", "tspan", "defs", "linearGradient", "radialGradient", "stop", "clipPath"]);
  const nodes = [root, ...Array.from(root.querySelectorAll("*"))];
  if (nodes.length > 5000) throw new Error("La ilustración es demasiado compleja.");
  for (const node of nodes) {
    if (!allowed.has(node.localName)) { node.remove(); continue; }
    for (const attr of Array.from(node.attributes)) {
      if (/^on|href|style/i.test(attr.name) || /(?:https?:|data:|javascript:|\/\/)/i.test(attr.value) || (/url\(/i.test(attr.value) && !/^url\(#[\w-]+\)$/.test(attr.value))) node.removeAttribute(attr.name);
    }
  }
  root.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  root.setAttribute("width", "1024");
  root.setAttribute("height", "1024");
  if (!root.hasAttribute("viewBox")) root.setAttribute("viewBox", "0 0 1024 1024");
  return new XMLSerializer().serializeToString(root);
}