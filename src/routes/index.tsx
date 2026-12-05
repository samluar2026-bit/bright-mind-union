import type React from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Globe, Eye, Code2, ShieldCheck, Zap, FileSearch, RefreshCcw, MessagesSquare, Quote } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LogoMark } from "@/components/brand/Logo";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { PlanGrid } from "@/components/plans/PlanGrid";
import { AdSlot } from "@/components/common/AdSlot";
import { TOOLS, KIND_LABEL } from "@/lib/tools";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "POWERFUL AI — Unleash the power of AI" },
      { name: "description", content: "Chat con IA, búsqueda web real, visión, lectura de documentos y más de 45 herramientas en una sola plataforma." },
      { property: "og:title", content: "POWERFUL AI — Unleash the power of AI" },
      { property: "og:description", content: "Chat con IA, búsqueda web real, visión y más de 45 herramientas de IA en un solo lugar." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});

const FEATURES = [
  { icon: MessagesSquare, title: "Chat avanzado", text: "Conversaciones múltiples con historial, edición, regeneración, Markdown y código resaltado." },
  { icon: Globe, title: "Búsqueda web real", text: "Busca en internet en tiempo real y lee páginas de verdad, con las fuentes citadas." },
  { icon: Eye, title: "Visión", text: "Sube imágenes y la IA las analiza, reconoce objetos y extrae texto (OCR)." },
  { icon: FileSearch, title: "Documentos", text: "Sube PDF, HTML, CSV, JSON o código: la IA lee todo el contenido y lo resume." },
  { icon: RefreshCcw, title: "Siempre disponible", text: "Si un modelo agota su cuota, cambia automáticamente a otro y retoma donde se quedó." },
  { icon: ShieldCheck, title: "Seguro y privado", text: "Tus datos solo son tuyos. Claves protegidas en el servidor y permisos verificados." },
];

const TESTIMONIALS = [
  { name: "Laura M.", role: "Diseñadora", text: "Uso el OCR y el redactor todos los días; me ahorra horas." },
  { name: "Diego R.", role: "Desarrollador", text: "El depurador y el generador de componentes son rapidísimos." },
  { name: "Ana P.", role: "Estudiante", text: "Resumo artículos web y PDF en segundos para estudiar." },
];

const FAQ = [
  { q: "¿Las respuestas de la IA son reales?", a: "Sí. Todas las respuestas las generan modelos de IA reales a través de Groq. Nunca mostramos respuestas simuladas ni búsquedas inventadas." },
  { q: "¿Puede buscar en internet?", a: "Sí. Activa la búsqueda web en el chat o usa las herramientas de investigación: la IA busca en tiempo real y cita las fuentes. También puede leer cualquier página si pegas su enlace." },
  { q: "¿Qué pasa si se agota la cuota de un modelo?", a: "El sistema cambia automáticamente a otro modelo disponible. Si todos están ocupados, verás \"Preparando la respuesta…\" y la respuesta continúa desde donde se quedó en cuanto vuelve la capacidad." },
  { q: "¿Qué archivos puedo subir?", a: "Imágenes (PNG, JPG, WebP, GIF), PDF, HTML, TXT, Markdown, CSV, JSON y archivos de código. El tamaño máximo depende de tu plan." },
  { q: "¿El plan INFINITY es ilimitado?", a: "No prometemos uso literalmente infinito: los proveedores de IA tienen costes y límites reales. INFINITY ofrece los límites más altos que permite nuestra infraestructura." },
  { q: "¿Cómo se activa un plan de pago?", a: "Solo cuando el pago se confirma en nuestro servidor a través de una pasarela segura. Pulsar un botón no activa ningún plan." },
];

