import { Navigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useBeta } from '@/hooks/useBeta';
import LoadingSpinner from '@/components/ui/loading';

interface BetaRouteProps {
  children: React.ReactNode;
}

const BetaRoute = ({ children }: BetaRouteProps) => {
  const { isAuthenticated, isLoading, user } = useAuth();
  
  const { data: isBeta, isLoading: betaLoading } = useBeta();

  if (isLoading || betaLoading) {
    return (
      <LoadingSpinner 
        variant="full-page" 
        size="lg" 
        message="Checking beta access..." 
      />
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (!isBeta) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
};

export default BetaRoute;