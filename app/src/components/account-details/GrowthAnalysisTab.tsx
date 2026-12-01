
import { AccountData } from '@/types/accountTypes';
import { FollowerGrowthAnalysis } from './FollowerGrowthAnalysis';

interface GrowthAnalysisTabProps {
  account: AccountData;
  historicalData?: any[];
  filteredPosts?: any[];
}

export const GrowthAnalysisTab = ({ account, historicalData = [], filteredPosts = [] }: GrowthAnalysisTabProps) => {
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3 mb-6">
        <h2 className="text-2xl font-bold text-foreground">Growth Analysis</h2>
        <div className="px-3 py-1 bg-muted text-foreground border-2 border-foreground text-sm font-bold">
          Beta
        </div>
      </div>
      
      <p className="text-muted-foreground mb-8">
        Analyze how your posts impact follower growth by comparing actual growth with baseline trends from non-posting periods.
      </p>
      
      <FollowerGrowthAnalysis 
        account={account} 
        historicalData={historicalData}
        filteredPosts={filteredPosts}
      />
    </div>
  );
};
