import { AppSidebar } from '@/components/layout/AppSidebar';
import { SidebarInset } from '@/components/ui/sidebar';
import { PageHeader } from '@/components/layout/PageHeader';
import { Bell } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AlertFeed } from '@/components/alerts/AlertFeed';
import { AlertSettings } from '@/components/alerts/AlertSettings';
import { SystemAlerts } from '@/components/alerts/SystemAlerts';
import { ScheduledReports } from '@/components/alerts/ScheduledReports';

const Alerts = () => {
  return (
    <div className="min-h-screen flex w-full bg-background">
      <AppSidebar />
      <SidebarInset>
        <PageHeader 
          title="Alerts" 
          description="Watchlist alerts and notifications" 
          icon={Bell} 
        />
        
        <div className="flex-1 p-6">
          <div className="max-w-4xl mx-auto">
            <Tabs defaultValue="feed">
            <TabsList className="mb-6">
                <TabsTrigger value="feed">Alert Feed</TabsTrigger>
                <TabsTrigger value="settings">Alert Settings</TabsTrigger>
                <TabsTrigger value="reports">Scheduled Reports</TabsTrigger>
                <TabsTrigger value="system">System Alerts</TabsTrigger>
              </TabsList>
              <TabsContent value="feed">
                <AlertFeed />
              </TabsContent>
              <TabsContent value="settings">
                <AlertSettings />
              </TabsContent>
              <TabsContent value="reports">
                <ScheduledReports />
              </TabsContent>
              <TabsContent value="system">
                <SystemAlerts />
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </SidebarInset>
    </div>
  );
};

export default Alerts;
