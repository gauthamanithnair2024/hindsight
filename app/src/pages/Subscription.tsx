
import { useState, useEffect } from 'react';
import { CreditCard, Check, AlertCircle, X, Star } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';

import { getWhitelabelSubdomain } from '@/config/whitelabel';
import { supabase } from '@/integrations/supabase/client';
import { SidebarInset } from '@/components/ui/sidebar';
import { AppSidebar } from '@/components/layout/AppSidebar';
import { PageHeader } from '@/components/layout/PageHeader';
import { PLAN_LIST, getPlanById, type Plan } from '@/config/plans';
import { cn } from '@/lib/utils';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';

interface SubscriptionData {
  id: string;
  status: string;
  accountsCount: number;
  subscriptionEnd: string;
  planId?: string;
}

const Subscription = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [isCancelLoading, setIsCancelLoading] = useState(false);
  const [selectedPlanId, setSelectedPlanId] = useState<string>('pro');
  const [subscriptionData, setSubscriptionData] = useState<SubscriptionData | null>(null);
  const [usedAccounts, setUsedAccounts] = useState(0);
  const [hasActiveSubscription, setHasActiveSubscription] = useState(false);
  const [selectedMonths, setSelectedMonths] = useState(1);
  const [isINR, setIsINR] = useState(true);

  useEffect(() => {
    detectUserCurrency();
    checkSubscriptionStatus();
    fetchUsedAccounts();
  }, [user]);

  const detectUserCurrency = async () => {
    try {
      const response = await fetch('https://ipapi.co/json/');
      const data = await response.json();
      setIsINR(data.country_code === 'IN');
    } catch {
      setIsINR(true);
    }
  };

  const checkSubscriptionStatus = async () => {
    if (!user) return;
    try {
      const { data, error } = await supabase.functions.invoke('manage-subscription', {
        body: { action: 'check' },
      });
      if (error) throw error;
      setHasActiveSubscription(data.hasActiveSubscription);
      if (data.subscription) {
        setSubscriptionData(data.subscription);
      }
    } catch (error: any) {
      console.error('Error checking subscription:', error);
    }
  };

  const fetchUsedAccounts = async () => {
    if (!user) return;
    try {
      const { count, error } = await supabase
        .from('social_accounts')
        .select('*', { count: 'exact', head: true })
        .eq('client_id', user.id);
      if (error) throw error;
      setUsedAccounts(count || 0);
    } catch (error) {
      console.error('Error fetching used accounts:', error);
    }
  };

  const getPlanPrice = (plan: Plan) => {
    if (isINR) return { symbol: '₹', amount: plan.priceINR / 100 };
    return { symbol: '$', amount: plan.priceUSD / 100 };
  };

  const handleSubscribe = async (planId: string) => {
    if (!user) return;

    const plan = getPlanById(planId);
    if (!plan) return;

    // Validate account limits
    if (plan.maxInfluencers < usedAccounts) {
      toast({
        title: 'Cannot Select This Plan',
        description: `You currently have ${usedAccounts} accounts. Please remove some before selecting the ${plan.name} plan (${plan.maxInfluencers} accounts max).`,
        variant: 'destructive',
      });
      return;
    }

    setIsLoading(true);
    setSelectedPlanId(planId);
    try {
      const { data, error } = await supabase.functions.invoke('create-razorpay-payment', {
        body: {
          planId,
          subscriptionMonths: selectedMonths,
          subdomainPrefix: getWhitelabelSubdomain(),
        },
      });

      if (error) throw error;

      if (data.orderId && data.keyId) {
        const options = {
          key: data.keyId,
          amount: data.amount,
          currency: data.currency,
          name: 'HindSight',
          description: `${plan.name} plan - ${selectedMonths} month${selectedMonths > 1 ? 's' : ''}`,
          order_id: data.orderId,
          handler: async function (response: any) {
            try {
              const { error: verifyError } = await supabase.functions.invoke('verify-razorpay-payment', {
                body: {
                  razorpay_order_id: response.razorpay_order_id,
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_signature: response.razorpay_signature,
                },
              });
              if (verifyError) throw verifyError;
              toast({
                title: 'Payment Successful!',
                description: `Your ${plan.name} plan has been activated.`,
              });
              await checkSubscriptionStatus();
            } catch (error: any) {
              toast({
                title: 'Payment Verification Failed',
                description: error.message || 'Please contact support if payment was deducted.',
                variant: 'destructive',
              });
            }
          },
          prefill: { email: user.email },
          theme: { color: '#8B5CF6' },
        };
        // @ts-ignore
        const rzp = new window.Razorpay(options);
        rzp.open();
      }
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to create payment session',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancelSubscription = async () => {
    if (!user) return;
    setIsCancelLoading(true);
    try {
      const { error } = await supabase.functions.invoke('manage-subscription', {
        body: { action: 'cancel' },
      });
      if (error) throw error;
      await checkSubscriptionStatus();
      toast({
        title: 'Subscription Cancelled',
        description: 'Your subscription has been cancelled. Access continues until the end date.',
      });
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to cancel subscription',
        variant: 'destructive',
      });
    } finally {
      setIsCancelLoading(false);
    }
  };

  const isActive = hasActiveSubscription && subscriptionData?.status === 'active';
  const isExpired = subscriptionData && new Date(subscriptionData.subscriptionEnd) < new Date();
  const currentPlan = subscriptionData?.planId ? getPlanById(subscriptionData.planId) : null;

  return (
    <div className="min-h-screen flex w-full bg-background">
      <AppSidebar />
      <SidebarInset>
        <PageHeader
          title="Subscription & Billing"
          description="Manage your subscription and billing preferences"
          icon={CreditCard}
        />

        <div className="flex-1 p-6 overflow-auto">
          <div className="space-y-6 max-w-5xl mx-auto">
            {/* Current Subscription Status */}
            {hasActiveSubscription && subscriptionData && (
              <Card className="border-2 border-foreground shadow-brutal-sm">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    {isActive ? (
                      <Check className="h-5 w-5 text-primary" />
                    ) : (
                      <AlertCircle className="h-5 w-5 text-destructive" />
                    )}
                    Current Subscription
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <Label className="text-muted-foreground text-sm">Plan</Label>
                      <p className="font-bold text-lg">{currentPlan?.name || 'Legacy'}</p>
                    </div>
                    <div>
                      <Label className="text-muted-foreground text-sm">Status</Label>
                      <div className={`px-3 py-1 text-sm font-medium w-fit border-2 ${
                        isActive
                          ? 'bg-primary/10 text-foreground border-foreground'
                          : 'bg-destructive/10 text-destructive border-destructive'
                      }`}>
                        {isActive ? 'Active' : 'Cancelled'}
                      </div>
                    </div>
                    <div>
                      <Label className="text-muted-foreground text-sm">Valid Until</Label>
                      <p className="font-medium">
                        {new Date(subscriptionData.subscriptionEnd).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label className="text-muted-foreground text-sm">Accounts Used</Label>
                      <p className="font-medium">{usedAccounts} / {subscriptionData.accountsCount}</p>
                    </div>
                  </div>

                  {isActive && (
                    <div className="pt-4 border-t-2 border-foreground">
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="destructive" className="flex items-center gap-2">
                            <X className="h-4 w-4" />
                            Cancel Subscription
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Cancel Subscription</AlertDialogTitle>
                            <AlertDialogDescription>
                              Are you sure? You'll retain access until {new Date(subscriptionData.subscriptionEnd).toLocaleDateString()}.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Keep Subscription</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={handleCancelSubscription}
                              disabled={isCancelLoading}
                              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                            >
                              {isCancelLoading ? 'Processing...' : 'Yes, Cancel'}
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  )}

                  {isExpired && (
                    <div className="bg-destructive/10 border-2 border-destructive p-4">
                      <h4 className="text-destructive font-semibold mb-1">Subscription Expired</h4>
                      <p className="text-muted-foreground text-sm">
                        Expired on {new Date(subscriptionData.subscriptionEnd).toLocaleDateString()}. Choose a plan below to resubscribe.
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Duration Selector */}
            <Card className="border-2 border-foreground shadow-brutal-sm">
              <CardContent className="pt-6">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div>
                    <h3 className="font-bold text-lg">
                      {hasActiveSubscription ? 'Upgrade or Renew' : 'Choose Your Plan'}
                    </h3>
                    <p className="text-muted-foreground text-sm">Select a duration and plan that fits your needs</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Label className="text-muted-foreground text-sm">Duration:</Label>
                    <select
                      value={selectedMonths}
                      onChange={(e) => setSelectedMonths(parseInt(e.target.value))}
                      className="bg-background border-2 border-foreground px-3 py-2 text-foreground text-sm"
                    >
                      <option value={1}>1 Month</option>
                      <option value={3}>3 Months</option>
                      <option value={6}>6 Months</option>
                      <option value={12}>12 Months</option>
                    </select>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Plan Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {PLAN_LIST.map((plan) => {
                const isPopular = plan.id === 'pro';
                const price = getPlanPrice(plan);
                const totalPrice = price.amount * selectedMonths;
                const isCurrentPlan = subscriptionData?.planId === plan.id && isActive;
                const cantSelect = plan.maxInfluencers < usedAccounts;

                return (
                  <Card
                    key={plan.id}
                    className={cn(
                      'relative hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-brutal-lg transition-all duration-150',
                      isPopular && 'border-foreground border-[3px]',
                      isCurrentPlan && 'ring-2 ring-primary'
                    )}
                  >
                    {isPopular && (
                      <div className="absolute -top-4 left-1/2 transform -translate-x-1/2 -rotate-2 z-10">
                        <div className="bg-secondary text-foreground px-4 py-2 text-sm font-bold flex items-center border-2 border-foreground shadow-brutal-sm">
                          <Star className="h-4 w-4 mr-1 fill-current" />
                          Most Popular
                        </div>
                      </div>
                    )}

                    {isCurrentPlan && (
                      <div className="absolute -top-3 right-4 z-10">
                        <div className="bg-primary text-primary-foreground px-3 py-1 text-xs font-bold border-2 border-foreground">
                          Current Plan
                        </div>
                      </div>
                    )}

                    <CardContent className="pt-8 pb-6 px-6">
                      <div className="text-center mb-6">
                        <h3 className="text-2xl font-bold mb-1">{plan.name}</h3>
                        <p className="text-muted-foreground text-sm mb-4">
                          Up to {plan.maxInfluencers} tracked profiles
                        </p>
                        <div className="text-4xl font-bold text-foreground mb-1">
                          {selectedMonths === 12 ? (
                            <>
                              <span className="line-through text-muted-foreground text-2xl mr-2">{price.symbol}{price.amount}</span>
                              {price.symbol}{Math.round(price.amount * 0.9)}
                            </>
                          ) : (
                            <>{price.symbol}{price.amount}</>
                          )}
                        </div>
                        <div className="text-muted-foreground text-sm">per month</div>
                        {selectedMonths === 12 && (
                          <div className="text-green-600 text-xs font-semibold mt-1">Save 10% with annual billing</div>
                        )}
                        {selectedMonths > 1 && (
                          <div className="text-muted-foreground text-xs mt-1">
                            {price.symbol}{(selectedMonths === 12 ? Math.round(price.amount * 0.9) * 12 : totalPrice).toLocaleString()} total for {selectedMonths} months
                          </div>
                        )}
                      </div>

                      <ul className="space-y-2 mb-6">
                        {plan.features.map((feature, i) => (
                          <li key={i} className="flex items-start gap-2 text-sm">
                            <Check className="h-4 w-4 text-green-600 flex-shrink-0 mt-0.5" />
                            <span>{feature}</span>
                          </li>
                        ))}
                      </ul>

                      <Button
                        onClick={() => handleSubscribe(plan.id)}
                        disabled={isLoading || isCurrentPlan || cantSelect}
                        variant={isPopular ? 'default' : 'outline'}
                        className="w-full border-2 border-foreground shadow-brutal-sm hover:-translate-y-0.5 transition-all"
                      >
                      {isLoading && selectedPlanId === plan.id
                          ? 'Processing...'
                          : isCurrentPlan
                          ? 'Current Plan'
                          : cantSelect
                          ? `Need ≤${plan.maxInfluencers} accounts`
                          : `Subscribe - ${price.symbol}${(selectedMonths === 12 ? Math.round(price.amount * 0.9) * 12 : totalPrice).toLocaleString()}`}
                      </Button>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        </div>
      </SidebarInset>
    </div>
  );
};

export default Subscription;
