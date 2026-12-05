<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->
- Never reject big inputs for provider size: `src/lib/server/context.server.ts` fits every AI request into the Groq per-request token limit (learned from response headers / 413) by trimming history and reading large docs in parts (map-reduce notes). Why: the key's TPM limit is small and users must be able to send files of any size.
- Chat visual tools use a small Groq decision pass, live Wikimedia results stored with message sources, and compact image IDs in prompts; this preserves model-chosen placement without bloating provider context with image URLs.
- Free chat illustration blocks use inert sanitized SVG images rasterized to PNG in the browser, never executable generated code; this avoids image-gateway charges and isolates untrusted output.
- The welcome overlay is dismissed once per browser session after hydration; this avoids repeated interruptions and server/client storage mismatches.
- Voice calls own their recorder, cancellation and short in-memory history separately from chat; this avoids publishing voice transcripts and leaking microphone capture across screens.
- Call responses reuse the authenticated Groq endpoint and speak with browser speech synthesis; this avoids an additional paid voice provider and preserves quota fallback.
- Gemini (GEMINI_API_KEY, OpenAI-compatible endpoint) is appended silently after all Groq models in `runEngine`; it gets the identical prompt so the persona never changes, and exhaustion keeps the same wait/resume flow.
- Guest access is a public text-only trial using a CSRF-protected server function; predefined SVG avatars partition browser-local conversation history, never authentication or permissions. Read storage after hydration and never create anonymous auth accounts or access account data, paid tools or protected routes, so guests remain isolated without needing an account.

- tsconfig keeps exactOptionalPropertyTypes and noPropertyAccessFromIndexSignature off; existing chat/AI/music code relies on loose optional and index access, and the strict flags blocked the build.
