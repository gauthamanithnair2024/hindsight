
import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  showReferralModal: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (email: string, password: string, name: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  completeReferralStep: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider = ({ children }: AuthProviderProps) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showReferralModal, setShowReferralModal] = useState(false);
  const { toast } = useToast();

  const checkReferralStatus = async (userId: string) => {
    try {
      const { data: profile, error } = await supabase
        .from('profiles')
        .select('referral_completed')
        .eq('id', userId)
        .single();

      if (error) {
        console.error('Error checking referral status:', error);
        return;
      }

      if (profile && !profile.referral_completed) {
        setShowReferralModal(true);
      }
    } catch (error) {
      console.error('Error checking referral status:', error);
    }
  };

  const checkAndRedirectToDomain = async (userId: string) => {
    try {
      // Get user's profile with origin
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('origin')
        .eq('id', userId)
        .single();

      if (profileError || !profile?.origin) {
        return; // No origin set or error, no redirect needed
      }

      // Import the utility function dynamically to avoid import cycles
      const { shouldRedirectForOrigin } = await import('@/config/whitelabel');
      const { shouldRedirect, targetDomain } = await shouldRedirectForOrigin(profile.origin);

      if (shouldRedirect && targetDomain) {
        console.log(`Redirecting user with origin ${profile.origin} from ${window.location.origin} to ${targetDomain}`);
        
        // Show toast before redirect
        toast({
          title: 'Redirecting...',
          description: `Taking you to your personalized portal at ${targetDomain}`,
        });

        // Redirect after a short delay to allow toast to show
        setTimeout(() => {
          window.location.href = `${targetDomain}${window.location.pathname}${window.location.search}`;
        }, 1500);
      }
    } catch (error) {
      console.error('Error checking domain redirect:', error);
    }
  };

  useEffect(() => {
    // Set up auth state listener
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        console.log('Auth state changed:', event, session?.user?.email);
        setSession(session);
        setUser(session?.user ?? null);
        setIsLoading(false);

        // Check referral status for authenticated users
        if (event === 'SIGNED_IN' && session?.user) {
          setTimeout(() => {
            checkReferralStatus(session.user.id);
            // checkAndRedirectToDomain(session.user.id); // Disabled domain redirection
          }, 500); // Small delay to ensure profile exists
        }

        if (event === 'SIGNED_OUT') {
          setShowReferralModal(false);
        }
      }
    );

    // Get initial session
    const getInitialSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      setSession(session);
      setUser(session?.user ?? null);
      setIsLoading(false);

      // Check referral status for existing authenticated users
      if (session?.user) {
        checkReferralStatus(session.user.id);
        // checkAndRedirectToDomain(session.user.id); // Disabled domain redirection
      }
    };

    getInitialSession();

    return () => subscription.unsubscribe();
  }, []);

  const login = async (email: string, password: string) => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        toast({
          title: 'Login Failed',
          description: error.message,
          variant: 'destructive',
        });
        throw error;
      }

      toast({
        title: 'Welcome back!',
        description: 'You have successfully logged in.',
      });

      console.log('Login successful:', data.user?.email);
      
      // Check for domain redirect after successful login - DISABLED
      // if (data.user) {
      //   setTimeout(() => {
      //     checkAndRedirectToDomain(data.user.id);
      //   }, 1000); // Give time for toast to show
      // }
    } catch (error) {
      console.error('Login error:', error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const signup = async (email: string, password: string, name: string) => {
    setIsLoading(true);
    try {
      // Import the utility functions
      const { getWhitelabelSubdomain, loadWhitelabelConfig } = await import('@/config/whitelabel');
      const subdomainPrefix = getWhitelabelSubdomain();
      
      // Load whitelabel config to get custom domain
      let redirectUrl = 'https://hindsight.social/';
      if (subdomainPrefix) {
        try {
          const whitelabelConfig = await loadWhitelabelConfig();
          const customDomain = whitelabelConfig?.deployment_url || whitelabelConfig?.domain;
          if (customDomain) {
            redirectUrl = customDomain.startsWith('http') ? `${customDomain}/` : `https://${customDomain}/`;
          }
        } catch (error) {
          console.error('Failed to load whitelabel config for email redirect:', error);
        }
      }
      
      // Prepare signup data with origin if on whitelabel subdomain
      const signupData: any = {
        email,
        password,
        options: {
          data: {
            full_name: name,
          },
          emailRedirectTo: redirectUrl,
        },
      };

      // If we're on a whitelabel subdomain, add the origin
      if (subdomainPrefix) {
        signupData.options.data.origin = subdomainPrefix;
        console.log(`Signup on whitelabel subdomain: ${subdomainPrefix}`);
      }

      const { data, error } = await supabase.auth.signUp(signupData);

      if (error) {
        toast({
          title: 'Signup Failed',
          description: error.message,
          variant: 'destructive',
        });
        throw error;
      }

      if (data.user && !data.user.email_confirmed_at) {
        toast({
          title: 'Check your email',
          description: 'We sent you a confirmation link. Please check your email to complete registration.',
        });
      } else {
        toast({
          title: 'Account created!',
          description: 'Welcome to InstaAnalytics!',
        });
      }

      console.log('Signup successful:', data.user?.email);
    } catch (error) {
      console.error('Signup error:', error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const signInWithGoogle = async () => {
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin + '/dashboard',
        },
      });
      if (error) {
        toast({
          title: 'Google Sign-In Failed',
          description: error.message,
          variant: 'destructive',
        });
        throw error;
      }
    } catch (error) {
      console.error('Google sign-in error:', error);
      throw error;
    }
  };

  const logout = async () => {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        toast({
          title: 'Logout Failed',
          description: error.message,
          variant: 'destructive',
        });
        throw error;
      }

      setShowReferralModal(false);

      toast({
        title: 'Logged out',
        description: 'You have been successfully logged out.',
      });

      console.log('Logout successful');
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  const completeReferralStep = () => {
    setShowReferralModal(false);
  };

  const value = {
    user,
    session,
    isAuthenticated: !!session,
    isLoading,
    showReferralModal,
    login,
    signup,
    signInWithGoogle,
    logout,
    completeReferralStep,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};
