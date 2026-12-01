
import { SidebarInset, SidebarTrigger } from '@/components/ui/sidebar';
import { AppSidebar } from '@/components/layout/AppSidebar';
import { PageLoading } from '@/components/ui/loading';
import { BarChart3, Download, FileText, TrendingUp, Users, Calendar, Target, Eye, Brain, Mail } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { useAuth } from '@/contexts/AuthContext';
import { useClientFilteredAccountIds } from '@/hooks/useClientFilteredAccountIds';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import jsPDF from 'jspdf';
import { toast } from '@/hooks/use-toast';
import { useState } from 'react';

interface AIAccountData {
  id: string;
  username: string;
  platform_user_id: string;
  profile_picture_url?: string;
  ai_summary: {
    action_items?: string[];
    account_overview?: {
      summary?: string;
      content_type?: string;
      audience_engagement?: string;
    };
    content_strategy?: {
      optimal_posting?: string;
      audience_insights?: string;
      content_recommendations?: string;
    };
    performance_metrics?: {
      engagement_trends?: string;
      growth_indicators?: string;
      best_performing_content?: string;
    };
  } | null;
  followers_count?: number;
  total_posts?: number;
  engagement_rate?: number;
}

const Reports = () => {
  const {
    user
  } = useAuth();
  const { filteredAccountIds: clientFilteredAccountIds } = useClientFilteredAccountIds();
  const [selectedAccount, setSelectedAccount] = useState<AIAccountData | null>(null);
  const [emailDialogOpen, setEmailDialogOpen] = useState(false);
  const [emailAccount, setEmailAccount] = useState<AIAccountData | null>(null);
  const [recipientEmail, setRecipientEmail] = useState('');
  const [sendingEmail, setSendingEmail] = useState(false);

  const handleSendEmail = async () => {
    if (!emailAccount || !recipientEmail) return;
    setSendingEmail(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      if (!token) throw new Error('Not authenticated');

      const { data, error } = await supabase.functions.invoke('send-report-email', {
        body: {
          account_username: emailAccount.username,
          platform: 'instagram',
          recipient_email: recipientEmail,
        },
      });
      if (error) throw error;
      toast({ title: 'Report sent!', description: `Email sent to ${recipientEmail}` });
      setEmailDialogOpen(false);
      setRecipientEmail('');
    } catch (err: any) {
      toast({ title: 'Failed to send', description: err.message, variant: 'destructive' });
    } finally {
      setSendingEmail(false);
    }
  };

  const handleExportAIReport = () => {
    try {
      const pdf = new jsPDF();
      pdf.setFontSize(20);
      pdf.text('AI Insights Report', 20, 30);
      
      if (accountsData && accountsData.length > 0) {
        let yPosition = 50;
        
        accountsData.forEach((account, index) => {
          if (yPosition > 250) {
            pdf.addPage();
            yPosition = 30;
          }
          
          pdf.setFontSize(16);
          pdf.text(`Account: @${account.username}`, 20, yPosition);
          yPosition += 10;
          
          if (account.ai_summary?.account_overview?.summary) {
            pdf.setFontSize(12);
            pdf.text('Summary:', 20, yPosition);
            yPosition += 8;
            pdf.setFontSize(10);
            const summary = account.ai_summary.account_overview.summary.substring(0, 100);
            pdf.text(summary, 20, yPosition);
            yPosition += 15;
          }
        });
      }
      
      pdf.save('ai-insights-report.pdf');
      toast({
        title: "Report exported successfully",
        description: "Your AI insights report has been downloaded."
      });
    } catch (error) {
      console.error('Error exporting AI report:', error);
      toast({
        title: "Export failed",
        description: "There was an error generating the report.",
        variant: "destructive"
      });
    }
  };

  // Fetch user's accounts with latest AI summary data
  const {
    data: accountsData,
    isLoading,
    error
  } = useQuery({
    queryKey: ['reports-data', user?.id, clientFilteredAccountIds],
    queryFn: async () => {
      if (!user) return [];
      console.log('Fetching reports data for user:', user.id);

      // First get user's accounts
      let {
        data: accounts,
        error: accountsError
      } = await supabase.from('social_accounts').select('id, username, platform_user_id').eq('client_id', user.id).eq('platform', 'instagram');
      if (accountsError) {
        console.error('Error fetching accounts:', accountsError);
        throw accountsError;
      }
      // Apply client tag filter
      if (clientFilteredAccountIds != null) {
        if (clientFilteredAccountIds.length === 0) return [];
        accounts = (accounts || []).filter((a) => clientFilteredAccountIds.includes(a.id));
      }
      console.log('Found accounts:', accounts);
      if (!accounts || accounts.length === 0) {
        console.log('No accounts found');
        return [];
      }

      // Get latest data for each account (including those without ai_summary)
      const accountsWithData = await Promise.all(accounts.map(async account => {
        console.log('Fetching data for account:', account.username);
        const {
          data: latestData,
          error: dataError
        } = await supabase.from('instagram_account_data').select('ai_summary, followers_count, total_posts, engagement_rate, profile_picture_url').eq('platform_user_id', account.platform_user_id).order('created_at', {
          ascending: false
        }).limit(1).maybeSingle();
        if (dataError) {
          console.error('Error fetching data for account:', account.username, dataError);
          // Return account with null data instead of filtering out
          return {
            ...account,
            ai_summary: null,
            followers_count: null,
            total_posts: null,
            engagement_rate: null,
            profile_picture_url: null
          };
        }
        console.log('Latest data for', account.username, ':', latestData);
        return {
          ...account,
          ai_summary: latestData?.ai_summary || null,
          followers_count: latestData?.followers_count,
          total_posts: latestData?.total_posts,
          engagement_rate: latestData?.engagement_rate,
          profile_picture_url: latestData?.profile_picture_url
        };
      }));
      console.log('Final accounts with data:', accountsWithData);
      return accountsWithData as AIAccountData[];
    },
    enabled: !!user
  });

  const generateSingleAccountPDF = (account: AIAccountData) => {
    if (!account.ai_summary) {
      toast({
        title: 'No analysis data available',
        description: 'No AI analysis found for this account.',
        variant: 'destructive'
      });
      return;
    }
    const pdf = new jsPDF();
    const pageWidth = pdf.internal.pageSize.width;
    const margin = 20;
    let yPosition = margin;

    // Helper function to add text with word wrapping
    const addWrappedText = (text: string, x: number, y: number, maxWidth: number, fontSize = 10) => {
      pdf.setFontSize(fontSize);
      const lines = pdf.splitTextToSize(text, maxWidth);
      pdf.text(lines, x, y);
      return y + lines.length * fontSize * 0.5;
    };

    // Header
    pdf.setFontSize(24);
    pdf.setFont(undefined, 'bold');
    pdf.text('Instagram AI Insights Report', margin, yPosition);
    yPosition += 10;
    pdf.setFontSize(14);
    pdf.text('Powered by Google Gemini', margin, yPosition);
    yPosition += 15;
    pdf.setFontSize(12);
    pdf.setFont(undefined, 'normal');
    pdf.text(`Generated on: ${new Date().toLocaleDateString()}`, margin, yPosition);
    yPosition += 20;

    // Account header
    pdf.setFontSize(18);
    pdf.setFont(undefined, 'bold');
    pdf.text(`@${account.username}`, margin, yPosition);
    yPosition += 10;

    // Basic metrics
    pdf.setFontSize(10);
    pdf.setFont(undefined, 'normal');
    const metricsText = `Followers: ${account.followers_count?.toLocaleString() || 'N/A'} | Posts: ${account.total_posts || 'N/A'} | Engagement Rate: ${account.engagement_rate ? (account.engagement_rate * 100).toFixed(1) + '%' : 'N/A'}`;
    pdf.text(metricsText, margin, yPosition);
    yPosition += 15;
    const summary = account.ai_summary!;

    // Account Overview
    if (summary.account_overview) {
      pdf.setFontSize(14);
      pdf.setFont(undefined, 'bold');
      pdf.text('Account Overview', margin, yPosition);
      yPosition += 8;
      pdf.setFontSize(10);
      pdf.setFont(undefined, 'normal');
      if (summary.account_overview.summary) {
        yPosition = addWrappedText(`Summary: ${summary.account_overview.summary}`, margin, yPosition, pageWidth - 2 * margin);
        yPosition += 5;
      }
      if (summary.account_overview.content_type) {
        yPosition = addWrappedText(`Content Type: ${summary.account_overview.content_type}`, margin, yPosition, pageWidth - 2 * margin);
        yPosition += 5;
      }
      if (summary.account_overview.audience_engagement) {
        yPosition = addWrappedText(`Audience Engagement: ${summary.account_overview.audience_engagement}`, margin, yPosition, pageWidth - 2 * margin);
        yPosition += 8;
      }
    }

    // Content Strategy
    if (summary.content_strategy) {
      if (yPosition > 230) {
        pdf.addPage();
        yPosition = margin;
      }
      pdf.setFontSize(14);
      pdf.setFont(undefined, 'bold');
      pdf.text('Content Strategy', margin, yPosition);
      yPosition += 8;
      pdf.setFontSize(10);
      pdf.setFont(undefined, 'normal');
      if (summary.content_strategy.optimal_posting) {
        yPosition = addWrappedText(`Optimal Posting: ${summary.content_strategy.optimal_posting}`, margin, yPosition, pageWidth - 2 * margin);
        yPosition += 5;
      }
      if (summary.content_strategy.audience_insights) {
        yPosition = addWrappedText(`Audience Insights: ${summary.content_strategy.audience_insights}`, margin, yPosition, pageWidth - 2 * margin);
        yPosition += 5;
      }
      if (summary.content_strategy.content_recommendations) {
        yPosition = addWrappedText(`Content Recommendations: ${summary.content_strategy.content_recommendations}`, margin, yPosition, pageWidth - 2 * margin);
        yPosition += 8;
      }
    }

    // Performance Metrics
    if (summary.performance_metrics) {
      if (yPosition > 230) {
        pdf.addPage();
        yPosition = margin;
      }
      pdf.setFontSize(14);
      pdf.setFont(undefined, 'bold');
      pdf.text('Performance Metrics', margin, yPosition);
      yPosition += 8;
      pdf.setFontSize(10);
      pdf.setFont(undefined, 'normal');
      if (summary.performance_metrics.engagement_trends) {
        yPosition = addWrappedText(`Engagement Trends: ${summary.performance_metrics.engagement_trends}`, margin, yPosition, pageWidth - 2 * margin);
        yPosition += 5;
      }
      if (summary.performance_metrics.growth_indicators) {
        yPosition = addWrappedText(`Growth Indicators: ${summary.performance_metrics.growth_indicators}`, margin, yPosition, pageWidth - 2 * margin);
        yPosition += 5;
      }
      if (summary.performance_metrics.best_performing_content) {
        yPosition = addWrappedText(`Best Performing Content: ${summary.performance_metrics.best_performing_content}`, margin, yPosition, pageWidth - 2 * margin);
        yPosition += 8;
      }
    }

    // Action Items
    if (summary.action_items && summary.action_items.length > 0) {
      if (yPosition > 230) {
        pdf.addPage();
        yPosition = margin;
      }
      pdf.setFontSize(14);
      pdf.setFont(undefined, 'bold');
      pdf.text('Action Items', margin, yPosition);
      yPosition += 8;
      pdf.setFontSize(10);
      pdf.setFont(undefined, 'normal');
      summary.action_items.forEach((item, itemIndex) => {
        if (yPosition > 270) {
          pdf.addPage();
          yPosition = margin;
        }
        yPosition = addWrappedText(`${itemIndex + 1}. ${item}`, margin, yPosition, pageWidth - 2 * margin);
        yPosition += 3;
      });
    }

    // Save the PDF
    pdf.save(`Instagram_AI_Insights_${account.username}_${new Date().toISOString().split('T')[0]}.pdf`);
    toast({
      title: 'Report downloaded',
      description: `AI insights report for @${account.username} has been downloaded.`
    });
  };

  const generatePDF = () => {
    if (!accountsData || accountsData.length === 0) {
      toast({
        title: 'No data available',
        description: 'No accounts found to generate report.',
        variant: 'destructive'
      });
      return;
    }

    // Filter accounts that have ai_summary for PDF generation
    const accountsWithAnalysis = accountsData.filter(account => account.ai_summary);
    if (accountsWithAnalysis.length === 0) {
      toast({
        title: 'No analysis data available',
        description: 'No accounts with AI analysis found to generate report.',
        variant: 'destructive'
      });
      return;
    }
    const pdf = new jsPDF();
    const pageWidth = pdf.internal.pageSize.width;
    const margin = 20;
    let yPosition = margin;

    // Helper function to add text with word wrapping
    const addWrappedText = (text: string, x: number, y: number, maxWidth: number, fontSize = 10) => {
      pdf.setFontSize(fontSize);
      const lines = pdf.splitTextToSize(text, maxWidth);
      pdf.text(lines, x, y);
      return y + lines.length * fontSize * 0.5;
    };

    // Header
    pdf.setFontSize(24);
    pdf.setFont(undefined, 'bold');
    pdf.text('Instagram Analytics Report', margin, yPosition);
    yPosition += 15;
    pdf.setFontSize(12);
    pdf.setFont(undefined, 'normal');
    pdf.text(`Generated on: ${new Date().toLocaleDateString()}`, margin, yPosition);
    yPosition += 20;

    // Process each account with analysis
    accountsWithAnalysis.forEach((account, index) => {
      // Check if we need a new page
      if (yPosition > 250) {
        pdf.addPage();
        yPosition = margin;
      }

      // Account header
      pdf.setFontSize(18);
      pdf.setFont(undefined, 'bold');
      pdf.text(`@${account.username}`, margin, yPosition);
      yPosition += 10;

      // Basic metrics
      pdf.setFontSize(10);
      pdf.setFont(undefined, 'normal');
      const metricsText = `Followers: ${account.followers_count?.toLocaleString() || 'N/A'} | Posts: ${account.total_posts || 'N/A'} | Engagement Rate: ${account.engagement_rate ? (account.engagement_rate * 100).toFixed(1) + '%' : 'N/A'}`;
      pdf.text(metricsText, margin, yPosition);
      yPosition += 15;
      const summary = account.ai_summary!;

      // Account Overview
      if (summary.account_overview) {
        pdf.setFontSize(14);
        pdf.setFont(undefined, 'bold');
        pdf.text('Account Overview', margin, yPosition);
        yPosition += 8;
        pdf.setFontSize(10);
        pdf.setFont(undefined, 'normal');
        if (summary.account_overview.summary) {
          yPosition = addWrappedText(`Summary: ${summary.account_overview.summary}`, margin, yPosition, pageWidth - 2 * margin);
          yPosition += 5;
        }
        if (summary.account_overview.content_type) {
          yPosition = addWrappedText(`Content Type: ${summary.account_overview.content_type}`, margin, yPosition, pageWidth - 2 * margin);
          yPosition += 5;
        }
        if (summary.account_overview.audience_engagement) {
          yPosition = addWrappedText(`Audience Engagement: ${summary.account_overview.audience_engagement}`, margin, yPosition, pageWidth - 2 * margin);
          yPosition += 8;
        }
      }

      // Content Strategy
      if (summary.content_strategy) {
        if (yPosition > 230) {
          pdf.addPage();
          yPosition = margin;
        }
        pdf.setFontSize(14);
        pdf.setFont(undefined, 'bold');
        pdf.text('Content Strategy', margin, yPosition);
        yPosition += 8;
        pdf.setFontSize(10);
        pdf.setFont(undefined, 'normal');
        if (summary.content_strategy.optimal_posting) {
          yPosition = addWrappedText(`Optimal Posting: ${summary.content_strategy.optimal_posting}`, margin, yPosition, pageWidth - 2 * margin);
          yPosition += 5;
        }
        if (summary.content_strategy.audience_insights) {
          yPosition = addWrappedText(`Audience Insights: ${summary.content_strategy.audience_insights}`, margin, yPosition, pageWidth - 2 * margin);
          yPosition += 5;
        }
        if (summary.content_strategy.content_recommendations) {
          yPosition = addWrappedText(`Content Recommendations: ${summary.content_strategy.content_recommendations}`, margin, yPosition, pageWidth - 2 * margin);
          yPosition += 8;
        }
      }

      // Performance Metrics
      if (summary.performance_metrics) {
        if (yPosition > 230) {
          pdf.addPage();
          yPosition = margin;
        }
        pdf.setFontSize(14);
        pdf.setFont(undefined, 'bold');
        pdf.text('Performance Metrics', margin, yPosition);
        yPosition += 8;
        pdf.setFontSize(10);
        pdf.setFont(undefined, 'normal');
        if (summary.performance_metrics.engagement_trends) {
          yPosition = addWrappedText(`Engagement Trends: ${summary.performance_metrics.engagement_trends}`, margin, yPosition, pageWidth - 2 * margin);
          yPosition += 5;
        }
        if (summary.performance_metrics.growth_indicators) {
          yPosition = addWrappedText(`Growth Indicators: ${summary.performance_metrics.growth_indicators}`, margin, yPosition, pageWidth - 2 * margin);
          yPosition += 5;
        }
        if (summary.performance_metrics.best_performing_content) {
          yPosition = addWrappedText(`Best Performing Content: ${summary.performance_metrics.best_performing_content}`, margin, yPosition, pageWidth - 2 * margin);
          yPosition += 8;
        }
      }

      // Action Items
      if (summary.action_items && summary.action_items.length > 0) {
        if (yPosition > 230) {
          pdf.addPage();
          yPosition = margin;
        }
        pdf.setFontSize(14);
        pdf.setFont(undefined, 'bold');
        pdf.text('Action Items', margin, yPosition);
        yPosition += 8;
        pdf.setFontSize(10);
        pdf.setFont(undefined, 'normal');
        summary.action_items.forEach((item, itemIndex) => {
          if (yPosition > 270) {
            pdf.addPage();
            yPosition = margin;
          }
          yPosition = addWrappedText(`${itemIndex + 1}. ${item}`, margin, yPosition, pageWidth - 2 * margin);
          yPosition += 3;
        });
      }

      // Add spacing between accounts
      yPosition += 15;

      // Add separator line if not last account
      if (index < accountsWithAnalysis.length - 1) {
        pdf.setDrawColor(200, 200, 200);
        pdf.line(margin, yPosition, pageWidth - margin, yPosition);
        yPosition += 10;
      }
    });

    // Save the PDF
    pdf.save(`Instagram_Analytics_Report_${new Date().toISOString().split('T')[0]}.pdf`);
    toast({
      title: 'Report downloaded',
      description: 'Your Instagram analytics report has been generated and downloaded.'
    });
  };

  if (isLoading) {
    return (
        <div className="min-h-screen flex w-full crypto-grid">
          <AppSidebar />
          <SidebarInset>
            <div className="glass-effect p-4 sm:p-6 bg-gradient-to-b from-transparent to-black/5">
              <div className="flex items-center gap-2">
                <SidebarTrigger className="sidebar-trigger" />
                <h1 className="text-3xl font-bold font-poppins gradient-text flex items-center gap-grid-2">
                  <Brain className="h-8 w-8 text-purple-400" />
                  AI Insights
                </h1>
              </div>
            </div>
            <div className="flex-1 p-grid-6 overflow-auto">
              <PageLoading message="Loading Reports..." />
            </div>
          </SidebarInset>
        </div>
    );
  }

  if (error) {
    console.error('Reports error:', error);
    return (
        <div className="min-h-screen flex w-full crypto-grid">
          <AppSidebar />
          <SidebarInset>
            <div className="glass-effect p-4 sm:p-6 bg-gradient-to-b from-transparent to-black/5">
              <div className="flex items-center gap-2">
                <SidebarTrigger className="sidebar-trigger" />
                <h1 className="text-3xl font-bold font-poppins gradient-text flex items-center gap-grid-2">
                  <Brain className="h-8 w-8 text-purple-400" />
                  AI Insights
                </h1>
              </div>
            </div>
            <div className="flex-1 p-grid-6 overflow-auto">
              <div className="text-center py-16">
                <div className="glass-card p-grid-8 rounded-xl floating-shadow max-w-md mx-auto">
                  <div className="w-20 h-20 bg-red-500/20 rounded-full mx-auto mb-grid-6 flex items-center justify-center">
                    <FileText className="h-10 w-10 text-red-400" />
                  </div>
                  <h2 className="text-xl font-semibold text-white mb-grid-4 font-poppins">Error Loading Reports</h2>
                  <p className="text-gray-400 font-inter">Unable to fetch your analytics data. Please try again.</p>
                </div>
              </div>
            </div>
          </SidebarInset>
        </div>
    );
  }

  if (!accountsData || accountsData.length === 0) {
    return (
        <div className="min-h-screen flex w-full crypto-grid">
          <AppSidebar />
          <SidebarInset>
            <div className="glass-effect p-4 sm:p-6 bg-gradient-to-b from-transparent to-black/5">
              <div className="flex items-center gap-2">
                <SidebarTrigger className="sidebar-trigger" />
                <h1 className="text-3xl font-bold font-poppins gradient-text flex items-center gap-grid-2">
                  <Brain className="h-8 w-8 text-purple-400" />
                  AI Insights
                </h1>
              </div>
            </div>
            <div className="flex-1 p-grid-6 overflow-auto">
              <div className="text-center py-16">
                <div className="glass-card p-grid-8 rounded-xl floating-shadow max-w-md mx-auto">
                  <div className="w-20 h-20 neon-gradient rounded-full mx-auto mb-grid-6 flex items-center justify-center">
                    <FileText className="h-10 w-10 text-white" />
                  </div>
                  <h2 className="text-xl font-semibold text-white mb-grid-4 font-poppins">No Accounts Found</h2>
                  <p className="text-gray-400 font-inter mb-grid-6">
                    Connect Instagram accounts first to view AI insights and analytics.
                  </p>
                </div>
              </div>
            </div>
          </SidebarInset>
        </div>
    );
  }

  // Separate accounts with and without AI analysis
  const accountsWithAnalysis = accountsData.filter(account => account.ai_summary);
  const accountsWithoutAnalysis = accountsData.filter(account => !account.ai_summary);

  return (
      <div className="min-h-screen flex w-full crypto-grid">
        <AppSidebar />
        <SidebarInset>
          <PageHeader
            title="AI Insights"
            description="Powered by Google Gemini - Advanced analytics and insights for your social media accounts"
            icon={Brain}
            badge="AI"
            actions={
              <Button
                onClick={handleExportAIReport}
                className="premium-card text-foreground hover:bg-accent/20 hover-scale border-primary/30 flex items-center gap-2"
                disabled={isLoading}
              >
                <Download className="h-4 w-4" />
                Export AI Report
              </Button>
            }
          />


          {/* Main Content */}
          <div className="flex-1 p-grid-6 overflow-hidden">
            <div className="h-full space-y-grid-6">
              {/* Accounts with AI Analysis */}
              {accountsWithAnalysis.length > 0 && (
                <div className="h-1/2">
                  <h2 className="text-2xl font-bold text-white mb-grid-4 font-poppins">Analyzed Accounts</h2>
                  <ScrollArea className="h-full pr-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-grid-4">
                      {accountsWithAnalysis.map(account => (
                        <Card key={account.id} className="glass-card border-white/10 hover:border-purple-400/30 transition-all">
                          <CardHeader className="pb-3">
                            <CardTitle className="text-white font-poppins flex items-center gap-3">
                              <Avatar className="w-8 h-8">
                                <AvatarImage src={account.profile_picture_url} alt={account.username} />
                                <AvatarFallback className="bg-neon-gradient">
                                  <Users className="h-4 w-4 text-white" />
                                </AvatarFallback>
                              </Avatar>
                              <div className="flex-1 min-w-0">
                                <div className="text-base truncate">@{account.username}</div>
                                <div className="text-xs text-gray-400 font-normal">
                                  {account.followers_count?.toLocaleString()} followers
                                </div>
                              </div>
                            </CardTitle>
                          </CardHeader>
                          <CardContent className="pt-0 space-y-3">
                            <div className="flex gap-2 text-xs text-gray-400">
                              <span>{account.total_posts} posts</span>
                              {account.engagement_rate && (
                                <span>• {(account.engagement_rate * 100).toFixed(1)}% engagement</span>
                              )}
                            </div>
                            
                            <div className="flex gap-1.5">
                              <Dialog>
                                <DialogTrigger asChild>
                                  <Button 
                                    variant="outline" 
                                    size="sm" 
                                    className="flex-1 h-8 text-xs border-cyan-400/30 text-cyan-400 hover:bg-cyan-400/10 px-2" 
                                    onClick={() => setSelectedAccount(account)}
                                  >
                                    <Eye className="h-3 w-3 mr-1" />
                                    View
                                  </Button>
                                </DialogTrigger>
                                <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto glass-card border-white/10">
                                  <DialogHeader>
                                    <DialogTitle className="text-white font-poppins flex items-center gap-2">
                                      <Brain className="h-5 w-5 text-purple-400" />
                                      AI Insights for @{account.username}
                                    </DialogTitle>
                                  </DialogHeader>
                                  <div className="space-y-grid-6 text-white">
                                    {/* Account Overview */}
                                    {account.ai_summary?.account_overview && <div className="space-y-3">
                                        <h3 className="text-lg font-semibold text-white font-poppins flex items-center gap-2">
                                          <TrendingUp className="h-5 w-5 text-cyan-400" />
                                          Account Overview
                                        </h3>
                                        <div className="space-y-2 text-gray-300 font-inter">
                                          {account.ai_summary.account_overview.summary && <p><span className="text-cyan-400 font-medium">Summary:</span> {account.ai_summary.account_overview.summary}</p>}
                                          {account.ai_summary.account_overview.content_type && <p><span className="text-cyan-400 font-medium">Content Type:</span> {account.ai_summary.account_overview.content_type}</p>}
                                          {account.ai_summary.account_overview.audience_engagement && <p><span className="text-cyan-400 font-medium">Audience Engagement:</span> {account.ai_summary.account_overview.audience_engagement}</p>}
                                        </div>
                                      </div>}

                                    {/* Content Strategy */}
                                    {account.ai_summary?.content_strategy && <div className="space-y-3">
                                        <h3 className="text-lg font-semibold text-white font-poppins flex items-center gap-2">
                                          <Target className="h-5 w-5 text-purple-400" />
                                          Content Strategy
                                        </h3>
                                        <div className="space-y-2 text-gray-300 font-inter">
                                          {account.ai_summary.content_strategy.optimal_posting && <p><span className="text-purple-400 font-medium">Optimal Posting:</span> {account.ai_summary.content_strategy.optimal_posting}</p>}
                                          {account.ai_summary.content_strategy.audience_insights && <p><span className="text-purple-400 font-medium">Audience Insights:</span> {account.ai_summary.content_strategy.audience_insights}</p>}
                                          {account.ai_summary.content_strategy.content_recommendations && <p><span className="text-purple-400 font-medium">Content Recommendations:</span> {account.ai_summary.content_strategy.content_recommendations}</p>}
                                        </div>
                                      </div>}

                                    {/* Performance Metrics */}
                                    {account.ai_summary?.performance_metrics && <div className="space-y-3">
                                        <h3 className="text-lg font-semibold text-white font-poppins flex items-center gap-2">
                                          <BarChart3 className="h-5 w-5 text-green-400" />
                                          Performance Metrics
                                        </h3>
                                        <div className="space-y-2 text-gray-300 font-inter">
                                          {account.ai_summary.performance_metrics.engagement_trends && <p><span className="text-green-400 font-medium">Engagement Trends:</span> {account.ai_summary.performance_metrics.engagement_trends}</p>}
                                          {account.ai_summary.performance_metrics.growth_indicators && <p><span className="text-green-400 font-medium">Growth Indicators:</span> {account.ai_summary.performance_metrics.growth_indicators}</p>}
                                          {account.ai_summary.performance_metrics.best_performing_content && <p><span className="text-green-400 font-medium">Best Performing Content:</span> {account.ai_summary.performance_metrics.best_performing_content}</p>}
                                        </div>
                                      </div>}

                                    {/* Action Items */}
                                    {account.ai_summary?.action_items && account.ai_summary.action_items.length > 0 && <div className="space-y-3">
                                        <h3 className="text-lg font-semibold text-white font-poppins flex items-center gap-2">
                                          <Calendar className="h-5 w-5 text-yellow-400" />
                                          Action Items
                                        </h3>
                                        <ul className="space-y-2 text-gray-300 font-inter">
                                          {account.ai_summary.action_items.map((item, index) => <li key={index} className="flex items-start gap-2">
                                              <span className="text-yellow-400 font-medium mt-1">{index + 1}.</span>
                                              <span>{item}</span>
                                            </li>)}
                                        </ul>
                                      </div>}
                                  </div>
                                </DialogContent>
                              </Dialog>
                              
                              <Button 
                                onClick={() => generateSingleAccountPDF(account)} 
                                size="sm" 
                                className="flex-1 h-8 text-xs neon-gradient hover:neon-gradient-hover text-white font-medium px-2"
                              >
                                <Download className="h-3 w-3 mr-1" />
                                PDF
                              </Button>
                              
                              <Dialog>
                                <DialogTrigger asChild>
                                  <Button 
                                    variant="outline" 
                                    size="sm" 
                                    className="flex-1 h-8 text-xs border-purple-400/30 text-purple-400 hover:bg-purple-400/10 px-2"
                                    onClick={() => {
                                      setEmailAccount(account);
                                      setRecipientEmail(user?.email || '');
                                    }}
                                  >
                                    <Mail className="h-3 w-3 mr-1" />
                                    Email
                                  </Button>
                                </DialogTrigger>
                                <DialogContent className="glass-card border-white/10">
                                  <DialogHeader>
                                    <DialogTitle className="text-white font-poppins">
                                      Email Report for @{account.username}
                                    </DialogTitle>
                                  </DialogHeader>
                                  <div className="space-y-4">
                                    <div>
                                      <Label className="text-gray-300">Recipient Email</Label>
                                      <Input
                                        type="email"
                                        value={recipientEmail}
                                        onChange={(e) => setRecipientEmail(e.target.value)}
                                        placeholder="Enter email address"
                                        className="mt-1"
                                      />
                                    </div>
                                    <Button
                                      onClick={handleSendEmail}
                                      disabled={sendingEmail || !recipientEmail}
                                      className="w-full neon-gradient hover:neon-gradient-hover text-white"
                                    >
                                      {sendingEmail ? 'Sending...' : 'Send Report'}
                                    </Button>
                                  </div>
                                </DialogContent>
                              </Dialog>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </ScrollArea>
                </div>
              )}

              {/* Accounts without AI Analysis */}
              {accountsWithoutAnalysis.length > 0 && (
                <div className={accountsWithAnalysis.length > 0 ? "h-1/2" : "h-full"}>
                  <h2 className="text-2xl font-bold text-white mb-grid-4 font-poppins">Pending Analysis</h2>
                  <ScrollArea className="h-full pr-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-grid-4">
                      {accountsWithoutAnalysis.map(account => (
                        <Card key={account.id} className="glass-card border-white/10 opacity-60">
                          <CardContent className="p-4">
                            <div className="flex items-center gap-3">
                              <Avatar className="w-8 h-8">
                                <AvatarImage src={account.profile_picture_url} alt={account.username} />
                                <AvatarFallback className="bg-gray-600">
                                  <Users className="h-4 w-4 text-gray-400" />
                                </AvatarFallback>
                              </Avatar>
                              <div className="min-w-0">
                                <h3 className="text-white font-poppins font-semibold text-sm truncate">@{account.username}</h3>
                                <p className="text-gray-400 text-xs font-inter">Analysis in progress...</p>
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </ScrollArea>
                </div>
              )}

              {/* No data message */}
              {accountsWithAnalysis.length === 0 && accountsWithoutAnalysis.length === 0 && (
                <div className="text-center py-16">
                  <div className="glass-card p-grid-8 rounded-xl floating-shadow max-w-md mx-auto">
                    <div className="w-20 h-20 neon-gradient rounded-full mx-auto mb-grid-6 flex items-center justify-center">
                      <Brain className="h-10 w-10 text-white" />
                    </div>
                    <h2 className="text-xl font-semibold text-white mb-grid-4 font-poppins">No AI Insights Available</h2>
                    <p className="text-gray-400 font-inter mb-grid-6">
                      Connect Instagram accounts and wait for analysis to complete before viewing AI insights.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </SidebarInset>
      </div>
  );
};

export default Reports;
