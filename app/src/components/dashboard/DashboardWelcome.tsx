import React from 'react';
import { motion } from 'framer-motion';
import { useAuth } from '@/contexts/AuthContext';

const greetings = [
  { text: 'Welcome back' },
  { text: 'Ready to grow' },
  { text: 'Let\'s check in' },
  { text: 'Tracking time' },
];

const tips = [
  'Pro tip: Compare accounts side-by-side in the Compare tab',
  'Did you know? You can export your dashboard as a PDF',
  'Set up alerts to get notified when metrics change',
  'Use tags to organize your accounts by category',
  'Check Content Intel for top-performing posts',
];

const DashboardWelcome: React.FC = () => {
  const { user } = useAuth();
  const name = user?.user_metadata?.full_name?.split(' ')[0] || user?.email?.split('@')[0] || 'there';

  // Pick a consistent greeting/tip for the session
  const greetingIndex = React.useMemo(() => Math.floor(Math.random() * greetings.length), []);
  const tipIndex = React.useMemo(() => Math.floor(Math.random() * tips.length), []);

  const greeting = greetings[greetingIndex];
  const tip = tips[tipIndex];

  return (
    <motion.div
      className="mb-6 relative overflow-hidden"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
    >
      <div className="border-2 border-foreground bg-primary/5 p-4 sm:p-6 shadow-brutal-sm relative">
        {/* Decorative corner shapes */}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <motion.h2
              className="text-xl sm:text-2xl font-bold text-foreground"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.2 }}
            >
              {greeting.text}, <span className="text-primary">{name}</span>!
            </motion.h2>
            <motion.p
              className="text-sm text-muted-foreground mt-1"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.4 }}
            >
              {tip}
            </motion.p>
          </div>
        </div>
      </div>
    </motion.div>
  );
};

export default DashboardWelcome;
