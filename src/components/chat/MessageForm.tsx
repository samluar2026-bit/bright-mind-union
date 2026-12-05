import { useState } from "react";
import { ClipboardList, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export type MessageFormSpec = {
  title: string;
  description: string;
  recipientLabel: string;
  recipientPlaceholder: string;
  purposeLabel: string;
  purposePlaceholder: string;
  detailsLabel: string;
  detailsPlaceholder: string;
  toneOptions: string[];
  defaultTone: string;
  submitLabel: string;
};

export function extractMessageForm(content: string): { content: string; form: MessageFormSpec | null } {
  const match = content.match(/```bright-message-form\s*([\s\S]*?)```/i);
  if (!match?.[1]) return { content, form: null };
  try {
    const value = JSON.parse(match[1]) as Partial<MessageFormSpec>;
    const valid =
      typeof value.title === "string" &&
      typeof value.description === "string" &&
      typeof value.recipientLabel === "string" &&
      typeof value.recipientPlaceholder === "string" &&
      typeof value.purposeLabel === "string" &&
      typeof value.purposePlaceholder === "string" &&
      typeof value.detailsLabel === "string" &&
      typeof value.detailsPlaceholder === "string" &&
      Array.isArray(value.toneOptions) &&
      value.toneOptions.length >= 3 &&
      value.toneOptions.length <= 5 &&
      value.toneOptions.every((tone) => typeof tone === "string") &&
      typeof value.defaultTone === "string" &&
      value.toneOptions.includes(value.defaultTone) &&
      typeof value.submitLabel === "string";
    if (!valid) return { content: content.replace(match[0], "").trim(), form: null };
    return { content: content.replace(match[0], "").trim(), form: value as MessageFormSpec };
  } catch {
    return { content: content.replace(match[0], "").trim(), form: null };
  }
}

export function MessageFormCard({ spec, onSubmit }: { spec: MessageFormSpec; onSubmit: (prompt: string) => void }) {
  const [recipient, setRecipient] = useState("");
  const [purpose, setPurpose] = useState("");
  const [details, setDetails] = useState("");
  const [tone, setTone] = useState(spec.defaultTone);
  const [submitted, setSubmitted] = useState(false);

  const submit = () => {
    if (!recipient.trim() || !purpose.trim() || submitted) return;
    setSubmitted(true);
    onSubmit(
      `Prepara el mensaje con estos datos del formulario:\nDestinatario: ${recipient.trim()}\nObjetivo: ${purpose.trim()}\nTono: ${tone}\nDetalles adicionales: ${details.trim() || "Ninguno"}. Redacta el mensaje completo y listo para copiar. No vuelvas a mostrar otro formulario.`,
    );
  };

  return (
    <section className="mt-4 rounded-2xl border border-primary/25 bg-card p-4 shadow-sm sm:p-5" aria-label="Formulario para crear un mensaje">
      <div className="mb-4 flex items-start gap-3">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><ClipboardList className="h-5 w-5" /></div>
        <div className="min-w-0">
          <h3 className="font-semibold">{spec.title}</h3>
          <p className="mt-1 text-sm text-muted-foreground">{spec.description}</p>
        </div>
      </div>
      <div className="grid gap-3">
        <label className="grid gap-1.5 text-sm font-medium">
          {spec.recipientLabel}
          <Input value={recipient} onChange={(event) => setRecipient(event.target.value)} placeholder={spec.recipientPlaceholder} maxLength={160} />
        </label>
        <label className="grid gap-1.5 text-sm font-medium">
          {spec.purposeLabel}
          <Textarea value={purpose} onChange={(event) => setPurpose(event.target.value)} placeholder={spec.purposePlaceholder} rows={2} maxLength={700} />
        </label>
        <label className="grid gap-1.5 text-sm font-medium">
          Tono del mensaje
          <select value={tone} onChange={(event) => setTone(event.target.value)} className="h-10 rounded-md border border-input bg-background px-3 text-sm font-normal">
            {spec.toneOptions.map((option) => <option key={option} value={option}>{option}</option>)}
          </select>
        </label>
        <label className="grid gap-1.5 text-sm font-medium">
          {spec.detailsLabel}
          <Textarea value={details} onChange={(event) => setDetails(event.target.value)} placeholder={spec.detailsPlaceholder} rows={2} maxLength={1000} />
        </label>
        <Button type="button" variant="brand" className="w-full gap-2" disabled={!recipient.trim() || !purpose.trim() || submitted} onClick={submit}>
          <Send className="h-4 w-4" /> {submitted ? "Enviado a Bright" : spec.submitLabel}
        </Button>
      </div>
    </section>
  );
}
