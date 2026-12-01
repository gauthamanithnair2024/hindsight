import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

export const useSuperAdmin = () => {
  const { user } = useAuth();
  
  return useQuery({
    queryKey: ['super-admin-check', user?.id],
    queryFn: async () => {
      if (!user?.id) return false;
      const { data } = await supabase
        .from('profiles')
        .select('SUPER_ADMIN')
        .eq('id', user.id)
        .maybeSingle();
      return data?.SUPER_ADMIN || false;
    },
    enabled: !!user?.id
  });
};