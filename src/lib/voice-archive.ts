const VOICE_ARCHIVE_URL = "https://ewkwmesfcuzkystispxm.supabase.co/functions/v1/voice-archive";
const VOICE_ARCHIVE_KEY = "sb_publishable_xp8u2B1vC91I1sIebef_1w_uotYX7ra";

type VoiceArchiveRequest =
  | { action: "start"; title?: string }
  | { action: "message"; conversationId: string; role: "user" | "assistant"; content: string }
  | { action: "end"; conversationId: string };

type VoiceArchiveResponse = { conversationId: string } | { ok: true };

export async function archiveVoice(
  accessToken: string,
  payload: VoiceArchiveRequest,
): Promise<VoiceArchiveResponse> {
  const response = await fetch(VOICE_ARCHIVE_URL, {
    method: "POST",
    headers: {
      apikey: VOICE_ARCHIVE_KEY,
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const result = await response.json().catch(() => ({})) as Record<string, unknown>;
  if (!response.ok) {
    const reason = typeof result.error === "string" ? result.error : `HTTP ${response.status}`;
    throw new Error(reason);
  }
  return result as VoiceArchiveResponse;
}
