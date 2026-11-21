import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { MessageSquare } from "lucide-react";
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator } from "@/components/ui/command";
import { TOOLS } from "@/lib/tools";
import { APP_NAV, PUBLIC_NAV, EXTRA_PAGES, ADMIN_NAV } from "./nav";
import { useAuth } from "@/hooks/use-auth";
import { useIsAdmin } from "@/lib/queries";
import { supabase } from "@/integrations/supabase/client";

export function GlobalSearch({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data: isAdmin } = useIsAdmin();
  const [q, setQ] = useState("");
  const convs = useQuery({
    queryKey: ["search-convs", user?.id, q],
    enabled: !!user && open,
    queryFn: async () => {
      let query = supabase.from("conversations").select("id,title").order("updated_at", { ascending: false }).limit(8);
      if (q.trim()) query = query.ilike("title", `%${q.trim()}%`);
      const { data } = await query;
      return data ?? [];
    },
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      }
      if (e.altKey && e.key.toLowerCase() === "n") {
        e.preventDefault();
        navigate({ to: "/chat" });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange, navigate]);

  const go = (to: string) => {
    onOpenChange(false);
    navigate({ to });
  };
  const pages = user ? [...APP_NAV, ...EXTRA_PAGES, ...PUBLIC_NAV.slice(2, 3), ...(isAdmin ? ADMIN_NAV : [])] : [...PUBLIC_NAV, ...EXTRA_PAGES];

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput placeholder="Buscar páginas, herramientas o chats…" value={q} onValueChange={setQ} />
      <CommandList>
        <CommandEmpty>Sin resultados.</CommandEmpty>
        {user && (convs.data?.length ?? 0) > 0 && (
          <CommandGroup heading="Conversaciones">
            {convs.data!.map((c) => (
              <CommandItem key={c.id} value={`chat ${c.title} ${c.id}`} onSelect={() => { onOpenChange(false); navigate({ to: "/chat/$threadId", params: { threadId: c.id } }); }}>
                <MessageSquare className="mr-2 h-4 w-4" /> {c.title}
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        <CommandGroup heading="Páginas">
          {pages.map((p) => (
            <CommandItem key={p.to} value={`page ${p.label}`} onSelect={() => go(p.to)}>
              <p.icon className="mr-2 h-4 w-4" /> {p.label}
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="Herramientas">
          {TOOLS.map((t) => (
            <CommandItem key={t.slug} value={`tool ${t.name} ${t.description}`} onSelect={() => { onOpenChange(false); navigate({ to: "/tools/$slug", params: { slug: t.slug } }); }}>
              <t.icon className="mr-2 h-4 w-4" /> {t.name}
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
