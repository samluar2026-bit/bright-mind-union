import { createFileRoute, Outlet } from "@tanstack/react-router";
import { ChatPage } from "@/components/chat/ChatPage";

// The chat lives in this layout so an answer keeps streaming when a new conversation gets its URL.
export const Route = createFileRoute("/_authenticated/chat")({
  component: () => (
    <>
      <ChatPage />
      <Outlet />
    </>
  ),
});
