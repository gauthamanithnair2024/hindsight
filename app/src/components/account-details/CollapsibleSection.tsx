import { useState, ReactNode } from 'react';
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from '@/components/ui/collapsible';
import { ChevronDown } from 'lucide-react';

interface CollapsibleSectionProps {
  title: string;
  icon: ReactNode;
  summary: string;
  defaultOpen?: boolean;
  children: ReactNode;
}

export const CollapsibleSection = ({
  title,
  icon,
  summary,
  defaultOpen = false,
  children,
}: CollapsibleSectionProps) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <CollapsibleTrigger className="w-full">
        <div className="flex items-center justify-between p-4 border-2 border-foreground bg-card shadow-brutal-sm hover:bg-muted transition-colors cursor-pointer">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 border-2 border-foreground bg-muted flex items-center justify-center">
              {icon}
            </div>
            <div className="text-left">
              <h2 className="text-lg font-bold text-foreground">{title}</h2>
              <p className="text-sm text-muted-foreground">{summary}</p>
            </div>
          </div>
          <ChevronDown
            className={`w-5 h-5 text-foreground transition-transform duration-200 ${
              isOpen ? 'rotate-180' : ''
            }`}
          />
        </div>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="pt-6">{children}</div>
      </CollapsibleContent>
    </Collapsible>
  );
};
