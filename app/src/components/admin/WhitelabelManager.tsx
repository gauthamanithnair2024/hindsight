import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Plus, Edit3, Trash2, Globe, Palette, Settings, Save, X, Upload, Link, Rocket, ExternalLink, Clock, Eye, Code, Users, UserPlus, UserMinus, UserCheck } from 'lucide-react';
import LoadingSpinner from '@/components/ui/loading';
import { toast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';

interface WhitelabelConfig {
  id: string;
  domain: string;
  app_name: string;
  logo_url: string | null;
  primary_color: string;
  secondary_color: string;
  allowed_routes: string[];
  features: Record<string, any>;
  is_active: boolean;
  created_by_admin_id: string;
  created_at: string;
  updated_at: string;
  subdomain_prefix: string | null;
  deployment_status: 'not_deployed' | 'pending' | 'deployed' | 'failed';
  deployment_url: string | null;
  deployment_notes: string | null;
  auto_deploy: boolean;
  price_per_account: number;
  origin: string | null;
}

interface AdminUser {
  id: string;
  email: string;
  full_name: string;
  origin: string | null;
  is_admin: boolean;
  created_at: string;
}

interface WhitelabelFormData {
  domain: string;
  app_name: string;
  logo_url: string;
  primary_color: string;
  secondary_color: string;
  allowed_routes: string;
  features: string;
  is_active: boolean;
  subdomain_prefix: string;
  deployment_status: 'not_deployed' | 'pending' | 'deployed' | 'failed';
  deployment_url: string;
  deployment_notes: string;
  auto_deploy: boolean;
  price_per_account: number;
  origin: string;
}

const defaultRoutes = [
  '/dashboard',
  '/account/:accountId',
  '/reports',
  '/top-posts',
  '/support',
  '/support2',
  '/profile',
  '/api-docs',
  '/subscription',
  '/admin'
];

const defaultFeatures = {
  hideAddAccount: false,
  hideSubscription: false,
  hideProfile: false,
  hideReports: false,
  hideTopPosts: false,
  hideSupport: false,
  hideAdmin: false,
  allowUserSignup: true,
  disableLandingPage: false,
  hideDashboardActions: false,
  disableAccountDeletion: false,
  disableLinkPreview: false
};

export const WhitelabelManager = () => {
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingConfig, setEditingConfig] = useState<WhitelabelConfig | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadMethod, setUploadMethod] = useState<'url' | 'upload'>('url');
  const [selectedConfigForAdmins, setSelectedConfigForAdmins] = useState<WhitelabelConfig | null>(null);
  const [isAdminManagementOpen, setIsAdminManagementOpen] = useState(false);
  const [formData, setFormData] = useState<WhitelabelFormData>({
    domain: '',
    app_name: '',
    logo_url: '',
    primary_color: 'hsl(263 70% 50%)',
    secondary_color: 'hsl(210 40% 98%)',
    allowed_routes: JSON.stringify(defaultRoutes, null, 2),
    features: JSON.stringify(defaultFeatures, null, 2),
    is_active: true,
    subdomain_prefix: '',
    deployment_status: 'not_deployed',
    deployment_url: '',
    deployment_notes: '',
    auto_deploy: false,
    price_per_account: 17000,
    origin: '',
  });

  const { user } = useAuth();
  const queryClient = useQueryClient();

  // Fetch whitelabel configs
  const { data: configs = [], isLoading } = useQuery({
    queryKey: ['whitelabel-configs'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('whitelabel_configs')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data as WhitelabelConfig[];
    }
  });

  // Fetch admin users
  const { data: adminUsers = [] } = useQuery({
    queryKey: ['admin-users'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, email, full_name, origin, is_admin, created_at')
        .eq('is_admin', true)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data as AdminUser[];
    }
  });

  // Fetch admins for a specific config
  const getAdminsForConfig = (configOrigin: string | null) => {
    return adminUsers.filter(admin => admin.origin === configOrigin);
  };

  // Fetch available admins (those without an origin or with null origin)
  const getAvailableAdmins = () => {
    return adminUsers.filter(admin => !admin.origin);
  };

  // Create/Update config mutation
  const saveConfigMutation = useMutation({
    mutationFn: async (data: WhitelabelFormData & { id?: string }) => {
      let allowed_routes, features;
      
      try {
        allowed_routes = JSON.parse(data.allowed_routes);
      } catch (e) {
        throw new Error('Invalid JSON format for allowed routes');
      }
      
      try {
        features = JSON.parse(data.features);
      } catch (e) {
        throw new Error('Invalid JSON format for features');
      }

      const configData = {
        domain: data.domain.toLowerCase().trim(),
        app_name: data.app_name,
        logo_url: data.logo_url || null,
        primary_color: data.primary_color,
        secondary_color: data.secondary_color,
        allowed_routes,
        features,
        is_active: data.is_active,
        created_by_admin_id: user?.id,
        subdomain_prefix: data.subdomain_prefix || null,
        deployment_status: data.deployment_status,
        deployment_url: data.deployment_url || null,
        deployment_notes: data.deployment_notes || null,
        auto_deploy: data.auto_deploy,
        price_per_account: data.price_per_account,
        origin: data.origin || null,
      };

      if (data.id) {
        // Update existing
        const { error } = await supabase
          .from('whitelabel_configs')
          .update(configData)
          .eq('id', data.id);
        if (error) throw error;
      } else {
        // Create new
        const { error } = await supabase
          .from('whitelabel_configs')
          .insert(configData);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['whitelabel-configs'] });
      setIsCreateOpen(false);
      setEditingConfig(null);
      resetForm();
      toast({
        title: 'Success',
        description: 'Whitelabel configuration saved successfully.',
      });
    },
    onError: (error: any) => {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
    }
  });

  // Delete config mutation
  const deleteConfigMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('whitelabel_configs')
        .delete()
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['whitelabel-configs'] });
      toast({
        title: 'Success',
        description: 'Whitelabel configuration deleted.',
      });
    },
    onError: (error: any) => {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
    }
  });

  // Toggle active status mutation
  const toggleActiveMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      const { error } = await supabase
        .from('whitelabel_configs')
        .update({ is_active: isActive })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['whitelabel-configs'] });
      toast({
        title: 'Success',
        description: 'Configuration status updated.',
      });
    },
    onError: (error: any) => {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
    }
  });

  // Assign admin to config mutation
  const assignAdminMutation = useMutation({
    mutationFn: async ({ adminId, configOrigin }: { adminId: string; configOrigin: string | null }) => {
      const { error } = await supabase
        .from('profiles')
        .update({ origin: configOrigin })
        .eq('id', adminId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      toast({
        title: 'Success',
        description: 'Admin assigned to configuration successfully.',
      });
    },
    onError: (error: any) => {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
    }
  });

  // Unassign admin from config mutation
  const unassignAdminMutation = useMutation({
    mutationFn: async (adminId: string) => {
      const { error } = await supabase
        .from('profiles')
        .update({ origin: null })
        .eq('id', adminId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      toast({
        title: 'Success',
        description: 'Admin unassigned from configuration.',
      });
    },
    onError: (error: any) => {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
    }
  });

  // Handle file upload
  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast({
        title: 'Invalid file type',
        description: 'Please select an image file.',
        variant: 'destructive',
      });
      return;
    }

    setUploading(true);
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `logo-${Date.now()}.${fileExt}`;
      const filePath = `whitelabel-logos/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('assets')
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('assets')
        .getPublicUrl(filePath);

      setFormData(prev => ({ ...prev, logo_url: publicUrl }));
      
      toast({
        title: 'Success',
        description: 'Logo uploaded successfully.',
      });
    } catch (error: any) {
      toast({
        title: 'Upload failed',
        description: error.message,
        variant: 'destructive',
      });
    } finally {
      setUploading(false);
    }
  };

  const resetForm = () => {
    setFormData({
      domain: '',
      app_name: '',
      logo_url: '',
      primary_color: 'hsl(263 70% 50%)',
      secondary_color: 'hsl(210 40% 98%)',
      allowed_routes: JSON.stringify(defaultRoutes, null, 2),
      features: JSON.stringify(defaultFeatures, null, 2),
      is_active: true,
      subdomain_prefix: '',
      deployment_status: 'not_deployed',
      deployment_url: '',
      deployment_notes: '',
      auto_deploy: false,
      price_per_account: 17000,
      origin: '',
    });
    setUploadMethod('url');
  };

  const handleEdit = (config: WhitelabelConfig) => {
    setEditingConfig(config);
    setFormData({
      domain: config.domain,
      app_name: config.app_name,
      logo_url: config.logo_url || '',
      primary_color: config.primary_color,
      secondary_color: config.secondary_color,
      allowed_routes: JSON.stringify(config.allowed_routes, null, 2),
      features: JSON.stringify(config.features, null, 2),
      is_active: config.is_active,
      subdomain_prefix: config.subdomain_prefix || '',
      deployment_status: config.deployment_status,
      deployment_url: config.deployment_url || '',
      deployment_notes: config.deployment_notes || '',
      auto_deploy: config.auto_deploy,
      price_per_account: config.price_per_account || 17000,
      origin: config.origin || '',
    });
    setIsCreateOpen(true); // Open the dialog
  };

  const handleSave = () => {
    if (!formData.subdomain_prefix || !formData.app_name) {
      toast({
        title: 'Validation Error',
        description: 'Subdomain prefix and app name are required.',
        variant: 'destructive',
      });
      return;
    }

    saveConfigMutation.mutate({
      ...formData,
      ...(editingConfig && { id: editingConfig.id }),
    });
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString();
  };

  return (
    <Card className="w-full">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2">
          <Globe className="h-5 w-5" />
          Whitelabel Management
          <Badge variant="secondary" className="ml-2">Super Admin</Badge>
        </CardTitle>
        <Dialog open={isCreateOpen} onOpenChange={(open) => {
          setIsCreateOpen(open);
          if (!open) {
            setEditingConfig(null);
            resetForm();
          }
        }}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              Create Configuration
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-6xl max-h-[95vh] w-[95vw]">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-xl">
                <Settings className="h-6 w-6" />
                {editingConfig ? 'Edit Whitelabel Configuration' : 'Create Whitelabel Configuration'}
              </DialogTitle>
            </DialogHeader>
            
            <div className="flex-1 overflow-hidden">
              <Tabs defaultValue="basic" className="h-full">
                <TabsList className="grid w-full grid-cols-4">
                  <TabsTrigger value="basic" className="flex items-center gap-2">
                    <Settings className="h-4 w-4" />
                    Basic Info
                  </TabsTrigger>
                  <TabsTrigger value="config" className="flex items-center gap-2">
                    <Code className="h-4 w-4" />
                    Configuration
                  </TabsTrigger>
                  <TabsTrigger value="admins" className="flex items-center gap-2">
                    <Users className="h-4 w-4" />
                    Admin Access
                  </TabsTrigger>
                  <TabsTrigger value="deployment" className="flex items-center gap-2">
                    <Rocket className="h-4 w-4" />
                    Deployment
                  </TabsTrigger>
                </TabsList>

                <div className="mt-6 h-[calc(95vh-200px)] overflow-y-auto">
                  <TabsContent value="basic" className="space-y-6 mt-0">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-4">
                        <div>
                          <Label htmlFor="subdomain_prefix" className="text-base font-medium">Subdomain Prefix *</Label>
                          <Input
                            id="subdomain_prefix"
                            value={formData.subdomain_prefix}
                            onChange={(e) => setFormData(prev => ({ ...prev, subdomain_prefix: e.target.value }))}
                            placeholder="e.g., clientname"
                            className="mt-2"
                          />
                          <p className="text-sm text-muted-foreground mt-2">
                            Will create: <span className="font-mono text-primary">{formData.subdomain_prefix || 'clientname'}.hindsight.social</span>
                          </p>
                        </div>

                        <div>
                          <Label htmlFor="app_name" className="text-base font-medium">App Name *</Label>
                          <Input
                            id="app_name"
                            value={formData.app_name}
                            onChange={(e) => setFormData(prev => ({ ...prev, app_name: e.target.value }))}
                            placeholder="e.g., Client Analytics Dashboard"
                            className="mt-2"
                          />
                        </div>

                         <div>
                           <Label htmlFor="domain" className="text-base font-medium">Legacy Domain (Optional)</Label>
                           <Input
                             id="domain"
                             value={formData.domain}
                             onChange={(e) => setFormData(prev => ({ ...prev, domain: e.target.value }))}
                             placeholder="e.g., legacy-domain.com"
                             className="mt-2"
                           />
                           <p className="text-sm text-muted-foreground mt-2">
                             For backwards compatibility only
                           </p>
                         </div>

                         <div>
                           <Label htmlFor="origin" className="text-base font-medium">Origin Restriction (Optional)</Label>
                           <Input
                             id="origin"
                             value={formData.origin}
                             onChange={(e) => setFormData(prev => ({ ...prev, origin: e.target.value }))}
                             placeholder="e.g., client-referral-code"
                             className="mt-2"
                           />
                           <p className="text-sm text-muted-foreground mt-2">
                             Restrict access to users with this origin only. Leave empty for no restrictions.
                           </p>
                         </div>

                         <div>
                           <Label className="text-base font-medium">Logo Configuration</Label>
                           <div className="mt-4 space-y-4">
                             <div className="flex gap-2">
                               <Button
                                 type="button"
                                 variant={uploadMethod === 'url' ? 'default' : 'outline'}
                                 size="sm"
                                 onClick={() => setUploadMethod('url')}
                               >
                                 <Link className="h-4 w-4 mr-2" />
                                 URL
                               </Button>
                               <Button
                                 type="button"
                                 variant={uploadMethod === 'upload' ? 'default' : 'outline'}
                                 size="sm"
                                 onClick={() => setUploadMethod('upload')}
                               >
                                 <Upload className="h-4 w-4 mr-2" />
                                 Upload
                               </Button>
                             </div>

                             {uploadMethod === 'url' ? (
                               <Input
                                 id="logo_url"
                                 value={formData.logo_url}
                                 onChange={(e) => setFormData(prev => ({ ...prev, logo_url: e.target.value }))}
                                 placeholder="https://example.com/logo.png"
                               />
                             ) : (
                               <div className="space-y-2">
                                 <Input
                                   type="file"
                                   accept="image/*"
                                   onChange={handleFileUpload}
                                   disabled={uploading}
                                   className="cursor-pointer"
                                 />
                                 {uploading && (
                                   <p className="text-sm text-muted-foreground">Uploading...</p>
                                 )}
                               </div>
                             )}
                             
                             {formData.logo_url && (
                               <div className="mt-2">
                                 <img 
                                   src={formData.logo_url} 
                                   alt="Logo preview" 
                                   className="h-12 w-auto rounded border"
                                   onError={(e) => {
                                     e.currentTarget.style.display = 'none';
                                   }}
                                 />
                               </div>
                             )}
                           </div>
                         </div>
                      </div>

                       <div className="space-y-4">
                         <div>
                           <Label className="text-base font-medium">Configuration Status</Label>
                           <div className="flex items-center space-x-3 mt-3">
                             <Switch
                               id="is_active"
                               checked={formData.is_active}
                               onCheckedChange={(checked) => setFormData(prev => ({ ...prev, is_active: checked }))}
                             />
                             <Label htmlFor="is_active" className="font-medium">
                               Active Configuration
                             </Label>
                             <Badge variant={formData.is_active ? 'default' : 'secondary'}>
                               {formData.is_active ? 'Active' : 'Inactive'}
                             </Badge>
                           </div>
                         </div>

                         <div>
                           <Label htmlFor="price_per_account" className="text-base font-medium">Price per Account (Monthly)</Label>
                           <div className="mt-2 relative">
                             <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground text-sm">₹</span>
                              <Input
                                id="price_per_account"
                                type="number"
                                value={((formData.price_per_account || 17000) / 100).toString()}
                                onChange={(e) => setFormData(prev => ({ ...prev, price_per_account: Math.round(parseFloat(e.target.value || '0') * 100) }))}
                                placeholder="170"
                                className="pl-8"
                                min="0"
                                step="0.01"
                              />
                           </div>
                           <p className="text-sm text-muted-foreground mt-2">
                             Default is ₹170 (~$2 USD). Enter amount in rupees (e.g., 170 for ₹170)
                           </p>
                         </div>

                         {formData.subdomain_prefix && (
                           <div className="p-4 bg-muted/50 rounded-lg">
                             <div className="flex items-center gap-2 mb-2">
                               <Eye className="h-4 w-4 text-primary" />
                               <span className="font-medium">Preview URL</span>
                             </div>
                             <div className="font-mono text-sm text-primary bg-background p-2 rounded border">
                               https://{formData.subdomain_prefix}.hindsight.social
                             </div>
                           </div>
                         )}
                       </div>
                    </div>
                  </TabsContent>

                  <TabsContent value="config" className="space-y-6 mt-0">
                    <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
                      <div className="space-y-6">
                        <div>
                          <Label htmlFor="allowed_routes" className="text-base font-medium">Allowed Routes</Label>
                          <p className="text-sm text-muted-foreground mt-1 mb-3">
                            JSON array of routes this configuration allows access to
                          </p>
                          <Textarea
                            id="allowed_routes"
                            value={formData.allowed_routes}
                            onChange={(e) => setFormData(prev => ({ ...prev, allowed_routes: e.target.value }))}
                            rows={12}
                            className="font-mono text-sm"
                            placeholder='[&#10;  "/dashboard",&#10;  "/account/:accountId",&#10;  "/reports"&#10;]'
                          />
                          <div className="mt-2 p-3 bg-muted/50 rounded text-xs">
                            <strong>Tip:</strong> Use route patterns like "/account/:accountId" for dynamic routes
                          </div>
                        </div>
                      </div>

                       <div className="space-y-6">
                         <div>
                           <Label htmlFor="features" className="text-base font-medium">Features Configuration</Label>
                           <p className="text-sm text-muted-foreground mt-1 mb-4">
                             Configure which features are available for this whitelabel instance
                           </p>
                           
                           <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                             <div className="space-y-4">
                               <h4 className="font-medium text-sm">Hide Features</h4>
                               {Object.entries({
                                 hideAddAccount: 'Hide Add Account',
                                 hideSubscription: 'Hide Subscription',
                                 hideProfile: 'Hide Profile',
                                 hideReports: 'Hide Reports',
                                 hideTopPosts: 'Hide Top Posts',
                                 hideSupport: 'Hide Support',
                                 hideAdmin: 'Hide Admin Panel'
                               }).map(([key, label]) => {
                                 const currentFeatures = JSON.parse(formData.features);
                                 return (
                                   <div key={key} className="flex items-center justify-between">
                                     <Label htmlFor={key} className="text-sm">{label}</Label>
                                     <Switch
                                       id={key}
                                       checked={currentFeatures[key] || false}
                                       onCheckedChange={(checked) => {
                                         const updated = { ...currentFeatures, [key]: checked };
                                         setFormData(prev => ({ ...prev, features: JSON.stringify(updated, null, 2) }));
                                       }}
                                     />
                                   </div>
                                 );
                               })}
                             </div>
                             
                             <div className="space-y-4">
                               <h4 className="font-medium text-sm">General Settings</h4>
                               {Object.entries({
                                 allowUserSignup: 'Allow User Signup',
                                 disableLandingPage: 'Disable Landing Page',
                                 hideDashboardActions: 'Hide Dashboard Actions',
                                 disableAccountDeletion: 'Disable Account Deletion',
                                 disableLinkPreview: 'Disable Link Preview'
                               }).map(([key, label]) => {
                                 const currentFeatures = JSON.parse(formData.features);
                                 return (
                                   <div key={key} className="flex items-center justify-between">
                                     <Label htmlFor={key} className="text-sm">{label}</Label>
                                     <Switch
                                       id={key}
                                       checked={currentFeatures[key] || false}
                                       onCheckedChange={(checked) => {
                                         const updated = { ...currentFeatures, [key]: checked };
                                         setFormData(prev => ({ ...prev, features: JSON.stringify(updated, null, 2) }));
                                       }}
                                     />
                                   </div>
                                 );
                               })}
                             </div>
                           </div>
                         </div>
                       </div>
                     </div>
                   </TabsContent>

                   <TabsContent value="admins" className="space-y-6 mt-0">
                     <div className="max-w-4xl space-y-6">
                       <div className="p-6 border rounded-lg space-y-6">
                         <div className="flex items-center justify-between">
                           <div className="flex items-center gap-3">
                             <Users className="h-6 w-6 text-primary" />
                             <div>
                               <h3 className="text-lg font-semibold">Admin Access Management</h3>
                               <p className="text-sm text-muted-foreground">
                                 Manage which admin users have access to this whitelabel configuration
                               </p>
                             </div>
                           </div>
                         </div>
                         
                         {editingConfig && (
                           <>
                             {/* Assigned Admins */}
                             <div className="space-y-4">
                               <h4 className="font-medium">Assigned Admins</h4>
                               <div className="space-y-2">
                                 {getAdminsForConfig(editingConfig.origin).length === 0 ? (
                                   <p className="text-sm text-muted-foreground italic">
                                     No admins currently assigned to this configuration
                                   </p>
                                 ) : (
                                   getAdminsForConfig(editingConfig.origin).map((admin) => (
                                     <div key={admin.id} className="flex items-center justify-between p-3 border rounded-lg">
                                       <div className="flex items-center gap-3">
                                         <div className="w-8 h-8 bg-primary/10 rounded-full flex items-center justify-center">
                                           <Users className="h-4 w-4 text-primary" />
                                         </div>
                                         <div>
                                           <p className="font-medium">{admin.full_name || admin.email}</p>
                                           <p className="text-sm text-muted-foreground">{admin.email}</p>
                                         </div>
                                       </div>
                                       <Button
                                         size="sm"
                                         variant="outline"
                                         onClick={() => unassignAdminMutation.mutate(admin.id)}
                                         disabled={unassignAdminMutation.isPending}
                                       >
                                         <UserMinus className="h-4 w-4 mr-2" />
                                         Remove Access
                                       </Button>
                                     </div>
                                   ))
                                 )}
                               </div>
                             </div>

                             {/* Available Admins */}
                             <div className="space-y-4">
                               <h4 className="font-medium">Available Admins</h4>
                               <div className="space-y-2">
                                 {getAvailableAdmins().length === 0 ? (
                                   <p className="text-sm text-muted-foreground italic">
                                     No available admins to assign
                                   </p>
                                 ) : (
                                   getAvailableAdmins().map((admin) => (
                                     <div key={admin.id} className="flex items-center justify-between p-3 border rounded-lg">
                                       <div className="flex items-center gap-3">
                                         <div className="w-8 h-8 bg-muted rounded-full flex items-center justify-center">
                                           <Users className="h-4 w-4 text-muted-foreground" />
                                         </div>
                                         <div>
                                           <p className="font-medium">{admin.full_name || admin.email}</p>
                                           <p className="text-sm text-muted-foreground">{admin.email}</p>
                                         </div>
                                       </div>
                                       <Button
                                         size="sm"
                                         onClick={() => assignAdminMutation.mutate({ 
                                           adminId: admin.id, 
                                           configOrigin: editingConfig.origin 
                                         })}
                                         disabled={assignAdminMutation.isPending}
                                       >
                                         <UserPlus className="h-4 w-4 mr-2" />
                                         Grant Access
                                       </Button>
                                     </div>
                                   ))
                                 )}
                               </div>
                             </div>

                             <div className="p-4 bg-muted/50 rounded-lg">
                               <h4 className="font-medium mb-2">How Admin Assignment Works</h4>
                               <ul className="text-sm text-muted-foreground space-y-1">
                                 <li>• Assigned admins will have their origin updated to match this configuration</li>
                                 <li>• They will be automatically redirected to the correct domain when logging in</li>
                                 <li>• Only admins with matching origins can access this whitelabel configuration</li>
                                 <li>• Removing access will clear the admin's origin, making them available for other configurations</li>
                               </ul>
                             </div>
                           </>
                         )}
                         
                         {!editingConfig && (
                           <div className="text-center py-8">
                             <Users className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                             <p className="text-muted-foreground">
                               Save the configuration first to manage admin access
                             </p>
                           </div>
                         )}
                       </div>
                     </div>
                   </TabsContent>

                   <TabsContent value="deployment" className="space-y-6 mt-0">
                    <div className="max-w-2xl space-y-6">
                      <div className="p-6 border rounded-lg space-y-6">
                        <div className="flex items-center gap-3">
                          <Rocket className="h-6 w-6 text-primary" />
                          <h3 className="text-lg font-semibold">Deployment Configuration</h3>
                        </div>
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          <div>
                            <Label htmlFor="deployment_status" className="text-base font-medium">Deployment Status</Label>
                            <select
                              id="deployment_status"
                              value={formData.deployment_status}
                              onChange={(e) => setFormData(prev => ({ ...prev, deployment_status: e.target.value as any }))}
                              className="w-full h-11 px-3 rounded-md border border-input bg-background text-sm mt-2"
                            >
                              <option value="not_deployed">Not Deployed</option>
                              <option value="pending">Pending</option>
                              <option value="deployed">Deployed</option>
                              <option value="failed">Failed</option>
                            </select>
                          </div>
                          
                          <div>
                            <Label className="text-base font-medium">Auto Deployment</Label>
                            <div className="flex items-center space-x-3 mt-3">
                              <Switch
                                id="auto_deploy"
                                checked={formData.auto_deploy}
                                onCheckedChange={(checked) => setFormData(prev => ({ ...prev, auto_deploy: checked }))}
                              />
                              <Label htmlFor="auto_deploy">Auto-deploy on changes</Label>
                            </div>
                          </div>
                        </div>

                        <div>
                          <Label htmlFor="deployment_url" className="text-base font-medium">Deployment URL</Label>
                          <Input
                            id="deployment_url"
                            value={formData.deployment_url}
                            onChange={(e) => setFormData(prev => ({ ...prev, deployment_url: e.target.value }))}
                            placeholder="https://clientname.hindsight.social"
                            className="mt-2"
                          />
                        </div>

                        <div>
                          <Label htmlFor="deployment_notes" className="text-base font-medium">Deployment Notes</Label>
                          <Textarea
                            id="deployment_notes"
                            value={formData.deployment_notes}
                            onChange={(e) => setFormData(prev => ({ ...prev, deployment_notes: e.target.value }))}
                            placeholder="Add notes about the deployment status, issues, etc."
                            rows={4}
                            className="mt-2"
                          />
                        </div>
                      </div>
                    </div>
                  </TabsContent>
                </div>

                <div className="flex gap-3 justify-end pt-6 border-t bg-background/95 backdrop-blur sticky bottom-0">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setIsCreateOpen(false);
                      setEditingConfig(null);
                      resetForm();
                    }}
                  >
                    <X className="h-4 w-4 mr-2" />
                    Cancel
                  </Button>
                  <Button onClick={handleSave} disabled={saveConfigMutation.isPending}>
                    <Save className="h-4 w-4 mr-2" />
                    {saveConfigMutation.isPending ? 'Saving...' : 'Save Configuration'}
                  </Button>
                </div>
              </Tabs>
            </div>
          </DialogContent>
        </Dialog>
        
        {/* Admin Management Dialog */}
        <Dialog open={isAdminManagementOpen} onOpenChange={setIsAdminManagementOpen}>
          <DialogContent className="max-w-4xl max-h-[90vh]">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Users className="h-5 w-5" />
                Admin Access Management
                {selectedConfigForAdmins && (
                  <Badge variant="outline" className="ml-2">
                    {selectedConfigForAdmins.app_name}
                  </Badge>
                )}
              </DialogTitle>
            </DialogHeader>
            
            {selectedConfigForAdmins && (
              <div className="space-y-6 max-h-[70vh] overflow-y-auto">
                {/* Configuration Info */}
                <div className="p-4 bg-muted/50 rounded-lg">
                  <h4 className="font-medium mb-2">Configuration Details</h4>
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="text-muted-foreground">Subdomain:</span>
                      <span className="ml-2 font-mono">
                        {selectedConfigForAdmins.subdomain_prefix}.hindsight.social
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Origin:</span>
                      <span className="ml-2 font-mono">
                        {selectedConfigForAdmins.origin || 'Not set'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Assigned Admins */}
                <div className="space-y-4">
                  <h4 className="font-medium flex items-center gap-2">
                    <UserCheck className="h-4 w-4" />
                    Assigned Admins ({getAdminsForConfig(selectedConfigForAdmins.origin).length})
                  </h4>
                  <div className="space-y-2">
                    {getAdminsForConfig(selectedConfigForAdmins.origin).length === 0 ? (
                      <div className="text-center py-8 text-muted-foreground">
                        <Users className="h-12 w-12 mx-auto mb-4 opacity-50" />
                        <p>No admins currently assigned to this configuration</p>
                        <p className="text-sm">Assign admins below to grant them access</p>
                      </div>
                    ) : (
                      getAdminsForConfig(selectedConfigForAdmins.origin).map((admin) => (
                        <div key={admin.id} className="flex items-center justify-between p-4 border rounded-lg">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center">
                              <Users className="h-5 w-5 text-primary" />
                            </div>
                            <div>
                              <p className="font-medium">{admin.full_name || 'Unnamed Admin'}</p>
                              <p className="text-sm text-muted-foreground">{admin.email}</p>
                              <p className="text-xs text-muted-foreground">
                                Joined: {formatDate(admin.created_at)}
                              </p>
                            </div>
                          </div>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => unassignAdminMutation.mutate(admin.id)}
                            disabled={unassignAdminMutation.isPending}
                          >
                            <UserMinus className="h-4 w-4 mr-2" />
                            Remove Access
                          </Button>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Available Admins */}
                <div className="space-y-4">
                  <h4 className="font-medium flex items-center gap-2">
                    <UserPlus className="h-4 w-4" />
                    Available Admins ({getAvailableAdmins().length})
                  </h4>
                  <div className="space-y-2">
                    {getAvailableAdmins().length === 0 ? (
                      <div className="text-center py-6 text-muted-foreground">
                        <Users className="h-8 w-8 mx-auto mb-2 opacity-50" />
                        <p className="text-sm">No available admins to assign</p>
                        <p className="text-xs">All admins are already assigned to configurations</p>
                      </div>
                    ) : (
                      getAvailableAdmins().map((admin) => (
                        <div key={admin.id} className="flex items-center justify-between p-4 border rounded-lg bg-muted/20">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-muted rounded-full flex items-center justify-center">
                              <Users className="h-5 w-5 text-muted-foreground" />
                            </div>
                            <div>
                              <p className="font-medium">{admin.full_name || 'Unnamed Admin'}</p>
                              <p className="text-sm text-muted-foreground">{admin.email}</p>
                              <p className="text-xs text-muted-foreground">
                                Joined: {formatDate(admin.created_at)}
                              </p>
                            </div>
                          </div>
                          <Button
                            size="sm"
                            onClick={() => assignAdminMutation.mutate({ 
                              adminId: admin.id, 
                              configOrigin: selectedConfigForAdmins.origin 
                            })}
                            disabled={assignAdminMutation.isPending}
                          >
                            <UserPlus className="h-4 w-4 mr-2" />
                            Grant Access
                          </Button>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Info Box */}
                <div className="p-4 bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800 rounded-lg">
                  <h4 className="font-medium mb-2 text-blue-900 dark:text-blue-100">
                    How Admin Assignment Works
                  </h4>
                  <ul className="text-sm text-blue-800 dark:text-blue-200 space-y-1">
                    <li>• Assigned admins will have their origin updated to match this configuration</li>
                    <li>• They will be automatically redirected to the correct domain when logging in</li>
                    <li>• Only admins with matching origins can access this whitelabel configuration</li>
                    <li>• Removing access will clear the admin's origin, making them available for other configurations</li>
                  </ul>
                </div>
              </div>
            )}
            
            <div className="flex justify-end pt-4 border-t">
              <Button
                variant="outline"
                onClick={() => {
                  setIsAdminManagementOpen(false);
                  setSelectedConfigForAdmins(null);
                }}
              >
                Close
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </CardHeader>

      <CardContent>
        {isLoading ? (
          <LoadingSpinner variant="inline" size="md" message="Loading configurations..." />
        ) : configs.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <Globe className="h-12 w-12 mx-auto mb-4 text-muted-foreground/50" />
            <p>No whitelabel configurations created yet.</p>
            <p className="text-sm">Create your first configuration to manage subdomain branding.</p>
          </div>
        ) : (
          <Table>
              <TableHeader>
                 <TableRow>
                   <TableHead>Subdomain</TableHead>
                   <TableHead>App Name</TableHead>
                   <TableHead>Price</TableHead>
                   <TableHead>Admin Access</TableHead>
                   <TableHead>Status</TableHead>
                   <TableHead>Deployment</TableHead>
                   <TableHead>Created</TableHead>
                   <TableHead>Actions</TableHead>
                 </TableRow>
              </TableHeader>
            <TableBody>
              {configs.map((config) => (
                <TableRow key={config.id}>
                  <TableCell className="font-medium">
                    <div className="flex items-center gap-2">
                      <Globe className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <div className="font-medium">
                          {config.subdomain_prefix ? (
                            <span className="text-primary">{config.subdomain_prefix}.hindsight.social</span>
                          ) : (
                            <span className="text-muted-foreground">No subdomain</span>
                          )}
                        </div>
                        {config.domain && (
                          <div className="text-xs text-muted-foreground">
                            Legacy: {config.domain}
                          </div>
                        )}
                      </div>
                    </div>
                  </TableCell>
                   <TableCell>{config.app_name}</TableCell>
                   <TableCell>
                      <Badge variant="outline">
                        ₹{((config.price_per_account || 17000) / 100).toFixed(2)}/month
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <div className="flex -space-x-2">
                          {getAdminsForConfig(config.origin).slice(0, 3).map((admin, index) => (
                            <div
                              key={admin.id}
                              className="w-8 h-8 bg-primary/10 rounded-full flex items-center justify-center border-2 border-background"
                              title={admin.full_name || admin.email}
                            >
                              <Users className="h-4 w-4 text-primary" />
                            </div>
                          ))}
                          {getAdminsForConfig(config.origin).length > 3 && (
                            <div className="w-8 h-8 bg-muted rounded-full flex items-center justify-center border-2 border-background text-xs font-medium">
                              +{getAdminsForConfig(config.origin).length - 3}
                            </div>
                          )}
                        </div>
                        <span className="text-sm text-muted-foreground">
                          {getAdminsForConfig(config.origin).length} admin{getAdminsForConfig(config.origin).length !== 1 ? 's' : ''}
                        </span>
                      </div>
                    </TableCell>
                   <TableCell>
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={config.is_active}
                        onCheckedChange={(checked) =>
                          toggleActiveMutation.mutate({
                            id: config.id,
                            isActive: checked,
                          })
                        }
                      />
                      <Badge variant={config.is_active ? 'default' : 'secondary'}>
                        {config.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Badge 
                          variant={
                            config.deployment_status === 'deployed' ? 'default' :
                            config.deployment_status === 'pending' ? 'secondary' :
                            config.deployment_status === 'failed' ? 'destructive' :
                            'outline'
                          }
                          className="text-xs"
                        >
                          {config.deployment_status === 'not_deployed' && <Clock className="h-3 w-3 mr-1" />}
                          {config.deployment_status === 'pending' && <Clock className="h-3 w-3 mr-1" />}
                          {config.deployment_status === 'deployed' && <Rocket className="h-3 w-3 mr-1" />}
                          {config.deployment_status === 'failed' && <X className="h-3 w-3 mr-1" />}
                          {config.deployment_status.replace('_', ' ')}
                        </Badge>
                      </div>
                      {config.deployment_url && (
                        <div className="flex items-center gap-1">
                          <a 
                            href={config.deployment_url} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="text-xs text-primary hover:underline flex items-center gap-1"
                          >
                            <ExternalLink className="h-3 w-3" />
                            View Site
                          </a>
                        </div>
                      )}
                      {config.subdomain_prefix && (
                        <div className="text-xs text-muted-foreground">
                          {config.subdomain_prefix}.hindsight.social
                        </div>
                      )}
                    </div>
                   </TableCell>
                   <TableCell className="text-sm text-muted-foreground">
                     {formatDate(config.created_at)}
                   </TableCell>
                   <TableCell>
                     <div className="flex items-center gap-1">
                       <Button
                         size="sm"
                         variant="outline"
                         onClick={() => {
                           setSelectedConfigForAdmins(config);
                           setIsAdminManagementOpen(true);
                         }}
                         title="Manage Admin Access"
                       >
                         <Users className="h-3 w-3" />
                       </Button>
                       <Button
                         size="sm"
                         variant="outline"
                         onClick={() => handleEdit(config)}
                       >
                         <Edit3 className="h-3 w-3" />
                       </Button>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={deleteConfigMutation.isPending}
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Delete Configuration</AlertDialogTitle>
                            <AlertDialogDescription>
                              Are you sure you want to delete the whitelabel configuration for "{config.app_name}"? 
                              This action cannot be undone and will permanently remove the configuration for 
                              {config.subdomain_prefix ? ` ${config.subdomain_prefix}.hindsight.social` : ` ${config.domain}`}.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction 
                              onClick={() => deleteConfigMutation.mutate(config.id)}
                              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                            >
                              Delete Configuration
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
};