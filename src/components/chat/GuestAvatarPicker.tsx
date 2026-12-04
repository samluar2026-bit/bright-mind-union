import { Bot, Cat, Check, Compass, Dog, Ghost, Rocket, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LogoMark } from "@/components/brand/Logo";
import { guestAvatarIds, type GuestAvatarId } from "@/lib/guest-storage";

export const guestAvatars: Record<GuestAvatarId, { label: string; icon: LucideIcon; color: string }> = {
  robot: { label: "Robot", icon: Bot, color: "text-primary bg-primary/10" },
  cat: { label: "Gato", icon: Cat, color: "text-success bg-success/10" },
  rocket: { label: "Cohete", icon: Rocket, color: "text-neon bg-neon/10" },
  dog: { label: "Perro", icon: Dog, color: "text-warning bg-warning/10" },
  ghost: { label: "Fantasma", icon: Ghost, color: "text-foreground bg-muted" },
  compass: { label: "Explorador", icon: Compass, color: "text-electric bg-electric/10" },
};

export function GuestAvatar({ avatar, className = "h-9 w-9" }: { avatar: GuestAvatarId; className?: string }) {
  const { icon: Icon, color } = guestAvatars[avatar];
  return <span className={`inline-flex shrink-0 items-center justify-center rounded-full ${color} ${className}`}><Icon aria-hidden="true" className="h-3/5 w-3/5" /></span>;
}

export function GuestAvatarPicker({ selected, onSelect, onEnter, ready }: {
  selected: GuestAvatarId; onSelect: (avatar: GuestAvatarId) => void; onEnter: () => void; ready: boolean;
}) {
  return <main className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center px-6 py-8 text-center">
    <LogoMark className="mb-4 h-14 w-14" />
    <p className="mb-8 font-display text-lg font-semibold">POWERFUL AI</p>
    <h1 className="font-display text-2xl font-semibold tracking-normal">Elige tu invitado</h1>
    <div role="group" aria-label="Iconos de invitado" className="my-8 grid w-full grid-cols-3 gap-3">
      {guestAvatarIds.map((avatar) => <Button key={avatar} variant="ghost" aria-label={`Elegir ${guestAvatars[avatar].label}`} aria-pressed={selected === avatar} onClick={() => onSelect(avatar)} className={`relative flex h-28 min-w-0 flex-col gap-2 rounded-lg border ${selected === avatar ? "border-primary bg-primary/5" : "border-transparent hover:border-border"}`}>
        <GuestAvatar avatar={avatar} className="h-14 w-14" />
        <span className="text-xs">{guestAvatars[avatar].label}</span>
        {selected === avatar && <Check className="absolute right-2 top-2 h-4 w-4 text-primary" />}
      </Button>)}
    </div>
    <Button variant="brand" className="w-full" disabled={!ready} onClick={onEnter}>Entrar</Button>
    <p className="mt-5 text-xs text-muted-foreground">Conversaciones guardadas en este navegador · Sin cuenta</p>
  </main>;
}