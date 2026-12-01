
import React from 'react';
import { cn } from '@/lib/utils';
import { Button, ButtonProps } from './button';

interface CyberButtonProps extends ButtonProps {
  neon?: boolean;
  cyber?: boolean;
}

export const CyberButton: React.FC<CyberButtonProps> = ({ 
  className, 
  children, 
  neon = false,
  cyber = false,
  ...props 
}) => {
  if (neon) {
    return (
      <Button
        className={cn(
          "relative overflow-hidden neon-gradient hover:neon-gradient-hover",
          "text-white font-semibold tracking-wide font-space",
          "hover-scale border-0 shadow-lg shadow-neon-blue/25",
          "before:absolute before:inset-0 before:bg-gradient-to-r before:from-transparent before:via-white/20 before:to-transparent",
          "before:translate-x-[-100%] hover:before:translate-x-[100%] before:transition-transform before:duration-700",
          "hover:shadow-xl hover:shadow-neon-blue/40",
          className
        )}
        {...props}
      >
        {children}
      </Button>
    );
  }

  if (cyber) {
    return (
      <Button
        className={cn(
          "premium-card hover-scale border-neon-blue/30",
          "text-white font-medium tracking-wide font-space",
          "hover:border-neon-blue/50 hover:shadow-lg hover:shadow-neon-blue/20",
          "transition-all duration-300",
          className
        )}
        {...props}
      >
        {children}
      </Button>
    );
  }

  return (
    <Button className={cn("hover-scale font-space", className)} {...props}>
      {children}
    </Button>
  );
};
