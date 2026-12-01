import { VerticalCutReveal } from '@/components/ui/vertical-cut-reveal';
import { Monitor, BarChart3, GitCompare, Target, Bell, FileText, Brain } from 'lucide-react';

const CompetitiveIntelSection = () => {
  const pillars = [
    {
      icon: Monitor,
      num: "1",
      title: "Multi-Platform. Single Command Center.",
      bullets: [
        "Instagram followers, engagement, content performance",
        "YouTube subscribers, views, comments",
        "TikTok growth and engagement",
      ],
      footer: "One login. All platforms. Structured intelligence.",
    },
    {
      icon: BarChart3,
      num: "2",
      title: "Built for Scale — Not Single Accounts",
      bullets: [
        "Tag and filter accounts",
        "View period-over-period performance",
        "Total followers & engagement across portfolio",
        "Export dashboard summaries to PDF",
      ],
      footer: "Scaling should feel controlled. Not chaotic.",
    },
    {
      icon: Brain,
      num: "3",
      title: "Deep Account Intelligence",
      bullets: [
        "Growth trends & engagement breakdowns",
        "Content mix analysis & best posting times",
        "Top-performing posts & credibility score",
        "AI-generated insights & action steps",
      ],
      footer: "This is decision-grade analysis.",
    },
    {
      icon: GitCompare,
      num: "4",
      title: "Side-by-Side Comparison",
      bullets: [
        "Engagement rate & growth velocity",
        "Views and interaction",
        "Content type distribution",
        "Credibility badges — winners highlighted",
      ],
      footer: "No guessing. No bias. Just data.",
    },
    {
      icon: Target,
      num: "5",
      title: "Campaign ROI Tracking",
      bullets: [
        "Create campaigns & add influencers",
        "Measure baseline vs performance",
        "See real impact — not assumptions",
      ],
      footer: '"Did this campaign work?" — You show them.',
    },
    {
      icon: FileText,
      num: "6",
      title: "Automated Reports That Save Hours",
      bullets: [
        "AI-powered narrative reports",
        "Clean PDF exports & CSV files",
        "Scheduled email reports",
        "Starter: 5/mo · Pro & Agency: Unlimited",
      ],
      footer: "Reporting becomes leverage. Not labor.",
    },
    {
      icon: Bell,
      num: "7",
      title: "Alerts & Watchlists",
      bullets: [
        "Follower spikes & engagement shifts",
        "New posts & performance changes",
        "Proactive notifications",
      ],
      footer: "Your team reacts early. Not after damage is done.",
    },
  ];

  return (
    <section className="py-24 bg-[hsl(40_30%_92%/0.85)] relative overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="text-center mb-16">
          <div className="inline-flex items-center space-x-2 border-2 border-foreground bg-secondary px-4 py-2 shadow-brutal-sm mb-6">
            <Brain className="h-4 w-4" />
            <span className="text-sm font-bold">Core Value Pillars</span>
          </div>

          <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold mb-6 leading-tight">
            <VerticalCutReveal staggerDuration={0.08}>
              Everything You Need to Operate at Scale
            </VerticalCutReveal>
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 mb-16">
          {pillars.map((pillar, index) => (
            <div
              key={index}
              className={`border-2 border-foreground bg-card shadow-brutal p-8 hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-brutal-lg transition-all duration-150 ${
                index === pillars.length - 1 && pillars.length % 3 === 1 ? 'md:col-span-2 lg:col-span-1' : ''
              }`}
            >
              <div className="flex items-center gap-3 mb-6">
                <div className="bg-secondary border-2 border-foreground w-12 h-12 flex items-center justify-center text-lg font-bold">
                  {pillar.num}
                </div>
                <pillar.icon className="h-6 w-6 text-muted-foreground" />
              </div>
              <h3 className="text-xl font-bold mb-4">{pillar.title}</h3>
              <ul className="space-y-2 mb-6">
                {pillar.bullets.map((b, i) => (
                  <li key={i} className="text-sm text-muted-foreground flex items-start gap-2">
                    <span className="text-foreground mt-1">✓</span>
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
              <p className="text-sm font-bold text-foreground border-t-2 border-foreground pt-4">{pillar.footer}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default CompetitiveIntelSection;
