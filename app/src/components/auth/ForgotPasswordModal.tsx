
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useWhitelabel } from '@/hooks/useWhitelabel';
import { Mail } from 'lucide-react';
import { ButtonSpinner } from '@/components/ui/loading';

interface ForgotPasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const ForgotPasswordModal = ({ isOpen, onClose }: ForgotPasswordModalProps) => {
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isEmailSent, setIsEmailSent] = useState(false);
  const { toast } = useToast();
  const { config } = useWhitelabel();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;

    setIsLoading(true);
    try {
      // Determine redirect URL based on whitelabel config
      const redirectDomain = config?.deployment_url || config?.domain || 'https://hindsight.social';
      const redirectUrl = redirectDomain.startsWith('http') ? `${redirectDomain}/dashboard` : `https://${redirectDomain}/dashboard`;
      
      // Send a magic link (one-time login link) instead of password reset
      const { error } = await supabase.auth.signInWithOtp({
        email: email,
        options: {
          emailRedirectTo: redirectUrl,
        },
      });

      if (error) {
        toast({
          title: 'Error',
          description: error.message,
          variant: 'destructive',
        });
      } else {
        setIsEmailSent(true);
        toast({
          title: 'Check your email',
          description: 'We sent you a one-time login link.',
        });
      }
    } catch (error) {
      console.error('Forgot password error:', error);
      toast({
        title: 'Error',
        description: 'An unexpected error occurred. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleClose = () => {
    setEmail('');
    setIsEmailSent(false);
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="glass-effect border-white/10 bg-black/40 backdrop-blur-xl">
        <DialogHeader>
          <DialogTitle className="text-white flex items-center gap-2">
            <Mail className="h-5 w-5 text-purple-400" />
            {isEmailSent ? 'Check Your Email' : 'Get Login Link'}
          </DialogTitle>
          <DialogDescription className="text-gray-300">
            {isEmailSent
              ? 'We sent you a one-time login link. Click the link in your email to log in, then go to your Profile to change your password.'
              : 'Enter your email address and we\'ll send you a one-time link to log in. Once logged in, you can change your password in your Profile settings.'}
          </DialogDescription>
        </DialogHeader>

        {!isEmailSent ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="reset-email" className="text-white">
                Email
              </Label>
              <Input
                id="reset-email"
                type="email"
                placeholder="Enter your email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="bg-black/20 border-white/20 text-white placeholder:text-gray-400"
              />
            </div>

            <div className="flex gap-3 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={handleClose}
                className="flex-1 border-white/20 text-white hover:bg-white/10"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isLoading || !email}
                className="flex-1 bg-gradient-to-r from-gray-800 to-gray-600 hover:from-gray-700 hover:to-gray-500 text-white border border-purple-500/30"
              >
                {isLoading ? (
                  <>
                    <ButtonSpinner className="mr-2" />
                    Sending...
                  </>
                ) : (
                  'Send Login Link'
                )}
              </Button>
            </div>
          </form>
        ) : (
          <div className="pt-4">
            <div className="bg-blue-500/10 border border-blue-500/30 rounded-lg p-4 mb-4">
              <p className="text-blue-300 text-sm">
                <strong>Next steps:</strong>
                <br />
                1. Check your email for the login link
                <br />
                2. Click the link to log in automatically
                <br />
                3. Go to Profile → Security to change your password
              </p>
            </div>
            <Button
              onClick={handleClose}
              className="w-full bg-gradient-to-r from-gray-800 to-gray-600 hover:from-gray-700 hover:to-gray-500 text-white border border-purple-500/30"
            >
              Done
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default ForgotPasswordModal;
