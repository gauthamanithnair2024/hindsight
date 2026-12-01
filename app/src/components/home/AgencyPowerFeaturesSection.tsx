import { VerticalCutReveal } from "@/components/ui/vertical-cut-reveal";
import {
  FileText,
  Globe,
  BarChart3,
  Users,
  Headphones,
  Gift,
  CreditCard,
  Shield,
} from "lucide-react";
import { Check } from "lucide-react";

const features = [
  { icon: FileText, title: "White-label reports" },
  { icon: Globe, title: "Subdomain branding" },
  { icon: BarChart3, title: "Usage tracking" },
  { icon: Users, title: "High account limits (up to 100)" },
  { icon: Headphones, title: "Priority support" },
  { icon: Gift, title: "Referral systems" },
  { icon: CreditCard, title: "Multi-currency billing" },
  { icon: Shield, title: "Team & role management" },
];

const AgencyPowerFeaturesSection = () => {
  return (
    <section
      id="agency-power-features"
      className="py-24 relative overflow-hidden"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="text-center mb-16">
          <div className="inline-flex items-center space-x-2 border-2 border-foreground bg-secondary px-4 py-2 shadow-brutal-sm mb-6">
            <Users className="h-4 w-4" />
            <span className="text-sm font-bold">Agency Power Features</span>
          </div>

          <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold mb-6 leading-tight">
            <VerticalCutReveal staggerDuration={0.08}>
              Built for Serious Agencies
            </VerticalCutReveal>
          </h2>
          <p className="text-xl text-muted-foreground max-w-3xl mx-auto leading-relaxed">
            HindSight isn't a creator tool. It's agency infrastructure.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {features.map((feature, index) => {
            const Icon = feature.icon;
            return (
              <div
                key={index}
                className="border-2 border-foreground bg-card shadow-brutal p-6 flex items-center gap-4 hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-brutal-lg transition-all duration-150"
              >
                <div className="bg-secondary border-2 border-foreground w-12 h-12 flex items-center justify-center flex-shrink-0">
                  <Icon className="h-6 w-6" />
                </div>
                <div className="flex items-center gap-2">
                  <Check className="h-5 w-5 text-primary flex-shrink-0" />
                  <span className="font-semibold">{feature.title}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default AgencyPowerFeaturesSection;
