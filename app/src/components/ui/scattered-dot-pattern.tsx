import React from 'react';
import { motion } from 'framer-motion';

interface ScatteredDotPatternProps {
  className?: string;
  dotColor?: string;
  dotCount?: number;
}

const ScatteredDotPattern: React.FC<ScatteredDotPatternProps> = ({
  className = '',
  dotColor = 'hsl(var(--primary))',
  dotCount = 30,
}) => {
  const dots = React.useMemo(() => {
    return Array.from({ length: dotCount }, (_, i) => ({
      x: Math.random() * 100,
      y: Math.random() * 100,
      size: 3 + Math.random() * 5,
      opacity: 0.06 + Math.random() * 0.1,
      delay: Math.random() * 2,
    }));
  }, [dotCount]);

  return (
    <div className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      {dots.map((dot, i) => (
        <motion.div
          key={i}
          className="absolute rounded-full"
          style={{
            left: `${dot.x}%`,
            top: `${dot.y}%`,
            width: dot.size,
            height: dot.size,
            backgroundColor: dotColor,
            opacity: dot.opacity,
          }}
          animate={{
            scale: [1, 1.3, 1],
            opacity: [dot.opacity, dot.opacity * 1.5, dot.opacity],
          }}
          transition={{
            duration: 4 + Math.random() * 2,
            repeat: Infinity,
            ease: 'easeInOut',
            delay: dot.delay,
          }}
        />
      ))}
    </div>
  );
};

export default ScatteredDotPattern;
