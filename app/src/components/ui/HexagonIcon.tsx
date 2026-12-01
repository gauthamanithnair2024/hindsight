
import React from 'react';
import { cn } from '@/lib/utils';

interface HexagonIconProps {
  children: React.ReactNode;
  size?: number;
  className?: string;
  glowing?: boolean;
}

export const HexagonIcon = ({ 
  children, 
  size = 24, 
  className = "",
  glowing = false 
}: HexagonIconProps) => {
  return (
    <div 
      className={cn(
        "relative flex items-center justify-center border-2 border-foreground bg-background",
        glowing && "bg-primary/10 border-primary",
        className
      )}
      style={{ width: size, height: size }}
    >
      {children}
    </div>
  );
};
