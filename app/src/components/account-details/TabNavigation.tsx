import { BarChart3, Star, Brain, LayoutDashboard, List } from 'lucide-react';

interface TabNavigationProps {
  selectedTab: string;
  onTabChange: (tab: string) => void;
}

const tabs = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'engagement', label: 'Engagement', icon: BarChart3 },
  { id: 'content', label: 'Content', icon: Star },
  { id: 'posts', label: 'Posts', icon: List },
  { id: 'ai-insights', label: 'AI Insights', icon: Brain },
];

export const TabNavigation = ({ selectedTab, onTabChange }: TabNavigationProps) => {
  return (
    <div className="border-2 border-foreground bg-card shadow-brutal-sm">
      <div className="flex">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = selectedTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={`flex-1 flex items-center justify-center gap-2 py-3 px-4 text-sm font-bold transition-all duration-150 border-r-2 last:border-r-0 border-foreground ${
                isActive
                  ? 'bg-foreground text-background'
                  : 'bg-card text-muted-foreground hover:bg-muted hover:text-foreground'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="hidden sm:inline">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
