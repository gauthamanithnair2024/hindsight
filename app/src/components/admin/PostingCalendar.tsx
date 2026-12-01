import { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { format, subDays, startOfWeek, endOfWeek, eachDayOfInterval, startOfMonth, endOfMonth, subMonths } from 'date-fns';
import { AlertTriangle, TrendingDown, Clock, Calendar, CalendarDays } from 'lucide-react';

interface AccountPostingData {
  platform: string;
  username: string;
  platform_user_id: string;
  total_posts: number;
  last_post_date?: string;
  avg_posts_per_day: number;
  posting_frequency: 'High' | 'Medium' | 'Low' | 'Inactive';
  days_since_last_post: number;
  posts_this_month: number;
  posts_last_month: number;
  growth_trend: 'up' | 'down' | 'stable';
  is_banned?: boolean;
  historical_data?: any[]; // Raw historical data with posts
  daily_posting_data?: { [date: string]: number }; // Daily posting counts
}

interface PostingCalendarProps {
  accountsData: AccountPostingData[];
  selectedPlatform: string;
}

interface WeeklyData {
  date: Date;
  dayName: string;
  accounts: {
    username: string;
    platform: string;
    postCount: number;
  }[];
}

export function PostingCalendar({ accountsData, selectedPlatform }: PostingCalendarProps) {
  const [expandedDay, setExpandedDay] = useState<number | null>(null);
  const [viewMode, setViewMode] = useState<'weekly' | 'monthly'>('weekly');

  // Generate last week's posting data from daily posting differences
  const weeklyData = useMemo(() => {
    const today = new Date();
    const lastWeekStart = startOfWeek(subDays(today, 7));
    const lastWeekEnd = endOfWeek(subDays(today, 7));
    const weekDays = eachDayOfInterval({ start: lastWeekStart, end: lastWeekEnd });
    
    return weekDays.map(date => {
      const dayAccounts: { username: string; platform: string; postCount: number; }[] = [];
      const dateString = format(date, 'yyyy-MM-dd');
      
      accountsData.forEach(account => {
        if (!account.daily_posting_data) return;
        
        const postsOnThisDay = account.daily_posting_data[dateString] || 0;
        
        if (postsOnThisDay > 0) {
          dayAccounts.push({
            username: account.username,
            platform: account.platform,
            postCount: postsOnThisDay
          });
        }
      });
      
      return {
        date,
        dayName: format(date, 'EEEE'),
        accounts: dayAccounts
      };
    });
  }, [accountsData]);

  // Generate last month's posting data from daily posting differences
  const monthlyData = useMemo(() => {
    const today = new Date();
    const lastMonthStart = startOfMonth(subMonths(today, 1));
    const lastMonthEnd = endOfMonth(subMonths(today, 1));
    const monthDays = eachDayOfInterval({ start: lastMonthStart, end: lastMonthEnd });
    
    return monthDays.map(date => {
      const dayAccounts: { username: string; platform: string; postCount: number; }[] = [];
      const dateString = format(date, 'yyyy-MM-dd');
      
      accountsData.forEach(account => {
        if (!account.daily_posting_data) return;
        
        const postsOnThisDay = account.daily_posting_data[dateString] || 0;
        
        if (postsOnThisDay > 0) {
          dayAccounts.push({
            username: account.username,
            platform: account.platform,
            postCount: postsOnThisDay
          });
        }
      });
      
      return {
        date,
        dayName: format(date, 'EEEE'),
        accounts: dayAccounts
      };
    });
  }, [accountsData]);
  const currentData = viewMode === 'weekly' ? weeklyData : monthlyData;
  
  // Identify accounts at risk
  const getAccountsAtRisk = () => {
    return accountsData.filter(account => 
      account.posting_frequency === 'Inactive' || 
      (account.posting_frequency === 'Low' && account.avg_posts_per_day < 0.1) ||
      account.days_since_last_post > 14
    );
  };

  const accountsAtRisk = getAccountsAtRisk();

  const getPlatformColor = (platform: string) => {
    switch (platform) {
      case 'instagram': return 'bg-pink-500';
      case 'youtube': return 'bg-red-500';
      case 'tiktok': return 'bg-black';
      default: return 'bg-gray-500';
    }
  };

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* View Mode Toggle */}
      <div className="flex justify-between items-center mb-4 flex-shrink-0">
        <h2 className="text-xl font-semibold text-white">Posting Activity</h2>
        <div className="flex gap-2">
          <Button
            variant={viewMode === 'weekly' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setViewMode('weekly')}
            className="text-white"
          >
            <Calendar className="h-4 w-4 mr-1" />
            Weekly
          </Button>
          <Button
            variant={viewMode === 'monthly' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setViewMode('monthly')}
            className="text-white"
          >
            <CalendarDays className="h-4 w-4 mr-1" />
            Monthly
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6" style={{ height: '400px' }}>
        {/* Activity Overview */}
        <Card className="bg-gray-800 border-gray-700 h-full flex flex-col overflow-hidden">
          <CardHeader className="flex-shrink-0 pb-3">
            <CardTitle className="text-white text-lg">
              {viewMode === 'weekly' ? 'Last Week\'s Activity' : 'Last Month\'s Activity'}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex-1 overflow-y-auto p-3">
            <div className="space-y-2 pr-2">
              {currentData.map((day, index) => {
                const isExpanded = expandedDay === index;
                const activeAccounts = day.accounts.map(acc => acc.username);
                const inactiveAccounts = accountsData
                  .filter(acc => !activeAccounts.includes(acc.username))
                  .map(acc => acc.username);

                return (
                  <div key={index} className="bg-gray-700 rounded-lg overflow-hidden">
                    <div className="flex items-center justify-between p-3">
                      <div className="flex items-center gap-3">
                        <div className="text-white font-medium w-20">
                          {day.dayName}
                        </div>
                        <div className="text-sm text-gray-400">
                          {format(day.date, 'MMM d')}
                        </div>
                      </div>
                      <button 
                        onClick={() => setExpandedDay(isExpanded ? null : index)}
                        className="flex items-center gap-2 hover:bg-gray-600 px-2 py-1 rounded transition-colors"
                      >
                        {day.accounts.length > 0 ? (
                          <>
                            <div className="text-sm text-green-400">
                              {day.accounts.length} accounts active
                            </div>
                            <div className="h-2 w-2 bg-green-500 rounded-full" />
                          </>
                        ) : (
                          <>
                            <div className="text-sm text-gray-500">No activity</div>
                            <div className="h-2 w-2 bg-gray-500 rounded-full" />
                          </>
                        )}
                      </button>
                    </div>

                    {isExpanded && (
                      <div className="border-t border-gray-600 p-3 space-y-3">
                        {day.accounts.length > 0 && (
                          <div>
                            <h4 className="text-green-400 font-medium mb-2">Posted ({day.accounts.length})</h4>
                            <div className="space-y-1">
                              {day.accounts.map((account, accIndex) => (
                                <div key={accIndex} className="flex items-center justify-between text-sm">
                                  <div className="flex items-center gap-2">
                                    <Badge className={`${getPlatformColor(account.platform)} text-white text-xs`}>
                                      {account.platform}
                                    </Badge>
                                    <span className="text-white">{account.username}</span>
                                  </div>
                                  <span className="text-gray-400">{account.postCount} posts</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {inactiveAccounts.length > 0 && (
                          <div>
                            <h4 className="text-red-400 font-medium mb-2">Didn't Post ({inactiveAccounts.length})</h4>
                            <div className="space-y-1">
                              {inactiveAccounts.map((username, accIndex) => {
                                const account = accountsData.find(acc => acc.username === username);
                                return (
                                  <div key={accIndex} className="flex items-center gap-2 text-sm">
                                    <Badge className={`${getPlatformColor(account?.platform || 'instagram')} text-white text-xs opacity-60`}>
                                      {account?.platform || 'instagram'}
                                    </Badge>
                                    <span className="text-gray-400">{username}</span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Accounts at Risk Details */}
        <Card className="bg-gray-800 border-gray-700 h-full flex flex-col overflow-hidden">
          <CardHeader className="flex-shrink-0 pb-3">
            <CardTitle className="text-white flex items-center gap-2 text-lg">
              <AlertTriangle className="h-5 w-5 text-red-400" />
              Accounts at Risk
            </CardTitle>
          </CardHeader>
          <div className="flex-1 overflow-y-auto p-3">
            {accountsAtRisk.length > 0 ? (
              <div className="space-y-3">
                {accountsAtRisk.map((account, index) => (
                  <div key={index} className="flex items-center justify-between p-3 bg-red-900/20 border border-red-700/30 rounded-lg">
                    <div className="flex items-center gap-3">
                      <Badge className={`${getPlatformColor(account.platform)} text-white`}>
                        {account.platform}
                      </Badge>
                      <span className="text-white font-medium">{account.username}</span>
                      {account.is_banned && (
                        <Badge className="bg-red-600 text-white text-xs">
                          BANNED
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-sm">
                      {account.posting_frequency === 'Inactive' ? (
                        <div className="flex items-center gap-1 text-red-400">
                          <TrendingDown className="h-3 w-3" />
                          <span>Inactive</span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1 text-yellow-400">
                          <Clock className="h-3 w-3" />
                          <span>{account.days_since_last_post}d ago</span>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-gray-400 text-center py-8">
                All accounts are performing well!
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}