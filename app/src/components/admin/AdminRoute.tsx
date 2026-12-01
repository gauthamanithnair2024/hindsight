import { Navigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { useQuery } from '@tanstack/react-query';
import LoadingSpinner from '@/components/ui/loading';

interface AdminRouteProps {
  children: React.ReactNode;
}

const AdminRoute = ({ children }: AdminRouteProps) => {
  const { isAuthenticated, isLoading, user } = useAuth();
  
  const { data: isAdmin, isLoading: adminLoading } = useQuery({
    queryKey: ['admin-check', user?.id],
    queryFn: async () => {
      if (!user?.id) return false;
      const { data } = await supabase
        .from('profiles')
        .select('is_admin, SUPER_ADMIN')
        .eq('id', user.id)
        .single();
      return data?.is_admin || data?.SUPER_ADMIN || false;
    },
    enabled: !!user?.id
  });

  if (isLoading || adminLoading) {
    return (
      <LoadingSpinner 
        variant="full-page" 
        size="lg" 
        message="Checking permissions..." 
      />
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (!isAdmin) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
};

export default AdminRoute;