
import { useQuery } from '@tanstack/react-query';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Check, ChevronDown, Filter, Plus, X } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

interface Tag {
  id: string;
  name: string;
  color: string;
  tag_type?: string | null;
}

interface TagFilterProps {
  selectedTagIds: string[];
  onTagsChange: (tagIds: string[]) => void;
}

export const TagFilter = ({ selectedTagIds, onTagsChange }: TagFilterProps) => {
  const { user } = useAuth();

  const { data: tags } = useQuery({
    queryKey: ['tags', user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('tags')
        .select('*')
        .eq('user_id', user?.id)
        .order('name');
      
      if (error) throw error;
      return data as Tag[];
    },
    enabled: !!user?.id,
  });

  const handleTagToggle = (tagId: string) => {
    const newSelectedTags = selectedTagIds.includes(tagId)
      ? selectedTagIds.filter(id => id !== tagId)
      : [...selectedTagIds, tagId];
    
    onTagsChange(newSelectedTags);
  };

  const clearAllFilters = () => {
    onTagsChange([]);
  };

  // Exclude client tags from the filter UI
  const displayTags = tags?.filter((tag) => tag.tag_type !== 'client') ?? [];

  if (displayTags.length === 0) {
    return null;
  }

  const selectedTags = displayTags.filter((tag) => selectedTagIds.includes(tag.id));
  const hasActiveFilter = selectedTagIds.length > 0;
  const maxVisibleChips = 4;
  const visibleSelectedTags = selectedTags.slice(0, maxVisibleChips);
  const overflowSelectedTags = selectedTags.slice(maxVisibleChips);

  return (
    <div
      className={`space-y-3 rounded-lg transition-colors ${
        hasActiveFilter ? 'border-2 border-primary/50 bg-primary/5 p-4 shadow-brutal-sm' : ''
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Filter className={`w-4 h-4 ${hasActiveFilter ? 'text-primary' : 'text-muted-foreground'}`} />
          <span className={`font-medium text-sm ${hasActiveFilter ? 'text-primary font-semibold' : 'text-foreground'}`}>
            Tags
            {hasActiveFilter && (
              <span className="ml-2 text-muted-foreground font-normal">— stats & accounts filtered</span>
            )}
          </span>
          {hasActiveFilter && (
            <Badge variant="default" className="text-xs bg-primary">
              {selectedTagIds.length} active
            </Badge>
          )}
        </div>

        <div className="flex items-center gap-2">
          {hasActiveFilter && (
            <Button
              variant="outline"
              size="sm"
              onClick={clearAllFilters}
              className="text-xs h-7 px-2 border-primary/50 hover:bg-primary/10"
            >
              <X className="w-3 h-3 mr-1" />
              Clear all
            </Button>
          )}

          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="h-9 px-3 border-2 border-foreground bg-card shadow-brutal-sm hover:-translate-y-0.5 transition-all"
              >
                <Plus className="w-4 h-4 mr-2" />
                Select tags
                <ChevronDown className="w-4 h-4 ml-2 opacity-70" />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="p-0 w-[320px] border-2 border-foreground shadow-brutal">
              <Command>
                <CommandInput placeholder="Search tags..." />
                <CommandList>
                  <CommandEmpty>No tags found.</CommandEmpty>
                  <CommandGroup heading="Available tags">
                    {displayTags.map((tag) => {
                      const isSelected = selectedTagIds.includes(tag.id);
                      return (
                        <CommandItem
                          key={tag.id}
                          value={tag.name}
                          onSelect={() => handleTagToggle(tag.id)}
                          className="flex items-center gap-3"
                        >
                          <Checkbox checked={isSelected} aria-label={isSelected ? 'Selected' : 'Not selected'} />
                          <span
                            className="h-2.5 w-2.5 rounded-full border border-foreground/20"
                            style={{ backgroundColor: tag.color }}
                          />
                          <span className="flex-1 truncate font-medium">{tag.name}</span>
                          {isSelected && <Check className="h-4 w-4 text-primary" />}
                        </CommandItem>
                      );
                    })}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
        </div>
      </div>

      {/* Stable selected chips row (prevents filter area layout thrash) */}
      {hasActiveFilter && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground self-center mr-1">Selected:</span>

          {visibleSelectedTags.map((tag) => (
            <button key={tag.id} onClick={() => handleTagToggle(tag.id)} className="group">
              <Badge
                variant="secondary"
                className="cursor-pointer hover:opacity-90 transition-opacity flex items-center gap-1.5 border-2 border-foreground font-medium"
                style={{ backgroundColor: tag.color, color: 'white' }}
              >
                {tag.name}
                <X className="w-3 h-3 opacity-70 group-hover:opacity-100" />
              </Badge>
            </button>
          ))}

          {overflowSelectedTags.length > 0 && (
            <Popover>
              <PopoverTrigger asChild>
                <button className="group">
                  <Badge
                    variant="secondary"
                    className="cursor-pointer hover:opacity-90 transition-opacity border-2 border-foreground font-medium"
                  >
                    +{overflowSelectedTags.length} more
                  </Badge>
                </button>
              </PopoverTrigger>
              <PopoverContent align="start" className="p-3 w-[280px] border-2 border-foreground shadow-brutal">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-foreground">All selected</span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={clearAllFilters}
                    className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
                  >
                    Clear all
                  </Button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {selectedTags.map((tag) => (
                    <button key={tag.id} onClick={() => handleTagToggle(tag.id)} className="group">
                      <Badge
                        variant="secondary"
                        className="cursor-pointer hover:opacity-90 transition-opacity flex items-center gap-1.5 border-2 border-foreground font-medium"
                        style={{ backgroundColor: tag.color, color: 'white' }}
                      >
                        {tag.name}
                        <X className="w-3 h-3 opacity-70 group-hover:opacity-100" />
                      </Badge>
                    </button>
                  ))}
                </div>
              </PopoverContent>
            </Popover>
          )}
        </div>
      )}
    </div>
  );
};
