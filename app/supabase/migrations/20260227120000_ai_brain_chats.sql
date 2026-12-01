-- AI Brain: chats and messages for chat history
CREATE TABLE IF NOT EXISTS public.ai_brain_chats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL DEFAULT 'New chat',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ai_brain_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chat_id uuid NOT NULL REFERENCES public.ai_brain_chats(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('user', 'assistant')),
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ai_brain_chats_user_id ON public.ai_brain_chats(user_id);
CREATE INDEX IF NOT EXISTS idx_ai_brain_chats_updated_at ON public.ai_brain_chats(updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_brain_messages_chat_id ON public.ai_brain_messages(chat_id);
CREATE INDEX IF NOT EXISTS idx_ai_brain_messages_created_at ON public.ai_brain_messages(chat_id, created_at);

ALTER TABLE public.ai_brain_chats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_brain_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY ai_brain_chats_select_own ON public.ai_brain_chats
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY ai_brain_chats_insert_own ON public.ai_brain_chats
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY ai_brain_chats_update_own ON public.ai_brain_chats
  FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY ai_brain_chats_delete_own ON public.ai_brain_chats
  FOR DELETE USING (auth.uid() = user_id);

CREATE POLICY ai_brain_messages_select_own ON public.ai_brain_messages
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.ai_brain_chats c WHERE c.id = chat_id AND c.user_id = auth.uid())
  );
CREATE POLICY ai_brain_messages_insert_own ON public.ai_brain_messages
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM public.ai_brain_chats c WHERE c.id = chat_id AND c.user_id = auth.uid())
  );

-- Trigger to bump chat updated_at when a message is inserted
CREATE OR REPLACE FUNCTION public.ai_brain_chat_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE public.ai_brain_chats SET updated_at = now() WHERE id = NEW.chat_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS ai_brain_messages_updated_at ON public.ai_brain_messages;
CREATE TRIGGER ai_brain_messages_updated_at
  AFTER INSERT ON public.ai_brain_messages
  FOR EACH ROW EXECUTE FUNCTION public.ai_brain_chat_updated_at();
