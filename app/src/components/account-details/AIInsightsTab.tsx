import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Download, Brain, TrendingUp, Target, BarChart3, Calendar, Eye } from 'lucide-react';
import { AccountData } from '@/types/accountTypes';
import jsPDF from 'jspdf';
import { toast } from '@/hooks/use-toast';
import { useState } from 'react';

interface AIInsightsTabProps {
  account: AccountData;
}

export const AIInsightsTab = ({ account }: AIInsightsTabProps) => {
  const [insightsDialogOpen, setInsightsDialogOpen] = useState(false);
  const igData = account.instagramData;
  const aiSummary = igData?.ai_summary;

  const generatePDF = () => {
    if (!aiSummary) { toast({ title: 'No analysis data available', description: 'No AI analysis found for this account.', variant: 'destructive' }); return; }
    const pdf = new jsPDF();
    const pageWidth = pdf.internal.pageSize.width;
    const margin = 20;
    let yPosition = margin;
    const addWrappedText = (text: string, x: number, y: number, maxWidth: number, fontSize = 10) => { pdf.setFontSize(fontSize); const lines = pdf.splitTextToSize(text, maxWidth); pdf.text(lines, x, y); return y + lines.length * fontSize * 0.5; };
    pdf.setFontSize(24); pdf.setFont(undefined, 'bold'); pdf.text('Instagram AI Insights Report', margin, yPosition); yPosition += 10;
    pdf.setFontSize(14); pdf.text('Powered by Google Gemini', margin, yPosition); yPosition += 15;
    pdf.setFontSize(12); pdf.setFont(undefined, 'normal'); pdf.text(`Generated on: ${new Date().toLocaleDateString()}`, margin, yPosition); yPosition += 20;
    pdf.setFontSize(18); pdf.setFont(undefined, 'bold'); pdf.text(`@${account.username}`, margin, yPosition); yPosition += 10;
    pdf.setFontSize(10); pdf.setFont(undefined, 'normal');
    const metricsText = `Followers: ${igData?.followers_count?.toLocaleString() || 'N/A'} | Posts: ${igData?.total_posts || 'N/A'} | Engagement Rate: ${igData?.engagement_rate ? (igData.engagement_rate * 100).toFixed(1) + '%' : 'N/A'}`;
    pdf.text(metricsText, margin, yPosition); yPosition += 15;
    if (aiSummary.account_overview) { pdf.setFontSize(14); pdf.setFont(undefined, 'bold'); pdf.text('Account Overview', margin, yPosition); yPosition += 8; pdf.setFontSize(10); pdf.setFont(undefined, 'normal'); if (aiSummary.account_overview.summary) { yPosition = addWrappedText(`Summary: ${aiSummary.account_overview.summary}`, margin, yPosition, pageWidth - 2 * margin); yPosition += 5; } if (aiSummary.account_overview.content_type) { yPosition = addWrappedText(`Content Type: ${aiSummary.account_overview.content_type}`, margin, yPosition, pageWidth - 2 * margin); yPosition += 5; } if (aiSummary.account_overview.audience_engagement) { yPosition = addWrappedText(`Audience Engagement: ${aiSummary.account_overview.audience_engagement}`, margin, yPosition, pageWidth - 2 * margin); yPosition += 8; } }
    if (aiSummary.content_strategy) { if (yPosition > 230) { pdf.addPage(); yPosition = margin; } pdf.setFontSize(14); pdf.setFont(undefined, 'bold'); pdf.text('Content Strategy', margin, yPosition); yPosition += 8; pdf.setFontSize(10); pdf.setFont(undefined, 'normal'); if (aiSummary.content_strategy.optimal_posting) { yPosition = addWrappedText(`Optimal Posting: ${aiSummary.content_strategy.optimal_posting}`, margin, yPosition, pageWidth - 2 * margin); yPosition += 5; } if (aiSummary.content_strategy.audience_insights) { yPosition = addWrappedText(`Audience Insights: ${aiSummary.content_strategy.audience_insights}`, margin, yPosition, pageWidth - 2 * margin); yPosition += 5; } if (aiSummary.content_strategy.content_recommendations) { yPosition = addWrappedText(`Content Recommendations: ${aiSummary.content_strategy.content_recommendations}`, margin, yPosition, pageWidth - 2 * margin); yPosition += 8; } }
    if (aiSummary.performance_metrics) { if (yPosition > 230) { pdf.addPage(); yPosition = margin; } pdf.setFontSize(14); pdf.setFont(undefined, 'bold'); pdf.text('Performance Metrics', margin, yPosition); yPosition += 8; pdf.setFontSize(10); pdf.setFont(undefined, 'normal'); if (aiSummary.performance_metrics.engagement_trends) { yPosition = addWrappedText(`Engagement Trends: ${aiSummary.performance_metrics.engagement_trends}`, margin, yPosition, pageWidth - 2 * margin); yPosition += 5; } if (aiSummary.performance_metrics.growth_indicators) { yPosition = addWrappedText(`Growth Indicators: ${aiSummary.performance_metrics.growth_indicators}`, margin, yPosition, pageWidth - 2 * margin); yPosition += 5; } if (aiSummary.performance_metrics.best_performing_content) { yPosition = addWrappedText(`Best Performing Content: ${aiSummary.performance_metrics.best_performing_content}`, margin, yPosition, pageWidth - 2 * margin); yPosition += 8; } }
    if (aiSummary.action_items && aiSummary.action_items.length > 0) { if (yPosition > 230) { pdf.addPage(); yPosition = margin; } pdf.setFontSize(14); pdf.setFont(undefined, 'bold'); pdf.text('Action Items', margin, yPosition); yPosition += 8; pdf.setFontSize(10); pdf.setFont(undefined, 'normal'); aiSummary.action_items.forEach((item, itemIndex) => { if (yPosition > 270) { pdf.addPage(); yPosition = margin; } yPosition = addWrappedText(`${itemIndex + 1}. ${item}`, margin, yPosition, pageWidth - 2 * margin); yPosition += 3; }); }
    pdf.save(`Instagram_AI_Insights_${account.username}_${new Date().toISOString().split('T')[0]}.pdf`);
    toast({ title: 'Report downloaded', description: `AI insights report for @${account.username} has been downloaded.` });
  };

  if (!aiSummary) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-8 h-8 border-2 border-foreground bg-muted flex items-center justify-center">
            <Brain className="h-4 w-4 text-foreground" />
          </div>
          <h2 className="text-xl font-bold text-foreground">AI Insights</h2>
        </div>
        
        <div className="text-center py-16">
          <div className="border-2 border-foreground bg-card shadow-brutal p-8 max-w-md mx-auto">
            <div className="w-20 h-20 border-2 border-foreground bg-muted mx-auto mb-6 flex items-center justify-center">
              <Brain className="h-10 w-10 text-foreground" />
            </div>
            <h3 className="text-xl font-bold text-foreground mb-4">No AI Analysis Available</h3>
            <p className="text-muted-foreground mb-6">
              AI analysis is still in progress for @{account.username}. Please check back later for detailed insights.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 border-2 border-foreground bg-muted flex items-center justify-center">
            <Brain className="h-4 w-4 text-foreground" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-foreground">AI Insights</h2>
            <p className="text-muted-foreground text-sm">Powered by Google Gemini</p>
          </div>
        </div>
        
        <div className="flex gap-2">
          <Dialog open={insightsDialogOpen} onOpenChange={setInsightsDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" className="border-2 border-foreground text-foreground hover:bg-muted">
                <Eye className="h-4 w-4 mr-2" />
                View Full Report
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto border-2 border-foreground bg-background">
              <DialogHeader>
                <DialogTitle className="text-foreground font-bold flex items-center gap-2">
                  <Brain className="h-5 w-5 text-foreground" />
                  Complete AI Analysis for @{account.username}
                </DialogTitle>
              </DialogHeader>
              <div className="space-y-6 text-foreground">
                {aiSummary.account_overview && (
                  <div className="space-y-3">
                    <h3 className="text-lg font-bold text-foreground flex items-center gap-2">
                      <TrendingUp className="h-5 w-5" />
                      Account Overview
                    </h3>
                    <div className="space-y-2 text-muted-foreground">
                      {aiSummary.account_overview.summary && (<p><span className="text-foreground font-bold">Summary:</span> {aiSummary.account_overview.summary}</p>)}
                      {aiSummary.account_overview.content_type && (<p><span className="text-foreground font-bold">Content Type:</span> {aiSummary.account_overview.content_type}</p>)}
                      {aiSummary.account_overview.audience_engagement && (<p><span className="text-foreground font-bold">Audience Engagement:</span> {aiSummary.account_overview.audience_engagement}</p>)}
                    </div>
                  </div>
                )}
                {aiSummary.content_strategy && (
                  <div className="space-y-3">
                    <h3 className="text-lg font-bold text-foreground flex items-center gap-2">
                      <Target className="h-5 w-5" />
                      Content Strategy
                    </h3>
                    <div className="space-y-2 text-muted-foreground">
                      {aiSummary.content_strategy.optimal_posting && (<p><span className="text-foreground font-bold">Optimal Posting:</span> {aiSummary.content_strategy.optimal_posting}</p>)}
                      {aiSummary.content_strategy.audience_insights && (<p><span className="text-foreground font-bold">Audience Insights:</span> {aiSummary.content_strategy.audience_insights}</p>)}
                      {aiSummary.content_strategy.content_recommendations && (<p><span className="text-foreground font-bold">Content Recommendations:</span> {aiSummary.content_strategy.content_recommendations}</p>)}
                    </div>
                  </div>
                )}
                {aiSummary.performance_metrics && (
                  <div className="space-y-3">
                    <h3 className="text-lg font-bold text-foreground flex items-center gap-2">
                      <BarChart3 className="h-5 w-5" />
                      Performance Metrics
                    </h3>
                    <div className="space-y-2 text-muted-foreground">
                      {aiSummary.performance_metrics.engagement_trends && (<p><span className="text-foreground font-bold">Engagement Trends:</span> {aiSummary.performance_metrics.engagement_trends}</p>)}
                      {aiSummary.performance_metrics.growth_indicators && (<p><span className="text-foreground font-bold">Growth Indicators:</span> {aiSummary.performance_metrics.growth_indicators}</p>)}
                      {aiSummary.performance_metrics.best_performing_content && (<p><span className="text-foreground font-bold">Best Performing Content:</span> {aiSummary.performance_metrics.best_performing_content}</p>)}
                    </div>
                  </div>
                )}
                {aiSummary.action_items && aiSummary.action_items.length > 0 && (
                  <div className="space-y-3">
                    <h3 className="text-lg font-bold text-foreground flex items-center gap-2">
                      <Calendar className="h-5 w-5" />
                      Action Items
                    </h3>
                    <ul className="space-y-2 text-muted-foreground">
                      {aiSummary.action_items.map((item, index) => (
                        <li key={index} className="flex items-start gap-2">
                          <span className="text-foreground font-bold mt-1">{index + 1}.</span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </DialogContent>
          </Dialog>
          
          <Button onClick={generatePDF} className="bg-foreground text-background hover:bg-foreground/90 font-bold">
            <Download className="h-4 w-4 mr-2" />
            Download PDF
          </Button>
        </div>
      </div>

      {/* Quick Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {aiSummary.account_overview && (
          <Card className="border-2 border-foreground bg-card shadow-brutal-sm p-6">
            <CardHeader className="pb-3">
              <CardTitle className="text-foreground font-bold flex items-center gap-2">
                <TrendingUp className="w-4 h-4" />
                Account Overview
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0 space-y-3">
              {aiSummary.account_overview.summary && (<div><h4 className="text-foreground font-bold text-sm mb-1">Summary</h4><p className="text-muted-foreground text-sm line-clamp-3">{aiSummary.account_overview.summary}</p></div>)}
              {aiSummary.account_overview.content_type && (<div><h4 className="text-foreground font-bold text-sm mb-1">Content Type</h4><p className="text-muted-foreground text-sm">{aiSummary.account_overview.content_type}</p></div>)}
            </CardContent>
          </Card>
        )}
        {aiSummary.content_strategy && (
          <Card className="border-2 border-foreground bg-card shadow-brutal-sm p-6">
            <CardHeader className="pb-3">
              <CardTitle className="text-foreground font-bold flex items-center gap-2">
                <Target className="w-4 h-4" />
                Content Strategy
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0 space-y-3">
              {aiSummary.content_strategy.optimal_posting && (<div><h4 className="text-foreground font-bold text-sm mb-1">Optimal Posting</h4><p className="text-muted-foreground text-sm line-clamp-3">{aiSummary.content_strategy.optimal_posting}</p></div>)}
              {aiSummary.content_strategy.content_recommendations && (<div><h4 className="text-foreground font-bold text-sm mb-1">Recommendations</h4><p className="text-muted-foreground text-sm line-clamp-3">{aiSummary.content_strategy.content_recommendations}</p></div>)}
            </CardContent>
          </Card>
        )}
        {aiSummary.performance_metrics && (
          <Card className="border-2 border-foreground bg-card shadow-brutal-sm p-6">
            <CardHeader className="pb-3">
              <CardTitle className="text-foreground font-bold flex items-center gap-2">
                <BarChart3 className="w-4 h-4" />
                Performance Metrics
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0 space-y-3">
              {aiSummary.performance_metrics.engagement_trends && (<div><h4 className="text-foreground font-bold text-sm mb-1">Engagement Trends</h4><p className="text-muted-foreground text-sm line-clamp-3">{aiSummary.performance_metrics.engagement_trends}</p></div>)}
              {aiSummary.performance_metrics.growth_indicators && (<div><h4 className="text-foreground font-bold text-sm mb-1">Growth Indicators</h4><p className="text-muted-foreground text-sm line-clamp-3">{aiSummary.performance_metrics.growth_indicators}</p></div>)}
            </CardContent>
          </Card>
        )}
      </div>

      {/* Action Items */}
      {aiSummary.action_items && aiSummary.action_items.length > 0 && (
        <Card className="border-2 border-foreground bg-card shadow-brutal-sm p-6">
          <CardHeader className="pb-3">
            <CardTitle className="text-foreground font-bold flex items-center gap-2">
              <Calendar className="w-4 h-4" />
              Action Items
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="space-y-2">
              {aiSummary.action_items.slice(0, 5).map((item, index) => (
                <div key={index} className="flex items-start gap-3 p-3 bg-muted border border-foreground">
                  <span className="text-foreground font-bold mt-1 text-sm">{index + 1}.</span>
                  <span className="text-muted-foreground text-sm">{item}</span>
                </div>
              ))}
              {aiSummary.action_items.length > 5 && (
                <p className="text-muted-foreground text-sm mt-2">
                  +{aiSummary.action_items.length - 5} more items. View full report for complete list.
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
