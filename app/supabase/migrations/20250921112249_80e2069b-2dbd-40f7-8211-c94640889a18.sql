-- Create banner_messages table
CREATE TABLE public.banner_messages (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  message_type TEXT NOT NULL DEFAULT 'info' CHECK (message_type IN ('info', 'warning', 'error', 'success')),
  target_origin TEXT, -- NULL means all users, specific origin targets that group
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by_admin_id UUID NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  expires_at TIMESTAMP WITH TIME ZONE -- NULL means no expiration
);

-- Enable Row Level Security
ALTER TABLE public.banner_messages ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Admins can manage banner messages" 
ON public.banner_messages 
FOR ALL 
TO authenticated
USING (is_admin(auth.uid()))
WITH CHECK (is_admin(auth.uid()));

CREATE POLICY "Users can view active banner messages for their origin" 
ON public.banner_messages 
FOR SELECT 
TO authenticated
USING (
  is_active = true 
  AND (expires_at IS NULL OR expires_at > now())
  AND (
    target_origin IS NULL 
    OR target_origin = (
      SELECT origin FROM public.profiles WHERE id = auth.uid()
    )
  )
);

-- Create trigger for automatic timestamp updates
CREATE TRIGGER update_banner_messages_updated_at
BEFORE UPDATE ON public.banner_messages
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();