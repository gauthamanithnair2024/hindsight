
-- Create a table for tags
CREATE TABLE public.tags (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users NOT NULL,
  name TEXT NOT NULL,
  color TEXT DEFAULT '#6366f1',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(user_id, name)
);

-- Create a junction table for account-tag relationships
CREATE TABLE public.account_tags (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  account_id UUID REFERENCES public.social_accounts(id) ON DELETE CASCADE NOT NULL,
  tag_id UUID REFERENCES public.tags(id) ON DELETE CASCADE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(account_id, tag_id)
);

-- Add Row Level Security (RLS) to ensure users can only see their own tags
ALTER TABLE public.tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.account_tags ENABLE ROW LEVEL SECURITY;

-- Create policies for tags table
CREATE POLICY "Users can view their own tags" 
  ON public.tags 
  FOR SELECT 
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own tags" 
  ON public.tags 
  FOR INSERT 
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own tags" 
  ON public.tags 
  FOR UPDATE 
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own tags" 
  ON public.tags 
  FOR DELETE 
  USING (auth.uid() = user_id);

-- Create policies for account_tags table
CREATE POLICY "Users can view account tags for their accounts" 
  ON public.account_tags 
  FOR SELECT 
  USING (
    EXISTS (
      SELECT 1 FROM public.social_accounts 
      WHERE id = account_id AND client_id = auth.uid()
    )
  );

CREATE POLICY "Users can create tags for their accounts" 
  ON public.account_tags 
  FOR INSERT 
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.social_accounts 
      WHERE id = account_id AND client_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete tags from their accounts" 
  ON public.account_tags 
  FOR DELETE 
  USING (
    EXISTS (
      SELECT 1 FROM public.social_accounts 
      WHERE id = account_id AND client_id = auth.uid()
    )
  );

-- Create trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION public.update_tags_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_tags_timestamp
  BEFORE UPDATE ON public.tags
  FOR EACH ROW EXECUTE FUNCTION public.update_tags_updated_at();
