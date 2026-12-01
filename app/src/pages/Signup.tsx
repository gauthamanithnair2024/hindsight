
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import SignupForm from '@/components/auth/SignupForm';
import { useEffect, useState } from 'react';

const Signup = () => {
  const navigate = useNavigate();
  const { signup, isAuthenticated, isLoading } = useAuth();
  const [signupSuccess, setSignupSuccess] = useState(false);

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/dashboard', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  useEffect(() => {
    if (signupSuccess) {
      const timer = setTimeout(() => {
        navigate('/login', { replace: true });
      }, 5000);

      return () => clearTimeout(timer);
    }
  }, [signupSuccess, navigate]);

  const handleSignup = async (email: string, password: string, name: string) => {
    try {
      await signup(email, password, name);
      setSignupSuccess(true);
      // Don't navigate immediately - let user see the confirmation message
    } catch (error) {
      console.error('Signup error:', error);
    }
  };

  return <SignupForm onSignup={handleSignup} isLoading={isLoading} signupSuccess={signupSuccess} />;
};

export default Signup;
