import React from 'react';
import { cn } from '@/lib/utils';

interface CardCanvasProps {
  children: React.ReactNode;
  className?: string;
}

const CardCanvas = ({ children, className = "" }: CardCanvasProps) => {
  return (
    <div className={cn("relative w-full", className)}>
      <div className="absolute inset-0 -z-10 overflow-hidden rounded-lg opacity-30">
        <svg width="100%" height="100%" className="absolute inset-0">
          <pattern id="dotPattern" x="0" y="0" width="20" height="20" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="1" fill="currentColor" className="text-muted-foreground/30" />
          </pattern>
          <rect width="100%" height="100%" fill="url(#dotPattern)" />
        </svg>
      </div>
      {children}
    </div>
  );
};

interface CardProps {
  children: React.ReactNode;
  className?: string;
}

const Card = ({ children, className = "" }: CardProps) => {
  return (
    <div className={cn("group relative overflow-hidden rounded-lg border-2 border-foreground bg-card transition-all duration-300", className)}>
      {/* Animated glow layers */}
      <div className="pointer-events-none absolute -inset-px z-0 opacity-0 transition-opacity duration-500 group-hover:opacity-100">
        <div className="absolute -left-1/4 -top-1/4 h-3/4 w-3/4 animate-[spin_6s_linear_infinite] rounded-full bg-gradient-to-r from-primary/40 to-primary/0 blur-2xl" />
        <div className="absolute -bottom-1/4 -right-1/4 h-3/4 w-3/4 animate-[spin_8s_linear_infinite_reverse] rounded-full bg-gradient-to-l from-primary/30 to-accent/0 blur-2xl" />
      </div>

      {/* Subtle always-visible glow */}
      <div className="pointer-events-none absolute inset-0 z-0">
        <div className="absolute -right-8 -top-8 h-24 w-24 rounded-full bg-primary/10 blur-2xl transition-all duration-500 group-hover:bg-primary/20 group-hover:blur-3xl" />
        <div className="absolute -bottom-8 -left-8 h-24 w-24 rounded-full bg-primary/5 blur-2xl transition-all duration-500 group-hover:bg-primary/15 group-hover:blur-3xl" />
      </div>

      {/* Border glow on hover */}
      <div className="pointer-events-none absolute inset-0 z-0 rounded-lg opacity-0 transition-opacity duration-500 group-hover:opacity-100"
        style={{ boxShadow: 'inset 0 0 20px hsl(var(--primary) / 0.1)' }}
      />

      {/* Content */}
      <div className="relative z-10">
        {children}
      </div>
    </div>
  );
};

export { CardCanvas, Card };
