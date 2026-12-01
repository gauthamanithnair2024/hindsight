-- Create admin_tags table for admin-created tags
CREATE TABLE public.admin_tags (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT '#6366f1',
  description TEXT,
  created_by_admin_id UUID NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(name, created_by_admin_id)
);

-- Create admin_client_tags junction table for assigning tags to clients
CREATE TABLE public.admin_client_tags (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  admin_tag_id UUID NOT NULL REFERENCES public.admin_tags(id) ON DELETE CASCADE,
  client_id UUID NOT NULL,
  assigned_by_admin_id UUID NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(admin_tag_id, client_id)
);

-- Enable RLS on both tables
ALTER TABLE public.admin_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_client_tags ENABLE ROW LEVEL SECURITY;

-- RLS policies for admin_tags
CREATE POLICY "Admins can manage admin tags"
ON public.admin_tags
FOR ALL
TO authenticated
USING (is_admin(auth.uid()))
WITH CHECK (is_admin(auth.uid()));

-- RLS policies for admin_client_tags  
CREATE POLICY "Admins can manage client tag assignments"
ON public.admin_client_tags
FOR ALL
TO authenticated
USING (is_admin(auth.uid()))
WITH CHECK (is_admin(auth.uid()));

-- Add updated_at trigger for admin_tags
CREATE TRIGGER update_admin_tags_updated_at
    BEFORE UPDATE ON public.admin_tags
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();