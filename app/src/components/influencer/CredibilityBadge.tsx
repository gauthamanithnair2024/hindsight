import { CredibilityResult } from '@/utils/credibilityScore';
import { cn } from '@/lib/utils';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

interface CredibilityBadgeProps {
  result: CredibilityResult;
  variant?: 'compact' | 'expanded';
  className?: string;
}

const scoreColor = (score: number) => {
  if (score >= 70) return { text: 'text-green-700', bg: 'bg-green-100', border: 'border-green-600', bar: 'bg-green-600' };
  if (score >= 40) return { text: 'text-yellow-700', bg: 'bg-yellow-100', border: 'border-yellow-600', bar: 'bg-yellow-600' };
  return { text: 'text-red-700', bg: 'bg-red-100', border: 'border-red-600', bar: 'bg-red-600' };
};

export const CredibilityBadge = ({ result, variant = 'compact', className }: CredibilityBadgeProps) => {
  const colors = scoreColor(result.overall);

  if (variant === 'compact') {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <div className={cn('inline-flex items-center gap-1.5 px-2 py-1 text-xs font-bold border-2', colors.bg, colors.border, colors.text, className)}>
            <span>{result.overall}</span>
          </div>
        </TooltipTrigger>
        <TooltipContent side="top" className="border-2 border-foreground bg-card text-foreground max-w-xs">
          <p className="font-bold mb-1">Credibility Score: {result.overall}/100</p>
          <p className="text-xs text-muted-foreground">Based on engagement, growth, consistency & audience quality</p>
        </TooltipContent>
      </Tooltip>
    );
  }

  return (
    <div className={cn('border-2 border-foreground bg-card p-5 space-y-4', className)}>
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-muted-foreground uppercase tracking-wider">Credibility Score</h3>
        <div className={cn('text-3xl font-bold', colors.text)}>
          {result.overall}<span className="text-lg ml-1 opacity-75">/ 100</span>
        </div>
      </div>
      <div className={cn('text-center py-3 border-2', colors.bg, colors.border)}>
        <span className={cn('text-2xl font-bold', colors.text)}>Score: {result.overall}/100</span>
      </div>
      <div className="space-y-3">
        {result.categories.map((cat) => {
          const catColors = scoreColor(cat.score);
          return (
            <div key={cat.name} className="space-y-1">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">{cat.name}</span>
                <span className={cn('font-bold', catColors.text)}>{cat.score}</span>
              </div>
              <div className="h-2 bg-muted border border-foreground overflow-hidden">
                <div className={cn('h-full transition-all duration-500', catColors.bar)} style={{ width: `${cat.score}%` }} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