function Home() {
  const featured = ["redactor", "buscador-web", "ocr", "generador-codigo", "resumen-paginas", "creador-gif"].map((s) => TOOLS.find((t) => t.slug === s)!);
  return (
    <div>
      {/* HERO */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-hero" />
        <div className="absolute inset-0 grid-lines [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />
        <div className="relative mx-auto flex max-w-[1400px] flex-col items-center px-5 pb-16 pt-10 text-center lg:pb-24 lg:pt-14">
          <div className="relative aspect-square w-full max-w-[340px] sm:max-w-[400px]">
            <div className="absolute inset-[8%] rounded-full border border-glass-border" />
            <div className="absolute inset-[22%] rounded-full border border-dashed border-glass-border" />
            <div className="absolute inset-[30%] rounded-full bg-brand opacity-20 blur-3xl" />
            <div className="absolute inset-0 grid place-items-center">
              <div className="glass grid h-36 w-36 place-items-center rounded-[2.2rem] shadow-glow animate-hero-core sm:h-44 sm:w-44">
                <LogoMark animated className="h-20 w-20 sm:h-24 sm:w-24" />
              </div>
            </div>
            {[
              { icon: MessagesSquare, label: "Chat", pos: "left-0 top-[16%]", x: "60%", y: "80%" },
              { icon: Globe, label: "Web en vivo", pos: "right-0 top-[12%]", x: "-50%", y: "90%" },
              { icon: Eye, label: "Visión", pos: "left-[4%] bottom-[14%]", x: "60%", y: "-90%" },
              { icon: Code2, label: "Código", pos: "right-[2%] bottom-[18%]", x: "-60%", y: "-80%" },
            ].map((c, i) => (
              <span
                key={c.label}
                style={{ "--to-x": c.x, "--to-y": c.y, animationDelay: `${i * 0.08}s` } as React.CSSProperties}
                className={`glass absolute ${c.pos} inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium animate-hero-join`}
              >
                <c.icon className="h-4 w-4 text-neon" /> {c.label}
              </span>
            ))}
          </div>
          <span className="glass mt-6 inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium text-muted-foreground">
            <Zap className="h-3.5 w-3.5 text-neon" /> Chat · Web en vivo · Visión · 45+ herramientas
          </span>
          <h1 className="mt-5 text-4xl font-extrabold leading-[1.05] sm:text-6xl">
            POWERFUL <span className="text-brand">AI</span>
          </h1>
          <p className="mt-3 font-display text-lg font-semibold tracking-[0.25em] text-muted-foreground sm:text-xl">UNLEASH THE POWER OF AI</p>
          <p className="mt-5 max-w-xl text-base text-muted-foreground sm:text-lg">
            Un solo ecosistema con inteligencia artificial real: conversa, busca en internet, analiza imágenes y documentos, programa y crea.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button asChild variant="brand" size="lg"><Link to="/chat">Empezar ahora <ArrowRight /></Link></Button>
            <Button asChild variant="glass" size="lg"><Link to="/tools">Explorar herramientas</Link></Button>
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section className="mx-auto max-w-[1400px] px-5 py-16">
        <h2 className="text-center text-3xl font-bold sm:text-4xl">Todo lo que necesitas, con IA real</h2>
        <p className="mx-auto mt-3 max-w-2xl text-center text-muted-foreground">Funciones conectadas a proveedores reales. Si algo necesita configuración, te lo decimos con claridad.</p>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <div key={f.title} className="glass rounded-2xl p-6 transition hover:-translate-y-0.5">
              <div className="mb-4 grid h-11 w-11 place-items-center rounded-xl bg-brand text-primary-foreground shadow-glow"><f.icon className="h-5 w-5" /></div>
              <h3 className="font-semibold">{f.title}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* TOOLS */}
      <section className="mx-auto max-w-[1400px] px-5 py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-3xl font-bold sm:text-4xl">Herramientas destacadas</h2>
            <p className="mt-2 text-muted-foreground">Escritura, programación, imágenes, productividad e investigación.</p>
          </div>
          <Button asChild variant="outline"><Link to="/tools">Ver las {TOOLS.length} herramientas <ArrowRight /></Link></Button>
        </div>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {featured.map((t) => (
            <Link key={t.slug} to="/tools/$slug" params={{ slug: t.slug }} className="glass group rounded-2xl p-5 transition hover:-translate-y-0.5 hover:border-primary/40">
              <div className="flex items-center justify-between">
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-accent text-accent-foreground"><t.icon className="h-5 w-5" /></div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-neon">{KIND_LABEL[t.kind]}</span>
              </div>
              <h3 className="mt-4 font-semibold">{t.name}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{t.description}</p>
              <span className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-primary group-hover:gap-2 transition-all">Abrir <ArrowRight className="h-4 w-4" /></span>
            </Link>
          ))}
        </div>
      </section>

      <div className="mx-auto max-w-3xl px-5"><AdSlot placement="landing" /></div>

      {/* PLANS */}
      <section className="mx-auto max-w-[1400px] px-5 py-16">
        <h2 className="text-center text-3xl font-bold sm:text-4xl">Planes de suscripción</h2>
        <p className="mx-auto mt-3 max-w-2xl text-center text-muted-foreground">Desde FREE hasta INFINITY. Mensual o anual con descuento.</p>
        <div className="mt-10"><PlanGrid limit={4} /></div>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button asChild variant="brand"><Link to="/plans">Ver los 10 planes</Link></Button>
          <Button asChild variant="outline"><Link to="/pricing">Comparación detallada</Link></Button>
        </div>
      </section>

      {/* TESTIMONIALS */}
      <section className="mx-auto max-w-[1400px] px-5 py-16">
        <h2 className="text-center text-3xl font-bold sm:text-4xl">Lo que se puede lograr</h2>
        <p className="mx-auto mt-2 max-w-xl text-center text-sm text-muted-foreground">Testimonios de ejemplo con fines ilustrativos. No corresponden a usuarios reales.</p>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {TESTIMONIALS.map((t) => (
            <figure key={t.name} className="glass rounded-2xl p-6">
              <span className="mb-3 inline-block rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Ejemplo</span>
              <Quote className="h-5 w-5 text-neon" />
              <blockquote className="mt-2 text-sm">{t.text}</blockquote>
              <figcaption className="mt-4 text-sm font-semibold">{t.name} <span className="font-normal text-muted-foreground">· {t.role}</span></figcaption>
            </figure>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section className="mx-auto max-w-3xl px-5 py-16">
        <h2 className="text-center text-3xl font-bold sm:text-4xl">Preguntas frecuentes</h2>
        <Accordion type="single" collapsible className="glass mt-8 rounded-2xl px-5">
          {FAQ.map((f, i) => (
            <AccordionItem key={i} value={`f${i}`} className={i === FAQ.length - 1 ? "border-b-0" : ""}>
              <AccordionTrigger className="text-left">{f.q}</AccordionTrigger>
              <AccordionContent className="text-muted-foreground">{f.a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </section>

      <section className="mx-auto max-w-[1400px] px-5 pb-20">
        <div className="glass glow-border relative overflow-hidden rounded-3xl px-6 py-12 text-center">
          <div className="absolute inset-0 bg-hero opacity-80" />
          <div className="relative">
            <h2 className="text-3xl font-bold">Desata el poder de la IA hoy</h2>
            <p className="mx-auto mt-2 max-w-lg text-muted-foreground">Crea tu cuenta gratis y empieza en segundos.</p>
            <Button asChild variant="brand" size="lg" className="mt-6"><Link to="/auth" search={{ mode: "signup" }}>Crear cuenta gratis</Link></Button>
          </div>
        </div>
      </section>
    </div>
  );
}
