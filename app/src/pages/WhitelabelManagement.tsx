import { WhitelabelManager } from '@/components/admin/WhitelabelManager';
import { SidebarInset, SidebarTrigger } from '@/components/ui/sidebar';
import { AppSidebar } from '@/components/layout/AppSidebar';
import { PageHeader } from '@/components/layout/PageHeader';
import { Globe } from 'lucide-react';
const WhitelabelManagement = () => {
  return <>
      <AppSidebar />
      <SidebarInset>
        
        <div className="flex flex-1 flex-col gap-4 p-4 pt-0">
          <PageHeader title="Whitelabel Management" description="Configure white label settings for different domains and subdomains. Manage branding, features, and access control for each client configuration." icon={Globe} variant="admin" />
          <WhitelabelManager />
        </div>
      </SidebarInset>
    </>;
};
export default WhitelabelManagement;