import { useState, useEffect, useMemo } from 'react';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Upload, Download, FileText, UserPlus, AlertCircle, CheckCircle, X, Search, Type } from 'lucide-react';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/hooks/use-toast';

interface BulkImportResult {
  total: number;
  successful: number;
  failed: number;
  errors: string[];
}

interface User {
  id: string;
  email: string;
  full_name: string;
}

export const BulkImportModal = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [csvContent, setCsvContent] = useState<string>('');
  const [importResult, setImportResult] = useState<BulkImportResult | null>(null);
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const queryClient = useQueryClient();

  // Get current admin's origin
  const { data: currentAdmin } = useQuery({
    queryKey: ['current-admin-profile'],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');
      
      const { data, error } = await supabase
        .from('profiles')
        .select('origin')
        .eq('id', user.id)
        .single();
      
      if (error) throw error;
      return data;
    }
  });

  // Fetch users for selection based on admin's origin
  const { data: users = [] } = useQuery({
    queryKey: ['admin-users', currentAdmin?.origin],
    queryFn: async () => {
      let query = supabase
        .from('profiles')
        .select('id, email, full_name, origin');

      // If admin has no origin, show all accounts
      // If admin has origin, show only accounts with that same origin
      if (currentAdmin?.origin) {
        query = query.eq('origin', currentAdmin.origin);
      }
      
      query = query.order('created_at', { ascending: false }); // Show newest users first
      
      const { data, error } = await query;
      if (error) throw error;
      return data as (User & { origin?: string })[];
    },
    enabled: currentAdmin !== undefined
  });

  // Filter users based on search term
  const filteredUsers = useMemo(() => {
    if (!searchTerm) return users;
    
    const searchLower = searchTerm.toLowerCase();
    return users.filter(user => 
      user.email?.toLowerCase().includes(searchLower) ||
      user.full_name?.toLowerCase().includes(searchLower)
    );
  }, [users, searchTerm]);

  // Sample CSV template for social accounts
  const sampleCSV = `username,platform
"johndoe123","instagram"
"janesmith","youtube"
"bobgamer","instagram"`;

  const bulkImportMutation = useMutation({
    mutationFn: async ({ csvData, userId }: { csvData: string; userId: string }) => {
      const { data, error } = await supabase.functions.invoke('bulk-import-accounts', {
        body: { csvData, userId }
      });

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      setImportResult(data.results);
      queryClient.invalidateQueries({ queryKey: ['admin-clients'] });
      toast({
        title: 'Bulk import completed',
        description: `Successfully imported ${data.results.successful} social accounts`,
      });
    },
    onError: (error: any) => {
      console.error('Bulk import error:', error);
      toast({
        title: 'Import failed',
        description: error.message || 'An error occurred during bulk import',
        variant: 'destructive',
      });
    }
  });

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if (file.type !== 'text/csv' && !file.name.endsWith('.csv')) {
        toast({
          title: 'Invalid file type',
          description: 'Please select a CSV file',
          variant: 'destructive',
        });
        return;
      }

      setSelectedFile(file);
      
      const reader = new FileReader();
      reader.onload = (e) => {
        const content = e.target?.result as string;
        setCsvContent(content);
      };
      reader.readAsText(file);
    }
  };

  const handleImport = () => {
    if (!csvContent) {
      toast({
        title: 'No data to import',
        description: 'Please select a CSV file first',
        variant: 'destructive',
      });
      return;
    }

    if (!selectedUserId) {
      toast({
        title: 'No user selected',
        description: 'Please select a user to import accounts for',
        variant: 'destructive',
      });
      return;
    }

    bulkImportMutation.mutate({ csvData: csvContent, userId: selectedUserId });
  };

  const downloadTemplate = () => {
    const blob = new Blob([sampleCSV], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'bulk_accounts_template.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
  };

  const resetModal = () => {
    setSelectedFile(null);
    setCsvContent('');
    setImportResult(null);
    setSelectedUserId('');
    setSearchTerm('');
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => {
      setIsOpen(open);
      if (!open) resetModal();
    }}>
      <DialogTrigger asChild>
        <Button variant="outline" className="bg-gray-800 border-gray-600 text-white hover:bg-gray-700">
          <UserPlus className="h-4 w-4 mr-2" />
          Bulk Add Accounts
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto bg-gray-900 border-gray-700">
        <DialogHeader>
          <DialogTitle className="text-white text-xl flex items-center gap-2">
            <UserPlus className="h-5 w-5" />
            Bulk Add Social Accounts
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Instructions */}
          <Alert className="border-blue-500/50 bg-blue-500/10">
            <AlertCircle className="h-4 w-4 text-blue-400" />
            <AlertDescription className="text-blue-200">
              Select a user and upload a CSV file to add multiple social media accounts for that user at once.
            </AlertDescription>
          </Alert>

          {/* User Selection */}
          <Card className="glass-card border-white/10">
            <CardHeader>
              <CardTitle className="text-white text-lg">Select User</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-white/40" />
                <Input
                  placeholder="Search users by name or email..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10 bg-gray-800 border-gray-600 text-white placeholder:text-white/40"
                />
              </div>
              <Select value={selectedUserId} onValueChange={setSelectedUserId}>
                <SelectTrigger className="bg-gray-800 border-gray-600 text-white">
                  <SelectValue placeholder="Choose a user to add accounts for" />
                </SelectTrigger>
                <SelectContent className="bg-gray-800 border-gray-600 max-h-[200px]">
                  {filteredUsers.length === 0 ? (
                    <div className="px-3 py-2 text-white/60 text-sm">
                      {searchTerm ? 'No users found matching search' : 'No users available'}
                    </div>
                  ) : (
                    filteredUsers.map((user) => (
                      <SelectItem key={user.id} value={user.id} className="text-white hover:bg-gray-700">
                        {user.full_name} ({user.email})
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </CardContent>
          </Card>

          {/* CSV Format Guide */}
          <Card className="glass-card border-white/10">
            <CardHeader>
              <CardTitle className="text-white text-lg flex items-center gap-2">
                <FileText className="h-4 w-4" />
                CSV Format Requirements
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="text-white/80 text-sm space-y-2">
                <p><strong>Required columns:</strong></p>
                <ul className="list-disc list-inside space-y-1 text-white/60">
                  <li><code>username</code> - Social media username</li>
                  <li><code>platform</code> - instagram or youtube</li>
                </ul>
                
                <p className="mt-4"><strong>Notes:</strong></p>
                <ul className="list-disc list-inside space-y-1 text-white/60">
                  <li>All accounts will be added to the selected user</li>
                  <li>Duplicate usernames for the same platform will be skipped</li>
                  <li>Platform must be exactly "instagram" or "youtube"</li>
                </ul>
              </div>

              <Button 
                onClick={downloadTemplate}
                variant="outline"
                size="sm"
                className="bg-gray-800 border-gray-600 text-white hover:bg-gray-700"
              >
                <Download className="h-4 w-4 mr-2" />
                Download Template
              </Button>
            </CardContent>
          </Card>

          {/* CSV Data Input */}
          <Card className="glass-card border-white/10">
            <CardHeader>
              <CardTitle className="text-white text-lg">CSV Data Input</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {/* File Upload Option */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-white/80 text-sm">
                    <Upload className="h-4 w-4" />
                    Option 1: Upload CSV File
                  </div>
                  <div className="border-2 border-dashed border-gray-600 rounded-lg p-4 text-center">
                    <input
                      type="file"
                      accept=".csv"
                      onChange={handleFileChange}
                      className="hidden"
                      id="csv-upload"
                    />
                    <label htmlFor="csv-upload" className="cursor-pointer">
                      <Upload className="h-6 w-6 text-white/40 mx-auto mb-2" />
                      <p className="text-white/60 text-sm">Click to select a CSV file</p>
                      <p className="text-white/40 text-xs">Maximum file size: 5MB</p>
                    </label>
                  </div>

                  {selectedFile && (
                    <div className="bg-white/5 rounded-lg p-3 border border-white/10">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <FileText className="h-4 w-4 text-green-400" />
                          <span className="text-white text-sm">{selectedFile.name}</span>
                          <Badge variant="outline" className="bg-green-500/20 text-green-400 border-green-500/30">
                            {(selectedFile.size / 1024).toFixed(1)} KB
                          </Badge>
                        </div>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setSelectedFile(null);
                            setCsvContent('');
                          }}
                          className="text-red-400 hover:text-red-300 hover:bg-red-500/10"
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Text Input Option */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-white/80 text-sm">
                    <Type className="h-4 w-4" />
                    Option 2: Paste CSV Content
                  </div>
                  <Textarea
                    placeholder={`Paste your CSV content here...\n\nExample:\n${sampleCSV}`}
                    value={csvContent}
                    onChange={(e) => {
                      setCsvContent(e.target.value);
                      if (selectedFile) setSelectedFile(null); // Clear file if text is entered
                    }}
                    className="min-h-[120px] bg-gray-800 border-gray-600 text-white placeholder:text-white/40"
                  />
                  {csvContent && !selectedFile && (
                    <div className="bg-white/5 rounded-lg p-3 border border-white/10">
                      <div className="flex items-center gap-2">
                        <Type className="h-4 w-4 text-blue-400" />
                        <span className="text-white text-sm">CSV content entered ({csvContent.split('\n').length} lines)</span>
                      </div>
                    </div>
                  )}
                </div>

                <Button 
                  onClick={handleImport}
                  disabled={!csvContent || !selectedUserId || bulkImportMutation.isPending}
                  className="w-full"
                >
                  {bulkImportMutation.isPending ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                      Processing...
                    </>
                  ) : (
                    <>
                      <UserPlus className="h-4 w-4 mr-2" />
                      Add Social Accounts
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Import Results */}
          {importResult && (
            <Card className="glass-card border-white/10">
              <CardHeader>
                <CardTitle className="text-white text-lg flex items-center gap-2">
                  <CheckCircle className="h-4 w-4 text-green-400" />
                  Import Results
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-3 gap-4">
                  <div className="bg-white/5 rounded-lg p-3 text-center border border-white/10">
                    <div className="text-2xl font-bold text-white">{importResult.total}</div>
                    <div className="text-white/60 text-sm">Total</div>
                  </div>
                  <div className="bg-green-500/20 rounded-lg p-3 text-center border border-green-500/30">
                    <div className="text-2xl font-bold text-green-400">{importResult.successful}</div>
                    <div className="text-green-300 text-sm">Successful</div>
                  </div>
                  <div className="bg-red-500/20 rounded-lg p-3 text-center border border-red-500/30">
                    <div className="text-2xl font-bold text-red-400">{importResult.failed}</div>
                    <div className="text-red-300 text-sm">Failed</div>
                  </div>
                </div>

                {importResult.errors.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-white font-medium">Errors:</h4>
                    <div className="bg-red-500/10 rounded-lg p-3 border border-red-500/30 max-h-40 overflow-y-auto">
                      {importResult.errors.map((error, index) => (
                        <div key={index} className="text-red-300 text-sm mb-1">
                          • {error}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};