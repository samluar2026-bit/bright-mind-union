import { z } from "zod";

// Guests supply conversation text only, never a user ID, system prompt or plan.
export const GuestChatInput = z.object({
  messages: z.array(z.object({
    role: z.enum(["user", "assistant"]),
    content: z.string().trim().min(1),
  }).strict()).min(1).max(40),
}).strict().refine((input) => input.messages.at(-1)?.role === "user", {
  message: "El último mensaje debe ser del usuario.",
});

export type GuestMessage = z.infer<typeof GuestChatInput>["messages"][number];