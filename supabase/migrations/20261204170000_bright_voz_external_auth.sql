-- Bright Voz stores identities from Bright Mind Union's Auth project.
-- The Edge Function validates those identities against the original project,
-- so these UUIDs intentionally do not reference auth.users in Bright Voz.
alter table public.voice_conversations
  drop constraint if exists voice_conversations_user_id_fkey;

alter table public.voice_messages
  drop constraint if exists voice_messages_user_id_fkey;
