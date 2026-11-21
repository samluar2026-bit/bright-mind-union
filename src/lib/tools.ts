import {
  PenLine, SpellCheck, Repeat2, AlignLeft, BookOpen, Lightbulb, Heading, FileText, Megaphone, Languages,
  Code2, BookOpenCheck, Bug, FileCode2, Paintbrush, Braces, Component, AlertTriangle, FileStack,
  ImagePlus, ScanEye, ScanSearch, ScanText, Captions, ImageDown, Film,
  FileSignature, ListTodo, CalendarClock, Table2, BarChart3, ClipboardList, ListChecks, Calculator,
  Search, Globe, GitCompare, Library, FileSearch, Filter,
  FileJson, QrCode, Languages as LangIcon, Link2, Ruler, KeyRound, CaseSensitive, FileQuestion,
  type LucideIcon,
} from "lucide-react";

export type CategoryId = "escritura" | "programacion" | "imagenes" | "productividad" | "investigacion" | "extras";

export const CATEGORIES: { id: CategoryId; name: string; description: string }[] = [
  { id: "escritura", name: "Escritura", description: "Redacta, corrige, resume y traduce textos." },
  { id: "programacion", name: "Programación", description: "Genera, explica y depura código." },
  { id: "imagenes", name: "Imágenes", description: "Genera, analiza, lee y convierte imágenes, GIF y vídeo." },
  { id: "productividad", name: "Productividad", description: "Documentos, tareas, planes, tablas y datos." },
  { id: "investigacion", name: "Investigación", description: "Búsqueda web real, lectura de páginas y fuentes." },
  { id: "extras", name: "Herramientas adicionales", description: "Utilidades rápidas que funcionan en tu dispositivo." },
];

export type ToolField = {
  name: string;
  label: string;
  type: "text" | "textarea" | "select" | "url";
  placeholder?: string;
  options?: string[];
  required?: boolean;
  default?: string | undefined;
};

/**
 * ai: text prompt to Groq · search: real web search (Groq browser search) ·
 * url: server reads a real web page · vision: image analysis · document: file text analysis ·
 * image-gen: image generation · local: runs entirely in the browser.
 */
export type ToolKind = "ai" | "search" | "url" | "vision" | "document" | "image-gen" | "local";

export type ToolDef = {
  slug: string;
  name: string;
  category: CategoryId;
  icon: LucideIcon;
  description: string;
  instructions: string;
  kind: ToolKind;
  fields?: ToolField[];
  system?: string;
  prompt?: (v: Record<string, string>) => string;
  minRank: number;
  accept?: string;
};

const TONES = ["Profesional", "Cercano", "Formal", "Persuasivo", "Divertido", "Técnico"];
const LANGS = ["Español", "Inglés", "Francés", "Portugués", "Alemán", "Italiano", "Chino", "Japonés", "Árabe", "Ruso"];
const PROG = ["JavaScript", "TypeScript", "Python", "HTML", "CSS", "React", "SQL", "Java", "C#", "Go", "Rust", "PHP", "Kotlin", "Swift"];

const txt = (name: string, label: string, placeholder = "", required = true): ToolField => ({ name, label, type: "textarea", placeholder, required });
const sel = (name: string, label: string, options: string[], def?: string): ToolField => ({ name, label, type: "select", options, default: def ?? options[0] });
const line = (name: string, label: string, placeholder = "", required = true): ToolField => ({ name, label, type: "text", placeholder, required });

const W = "Eres un experto redactor en español. Devuelve solo el resultado final en Markdown limpio, sin preámbulos.";
const C = "Eres un ingeniero de software senior. Responde en español con Markdown y bloques de código con el lenguaje indicado. Sé preciso y no inventes APIs.";

