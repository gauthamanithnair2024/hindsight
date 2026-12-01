import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { toast } from '@/hooks/use-toast';
import {
  Mail, HelpCircle, Gift, MessageSquare, Bug, Lightbulb, Settings,
  BarChart3, TrendingUp, Bell, Target, Eye, FileText, Users, Zap,
  Send, BookOpen, Shield
} from "lucide-react";
import { SidebarInset } from '@/components/ui/sidebar';

const feedbackSchema = z.object({
  feedback_type: z.enum(['bug', 'feature', 'optimization', 'other']),
  title: z.string().min(5, 'Title must be at least 5 characters'),
  description: z.string().min(20, 'Description must be at least 20 characters'),
  user_email: z.string().email('Please enter a valid email address'),
});

type FeedbackForm = z.infer<typeof feedbackSchema>;

const features = [
  {
    icon: BarChart3,
    title: 'Account Analytics',
    description: 'Deep dive into any public Instagram, YouTube, or TikTok account with engagement rates, follower counts, posting patterns, and performance metrics.',
  },
  {
    icon: TrendingUp,
    title: 'Content Intelligence',
    description: 'Discover top-performing posts across all tracked accounts. Filter by platform, sort by engagement, and export insights for your strategy.',
  },
  {
    icon: Eye,
    title: 'Account Comparison',
    description: 'Compare multiple influencer accounts side-by-side on key metrics like followers, engagement rate, and posting frequency.',
  },
  {
    icon: Target,
    title: 'Campaigns',
    description: 'Create campaigns, add accounts, and track baseline vs. current performance to measure real campaign impact over time.',
  },
  {
    icon: Bell,
    title: 'Watchlist Alerts',
    description: 'Set up alerts for follower changes, engagement spikes, and new posts on any tracked account. Get notified via email.',
  },
  {
    icon: FileText,
    title: 'Email Reports',
    description: 'Generate and email professional PDF reports for any account directly from the account details page.',
  },
  {
    icon: Users,
    title: 'Multi-Platform Support',
    description: 'Track accounts across Instagram, YouTube, and TikTok all in one unified dashboard with platform-specific insights.',
  },
  {
    icon: Zap,
    title: 'AI Insights',
    description: 'Get AI-generated summaries and recommendations for each account based on their posting patterns and engagement data.',
  },
];

const faqData = [
  {
    category: 'Getting Started',
    questions: [
      { q: 'How do I add a new account?', a: 'Go to your dashboard and click "Add Account". Enter the Instagram, YouTube, or TikTok username and our system will start tracking it. Initial data appears within minutes, with full data within 24 hours.' },
      { q: 'What types of accounts can I track?', a: 'You can track any public Instagram, YouTube, or TikTok account. Private accounts cannot be analyzed due to platform privacy restrictions.' },
      { q: 'Is the app available on mobile?', a: 'The web app works on mobile browsers but is optimized for desktop. We recommend using desktop for the best experience.' },
    ],
  },
  {
    category: 'Data & Analytics',
    questions: [
      { q: 'How often is data updated?', a: 'Account data is updated every 24 hours automatically. You can also trigger a manual refresh from the account details page.' },
      { q: 'Why do follower counts differ from the platform?', a: 'Platform follower counts fluctuate throughout the day. Our system captures snapshots at specific intervals, so minor differences are normal.' },
      { q: 'Can I export my data?', a: 'Yes! You can export data as CSV from the Reports section, and send PDF reports via email from any account details page.' },
    ],
  },
  {
    category: 'Subscription & Billing',
    questions: [
      { q: 'How does pricing work?', a: 'We charge per account per month. Visit the Subscription page for current pricing. You can add or remove accounts anytime.' },
      { q: 'Can I cancel anytime?', a: 'Yes, you can cancel your subscription at any time. Access continues until the end of your current billing period.' },
      { q: 'Do you offer refunds?', a: 'All sales are final. Please test the service thoroughly during your free trial before subscribing.' },
    ],
  },
  {
    category: 'Technical Issues',
    questions: [
      { q: 'Dashboard loading slowly?', a: 'Try refreshing or clearing your browser cache. If the issue persists, report it using the form below.' },
      { q: 'Error when adding accounts?', a: 'This usually means the username doesn\'t exist or the account is private. Double-check the username and ensure it\'s a public account.' },
      { q: 'Data shows as "incomplete"?', a: 'This means the full data fetch is still in progress. Wait 24 hours for the complete data to populate.' },
    ],
  },
];

const feedbackTypes = [
  { value: 'bug', label: 'Bug Report', icon: Bug, description: 'Report issues or problems' },
  { value: 'feature', label: 'Feature Request', icon: Lightbulb, description: 'Suggest new features' },
  { value: 'optimization', label: 'Optimization', icon: Settings, description: 'Suggest improvements' },
  { value: 'other', label: 'Other', icon: MessageSquare, description: 'General feedback' },
];

