import { Check, Star, ArrowRight, Zap } from 'lucide-react';
import { VerticalCutReveal } from '@/components/ui/vertical-cut-reveal';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Link } from 'react-router-dom';
import { PLAN_LIST } from '@/config/plans';
import { cn } from '@/lib/utils';

const PricingSection = () => {
  return (
    <section id="pricing" className="py-24 bg-[hsl(40_30%_92%/0.85)] relative overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="text-center mb-16">
          <div className="inline-flex items-center space-x-2 border-2 border-foreground bg-secondary px-4 py-2 shadow-brutal-sm mb-6">
            <Zap className="h-4 w-4" />
            <span className="text-sm font-bold">Simple & Transparent</span>
          </div>
          
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold mb-6">
            <VerticalCutReveal staggerDuration={0.08}>
              Start Free. Scale When Ready.
            </VerticalCutReveal>
          </h2>
          <p className="text-xl text-muted-foreground max-w-3xl mx-auto mb-4 leading-relaxed">
            1 free tracked profile. No credit card required. Upgrade when your portfolio grows.
          </p>
          <div className="flex flex-wrap gap-4 justify-center mb-4">
            <div className="inline-flex items-center gap-2 bg-green-600/10 text-green-700 border-2 border-green-600 px-4 py-2 text-sm font-bold shadow-brutal-sm">
              🎉 Save 10% with annual billing
            </div>
          </div>
          <div className="flex flex-wrap gap-6 justify-center text-sm text-muted-foreground">
            <span><strong>Starter</strong> — For small teams</span>
            <span><strong>Pro</strong> — For scaling agencies</span>
            <span><strong>Agency</strong> — For high-volume operations</span>
          </div>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto mt-6">
            We're launching soon. Join the waitlist for early access and launch pricing.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-5xl mx-auto mb-16">
          {PLAN_LIST.map((plan) => {
            const isPopular = plan.id === 'pro';
            const priceUSD = (plan.priceUSD / 100);

            return (
              <Card
                key={plan.id}
                className={cn(
                  'p-8 relative hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-brutal-lg transition-all duration-150',
                  isPopular && 'border-foreground border-[3px]'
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

                <div className="relative z-10">
                  <div className="text-center mb-8">
                    <h3 className="text-2xl font-bold mb-2">{plan.name}</h3>
                    <p className="text-muted-foreground text-sm mb-6">
                      {plan.maxInfluencers ? `Up to ${plan.maxInfluencers} tracked profiles` : 'Unlimited tracked profiles'}
                    </p>
                    <div>
                      <div className="text-5xl font-bold text-foreground mb-2">
                        ${priceUSD}
                      </div>
                      <div className="text-muted-foreground text-sm">per month</div>
                    </div>
                  </div>

                  <ul className="space-y-3 mb-8">
                    {plan.features.map((feature, i) => (
                      <li key={i} className="flex items-start space-x-3">
                        <Check className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" />
                        <span className="text-sm">{feature}</span>
                      </li>
                    ))}
                  </ul>

                  <Link to="/waitlist" className="block">
                    <Button
                      className={cn(
                        'w-full py-3 text-lg',
                        isPopular ? '' : 'variant-outline'
                      )}
                      variant={isPopular ? 'default' : 'outline'}
                    >
                      Join Waitlist
                      <ArrowRight className="ml-2 h-5 w-5" />
                    </Button>
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default PricingSection;
