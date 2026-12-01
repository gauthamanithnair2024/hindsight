import { PageLoading } from '@/components/ui/loading';
import { AppSidebar } from '@/components/layout/AppSidebar';
import { SidebarInset } from '@/components/ui/sidebar';
import { PageHeader } from '@/components/layout/PageHeader';
import { Target, Plus } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { useState } from 'react';
import { toast } from 'sonner';
import { CampaignCard } from '@/components/campaigns/CampaignCard';
import { CreateCampaignModal } from '@/components/campaigns/CreateCampaignModal';
import { CampaignDetail } from '@/components/campaigns/CampaignDetail';
import { Card, CardContent, CardDescription, CardTitle } from '@/components/ui/card';

const Campaigns = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [showCreate, setShowCreate] = useState(false);
  const [selectedCampaignId, setSelectedCampaignId] = useState<string | null>(null);

  const { data: campaigns, isLoading } = useQuery({
    queryKey: ['campaigns', user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('campaigns')
        .select('*')
        .eq('user_id', user!.id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!user?.id,
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('campaigns').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['campaigns'] });
      toast.success('Campaign deleted');
      if (selectedCampaignId) setSelectedCampaignId(null);
    },
  });

  if (selectedCampaignId) {
    return (
      <div className="min-h-screen flex w-full bg-background">
        <AppSidebar />
        <SidebarInset>
          <CampaignDetail
            campaignId={selectedCampaignId}
            onBack={() => setSelectedCampaignId(null)}
          />
        </SidebarInset>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex w-full bg-background">
      <AppSidebar />
      <SidebarInset>
        <PageHeader
          title="Campaign ROI Tracker"
          description="Track influencer performance across campaign periods"
          icon={Target}
        />

        <div className="flex-1 p-6">
          <div className="max-w-5xl mx-auto">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-bold">Your Campaigns</h2>
              <Button
                onClick={() => setShowCreate(true)}
                className="border-2 border-foreground shadow-brutal-sm"
              >
                <Plus className="h-4 w-4 mr-2" />
                New Campaign
              </Button>
            </div>

            {isLoading ? (
              <PageLoading />
            ) : !campaigns || campaigns.length === 0 ? (
              <Card className="border-2 border-foreground shadow-brutal-sm">
                <CardContent className="flex flex-col items-center justify-center py-12">
                  <Target className="h-12 w-12 text-muted-foreground mb-4" />
                  <CardTitle className="text-xl mb-2">No Campaigns Yet</CardTitle>
                  <CardDescription className="text-center mb-4">
                    Create your first campaign to start tracking influencer ROI over specific periods.
                  </CardDescription>
                  <Button onClick={() => setShowCreate(true)}>
                    <Plus className="h-4 w-4 mr-2" />
                    Create Campaign
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {campaigns.map((campaign) => (
                  <CampaignCard
                    key={campaign.id}
                    campaign={campaign}
                    onClick={() => setSelectedCampaignId(campaign.id)}
                    onDelete={() => deleteMutation.mutate(campaign.id)}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        <CreateCampaignModal
          open={showCreate}
          onOpenChange={setShowCreate}
        />
      </SidebarInset>
    </div>
  );
};

export default Campaigns;