const Support2 = () => {
  const { user } = useAuth();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<FeedbackForm>({
    resolver: zodResolver(feedbackSchema),
    defaultValues: {
      feedback_type: 'feature',
      title: '',
      description: '',
      user_email: user?.email || '',
    },
  });

  const onSubmit = async (data: FeedbackForm) => {
    setIsSubmitting(true);
    try {
      const { error } = await supabase
        .from('feedback')
        .insert({
          user_id: user?.id || null,
          user_email: data.user_email,
          feedback_type: data.feedback_type,
          title: data.title,
          description: data.description,
        });
      if (error) throw error;
      toast({
        title: 'Feedback Submitted!',
        description: "Thank you for your feedback. We'll review it and get back to you soon!",
      });
      form.reset({ ...form.getValues(), title: '', description: '' });
    } catch (error) {
      console.error('Error submitting feedback:', error);
      toast({
        title: 'Error',
        description: 'Failed to submit feedback. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex w-full bg-background">
      <AppSidebar />
      <SidebarInset className="flex-1">
        <PageHeader title="Support & Help" description="Everything you need to get the most out of hindsight" icon={HelpCircle} variant="default" />

        <div className="flex-1 p-4 md:p-8 pt-6">
          <div className="max-w-4xl mx-auto space-y-8">

            {/* Features Overview */}
            <section>
              <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
                <BookOpen className="h-5 w-5" />
                Platform Features
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {features.map((feature) => {
                  const Icon = feature.icon;
                  return (
                    <Card key={feature.title} className="border-2 border-foreground shadow-brutal-sm">
                      <CardContent className="p-4">
                        <div className="flex items-start gap-3">
                          <div className="h-9 w-9 border-2 border-foreground bg-primary flex items-center justify-center flex-shrink-0">
                            <Icon className="h-4 w-4 text-primary-foreground" />
                          </div>
                          <div>
                            <h3 className="font-bold text-sm">{feature.title}</h3>
                            <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{feature.description}</p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </section>

            {/* FAQ */}
            <section>
              <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
                <HelpCircle className="h-5 w-5" />
                Frequently Asked Questions
              </h2>
              <Card className="border-2 border-foreground shadow-brutal-sm">
                <CardContent className="p-4 md:p-6">
                  <Accordion type="single" collapsible className="space-y-2">
                    {faqData.map((category, ci) => (
                      <div key={ci}>
                        <p className="text-sm font-bold uppercase tracking-wider text-muted-foreground mb-2 mt-4 first:mt-0">
                          {category.category}
                        </p>
                        {category.questions.map((faq, fi) => (
                          <AccordionItem key={`${ci}-${fi}`} value={`item-${ci}-${fi}`} className="border-b border-border">
                            <AccordionTrigger className="text-left font-medium text-sm hover:no-underline">
                              {faq.q}
                            </AccordionTrigger>
                            <AccordionContent className="text-sm text-muted-foreground leading-relaxed">
                              {faq.a}
                            </AccordionContent>
                          </AccordionItem>
                        ))}
                      </div>
                    ))}
                  </Accordion>
                </CardContent>
              </Card>
            </section>

            {/* Contact Support */}
            <section>
              <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
                <Mail className="h-5 w-5" />
                Contact Support
              </h2>
              <Card className="border-2 border-foreground shadow-brutal-sm">
                <CardContent className="p-4 md:p-6 space-y-3">
                  <p className="text-sm text-muted-foreground">
                    Need help? Reach out and we'll get back to you within 24 hours.
                  </p>
                  <div className="p-3 bg-muted border-2 border-foreground">
                    <p className="font-bold text-sm">Email</p>
                    <a href="mailto:support@hindsight.social" className="text-primary hover:underline font-medium text-sm">
                      support@hindsight.social
                    </a>
                  </div>
                </CardContent>
              </Card>
            </section>

            {/* Reward Banner */}
            <Card className="border-2 border-foreground shadow-brutal-sm bg-primary/5">
              <CardContent className="p-5">
                <div className="flex items-center gap-3 mb-2">
                  <Gift className="h-5 w-5 text-primary flex-shrink-0" />
                  <h3 className="font-bold">Earn Rewards for Valuable Feedback!</h3>
                </div>
                <p className="text-sm text-muted-foreground">
                  If your feature request or bug report is useful, we'll reward you with{' '}
                  <span className="text-primary font-bold">5 free accounts</span> to use in your dashboard!
                </p>
              </CardContent>
            </Card>

            {/* Report Issue / Feedback Form */}
            <section>
              <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
                <Send className="h-5 w-5" />
                Report an Issue or Submit Feedback
              </h2>
              <Card className="border-2 border-foreground shadow-brutal-sm">
                <CardContent className="p-4 md:p-6">
                  <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
                      <FormField
                        control={form.control}
                        name="user_email"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Email Address</FormLabel>
                            <FormControl>
                              <Input {...field} type="email" placeholder="your.email@example.com" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="feedback_type"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Type</FormLabel>
                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                              <FormControl>
                                <SelectTrigger>
                                  <SelectValue placeholder="Select type" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                {feedbackTypes.map((type) => {
                                  const Icon = type.icon;
                                  return (
                                    <SelectItem key={type.value} value={type.value}>
                                      <div className="flex items-center gap-2">
                                        <Icon className="h-4 w-4" />
                                        <span className="font-medium">{type.label}</span>
                                      </div>
                                    </SelectItem>
                                  );
                                })}
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="title"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Title</FormLabel>
                            <FormControl>
                              <Input {...field} placeholder="Brief summary" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="description"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Description</FormLabel>
                            <FormControl>
                              <Textarea
                                {...field}
                                placeholder="Provide detailed information about your issue, feature request, or feedback..."
                                className="min-h-[120px]"
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <Button type="submit" disabled={isSubmitting} className="w-full">
                        {isSubmitting ? 'Submitting...' : 'Submit Feedback'}
                      </Button>
                    </form>
                  </Form>
                </CardContent>
              </Card>
            </section>

          </div>
        </div>
      </SidebarInset>
    </div>
  );
};

export default Support2;
