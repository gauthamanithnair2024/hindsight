import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger, DropdownMenuSeparator, DropdownMenuLabel } from '@/components/ui/dropdown-menu';
import { 
  Download, 
  FileText, 
  Table, 
  FileJson, 
  Share2, 
  Bookmark,
  Eye,
  EyeOff,
  MoreHorizontal
} from 'lucide-react';
import { exportToCSV, exportToPDF, exportToJSON, exportToTXT } from '@/utils/exportUtils';
import { toast } from '@/hooks/use-toast';

interface ExportActionsProps {
  posts: any[];
  stats: any;
  selectedPosts: string[];
  onPostSelect: (postId: string) => void;
  onSelectAll: () => void;
  onClearSelection: () => void;
  showPreview: boolean;
  onTogglePreview: () => void;
}

export const ExportActions: React.FC<ExportActionsProps> = ({
  posts,
  stats,
  selectedPosts,
  onPostSelect,
  onSelectAll,
  onClearSelection,
  showPreview,
  onTogglePreview
}) => {
  const [isExporting, setIsExporting] = useState(false);

  const handleExport = async (format: 'csv' | 'pdf' | 'json' | 'txt') => {
    setIsExporting(true);
    
    try {
      const postsToExport = selectedPosts.length > 0 
        ? posts.filter(post => selectedPosts.includes(post.id))
        : posts;

      const filename = `top-posts-${new Date().toISOString().split('T')[0]}`;

      switch (format) {
        case 'csv':
          exportToCSV(postsToExport, filename);
          toast({
            title: "Export Successful",
            description: `Exported ${postsToExport.length} posts to CSV`,
          });
          break;
        case 'pdf':
          exportToPDF(postsToExport, stats, filename);
          toast({
            title: "Export Successful", 
            description: `Generated PDF report with ${postsToExport.length} posts`,
          });
          break;
        case 'json':
          exportToJSON(postsToExport, filename);
          toast({
            title: "Export Successful",
            description: `Exported ${postsToExport.length} posts to JSON`,
          });
          break;
        case 'txt':
          exportToTXT(postsToExport, filename);
          toast({
            title: "Export Successful",
            description: `Exported ${postsToExport.length} posts to TXT`,
          });
          break;
      }
    } catch (error) {
      toast({
        title: "Export Failed",
        description: "There was an error exporting your data. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsExporting(false);
    }
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Top Posts Report',
          text: `Check out these top performing posts! Total views: ${stats.totalViews.toLocaleString()}`,
          url: window.location.href
        });
        toast({
          title: "Shared Successfully",
          description: "Report shared via native share menu",
        });
      } catch (error) {
        // Fallback to copying link
        navigator.clipboard.writeText(window.location.href);
        toast({
          title: "Link Copied",
          description: "Report link copied to clipboard",
        });
      }
    } else {
      // Fallback for browsers without Web Share API
      navigator.clipboard.writeText(window.location.href);
      toast({
        title: "Link Copied",
        description: "Report link copied to clipboard",
      });
    }
  };

  return (
    <div className="flex items-center justify-between gap-4 mb-6">
      <div className="flex items-center gap-4">
        {/* Bulk Selection */}
        <div className="flex items-center gap-2">
          <Checkbox
            checked={selectedPosts.length > 0}
            onCheckedChange={(checked) => {
              if (checked) {
                onSelectAll();
              } else {
                onClearSelection();
              }
            }}
            className="border-neon-blue/30"
          />
          <span className="text-sm text-gray-300">
            {selectedPosts.length > 0 ? (
              <>
                {selectedPosts.length} selected
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onClearSelection}
                  className="ml-2 h-6 text-gray-400 hover:text-white"
                >
                  Clear
                </Button>
              </>
            ) : (
              'Select posts'
            )}
          </span>
        </div>

        {selectedPosts.length > 0 && (
          <Badge variant="secondary" className="bg-neon-blue/20 text-neon-blue">
            {selectedPosts.length} selected
          </Badge>
        )}
      </div>

      <div className="flex items-center gap-2">
        {/* Preview Toggle */}
        <Button
          variant="outline"
          size="sm"
          onClick={onTogglePreview}
          className="premium-card border-neon-blue/30 text-white hover:border-neon-blue/60"
        >
          {showPreview ? <EyeOff className="w-4 h-4 mr-2" /> : <Eye className="w-4 h-4 mr-2" />}
          {showPreview ? 'Hide' : 'Show'} Preview
        </Button>

        {/* Export Dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              disabled={isExporting}
              className="premium-card border-neon-blue/30 text-white hover:border-neon-blue/60"
            >
              <Download className="w-4 h-4 mr-2" />
              Export {selectedPosts.length > 0 && `(${selectedPosts.length})`}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="premium-card border-neon-blue/30 bg-gray-900/95 backdrop-blur-sm">
            <DropdownMenuLabel>Export Options</DropdownMenuLabel>
            <DropdownMenuSeparator />
            
            <button
              onClick={() => handleExport('csv')}
              disabled={isExporting}
              className="flex items-center gap-2 w-full px-3 py-2 text-sm text-white hover:bg-neon-blue/10 disabled:opacity-50"
            >
              <Table className="w-4 h-4" />
              Export as CSV
            </button>
            
            <button
              onClick={() => handleExport('pdf')}
              disabled={isExporting}
              className="flex items-center gap-2 w-full px-3 py-2 text-sm text-white hover:bg-neon-blue/10 disabled:opacity-50"
            >
              <FileText className="w-4 h-4" />
              Generate PDF Report
            </button>
            
            <button
              onClick={() => handleExport('json')}
              disabled={isExporting}
              className="flex items-center gap-2 w-full px-3 py-2 text-sm text-white hover:bg-neon-blue/10 disabled:opacity-50"
            >
              <FileJson className="w-4 h-4" />
              Export as JSON
            </button>
            
            <button
              onClick={() => handleExport('txt')}
              disabled={isExporting}
              className="flex items-center gap-2 w-full px-3 py-2 text-sm text-white hover:bg-neon-blue/10 disabled:opacity-50"
            >
              <FileText className="w-4 h-4" />
              Export as TXT
            </button>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Share Button */}
        <Button
          variant="outline"
          size="sm"
          onClick={handleShare}
          className="premium-card border-neon-blue/30 text-white hover:border-neon-blue/60"
        >
          <Share2 className="w-4 h-4 mr-2" />
          Share
        </Button>

        {/* More Actions */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0 text-gray-400 hover:text-white"
            >
              <MoreHorizontal className="w-4 h-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="premium-card border-neon-blue/30 bg-gray-900/95 backdrop-blur-sm">
            <button
              onClick={() => {
                // Save current filter state to localStorage
                localStorage.setItem('top-posts-bookmark', JSON.stringify({
                  timestamp: Date.now(),
                  postsCount: posts.length,
                  stats
                }));
                toast({
                  title: "Bookmark Saved",
                  description: "Current view saved as bookmark",
                });
              }}
              className="flex items-center gap-2 w-full px-3 py-2 text-sm text-white hover:bg-neon-blue/10"
            >
              <Bookmark className="w-4 h-4" />
              Bookmark View
            </button>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
};