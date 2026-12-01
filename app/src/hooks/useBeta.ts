import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

export const useBeta = () => {
  const { user } = useAuth();
  
  return useQuery({
    queryKey: ['beta-check', user?.id],
    queryFn: async () => {
      if (!user?.id) return false;
      const { data } = await supabase
        .from('profiles')
        .select('BETA')
        .eq('id', user.id)
        .maybeSingle();
      return data?.["BETA"] || false;
    },
    enabled: !!user?.id
  });
};