export const TOOLS: ToolDef[] = [
  // ESCRITURA
  { slug: "redactor", name: "Redactor profesional", category: "escritura", icon: PenLine, kind: "ai", minRank: 0,
    description: "Escribe textos completos a partir de una idea.", instructions: "Describe qué necesitas, elige tono y extensión.",
    fields: [txt("tema", "¿Qué quieres escribir?", "Ej.: un correo para presentar mi empresa a un cliente"), sel("tono", "Tono", TONES), sel("largo", "Extensión", ["Corta", "Media", "Larga"], "Media")],
    system: W, prompt: (v) => `Escribe un texto ${v["largo"]?.toLowerCase()} con tono ${v["tono"]?.toLowerCase()} sobre:\n${v["tema"]}` },
  { slug: "corrector", name: "Corrector ortográfico", category: "escritura", icon: SpellCheck, kind: "ai", minRank: 0,
    description: "Corrige ortografía, gramática y puntuación.", instructions: "Pega tu texto; recibirás la versión corregida y la lista de cambios.",
    fields: [txt("texto", "Texto", "Pega aquí el texto a corregir")],
    system: "Eres un corrector profesional. Devuelve: 1) el texto corregido, 2) una lista breve de los cambios realizados. Mantén el idioma original.", prompt: (v) => v["texto"] ?? "" },
  { slug: "reescritor", name: "Reescritor", category: "escritura", icon: Repeat2, kind: "ai", minRank: 0,
    description: "Reescribe con otras palabras y otro estilo.", instructions: "Pega el texto y elige el estilo.",
    fields: [txt("texto", "Texto original"), sel("estilo", "Estilo", ["Más claro", "Más formal", "Más breve", "Más creativo", "Más persuasivo"])],
    system: W, prompt: (v) => `Reescribe este texto (${v["estilo"]}), conservando el significado:\n\n${v["texto"]}` },
  { slug: "resumidor", name: "Resumidor", category: "escritura", icon: AlignLeft, kind: "ai", minRank: 0,
    description: "Resume textos largos en ideas clave.", instructions: "Pega el texto y elige el formato del resumen.",
    fields: [txt("texto", "Texto a resumir"), sel("formato", "Formato", ["Viñetas", "Párrafo", "TL;DR de una frase", "Ideas clave + conclusiones"])],
    system: W, prompt: (v) => `Resume en formato "${v["formato"]}":\n\n${v["texto"]}` },
  { slug: "historias", name: "Generador de historias", category: "escritura", icon: BookOpen, kind: "ai", minRank: 1,
    description: "Cuentos e historias originales.", instructions: "Indica la premisa, el género y el público.",
    fields: [txt("premisa", "Premisa", "Ej.: un robot que aprende a pintar"), sel("genero", "Género", ["Aventura", "Ciencia ficción", "Fantasía", "Misterio", "Romance", "Terror", "Infantil", "Humor"]), sel("publico", "Público", ["General", "Niños", "Jóvenes", "Adultos"])],
    system: "Eres un escritor creativo galardonado. Escribe en español con título en Markdown.", prompt: (v) => `Escribe una historia de ${v["genero"]} para público ${v["publico"]}. Premisa: ${v["premisa"]}` },
  { slug: "ideas", name: "Generador de ideas", category: "escritura", icon: Lightbulb, kind: "ai", minRank: 0,
    description: "Lluvia de ideas para cualquier objetivo.", instructions: "Describe el objetivo y cuántas ideas quieres.",
    fields: [txt("objetivo", "Objetivo", "Ej.: ideas de negocio con poca inversión"), sel("cantidad", "Cantidad", ["5", "10", "20"], "10")],
    system: W, prompt: (v) => `Dame ${v["cantidad"]} ideas originales y accionables, cada una con una frase de explicación, para: ${v["objetivo"]}` },
  { slug: "titulos", name: "Generador de títulos", category: "escritura", icon: Heading, kind: "ai", minRank: 0,
    description: "Títulos atractivos para artículos, vídeos o productos.", instructions: "Describe el contenido.",
    fields: [txt("contenido", "Contenido"), sel("para", "Para", ["Artículo de blog", "Vídeo de YouTube", "Producto", "Correo", "Libro"])],
    system: W, prompt: (v) => `Propón 10 títulos para ${v["para"]?.toLowerCase()} sobre:\n${v["contenido"]}` },
  { slug: "descripciones", name: "Generador de descripciones", category: "escritura", icon: FileText, kind: "ai", minRank: 0,
    description: "Descripciones de productos, perfiles o servicios.", instructions: "Indica qué describir y sus puntos fuertes.",
    fields: [txt("sujeto", "¿Qué describes?", "Ej.: zapatillas de running ultraligeras, suela de carbono"), sel("tono", "Tono", TONES)],
    system: W, prompt: (v) => `Escribe una descripción con tono ${v["tono"]?.toLowerCase()} para: ${v["sujeto"]}` },
  { slug: "publicaciones", name: "Generador de publicaciones", category: "escritura", icon: Megaphone, kind: "ai", minRank: 0,
    description: "Posts para redes sociales con hashtags.", instructions: "Elige red social y tema.",
    fields: [txt("tema", "Tema"), sel("red", "Red social", ["Instagram", "TikTok", "X / Twitter", "LinkedIn", "Facebook", "YouTube"])],
    system: W, prompt: (v) => `Crea 3 variantes de publicación para ${v["red"]} sobre: ${v["tema"]}. Incluye emojis moderados y hashtags relevantes.` },
  { slug: "traductor", name: "Traductor", category: "escritura", icon: Languages, kind: "ai", minRank: 0,
    description: "Traducción natural entre idiomas.", instructions: "Pega el texto y elige el idioma de destino.",
    fields: [txt("texto", "Texto"), sel("destino", "Traducir a", LANGS, "Inglés")],
    system: "Eres un traductor profesional nativo. Devuelve solo la traducción, natural y fiel.", prompt: (v) => `Traduce al ${v["destino"]}:\n\n${v["texto"]}` },

  // PROGRAMACIÓN
  { slug: "generador-codigo", name: "Generador de código", category: "programacion", icon: Code2, kind: "ai", minRank: 0,
    description: "Escribe código funcional a partir de una descripción.", instructions: "Describe qué debe hacer el código y el lenguaje.",
    fields: [txt("descripcion", "¿Qué debe hacer?"), sel("lenguaje", "Lenguaje", PROG)],
    system: C, prompt: (v) => `Escribe código ${v["lenguaje"]} completo y comentado que: ${v["descripcion"]}` },
  { slug: "explicador-codigo", name: "Explicador de código", category: "programacion", icon: BookOpenCheck, kind: "ai", minRank: 0,
    description: "Explica paso a paso qué hace un código.", instructions: "Pega el código.",
    fields: [txt("codigo", "Código"), sel("nivel", "Nivel", ["Principiante", "Intermedio", "Avanzado"], "Intermedio")],
    system: C, prompt: (v) => `Explica para nivel ${v["nivel"]?.toLowerCase()} qué hace este código, línea a línea donde importe:\n\n${v["codigo"]}` },
  { slug: "depurador", name: "Depurador", category: "programacion", icon: Bug, kind: "ai", minRank: 1,
    description: "Encuentra y corrige errores en tu código.", instructions: "Pega el código y, si lo tienes, el error.",
    fields: [txt("codigo", "Código"), txt("error", "Error o comportamiento inesperado (opcional)", "", false)],
    system: C, prompt: (v) => `Encuentra los errores y devuelve el código corregido con explicación.\n\nCódigo:\n${v["codigo"]}\n\nError: ${v["error"] || "no indicado"}` },
  { slug: "asistente-html", name: "Asistente HTML", category: "programacion", icon: FileCode2, kind: "ai", minRank: 0,
    description: "Estructuras HTML semánticas y accesibles.", instructions: "Describe la página o sección.",
    fields: [txt("pedido", "¿Qué necesitas?")], system: C, prompt: (v) => `HTML5 semántico y accesible para: ${v["pedido"]}` },
  { slug: "asistente-css", name: "Asistente CSS", category: "programacion", icon: Paintbrush, kind: "ai", minRank: 0,
    description: "Estilos CSS modernos y responsive.", instructions: "Describe el diseño o pega tu CSS.",
    fields: [txt("pedido", "¿Qué necesitas?")], system: C, prompt: (v) => `CSS moderno y responsive para: ${v["pedido"]}` },
  { slug: "asistente-js", name: "Asistente JavaScript", category: "programacion", icon: Braces, kind: "ai", minRank: 0,
    description: "Resuelve tareas en JavaScript moderno.", instructions: "Describe la tarea.",
    fields: [txt("pedido", "¿Qué necesitas?")], system: C, prompt: (v) => `JavaScript moderno (ES2023+) para: ${v["pedido"]}` },
  { slug: "generador-componentes", name: "Generador de componentes", category: "programacion", icon: Component, kind: "ai", minRank: 2,
    description: "Componentes de interfaz listos para usar.", instructions: "Describe el componente y el framework.",
    fields: [txt("componente", "Componente"), sel("framework", "Framework", ["React + Tailwind", "Vue", "Svelte", "HTML + CSS", "Angular"])],
    system: C, prompt: (v) => `Crea un componente ${v["framework"]} completo, accesible y responsive: ${v["componente"]}` },
  { slug: "analizador-errores", name: "Analizador de errores", category: "programacion", icon: AlertTriangle, kind: "ai", minRank: 0,
    description: "Interpreta mensajes de error y stack traces.", instructions: "Pega el error completo.",
    fields: [txt("error", "Mensaje de error / stack trace")], system: C, prompt: (v) => `Explica la causa probable de este error y cómo solucionarlo paso a paso:\n\n${v["error"]}` },
  { slug: "generador-documentacion", name: "Generador de documentación", category: "programacion", icon: FileStack, kind: "ai", minRank: 2,
    description: "README, JSDoc y documentación técnica.", instructions: "Pega el código o describe el proyecto.",
    fields: [txt("codigo", "Código o descripción"), sel("tipo", "Tipo", ["README", "Comentarios JSDoc/Docstrings", "Documentación de API", "Guía de uso"])],
    system: C, prompt: (v) => `Genera ${v["tipo"]} para:\n\n${v["codigo"]}` },

  // IMÁGENES
  { slug: "generador-imagenes", name: "Generador de imágenes", category: "imagenes", icon: ImagePlus, kind: "image-gen", minRank: 0,
    description: "Crea imágenes reales con IA a partir de texto.", instructions: "Describe la imagen con detalle: sujeto, estilo, luz y encuadre.",
    fields: [txt("prompt", "Descripción de la imagen", "Ej.: ciudad futurista al atardecer, estilo cinematográfico")] },
  { slug: "analizador-imagenes", name: "Analizador de imágenes", category: "imagenes", icon: ScanEye, kind: "vision", minRank: 0,
    description: "Analiza una imagen y responde preguntas sobre ella.", instructions: "Sube una imagen y escribe tu pregunta.",
    fields: [txt("pregunta", "Pregunta", "¿Qué quieres saber de la imagen?", false)],
    system: "Eres un analista visual experto. Describe con precisión lo que realmente se ve; si algo no es visible o es dudoso, dilo.", prompt: (v) => v["pregunta"] || "Analiza esta imagen en detalle." },
  { slug: "reconocimiento", name: "Reconocimiento de contenido", category: "imagenes", icon: ScanSearch, kind: "vision", minRank: 0,
    description: "Identifica objetos, personas, textos y escenas.", instructions: "Sube una imagen.",
    system: "Identifica y enumera objetos, escenas, textos visibles y elementos relevantes. Indica tu nivel de confianza.", prompt: () => "Enumera todo lo que reconoces en esta imagen, agrupado por tipo." },
  { slug: "ocr", name: "OCR (extraer texto)", category: "imagenes", icon: ScanText, kind: "vision", minRank: 0,
    description: "Extrae el texto de fotos, capturas y documentos.", instructions: "Sube una imagen con texto.",
    system: "Eres un motor OCR. Transcribe exactamente el texto visible, respetando saltos de línea y tablas en Markdown. No inventes texto ilegible: márcalo como [ilegible].", prompt: () => "Transcribe todo el texto de esta imagen." },
  { slug: "descripcion-automatica", name: "Descripción automática", category: "imagenes", icon: Captions, kind: "vision", minRank: 0,
    description: "Texto alternativo y descripciones para redes o SEO.", instructions: "Sube una imagen.",
    system: "Generas descripciones de imágenes accesibles y útiles.", prompt: () => "Devuelve: 1) texto alternativo (máx. 125 caracteres), 2) descripción detallada, 3) 10 etiquetas." },
  { slug: "conversor-imagenes", name: "Conversión de formatos", category: "imagenes", icon: ImageDown, kind: "local", minRank: 0,
    description: "Convierte imágenes a PNG, JPG o WebP en tu dispositivo.", instructions: "Sube una o varias imágenes, elige formato y calidad." },
  { slug: "creador-gif", name: "Creador de GIF y vídeo", category: "imagenes", icon: Film, kind: "local", minRank: 0,
    description: "Crea GIF animados o WebM gratis desde vídeo o imágenes, hasta 60 fps.", instructions: "Sube un vídeo o varias imágenes, elige fps, cuadros y tamaño." },

  // PRODUCTIVIDAD
  { slug: "generador-documentos", name: "Generador de documentos", category: "productividad", icon: FileSignature, kind: "ai", minRank: 1,
    description: "Contratos, cartas, propuestas y más.", instructions: "Elige el tipo y describe el contenido.",
    fields: [sel("tipo", "Tipo", ["Carta formal", "Propuesta comercial", "Acta de reunión", "Currículum", "Política interna", "Plan de proyecto"]), txt("detalles", "Detalles")],
    system: W, prompt: (v) => `Redacta un/a ${v["tipo"]} completo/a con estos detalles:\n${v["detalles"]}` },
  { slug: "organizador-tareas", name: "Organizador de tareas", category: "productividad", icon: ListTodo, kind: "ai", minRank: 0,
    description: "Prioriza y organiza tus pendientes.", instructions: "Escribe tus tareas, una por línea.",
    fields: [txt("tareas", "Tareas", "Una por línea")], system: W, prompt: (v) => `Organiza estas tareas por prioridad (matriz urgente/importante), estima tiempos y propone un orden:\n${v["tareas"]}` },
  { slug: "planificador", name: "Planificador", category: "productividad", icon: CalendarClock, kind: "ai", minRank: 0,
    description: "Planes diarios, semanales o de estudio.", instructions: "Describe tu objetivo y disponibilidad.",
    fields: [txt("objetivo", "Objetivo"), line("tiempo", "Tiempo disponible", "Ej.: 2 horas al día durante 4 semanas")],
    system: W, prompt: (v) => `Crea un plan detallado en tabla para: ${v["objetivo"]}. Disponibilidad: ${v["tiempo"]}` },
  { slug: "generador-tablas", name: "Generador de tablas", category: "productividad", icon: Table2, kind: "ai", minRank: 0,
    description: "Convierte información en tablas ordenadas.", instructions: "Describe la tabla o pega datos desordenados.",
    fields: [txt("datos", "Datos o descripción")], system: W, prompt: (v) => `Crea una tabla Markdown clara con:\n${v["datos"]}` },
  { slug: "analizador-datos", name: "Analizador de datos", category: "productividad", icon: BarChart3, kind: "document", minRank: 2, accept: ".csv,.tsv,.json,.txt,.xlsx",
    description: "Analiza CSV/JSON: tendencias, totales y conclusiones.", instructions: "Sube un archivo CSV o JSON, o pega los datos.",
    fields: [txt("pregunta", "¿Qué quieres saber?", "Ej.: ¿cuál es el producto más vendido?", false)],
    system: "Eres un analista de datos. Calcula con cuidado a partir de los datos reales proporcionados; muestra tablas y explica los cálculos.", prompt: (v) => v["pregunta"] || "Analiza estos datos: resumen, estadísticas clave, tendencias y anomalías." },
  { slug: "generador-informes", name: "Generador de informes", category: "productividad", icon: ClipboardList, kind: "ai", minRank: 2,
    description: "Informes estructurados con conclusiones.", instructions: "Pega la información base.",
    fields: [line("titulo", "Título del informe"), txt("info", "Información base")],
    system: W, prompt: (v) => `Escribe un informe profesional titulado "${v["titulo"]}" con resumen ejecutivo, análisis, conclusiones y recomendaciones:\n${v["info"]}` },
  { slug: "creador-listas", name: "Creador de listas", category: "productividad", icon: ListChecks, kind: "ai", minRank: 0,
    description: "Checklists y listas para cualquier cosa.", instructions: "¿Para qué es la lista?",
    fields: [txt("para", "Lista para", "Ej.: mudanza a otra ciudad")], system: W, prompt: (v) => `Crea una checklist completa y agrupada para: ${v["para"]}` },
  { slug: "calculadora", name: "Calculadora avanzada", category: "productividad", icon: Calculator, kind: "local", minRank: 0,
    description: "Expresiones, funciones científicas y porcentajes.", instructions: "Escribe una expresión como sqrt(2)*sin(pi/4) + 15%." },

  // INVESTIGACIÓN
  { slug: "buscador-web", name: "Buscador web real", category: "investigacion", icon: Search, kind: "search", minRank: 0,
    description: "Busca en internet en tiempo real y responde con fuentes.", instructions: "Escribe tu búsqueda.",
    fields: [line("consulta", "Búsqueda", "Ej.: últimas noticias de energía solar")],
    system: "Busca en la web y responde en español con datos actuales. Cita las fuentes con enlaces.", prompt: (v) => v["consulta"] ?? "" },
  { slug: "resumen-paginas", name: "Resumen de páginas", category: "investigacion", icon: Globe, kind: "url", minRank: 0,
    description: "Lee una página web real y la resume.", instructions: "Pega la dirección (URL) de la página.",
    fields: [{ name: "url", label: "URL", type: "url", placeholder: "https://...", required: true }, sel("formato", "Formato", ["Resumen en viñetas", "Resumen detallado", "Puntos clave y datos"])],
    system: "Resume fielmente el contenido real de la página proporcionada. No añadas información que no esté en ella.", prompt: (v) => `Haz un ${v["formato"]?.toLowerCase()} de la página ${v["url"]}` },
  { slug: "comparador", name: "Comparador de información", category: "investigacion", icon: GitCompare, kind: "search", minRank: 1,
    description: "Compara productos, ideas o datos con fuentes reales.", instructions: "Indica qué comparar.",
    fields: [line("a", "Elemento A"), line("b", "Elemento B"), line("criterios", "Criterios (opcional)", "Precio, rendimiento...", false)],
    system: "Busca información actual en la web y compara de forma objetiva en una tabla. Cita fuentes.", prompt: (v) => `Compara ${v["a"]} vs ${v["b"]}${v["criterios"] ? ` según: ${v["criterios"]}` : ""}.` },
  { slug: "investigacion", name: "Investigación con fuentes", category: "investigacion", icon: Library, kind: "search", minRank: 2,
    description: "Informe de investigación con referencias verificables.", instructions: "Escribe el tema a investigar.",
    fields: [txt("tema", "Tema")],
    system: "Eres un investigador riguroso. Busca varias fuentes en la web, contrasta y escribe un informe con referencias numeradas y enlaces.", prompt: (v) => `Investiga a fondo: ${v["tema"]}` },
  { slug: "analizador-documentos", name: "Analizador de documentos", category: "investigacion", icon: FileSearch, kind: "document", minRank: 0, accept: ".pdf,.txt,.md,.html,.htm,.csv,.json,.xml,.js,.ts,.py,.css",
    description: "Lee PDF, HTML, TXT y más y responde sobre su contenido.", instructions: "Sube un documento y pregunta lo que quieras.",
    fields: [txt("pregunta", "Pregunta", "Ej.: resume el documento", false)],
    system: "Responde basándote solo en el documento proporcionado. Si la respuesta no está en él, dilo.", prompt: (v) => v["pregunta"] || "Resume el documento y extrae los puntos clave." },
  { slug: "extractor", name: "Extractor de información", category: "investigacion", icon: Filter, kind: "url", minRank: 1,
    description: "Extrae datos concretos (precios, correos, fechas…) de una web.", instructions: "Pega la URL y qué datos extraer.",
    fields: [{ name: "url", label: "URL", type: "url", placeholder: "https://...", required: true }, line("datos", "¿Qué extraer?", "Ej.: nombres de productos y precios")],
    system: "Extrae únicamente datos presentes en la página proporcionada. Devuelve una tabla Markdown.", prompt: (v) => `Extrae de ${v["url"]}: ${v["datos"]}` },

  // EXTRAS
  { slug: "formateador-json", name: "Formateador JSON", category: "extras", icon: FileJson, kind: "local", minRank: 0,
    description: "Valida, formatea y minifica JSON.", instructions: "Pega tu JSON." },
  { slug: "generador-qr", name: "Generador QR", category: "extras", icon: QrCode, kind: "local", minRank: 0,
    description: "Códigos QR descargables en PNG o SVG.", instructions: "Escribe un texto o enlace." },
  { slug: "detector-idioma", name: "Detector de idioma", category: "extras", icon: LangIcon, kind: "ai", minRank: 0,
    description: "Detecta el idioma de cualquier texto.", instructions: "Pega un texto.",
    fields: [txt("texto", "Texto")], system: "Detecta el idioma. Responde: idioma, código ISO 639-1, confianza y variante regional si aplica.", prompt: (v) => v["texto"] ?? "" },
  { slug: "validador-url", name: "Validador de URL", category: "extras", icon: Link2, kind: "local", minRank: 0,
    description: "Comprueba la estructura de una URL y sus partes.", instructions: "Pega una o varias URLs, una por línea." },
  { slug: "conversor-unidades", name: "Conversor de unidades", category: "extras", icon: Ruler, kind: "local", minRank: 0,
    description: "Longitud, peso, temperatura, datos y más.", instructions: "Elige la magnitud y las unidades." },
  { slug: "generador-contrasenas", name: "Generador de contraseñas", category: "extras", icon: KeyRound, kind: "local", minRank: 0,
    description: "Contraseñas seguras generadas en tu dispositivo.", instructions: "Elige longitud y tipos de caracteres." },
  { slug: "conversor-texto", name: "Conversor de texto", category: "extras", icon: CaseSensitive, kind: "local", minRank: 0,
    description: "Mayúsculas, slug, Base64, URL encode y más.", instructions: "Pega un texto y elige la conversión." },
  { slug: "analizador-archivos", name: "Analizador de archivos", category: "extras", icon: FileQuestion, kind: "local", minRank: 0,
    description: "Tipo, tamaño, huella SHA-256 y contenido de un archivo.", instructions: "Sube cualquier archivo; no sale de tu dispositivo." },
];

export const toolBySlug = (slug: string) => TOOLS.find((t) => t.slug === slug);

export const KIND_LABEL: Record<ToolKind, string> = {
  ai: "IA",
  search: "Web en vivo",
  url: "Lee webs",
  vision: "Visión",
  document: "Documentos",
  "image-gen": "Imagen IA",
  local: "En tu dispositivo",
};
