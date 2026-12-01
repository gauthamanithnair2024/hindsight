
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { toast } from '@/hooks/use-toast';
import { Gift, MessageSquare, Bug, Lightbulb, Settings } from 'lucide-react';
import Navbar from '@/components/layout/Navbar';

const feedbackSchema = z.object({
  feedback_type: z.enum(['bug', 'feature', 'optimization', 'other']),
  title: z.string().min(5, 'Title must be at least 5 characters'),
  description: z.string().min(20, 'Description must be at least 20 characters'),
  user_email: z.string().email('Please enter a valid email address'),
});

type FeedbackForm = z.infer<typeof feedbackSchema>;

const Feedback = () => {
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
        description: 'Thank you for your feedback. We\'ll review it and get back to you soon!',
      });

      form.reset();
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

  const feedbackTypes = [
    { value: 'bug', label: 'Bug Report', icon: Bug, description: 'Report issues or problems' },
    { value: 'feature', label: 'Feature Request', icon: Lightbulb, description: 'Suggest new features' },
    { value: 'optimization', label: 'Optimization', icon: Settings, description: 'Suggest improvements' },
    { value: 'other', label: 'Other', icon: MessageSquare, description: 'General feedback' },
  ];

  return (
    <div className="min-h-screen bg-[#0A0A0A]">
      <Navbar />
      
      <div className="container mx-auto px-4 pt-24 pb-8">
        <div className="max-w-2xl mx-auto">
          {/* Header Section */}
          <div className="text-center mb-8">
            <h1 className="text-4xl font-bold gradient-text font-poppins mb-4">
              Share Your Feedback
            </h1>
            <p className="text-gray-300 text-lg mb-6 font-inter">
              HindSight is in early stages and we greatly welcome your feedback!
            </p>
            
            {/* Reward Banner */}
            <Card className="glass-card border-purple-500/20 bg-gradient-to-r from-purple-500/10 to-cyan-500/10 mb-8">
              <CardContent className="p-6">
                <div className="flex items-center justify-center space-x-3 mb-3">
                  <Gift className="h-6 w-6 text-purple-400" />
                  <h3 className="text-xl font-semibold text-white font-poppins">
                    Earn Rewards for Valuable Feedback!
                  </h3>
                </div>
                <p className="text-gray-300 font-inter">
                  If your feature request or feedback is useful for us, we'll reward you with{' '}
                  <span className="text-purple-400 font-semibold">5 free accounts</span> to use in your dashboard!
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Feedback Form */}
          <Card className="glass-card border-white/10">
            <CardHeader>
              <CardTitle className="text-white font-poppins">Submit Feedback</CardTitle>
            </CardHeader>
            <CardContent>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                  <FormField
                    control={form.control}
                    name="user_email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-gray-300 font-inter">Email Address</FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            type="email"
                            placeholder="your.email@example.com"
                            className="glass-card border-white/10 text-white font-inter"
                          />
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
                        <FormLabel className="text-gray-300 font-inter">Feedback Type</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger className="glass-card border-white/10 text-white font-inter">
                              <SelectValue placeholder="Select feedback type" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent className="glass-card border-white/10 bg-[#1A1A1A]">
                            {feedbackTypes.map((type) => {
                              const Icon = type.icon;
                              return (
                                <SelectItem
                                  key={type.value}
                                  value={type.value}
                                  className="text-white hover:bg-white/10"
                                >
                                  <div className="flex items-center space-x-2">
                                    <Icon className="h-4 w-4" />
                                    <div>
                                      <span className="font-medium">{type.label}</span>
                                      <div className="text-xs text-gray-400">{type.description}</div>
                                    </div>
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
                        <FormLabel className="text-gray-300 font-inter">Title</FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            placeholder="Brief summary of your feedback"
                            className="glass-card border-white/10 text-white font-inter"
                          />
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
                        <FormLabel className="text-gray-300 font-inter">Description</FormLabel>
                        <FormControl>
                          <Textarea
                            {...field}
                            placeholder="Please provide detailed information about your feedback, feature request, or bug report..."
                            className="glass-card border-white/10 text-white font-inter min-h-[120px]"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <Button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full neon-gradient text-white font-inter font-semibold"
                  >
                    {isSubmitting ? 'Submitting...' : 'Submit Feedback'}
                  </Button>
                </form>
              </Form>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default Feedback;
