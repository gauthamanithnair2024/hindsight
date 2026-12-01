import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AccountData } from '@/types/accountTypes';
import { ExternalLink, Download, Mail, ArrowLeft } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';

interface AccountHeaderProps {
  account: AccountData;
  selectedDateRange: string;
  setSelectedDateRange: (value: string) => void;
  onExportPDF?: () => void;
  onEmailReport?: () => void;
}

export const AccountHeader: React.FC<AccountHeaderProps> = ({ 
  account, 
  selectedDateRange, 
  setSelectedDateRange,
  onExportPDF,
  onEmailReport
}) => {
  const navigate = useNavigate();
  const [isBioExpanded, setIsBioExpanded] = useState(false);
  const igData = account.instagramData;
  const ytData = account.youtubeData;
  const isYouTube = account.platform === 'youtube';

  const handleUsernameClick = () => {
    const url = account.platform === 'youtube'
      ? `https://youtube.com/@${account.username}` 
      : account.platform === 'tiktok'
      ? `https://tiktok.com/@${account.username}`
      : `https://instagram.com/${account.username}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const biography = igData?.biography || ytData?.biography;
  const shouldTruncate = biography && biography.length > 120;

  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-4">
        <button
          onClick={() => navigate('/dashboard')}
          className="flex items-center justify-center p-1.5 border-2 border-foreground hover:shadow-brutal-sm hover:bg-muted transition-all rounded-sm"
          aria-label="Back to dashboard"
        >
          <ArrowLeft className="h-4 w-4 text-foreground" />
        </button>
        <div className="relative">
          {(igData?.profile_picture_url || ytData?.profile_picture_url) ? (
            <img 
              src={igData?.profile_picture_url || ytData?.profile_picture_url} 
              alt={`@${account.username}`}
              className="w-16 h-16 rounded-full object-cover border-2 border-foreground"
            />
          ) : (
            <div className="w-16 h-16 bg-muted border-2 border-foreground rounded-full flex items-center justify-center">
              <span className="text-xl font-bold text-foreground">{account.username.charAt(0).toUpperCase()}</span>
            </div>
          )}
          {(igData?.is_verified || ytData) && (
            <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-blue-500 rounded-full flex items-center justify-center border border-background">
              <span className="text-white text-xs">✓</span>
            </div>
          )}
        </div>
        
        <div>
          <h1 
            className="text-2xl font-bold text-foreground cursor-pointer hover:text-primary transition-colors duration-200 flex items-center gap-1"
            onClick={handleUsernameClick}
            title={`View on ${account.platform === 'youtube' ? 'YouTube' : account.platform === 'tiktok' ? 'TikTok' : 'Instagram'}`}
          >
            @{account.username}
            <ExternalLink className="w-4 h-4 opacity-60" />
          </h1>
          {(igData?.full_name || ytData?.full_name) && (
            <p className="text-muted-foreground text-base">{igData?.full_name || ytData?.full_name}</p>
          )}
          {biography && (
            <div className="mt-1 max-w-md">
              <p className="text-foreground text-sm">
                {shouldTruncate && !isBioExpanded 
                  ? `${biography.slice(0, 120)}...` 
                  : biography
                }
              </p>
              {shouldTruncate && (
                <button
                  onClick={() => setIsBioExpanded(!isBioExpanded)}
                  className="text-primary text-xs hover:underline mt-1 transition-colors"
                >
                  {isBioExpanded ? 'Read less' : 'Read more'}
                </button>
              )}
            </div>
          )}
          {igData?.external_urls && igData.external_urls.length > 0 && (
            <div className="mt-1 flex flex-col gap-0.5">
              {igData.external_urls.map((url, idx) => (
                <a 
                  key={idx}
                  href={url} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-primary text-sm hover:underline flex items-center gap-1"
                >
                  <ExternalLink className="w-3 h-3" />
                  {url}
                </a>
              ))}
            </div>
          )}
        </div>
      </div>
      
      <div className="flex items-center gap-3">
        <Select value={selectedDateRange} onValueChange={setSelectedDateRange}>
          <SelectTrigger className="w-40 border-2 border-foreground bg-background text-foreground text-sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="border-2 border-foreground bg-background">
            <SelectItem value="Last 1 Day">Last Day</SelectItem>
            <SelectItem value="Last 7 Days">Last 7 Days</SelectItem>
            <SelectItem value="Last 30 Days">Last 30 Days</SelectItem>
            <SelectItem value="Last 90 Days">Last 90 Days</SelectItem>
            <SelectItem value="All Time">All Time</SelectItem>
          </SelectContent>
        </Select>
        {onEmailReport && (
          <Button 
            onClick={onEmailReport} 
            variant="outline"
            className="border-2 border-foreground text-foreground hover:bg-muted font-bold shadow-brutal-sm"
          >
            <Mail className="h-4 w-4 mr-2" />
            Email Report
          </Button>
        )}
        {onExportPDF && (
          <Button 
            onClick={onExportPDF} 
            className="border-2 border-foreground bg-foreground text-background hover:bg-foreground/90 font-bold shadow-brutal-sm"
          >
            <Download className="h-4 w-4 mr-2" />
            Export PDF
          </Button>
        )}
      </div>
    </div>
  );
};
