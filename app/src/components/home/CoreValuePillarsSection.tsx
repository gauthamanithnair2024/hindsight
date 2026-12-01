import { VerticalCutReveal } from "@/components/ui/vertical-cut-reveal";
import { Layers, Brain, GitCompare, Target, FileText, Bell } from "lucide-react";
import { Check } from "lucide-react";

const pillars = [
  {
    num: 1,
    icon: Layers,
    title: "Multi-Platform at Scale. Single Command Center.",
    bullets: [
      "Instagram followers, engagement, content performance",
      "YouTube subscribers, views, comments",
      "TikTok growth and engagement",
      "Tag and filter accounts",
      "View period-over-period performance",
      "Total followers & engagement across portfolio",
      "Export dashboard summaries to PDF",
    ],
    tagline: "One login. All platforms. Scaling should feel controlled. Not chaotic.",
  },
  {
    num: 2,
    icon: Brain,
    title: "Deep Account Intelligence",
    bullets: [
      "Growth trends & engagement breakdowns",
      "Content mix analysis & best posting times",
      "Top-performing posts & credibility score",
      "AI-generated insights & action steps",
    ],
    tagline: "This is decision-grade analysis.",
  },
  {
    num: 3,
    icon: GitCompare,
    title: "Side-by-Side Comparison",
    bullets: [
      "Engagement rate & growth velocity",
      "Views and interaction",
      "Content type distribution",
      "Credibility badges — winners highlighted",
    ],
    tagline: "No guessing. No bias. Just data.",
  },
  {
    num: 4,
    icon: Target,
    title: "Campaign ROI Tracking",
    bullets: [
      "Create campaigns & add influencers",
      "Measure baseline vs performance",
      "See real impact — not assumptions",
    ],
    tagline: '"Did this campaign work?" — You show them.',
  },
  {
    num: 5,
    icon: FileText,
    title: "Automated Reports That Save Hours",
    bullets: [
      "AI-powered narrative reports",
      "Clean PDF exports & CSV files",
      "Scheduled email reports",
      "Starter: 5/mo · Pro & Agency: Unlimited",
    ],
    tagline: "Reporting becomes leverage. Not labor.",
  },
  {
    num: 6,
    icon: Bell,
    title: "Alerts & Watchlists",
    bullets: [
      "Follower spikes & engagement shifts",
      "New posts & performance changes",
      "Proactive notifications",
    ],
    tagline: "Your team reacts early. Not after damage is done.",
  },
];

const CoreValuePillarsSection = () => {
  return (
    <section
      id="core-value-pillars"
      className="py-24 bg-[hsl(40_30%_92%/0.85)] relative overflow-hidden"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="text-center mb-16">
          <div className="inline-flex items-center space-x-2 border-2 border-foreground bg-secondary px-4 py-2 shadow-brutal-sm mb-6">
            <Layers className="h-4 w-4" />
            <span className="text-sm font-bold">Core Value Pillars</span>
          </div>

          <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold mb-6 leading-tight">
            <VerticalCutReveal staggerDuration={0.08}>
              Everything You Need to Operate at Scale
            </VerticalCutReveal>
          </h2>
          <p className="text-xl text-muted-foreground max-w-3xl mx-auto leading-relaxed">
            Everything you need to operate at scale — structured intelligence,
            not chaos.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {pillars.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <div
                key={pillar.num}
                className="border-2 border-foreground bg-card shadow-brutal p-8 hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-brutal-lg transition-all duration-150"
              >
                <div className="flex items-center gap-4 mb-6">
                  <div className="bg-secondary border-2 border-foreground w-14 h-14 flex items-center justify-center flex-shrink-0 text-xl font-bold">
                    {pillar.num}
                  </div>
                  <div className="bg-secondary border-2 border-foreground w-12 h-12 flex items-center justify-center flex-shrink-0">
                    <Icon className="h-6 w-6" />
                  </div>
                </div>
                <h3 className="text-xl font-bold mb-4">{pillar.title}</h3>
                <ul className="space-y-2 mb-6">
                  {pillar.bullets.map((bullet, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-muted-foreground">
                      <Check className="h-4 w-4 text-primary flex-shrink-0 mt-0.5" />
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
                <p className="text-sm font-medium italic text-foreground">
                  {pillar.tagline}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default CoreValuePillarsSection;
