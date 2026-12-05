/*
# HINA: private key storage and chat history

1. New schema
- `private` - not exposed through the public API; holds server-only data.

2. New Tables
- `private.app_secrets`
  - `name` (text, primary key) - secret identifier, e.g. XKIRO_API_KEY
  - `value` (text) - secret value
  - `updated_at` (timestamptz)
- `public.hina_conversations`
  - `id` (uuid, primary key)
  - `title` (text) - first prompt, shown in history
  - `created_at`, `updated_at` (timestamptz)
- `public.hina_turns`
  - `id` (uuid, primary key)
  - `conversation_id` (uuid, references hina_conversations, cascade delete)
  - `prompt` (text) - what the user asked
  - `run` (jsonb) - final run record (reasoning, tools, artifacts, answer)
  - `created_at` (timestamptz)

3. New Functions
- `public.hina_secret(secret_name text)` - SECURITY DEFINER reader for private secrets.
  EXECUTE revoked from PUBLIC/anon/authenticated; granted only to service_role
  so only server functions can read it.

4. Security
- RLS enabled on all tables.
- `private.app_secrets`: no policies and no grants for anon/authenticated.
- Chat tables: single-owner app without sign-in, so anon + authenticated get
  CRUD through four separate policies (intentionally shared data).

5. Notes
1. Secret values are never written in migrations; they are inserted separately.
*/

CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;

CREATE TABLE IF NOT EXISTS private.app_secrets (
  name text PRIMARY KEY,
  value text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE private.app_secrets ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.hina_secret(secret_name text)
RETURNS text
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT value FROM private.app_secrets WHERE name = secret_name;
$$;
REVOKE EXECUTE ON FUNCTION public.hina_secret(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.hina_secret(text) TO service_role;

CREATE TABLE IF NOT EXISTS public.hina_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL DEFAULT 'New chat',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.hina_turns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.hina_conversations(id) ON DELETE CASCADE,
  prompt text NOT NULL,
  run jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS hina_turns_conversation_idx ON public.hina_turns(conversation_id, created_at);
CREATE INDEX IF NOT EXISTS hina_conversations_updated_idx ON public.hina_conversations(updated_at DESC);

ALTER TABLE public.hina_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hina_turns ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.hina_conversations TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.hina_turns TO anon, authenticated;

DROP POLICY IF EXISTS "select_conversations" ON public.hina_conversations;
CREATE POLICY "select_conversations" ON public.hina_conversations FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "insert_conversations" ON public.hina_conversations;
CREATE POLICY "insert_conversations" ON public.hina_conversations FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "update_conversations" ON public.hina_conversations;
CREATE POLICY "update_conversations" ON public.hina_conversations FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_conversations" ON public.hina_conversations;
CREATE POLICY "delete_conversations" ON public.hina_conversations FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "select_turns" ON public.hina_turns;
CREATE POLICY "select_turns" ON public.hina_turns FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "insert_turns" ON public.hina_turns;
CREATE POLICY "insert_turns" ON public.hina_turns FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "update_turns" ON public.hina_turns;
CREATE POLICY "update_turns" ON public.hina_turns FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_turns" ON public.hina_turns;
CREATE POLICY "delete_turns" ON public.hina_turns FOR DELETE TO anon, authenticated USING (true);
