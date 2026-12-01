import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { SidebarInset, SidebarTrigger } from '@/components/ui/sidebar';
import { AppSidebar } from '@/components/layout/AppSidebar';
import { MessageCircle, Mail, Book, HelpCircle, ChevronDown, ChevronUp, Send } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
const Support = () => {
  const {
    user
  } = useAuth();

  // Fetch user profile to get max_accounts
  const {
    data: userProfile
  } = useQuery({
    queryKey: ['user-profile', user?.id],
    queryFn: async () => {
      if (!user?.id) return null;
      const {
        data,
        error
      } = await supabase.from('profiles').select('max_accounts').eq('id', user.id).single();
      if (error) {
        console.error('Error fetching user profile:', error);
        return {
          max_accounts: 1
        };
      }
      return data;
    },
    enabled: !!user?.id
  });
  const maxAccounts = userProfile?.max_accounts || 1;

  // Determine the appropriate Telegram link based on account count
  const getTelegramLink = () => {
    if (maxAccounts <= 10) {
      return import.meta.env.VITE_SUPPORT_TELEGRAM_GROUP_URL ?? 'https://t.me/';
    } else {
      return import.meta.env.VITE_SUPPORT_TELEGRAM_URL ?? 'https://t.me/';
    }
  };
  const getTelegramText = () => {
    if (maxAccounts <= 10) {
      return 'Join our Telegram group for community support and quick help from other users.';
    } else {
      return 'Contact our premium support specialist directly on Telegram for personalized assistance.';
    }
  };
  const faqData = [{
    category: "Getting Started",
    questions: [{
      question: "How do I add a new Instagram account?",
      answer: "Go to your dashboard and click the 'Add Account' button. Enter your Instagram username and our system will start tracking your account within 24 hours."
    }, {
      question: "Why can't I see data for my newly added account?",
      answer: "It takes up to 24 hours for our system to collect initial data for new accounts. Historical data may take longer to populate depending on your account's activity."
    }, {
      question: "What types of Instagram accounts can I track?",
      answer: "You can track any public Instagram account. Private accounts cannot be analyzed due to Instagram's privacy restrictions."
    }, {
      question: "Is the app available on mobile?",
      answer: "The web app is currently being optimized for mobile devices but is not fully ready yet. We recommend using it on desktop for the best experience while we complete mobile optimization."
    }]
  }, {
    category: "Data & Analytics",
    questions: [{
      question: "How often is the data updated?",
      answer: "Our system updates account data every 24 hours to provide you with the latest insights. Premium accounts with 10+ subscriptions get priority updates."
    }, {
      question: "Why do my follower counts sometimes differ from Instagram?",
      answer: "Instagram's follower counts can fluctuate throughout the day due to spam removal, account deactivations, and other factors. Our system captures snapshots at specific times."
    }, {
      question: "Can I export my analytics data?",
      answer: "Yes, you can export your data in CSV format from the Reports section. This feature is available for all subscription tiers."
    }, {
      question: "How far back does historical data go?",
      answer: "We provide historical data from the moment you add an account to our platform. We cannot retrieve data from before the account was added to our system."
    }]
  }, {
    category: "Subscription & Billing",
    questions: [{
      question: "How does the pricing work?",
      answer: "We charge $6 per account per month. You can add or remove accounts anytime, and billing is prorated accordingly."
    }, {
      question: "Can I cancel my subscription anytime?",
      answer: "Yes, you can cancel your subscription at any time. Your access will continue until the end of your current billing period."
    }, {
      question: "What happens if I exceed my account limit?",
      answer: "You won't be able to add new accounts until you upgrade your subscription or remove existing accounts to stay within your limit."
    }, {
      question: "Do you offer refunds?",
      answer: "No, we do not offer refunds. All sales are final. Please make sure to test our service thoroughly during your trial period before committing to a subscription."
    }]
  }, {
    category: "Technical Issues",
    questions: [{
      question: "Why is my dashboard loading slowly?",
      answer: "Slow loading can be caused by large amounts of data or network issues. Try refreshing the page or clearing your browser cache. If the issue persists, contact support."
    }, {
      question: "I'm getting error messages when adding accounts",
      answer: "This usually happens when the Instagram username doesn't exist or the account is private. Double-check the username and ensure the account is public."
    }, {
      question: "The mobile app isn't working properly",
      answer: "We're a web-based platform currently being optimized for mobile browsers. Make sure you're using an updated browser and have a stable internet connection. Full mobile optimization is coming soon."
    }]
  }, {
    category: "Account Management",
    questions: [{
      question: "How do I remove an account from tracking?",
      answer: "Go to your dashboard, find the account you want to remove, click the three dots menu, and select 'Remove Account'. This action cannot be undone."
    }, {
      question: "Can I track the same account on multiple subscriptions?",
      answer: "Each Instagram account can only be tracked once per user account to maintain data accuracy and prevent duplicate charges."
    }, {
      question: "How do I change my password?",
      answer: "Go to your Profile page and click 'Change Password'. You'll need to enter your current password and choose a new one."
    }]
  }];
  return (
      <div className="min-h-screen flex w-full">
        <AppSidebar />
        <SidebarInset>
          {/* Header */}
          <div className="glass-effect p-4 sm:p-6 bg-gradient-to-b from-transparent to-black/5">
            <div className="flex items-center gap-2">
              <SidebarTrigger className="sidebar-trigger" />
              <div className="particle-burst">
                <h1 className="text-2xl sm:text-3xl font-bold font-poppins gradient-text flex items-center gap-2">
                  <HelpCircle className="h-6 w-6 sm:h-8 sm:w-8 text-purple-400" />
                  Support Center
                  <span className="text-xs neon-gradient text-white px-2 py-1 rounded-full font-inter font-medium tracking-wider">
                    24/7
                  </span>
                </h1>
                <p className="text-gray-400 mt-1 font-inter text-sm sm:text-base">Get help and support for your account</p>
              </div>
            </div>
          </div>

          {/* Main Content */}
          <div className="flex-1 p-4 sm:p-6 overflow-auto">
            <div className="max-w-6xl mx-auto space-y-8">
              
              {/* Contact Options */}
              <div className="grid grid-cols-1 gap-4 sm:gap-6">
                <Card className="glass-card border-white/10 hover:border-purple-500/20 hover-scale transition-all duration-300">
                  <CardContent className="p-4 sm:p-6 text-center">
                    <div className="w-12 h-12 sm:w-16 sm:h-16 neon-gradient rounded-full mx-auto mb-3 sm:mb-4 flex items-center justify-center">
                      <Send className="h-6 w-6 sm:h-8 sm:w-8 text-white" />
                    </div>
                    <h3 className="text-base sm:text-lg font-semibold text-white mb-2 font-poppins">
                      {maxAccounts <= 10 ? 'Telegram Community' : 'Premium Telegram Support'}
                    </h3>
                    <p className="text-gray-400 text-xs sm:text-sm font-inter mb-3 sm:mb-4">
                      {getTelegramText()}
                    </p>
                    <Button onClick={() => window.open(getTelegramLink(), '_blank')} className="glass-card border border-white/10 text-white px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-inter hover-scale transition-all duration-300 hover:border-purple-500/50 w-full">
                      {maxAccounts <= 10 ? 'Join Community' : 'Contact Premium Support'}
                    </Button>
                  </CardContent>
                </Card>
              </div>

              {/* FAQ Section */}
              <Card className="glass-card border-white/10">
                <CardContent className="p-4 sm:p-6">
                  <h3 className="text-xl sm:text-2xl font-semibold text-white mb-6 font-poppins">Frequently Asked Questions</h3>
                  
                  <Accordion type="single" collapsible className="space-y-4">
                    {faqData.map((category, categoryIndex) => <div key={categoryIndex} className="space-y-3">
                        <h4 className="text-lg font-semibold text-purple-400 font-poppins mb-3">
                          {category.category}
                        </h4>
                        {category.questions.map((faq, faqIndex) => <AccordionItem key={`${categoryIndex}-${faqIndex}`} value={`item-${categoryIndex}-${faqIndex}`} className="border-b border-white/10">
                            <AccordionTrigger className="text-left text-white font-medium font-inter hover:text-purple-400 transition-colors text-sm sm:text-base">
                              {faq.question}
                            </AccordionTrigger>
                            <AccordionContent className="text-gray-400 text-xs sm:text-sm font-inter leading-relaxed">
                              {faq.answer}
                            </AccordionContent>
                          </AccordionItem>)}
                      </div>)}
                  </Accordion>

                  {/* Contact CTA */}
                  <div className="mt-8 p-4 sm:p-6 bg-gradient-to-r from-purple-500/10 to-cyan-500/10 border border-purple-500/20 rounded-lg">
                    <h4 className="text-white font-semibold mb-2 font-poppins text-sm sm:text-base">
                      Still need help?
                    </h4>
                    <p className="text-gray-400 text-xs sm:text-sm font-inter mb-4">
                      Can't find what you're looking for? Contact us directly at support@hindsight.social or reach out via Telegram for quick support.
                    </p>
                    <div className="flex flex-col sm:flex-row gap-3">
                      <Button onClick={() => window.open(getTelegramLink(), '_blank')} className="neon-gradient hover:neon-gradient-hover text-white font-semibold tracking-wide hover:scale-105 transition-transform border-0 px-4 py-2 font-inter text-sm">
                        {maxAccounts <= 10 ? 'Join Telegram Community' : 'Contact Premium Support'}
                      </Button>
                      
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </SidebarInset>
      </div>
  );
};
export default Support;