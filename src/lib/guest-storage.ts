import { z } from "zod";
import type { GuestMessage } from "@/lib/guest-chat";

export const guestAvatarIds = ["robot", "cat", "rocket", "dog", "ghost", "compass"] as const;
export type GuestAvatarId = typeof guestAvatarIds[number];
export const GUEST_STORAGE_KEY = "powerful-ai:guest-profiles:v1";

const threadSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  messages: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string() }).strict()),
}).strict();
const storeSchema = z.object({
  version: z.literal(1),
  selectedAvatar: z.enum(guestAvatarIds),
  profiles: z.record(z.enum(guestAvatarIds), z.object({
    activeId: z.string(), threads: z.array(threadSchema),
  }).strict()),
}).strict();
export type GuestStore = z.infer<typeof storeSchema>;

export function emptyGuestStore(): GuestStore {
  return { version: 1, selectedAvatar: "robot", profiles: {} };
}

export function readGuestStore(storage: Pick<Storage, "getItem">): GuestStore {
  const raw = storage.getItem(GUEST_STORAGE_KEY);
  if (!raw) return emptyGuestStore();
  try {
    const parsed = storeSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : emptyGuestStore();
  } catch { return emptyGuestStore(); }
}

export function writeGuestStore(storage: Pick<Storage, "setItem">, store: GuestStore): boolean {
  try { storage.setItem(GUEST_STORAGE_KEY, JSON.stringify(store)); return true; }
  catch { return false; }
}

export function createGuestThread(store: GuestStore, avatar: GuestAvatarId, id: string): GuestStore {
  const profile = store.profiles[avatar];
  return { ...store, selectedAvatar: avatar, profiles: { ...store.profiles, [avatar]: {
    activeId: id,
    threads: [{ id, title: "Nueva conversación", messages: [] }, ...(profile?.threads ?? [])],
  } } };
}

export function updateGuestMessages(store: GuestStore, avatar: GuestAvatarId, id: string, messages: GuestMessage[]): GuestStore {
  const profile = store.profiles[avatar];
  if (!profile) return store;
  const title = messages.find((message) => message.role === "user")?.content.slice(0, 60) || "Nueva conversación";
  return { ...store, profiles: { ...store.profiles, [avatar]: {
    ...profile, threads: profile.threads.map((thread) => thread.id === id ? { ...thread, title, messages } : thread),
  } } };
}

export function selectGuestThread(store: GuestStore, avatar: GuestAvatarId, id: string): GuestStore {
  const profile = store.profiles[avatar];
  if (!profile?.threads.some((thread) => thread.id === id)) return store;
  return { ...store, profiles: { ...store.profiles, [avatar]: { ...profile, activeId: id } } };
}

export function deleteGuestThread(store: GuestStore, avatar: GuestAvatarId, id: string): GuestStore {
  const profile = store.profiles[avatar];
  if (!profile) return store;
  const threads = profile.threads.filter((thread) => thread.id !== id);
  return { ...store, profiles: { ...store.profiles, [avatar]: {
    activeId: profile.activeId === id ? (threads[0]?.id ?? "") : profile.activeId, threads,
  } } };
}