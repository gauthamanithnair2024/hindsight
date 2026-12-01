import { BannerMessagesManager } from '@/components/admin/BannerMessagesManager';
import { AppSidebar } from '@/components/layout/AppSidebar';
import { SidebarInset, SidebarTrigger } from '@/components/ui/sidebar';
import { PageHeader } from '@/components/layout/PageHeader';
import { MessageSquare } from 'lucide-react';
const BannerManagement = () => {
  return <>
      <AppSidebar />
      <SidebarInset>
        
        <div className="flex flex-1 flex-col gap-4 p-4 pt-0">
          <PageHeader title="Banner Management" description="Manage banner messages and notifications" icon={MessageSquare} variant="admin" />
          <div className="min-h-screen bg-gradient-hero">
            <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8 max-w-7xl">
              <BannerMessagesManager />
            </div>
          </div>
        </div>
      </SidebarInset>
    </>;
};
export default BannerManagement;