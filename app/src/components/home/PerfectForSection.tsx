import { AlertTriangle, Zap } from 'lucide-react';
import { VerticalCutReveal } from '@/components/ui/vertical-cut-reveal';

const PerfectForSection = () => {
  return (
    <section className="py-24 relative overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Problem Section */}
        <div className="text-center mb-16">
          <div className="inline-flex items-center space-x-2 border-2 border-foreground bg-destructive/10 px-4 py-2 shadow-brutal-sm mb-6">
            <AlertTriangle className="h-4 w-4" />
            <span className="text-sm font-bold">The Problem</span>
          </div>
          
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold mb-6 leading-tight">
            <VerticalCutReveal staggerDuration={0.08}>
              More Clients Shouldn't Mean More Chaos.
            </VerticalCutReveal>
          </h2>
          <p className="text-xl text-muted-foreground max-w-3xl mx-auto leading-relaxed mb-8">
            As you scale accounts, complexity explodes.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto mb-16">
          <div className="border-2 border-foreground bg-card shadow-brutal p-8">
            <h3 className="text-xl font-bold mb-4">The Daily Reality</h3>
            <ul className="space-y-3 text-muted-foreground">
              <li className="flex items-start gap-2"><span className="text-foreground font-bold">•</span> More logins</li>
              <li className="flex items-start gap-2"><span className="text-foreground font-bold">•</span> More tabs</li>
              <li className="flex items-start gap-2"><span className="text-foreground font-bold">•</span> More spreadsheets</li>
              <li className="flex items-start gap-2"><span className="text-foreground font-bold">•</span> More reporting hours</li>
            </ul>
          </div>
          <div className="border-2 border-foreground bg-card shadow-brutal p-8">
            <h3 className="text-xl font-bold mb-4">When a Client Asks:</h3>
            <p className="text-lg text-muted-foreground italic mb-4">
              "Why did performance drop this month?"
            </p>
            <p className="text-muted-foreground mb-4">You scramble.</p>
            <p className="text-foreground font-bold">That's not intelligence. That's admin work.</p>
          </div>
        </div>

        {/* Solution Section */}
        <div className="text-center mb-16">
          <div className="inline-flex items-center space-x-2 border-2 border-foreground bg-primary/10 px-4 py-2 shadow-brutal-sm mb-6">
            <Zap className="h-4 w-4" />
            <span className="text-sm font-bold">The Solution</span>
          </div>
          
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold mb-6 leading-tight">
            <VerticalCutReveal staggerDuration={0.08}>
              One Platform. All Public Accounts. Total Clarity.
            </VerticalCutReveal>
          </h2>
          <p className="text-xl text-muted-foreground max-w-4xl mx-auto leading-relaxed mb-8">
            HindSight centralizes public Instagram, YouTube, and TikTok analytics into one professional system.
          </p>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 gap-6 max-w-4xl mx-auto mb-16">
          {[
            "Add any public profile by username",
            "Track growth",
            "Measure engagement",
            "Compare accounts",
            "Export client-ready reports",
            "Monitor campaigns by date range",
          ].map((item, index) => (
            <div key={index} className="border-2 border-foreground bg-card shadow-brutal p-5 text-center hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-brutal-lg transition-all duration-150">
              <p className="text-sm font-bold">{item}</p>
            </div>
          ))}
        </div>

        <div className="text-center">
          <div className="border-2 border-foreground bg-muted shadow-brutal p-8 max-w-3xl mx-auto">
            <p className="text-xl text-foreground font-bold">
              All without requesting login credentials.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};

export default PerfectForSection;
