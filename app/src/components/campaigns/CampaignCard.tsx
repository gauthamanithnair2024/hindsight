import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Trash2, Calendar, ArrowRight } from 'lucide-react';
import { format } from 'date-fns';

interface CampaignCardProps {
  campaign: {
    id: string;
    name: string;
    description?: string | null;
    start_date: string;
    end_date: string;
    status: string;
    created_at: string;
  };
  onClick: () => void;
  onDelete: () => void;
}

export const CampaignCard = ({ campaign, onClick, onDelete }: CampaignCardProps) => {
  const now = new Date();
  const start = new Date(campaign.start_date);
  const end = new Date(campaign.end_date);

  const computedStatus = now < start ? 'upcoming' : now > end ? 'completed' : 'active';

  const statusColor = {
    active: 'default' as const,
    completed: 'secondary' as const,
    upcoming: 'outline' as const,
  };

  return (
    <Card
      className="border-2 border-foreground shadow-brutal-sm cursor-pointer hover:shadow-brutal transition-all"
      onClick={onClick}
    >
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2">
            <Badge variant={statusColor[computedStatus]}>{computedStatus}</Badge>
            <CardTitle className="text-base">{campaign.name}</CardTitle>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            className="text-destructive hover:text-destructive"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {campaign.description && (
          <p className="text-sm text-muted-foreground mb-3 line-clamp-2">{campaign.description}</p>
        )}
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Calendar className="h-3 w-3" />
          <span>{format(start, 'MMM d, yyyy')}</span>
          <ArrowRight className="h-3 w-3" />
          <span>{format(end, 'MMM d, yyyy')}</span>
        </div>
      </CardContent>
    </Card>
  );
};
