import { VerticalCutReveal } from '@/components/ui/vertical-cut-reveal';
import { Crown, Check, X, Zap } from 'lucide-react';

const FeaturesSection = () => {
  const agencyFeatures = [
    "White-label reports",
    "Subdomain branding",
    "Usage tracking",
    "High account limits (up to 100)",
    "Priority support",
    "Referral systems",
    "Multi-currency billing",
  ];

  const comparison = {
    others: [
      "Require login credentials",
      "Focus on one platform",
      "Provide surface-level stats",
      "Ignore credibility",
      "Offer limited comparison",
    ],
    hindsight: [
      "Tracks public accounts instantly",
      "Supports Instagram, YouTube, TikTok",
      "Offers credibility scoring",
      "Includes campaign performance windows",
      "Delivers AI-powered strategic insights",
      "Exports in PDF, CSV, JSON, TXT",
      "Built for agencies managing volume",
    ],
  };

  return (
    <section id="features" className="py-24 relative overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Agency Power Features */}
        <div className="text-center mb-16">
          <div className="inline-flex items-center space-x-2 border-2 border-foreground bg-secondary px-4 py-2 shadow-brutal-sm mb-6">
            <Crown className="h-4 w-4" />
            <span className="text-sm font-bold">Agency Power Features</span>
          </div>
          
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold mb-6 leading-tight">
            <VerticalCutReveal staggerDuration={0.08}>
              Built for Serious Agencies
            </VerticalCutReveal>
          </h2>
          <p className="text-xl text-muted-foreground max-w-3xl mx-auto leading-relaxed mb-2">
            HindSight isn't a creator tool. It's agency infrastructure.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-6 max-w-4xl mx-auto mb-24">
          {agencyFeatures.map((feature, index) => (
            <div
              key={index}
              className="border-2 border-foreground bg-card shadow-brutal p-5 text-center hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-brutal-lg transition-all duration-150"
            >
              <p className="text-sm font-bold">{feature}</p>
            </div>
          ))}
        </div>

        {/* Differentiation */}
        <div className="mb-24">
          <div className="text-center mb-16">
            <div className="inline-flex items-center space-x-2 border-2 border-foreground bg-secondary px-4 py-2 shadow-brutal-sm mb-6">
              <Zap className="h-4 w-4" />
              <span className="text-sm font-bold">Why Us</span>
            </div>
            <h3 className="text-3xl sm:text-4xl font-bold mb-6">
              <VerticalCutReveal staggerDuration={0.08}>
                Not Just Another Analytics Tool
              </VerticalCutReveal>
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-5xl mx-auto">
            {/* Others */}
            <div className="border-2 border-foreground bg-card shadow-brutal p-8">
              <h4 className="text-xl font-bold mb-6 text-muted-foreground">Most Tools</h4>
              <ul className="space-y-4">
                {comparison.others.map((item, i) => (
                  <li key={i} className="flex items-start gap-3 text-muted-foreground">
                    <X className="h-5 w-5 text-destructive flex-shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
            {/* HindSight */}
            <div className="border-2 border-foreground bg-card shadow-brutal p-8 border-primary">
              <h4 className="text-xl font-bold mb-6">HindSight</h4>
              <ul className="space-y-4">
                {comparison.hindsight.map((item, i) => (
                  <li key={i} className="flex items-start gap-3">
                    <Check className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="text-center mt-12">
            <p className="text-2xl font-bold">
              We don't sell metrics. We deliver intelligence.
            </p>
          </div>
        </div>

        {/* How it works */}
        <div>
          <div className="text-center mb-16">
            <h3 className="text-3xl sm:text-4xl font-bold mb-6">
              <VerticalCutReveal staggerDuration={0.08}>
                How It Works
              </VerticalCutReveal>
            </h3>
            <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
              Three steps to smarter campaign decisions
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {[
              { num: "1", title: "Add a Profile", desc: "Enter any public username on Instagram, YouTube, or TikTok. No credentials needed — we pull public data automatically." },
              { num: "2", title: "Track Over Time", desc: "Monitor growth, engagement, credibility scores & red flags on an ongoing basis. See trends, not just snapshots." },
              { num: "3", title: "Compare & Decide", desc: "Compare profiles side-by-side, export PDF reports, and share intelligence with your team before committing budget." },
            ].map((step, index) => (
              <div key={index} className="border-2 border-foreground bg-card shadow-brutal p-8 text-center hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-brutal-lg transition-all duration-150">
                <div className="text-3xl font-bold w-14 h-14 bg-secondary border-2 border-foreground flex items-center justify-center mx-auto mb-4">{step.num}</div>
                <h4 className="text-xl font-bold mb-3">{step.title}</h4>
                <p className="text-muted-foreground text-base leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default FeaturesSection;
