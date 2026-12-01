
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { AlertTriangle, Clock, Shield, TrendingUp } from 'lucide-react';
import { HexagonIcon } from '@/components/ui/HexagonIcon';

interface ImportantInfoDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const ImportantInfoDialog = ({ open, onOpenChange }: ImportantInfoDialogProps) => {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="glass-card border-white/10 bg-[#0A0A0A]/95 max-w-2xl">
        <DialogHeader>
          <div className="flex items-center gap-3 mb-4">
            <HexagonIcon size={48} glowing className="text-orange-400">
              <AlertTriangle className="h-5 w-5" />
            </HexagonIcon>
            <div>
              <DialogTitle className="text-white font-poppins text-xl">
                Critical: Add Your Account Early!
              </DialogTitle>
              <DialogDescription className="text-gray-400 font-inter">
                Instagram severely limits access to historical data
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>
        
        <div className="space-y-6">
          {/* Main Warning */}
          <div className="glass-card border-orange-500/20 bg-orange-500/5 p-4 rounded-lg">
            <div className="flex items-start gap-3">
              <Clock className="h-5 w-5 text-orange-400 mt-0.5 flex-shrink-0" />
              <div>
                <h3 className="text-orange-400 font-semibold font-inter mb-2">
                  Why Timing Matters
                </h3>
                <p className="text-gray-300 text-sm font-inter leading-relaxed">
                  If an account has a large number of posts, Instagram severely blocks the ability to analyze older posts 
                  (usually around <span className="font-semibold text-orange-300">1,500 posts</span>).
                </p>
              </div>
            </div>
          </div>

          {/* Benefits */}
          <div className="space-y-4">
            <h3 className="text-white font-poppins font-semibold flex items-center gap-2">
              <Shield className="h-5 w-5 text-green-400" />
              Benefits of Early Tracking
            </h3>
            
            <div className="grid gap-3">
              <div className="glass-card border-green-500/20 bg-green-500/5 p-3 rounded-lg">
                <div className="flex items-center gap-2 text-green-400 font-medium text-sm mb-1">
                  <TrendingUp className="h-4 w-4" />
                  Complete Historical Data
                </div>
                <p className="text-gray-300 text-xs font-inter">
                  We track your account from day one, preserving all your historical stats and growth patterns.
                </p>
              </div>
              
              <div className="glass-card border-green-500/20 bg-green-500/5 p-3 rounded-lg">
                <div className="flex items-center gap-2 text-green-400 font-medium text-sm mb-1">
                  <Shield className="h-4 w-4" />
                  Future-Proof Analytics
                </div>
                <p className="text-gray-300 text-xs font-inter">
                  Even if you post 10,000+ posts later, we maintain reasonable accuracy (within 5% error).
                </p>
              </div>
            </div>
          </div>

          {/* Target Audience */}
          <div className="glass-card border-purple-500/20 bg-purple-500/5 p-4 rounded-lg">
            <h4 className="text-purple-400 font-semibold font-inter mb-2">
              Especially Important For:
            </h4>
            <ul className="space-y-1 text-gray-300 text-sm font-inter">
              <li className="flex items-center gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-purple-400" />
                Agencies managing multiple accounts
              </li>
              <li className="flex items-center gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-purple-400" />
                Content creators and influencers
              </li>
              <li className="flex items-center gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-purple-400" />
                Businesses with established Instagram presence
              </li>
            </ul>
          </div>

          {/* Call to Action */}
          <div className="text-center">
            <Button 
              onClick={() => onOpenChange(false)}
              className="neon-gradient hover:neon-gradient-hover text-white font-semibold tracking-wide hover-scale border-0 px-8 py-3 font-inter"
            >
              Got It! Let's Add My Account
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
