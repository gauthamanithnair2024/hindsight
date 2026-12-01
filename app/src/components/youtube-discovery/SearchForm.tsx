import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Search, Zap } from 'lucide-react';
import { SearchFilters } from '@/services/youtubeNicheService';
interface SearchFormProps {
  onSearch: (niche: string, filters: SearchFilters) => void;
  onEstimateCredits: (niche: string, maxResults: number) => void;
  isSearching: boolean;
  isEstimating: boolean;
  creditEstimate?: {
    estimatedCredits: number;
  };
}
export const SearchForm: React.FC<SearchFormProps> = ({
  onSearch,
  onEstimateCredits,
  isSearching,
  isEstimating,
  creditEstimate
}) => {
  const [niche, setNiche] = useState('');
  const [maxResults, setMaxResults] = useState(50);
  const [minAge, setMinAge] = useState<number | undefined>();
  const [maxAge, setMaxAge] = useState<number | undefined>();
  const [region, setRegion] = useState<string | undefined>(undefined);
  const [language, setLanguage] = useState<string | undefined>(undefined);
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!niche.trim()) return;
    const filters: SearchFilters = {
      maxResults,
      ...(minAge && {
        minAge
      }),
      ...(maxAge && {
        maxAge
      }),
      ...(region && {
        region
      }),
      ...(language && {
        language
      })
    };
    onSearch(niche.trim(), filters);
  };
  const handleEstimate = () => {
    if (!niche.trim()) return;
    onEstimateCredits(niche.trim(), maxResults);
  };
  return <Card className="glass-card border-white/10 bg-black/20">
      <CardHeader>
        <CardTitle className="text-white font-poppins gradient-text">
          YouTube Channel Discovery
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Niche Input */}
          <div className="space-y-2">
            <Label htmlFor="niche" className="text-gray-300 font-inter">
              Niche/Keywords *
            </Label>
            <Input id="niche" value={niche} onChange={e => setNiche(e.target.value)} placeholder="e.g., crypto, cooking, gaming" className="glass-card border-white/20 bg-black/30 text-white placeholder:text-gray-500" required />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* Max Results */}
            <div className="space-y-2">
              <Label className="text-gray-300 font-inter">Max Results</Label>
              <Select value={maxResults.toString()} onValueChange={v => setMaxResults(parseInt(v))}>
                <SelectTrigger className="glass-card border-white/20 bg-black/30 text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="glass-card border-white/20 bg-black/90">
                  <SelectItem value="50">50 channels</SelectItem>
                  <SelectItem value="100">100 channels</SelectItem>
                  <SelectItem value="200">200 channels</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Region */}
            <div className="space-y-2">
              <Label className="text-gray-300 font-inter">Region</Label>
              <Select value={region} onValueChange={setRegion}>
                <SelectTrigger className="glass-card border-white/20 bg-black/30 text-white">
                  <SelectValue placeholder="All regions" />
                </SelectTrigger>
                <SelectContent className="glass-card border-white/20 bg-black/90">
                  <SelectItem value="US">United States</SelectItem>
                  <SelectItem value="IN">India</SelectItem>
                  <SelectItem value="GB">United Kingdom</SelectItem>
                  <SelectItem value="CA">Canada</SelectItem>
                  <SelectItem value="AU">Australia</SelectItem>
                  <SelectItem value="DE">Germany</SelectItem>
                  <SelectItem value="FR">France</SelectItem>
                  <SelectItem value="BR">Brazil</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Language */}
            <div className="space-y-2">
              <Label className="text-gray-300 font-inter">Language</Label>
              <Select value={language} onValueChange={setLanguage}>
                <SelectTrigger className="glass-card border-white/20 bg-black/30 text-white">
                  <SelectValue placeholder="All languages" />
                </SelectTrigger>
                <SelectContent className="glass-card border-white/20 bg-black/90">
                  <SelectItem value="en">English</SelectItem>
                  <SelectItem value="es">Spanish</SelectItem>
                  <SelectItem value="fr">French</SelectItem>
                  <SelectItem value="de">German</SelectItem>
                  <SelectItem value="pt">Portuguese</SelectItem>
                  <SelectItem value="it">Italian</SelectItem>
                  <SelectItem value="hi">Hindi</SelectItem>
                  <SelectItem value="ja">Japanese</SelectItem>
                  <SelectItem value="ko">Korean</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Channel Age Filters */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-gray-300 font-inter">Min Channel Age (months)</Label>
              <Input type="number" value={minAge || ''} onChange={e => setMinAge(e.target.value ? parseInt(e.target.value) : undefined)} placeholder="No minimum" className="glass-card border-white/20 bg-black/30 text-white placeholder:text-gray-500" />
            </div>
            <div className="space-y-2">
              <Label className="text-gray-300 font-inter">Max Channel Age (months)</Label>
              <Input type="number" value={maxAge || ''} onChange={e => setMaxAge(e.target.value ? parseInt(e.target.value) : undefined)} placeholder="No maximum" className="glass-card border-white/20 bg-black/30 text-white placeholder:text-gray-500" />
            </div>
          </div>

          {/* Credit Estimate */}
          {creditEstimate && <div className="p-4 rounded-lg glass-card border-white/10 bg-purple-500/10">
              <p className="text-gray-300 font-inter">
                Estimated credits: <span className="text-purple-400 font-bold">{creditEstimate.estimatedCredits}</span>
              </p>
            </div>}

          {/* Action Buttons */}
          <div className="flex gap-3">
            
            
            <Button type="submit" disabled={!niche.trim() || isSearching} className="neon-gradient text-white flex-1">
              <Search className="h-4 w-4 mr-2" />
              {isSearching ? 'Searching...' : 'Search Channels'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>;
};