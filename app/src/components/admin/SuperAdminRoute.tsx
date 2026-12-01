import { Navigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { useQuery } from '@tanstack/react-query';
import LoadingSpinner from '@/components/ui/loading';

interface SuperAdminRouteProps {
  children: React.ReactNode;
}

const SuperAdminRoute = ({ children }: SuperAdminRouteProps) => {
  const { isAuthenticated, isLoading, user } = useAuth();
  
  const { data: isSuperAdmin, isLoading: superAdminLoading } = useQuery({
    queryKey: ['super-admin-check', user?.id],
    queryFn: async () => {
      if (!user?.id) return false;
      const { data } = await supabase
        .from('profiles')
        .select('SUPER_ADMIN')
        .eq('id', user.id)
        .single();
      return data?.SUPER_ADMIN || false;
    },
    enabled: !!user?.id
  });

  if (isLoading || superAdminLoading) {
    return (
      <LoadingSpinner 
        variant="full-page" 
        size="lg" 
        message="Checking super admin permissions..." 
      />
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (!isSuperAdmin) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
};

export default SuperAdminRoute;