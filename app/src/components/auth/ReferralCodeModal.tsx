
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Gift, Users, AlertCircle } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useQueryClient } from '@tanstack/react-query';

interface ReferralCodeModalProps {
  isOpen: boolean;
  onComplete: () => void;
  userId: string;
}

const ReferralCodeModal = ({ isOpen, onComplete, userId }: ReferralCodeModalProps) => {
  const [referralCode, setReferralCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const handleSubmit = async (code?: string) => {
    setIsLoading(true);
    setError('');

    try {
      let maxAccounts = 1; // Default to 1 account for users without referrals

      if (code && code.trim()) {
        // Validate that the referral code exists
        const { data: referrer, error: referrerError } = await supabase
          .from('referrers')
          .select('referral_code')
          .eq('referral_code', code.trim().toUpperCase())
          .eq('is_active', true)
          .single();

        if (referrerError || !referrer) {
          setError('Invalid referral code. Please check and try again.');
          setIsLoading(false);
          return;
        }

        // Insert the referral
        const { error: referralError } = await supabase
          .from('referrals')
          .insert({
            referee_user_id: userId,
            referrer_code: code.trim().toUpperCase()
          });

        if (referralError) {
          console.error('Error inserting referral:', referralError);
          setError('Failed to save referral. Please try again.');
          setIsLoading(false);
          return;
        }

        // Grant 2 accounts for users with valid referrals
        maxAccounts = 2;

        toast({
          title: 'Referral code applied!',
          description: 'Thank you for using a referral code. You now have access to 2 accounts!',
        });
      }

      // Update user profile with referral completion status and account limit
      const { error: profileError } = await supabase
        .from('profiles')
        .update({ 
          referral_completed: true,
          max_accounts: maxAccounts
        })
        .eq('id', userId);

      if (profileError) {
        console.error('Error updating profile:', profileError);
        // Don't show error to user, just log it
      } else {
        // Invalidate user profile cache to ensure UI shows updated account limit immediately
        queryClient.invalidateQueries({ queryKey: ['user-profile', userId] });
      }

      if (!code || !code.trim()) {
        toast({
          title: 'Setup complete',
          description: 'You can track 1 account with your current plan.',
        });
      }

      onComplete();
    } catch (error) {
      console.error('Error handling referral:', error);
      setError('An unexpected error occurred. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSkip = () => {
    handleSubmit();
  };

  return (
    <Dialog open={isOpen} onOpenChange={() => {}}>
      <DialogContent className="sm:max-w-md" hideClose>
        <DialogHeader className="text-center">
          <div className="mx-auto mb-4 w-12 h-12 bg-secondary border-2 border-foreground rounded-full flex items-center justify-center shadow-brutal-sm">
            <Gift className="h-6 w-6 text-foreground" />
          </div>
          <DialogTitle className="tracking-tight text-xl font-bold text-[#0a0a0a]">
            Do you have a referral code?
          </DialogTitle>
          <DialogDescription className="text-sm text-[#0a0a0a]">
            Enter a referral code to unlock 2 accounts, or continue with 1 free account.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Benefits section */}
          <div className="bg-[rgba(0,255,94,0.1)] border border-[rgba(0,255,94,0.3)] rounded-lg p-4">
            <div className="flex items-center space-x-2 mb-2">
              <Users className="h-4 w-4 text-foreground" />
              <span className="text-sm font-semibold text-blue-500">Referral Benefits</span>
            </div>
            <p className="text-xs text-blue-500">
              With a valid referral code, you get 2 accounts to track instead of just 1!
            </p>
          </div>

          {/* Input section */}
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="referralCode" className="font-medium peer-disabled:cursor-not-allowed peer-disabled:opacity-70 text-black text-sm">
                Referral Code (Optional)
              </Label>
              <Input
                id="referralCode"
                type="text"
                placeholder="Enter referral code"
                value={referralCode}
                onChange={(e) => {
                  setReferralCode(e.target.value.toUpperCase());
                  setError('');
                }}
                className="border-2 border-foreground"
                disabled={isLoading}
              />
              {error && (
                <div className="flex items-center space-x-2 text-destructive text-sm">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}
            </div>

            <div className="flex flex-col space-y-3">
              <Button
                onClick={() => handleSubmit(referralCode)}
                disabled={isLoading || (!referralCode.trim())}
                className="w-full border-2 border-foreground shadow-brutal-sm hover:shadow-brutal"
              >
                {isLoading ? 'Applying...' : 'Apply Referral Code (Get 2 Accounts)'}
              </Button>

              <Button
                variant="outline"
                onClick={handleSkip}
                disabled={isLoading}
                className="w-full border-2 border-foreground shadow-brutal-sm hover:shadow-brutal text-[#0a0a0a] hover:bg-[rgba(242,7,7,0.35)]"
              >
                Continue with 1 Free Account
              </Button>
            </div>
          </div>

          <div className="text-center">
            <p className="text-xs text-muted-foreground">
              You can only use one referral code per account
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ReferralCodeModal;
