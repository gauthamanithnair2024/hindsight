import React from 'react';
import { motion } from 'framer-motion';

interface FloatingShape {
  emoji: string;
  size: number;
  x: string;
  y: string;
  rotate: number;
  delay: number;
}

const defaultShapes: FloatingShape[] = [
  { emoji: '📊', size: 40, x: '5%', y: '15%', rotate: -15, delay: 0 },
  { emoji: '⭐', size: 32, x: '90%', y: '10%', rotate: 12, delay: 0.3 },
  { emoji: '📈', size: 36, x: '85%', y: '60%', rotate: -8, delay: 0.6 },
  { emoji: '🎯', size: 28, x: '8%', y: '70%', rotate: 20, delay: 0.9 },
  { emoji: '💡', size: 24, x: '75%', y: '85%', rotate: -25, delay: 1.2 },
  { emoji: '🔥', size: 30, x: '15%', y: '45%', rotate: 10, delay: 0.4 },
];

interface FloatingDecorationsProps {
  shapes?: FloatingShape[];
  opacity?: number;
  className?: string;
}

const FloatingDecorations: React.FC<FloatingDecorationsProps> = ({
  shapes = defaultShapes,
  opacity = 0.15,
  className = '',
}) => {
  return (
    <div className={`pointer-events-none fixed inset-0 overflow-hidden z-0 ${className}`} style={{ opacity }}>
      {shapes.map((shape, i) => (
        <motion.div
          key={i}
          className="absolute select-none"
          style={{
            left: shape.x,
            top: shape.y,
            fontSize: shape.size,
          }}
          initial={{ opacity: 0, scale: 0.5, rotate: shape.rotate }}
          animate={{
            opacity: 1,
            scale: 1,
            rotate: shape.rotate,
            y: [0, -8, 0, 8, 0],
          }}
          transition={{
            opacity: { duration: 0.6, delay: shape.delay },
            scale: { duration: 0.6, delay: shape.delay },
            y: {
              duration: 6 + i * 0.5,
              repeat: Infinity,
              ease: 'easeInOut',
              delay: shape.delay,
            },
          }}
        >
          {shape.emoji}
        </motion.div>
      ))}
    </div>
  );
};

export default FloatingDecorations;
