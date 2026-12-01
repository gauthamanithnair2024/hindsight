import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Glow } from '@/components/ui/glow';
import { ArrowLeft, CheckCircle } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

const SOURCE_OPTIONS = [
  { value: 'google', label: 'Google search' },
  { value: 'social_media', label: 'Social media (Instagram, TikTok, etc.)' },
  { value: 'ads', label: 'Ads (online or offline)' },
  { value: 'referral', label: 'Friend or referral' },
  { value: 'content', label: 'Blog, podcast, or article' },
  { value: 'event', label: 'Event or conference' },
  { value: 'other', label: 'Other' },
];

const COUNTRY_PLACEHOLDER = '__none__';
const COUNTRY_OPTIONS = [
  { value: COUNTRY_PLACEHOLDER, label: 'Select country (optional)' },
  { value: 'IN', label: 'India' },
  { value: 'US', label: 'United States' },
  { value: 'GB', label: 'United Kingdom' },
  { value: 'AE', label: 'United Arab Emirates' },
  { value: 'SG', label: 'Singapore' },
  { value: 'AU', label: 'Australia' },
  { value: 'DE', label: 'Germany' },
  { value: 'FR', label: 'France' },
  { value: 'CA', label: 'Canada' },
  { value: 'OTHER', label: 'Other' },
];

const initialFormState = {
  email: '',
  full_name: '',
  source: '',
  referral_code: '',
  consent_marketing: false,
  instagram_username: '',
  tiktok_username: '',
  additional_notes: '',
  country: COUNTRY_PLACEHOLDER,
};

function toInstagramUrl(username: string | null): string | null {
  if (!username?.trim()) return null;
  const u = username.trim().replace(/^@/, '');
  return u ? `https://instagram.com/${encodeURIComponent(u)}` : null;
}

function toTiktokUrl(username: string | null): string | null {
  if (!username?.trim()) return null;
  const u = username.trim().replace(/^@/, '');
  return u ? `https://tiktok.com/@${encodeURIComponent(u)}` : null;
}

const Waitlist = () => {
  const { toast } = useToast();
  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState(initialFormState);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.email.trim()) {
      toast({ title: 'Email required', description: 'Please enter your email.', variant: 'destructive' });
      return;
    }
    setIsSubmitting(true);
    try {
      const instagram_username = formData.instagram_username.trim() || null;
      const tiktok_username = formData.tiktok_username.trim() || null;
      const instagram_url = toInstagramUrl(formData.instagram_username);
      const tiktok_url = toTiktokUrl(formData.tiktok_username);
      const notes = formData.additional_notes.trim() || null;
      const social_summary =
        instagram_username || tiktok_username
          ? { instagram_username, instagram_url, tiktok_username, tiktok_url }
          : null;
      const answers = notes ? { notes } : null;
      const country =
        formData.country && formData.country !== 'OTHER' && formData.country !== COUNTRY_PLACEHOLDER
          ? formData.country
          : null;

      const { error } = await supabase.from('waitlist_signups').insert({
        email: formData.email.trim().toLowerCase(),
        full_name: formData.full_name.trim() || null,
        source: formData.source || null,
        referral_code: formData.referral_code.trim() || null,
        consent_marketing: formData.consent_marketing,
        instagram_username,
        instagram_url,
        tiktok_username,
        tiktok_url,
        answers,
        social_summary,
        country,
        user_agent: typeof navigator !== 'undefined' ? navigator.userAgent : null,
      });

      if (error) {
        if (error.code === '23505') {
          toast({
            title: 'Already on the list',
            description: 'This email is already on the waitlist.',
            variant: 'destructive',
          });
          return;
        }
        throw error;
      }

      setSubmitted(true);
      setFormData(initialFormState);
      toast({
        title: "You're on the list!",
        description: "We'll notify you when we're ready.",
      });
    } catch (err: unknown) {
      const message =
        err && typeof err === 'object' && 'message' in err && typeof (err as { message: string }).message === 'string'
          ? (err as { message: string }).message
          : 'Please try again later.';
      console.error('Waitlist signup error:', err);
      toast({
        title: 'Something went wrong',
        description: message,
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, type } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? (e.target as HTMLInputElement).checked : value,
    }));
  };

  return (
    <div className="min-h-screen w-full bg-background px-4 sm:px-6 lg:px-8 py-8 flex items-center justify-center relative overflow-hidden">
      <Glow variant="center" className="pointer-events-none" />
      <div className="w-full max-w-md mx-auto relative z-10">
        <div className="mb-6">
          <Link to="/">
            <Button variant="ghost" className="p-2">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Home
            </Button>
          </Link>
        </div>

        {submitted && (
          <Card className="mb-6 border-2 border-foreground bg-green-100 dark:bg-green-950/30">
            <CardContent className="pt-6">
              <div className="flex items-start gap-3">
                <CheckCircle className="h-6 w-6 text-green-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold mb-1">You're on the list!</p>
                  <p className="text-sm text-muted-foreground">
                    We'll be in touch when we're ready. Thanks for your interest.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader className="text-center">
            <CardTitle className="text-2xl">Join the waitlist</CardTitle>
            <CardDescription>
              Get early access and product updates. No spam.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">Email *</Label>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  placeholder="you@example.com"
                  value={formData.email}
                  onChange={handleChange}
                  required
                  disabled={isSubmitting}
                  className="border-2 border-foreground"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="full_name">Full name</Label>
                <Input
                  id="full_name"
                  name="full_name"
                  type="text"
                  placeholder="Your name"
                  value={formData.full_name}
                  onChange={handleChange}
                  disabled={isSubmitting}
                  className="border-2 border-foreground"
                />
              </div>
              <div className="space-y-2">
                <Label>How did you hear about us?</Label>
                <Select
                  value={formData.source || undefined}
                  onValueChange={(value) => setFormData((prev) => ({ ...prev, source: value }))}
                  disabled={isSubmitting}
                >
                  <SelectTrigger className="border-2 border-foreground">
                    <SelectValue placeholder="Select source" />
                  </SelectTrigger>
                  <SelectContent>
                    {SOURCE_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="referral_code">Referral code</Label>
                <Input
                  id="referral_code"
                  name="referral_code"
                  type="text"
                  placeholder="Optional"
                  value={formData.referral_code}
                  onChange={handleChange}
                  disabled={isSubmitting}
                  className="border-2 border-foreground"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="instagram_username">Instagram username</Label>
                  <Input
                    id="instagram_username"
                    name="instagram_username"
                    type="text"
                    placeholder="@username"
                    value={formData.instagram_username}
                    onChange={handleChange}
                    disabled={isSubmitting}
                    className="border-2 border-foreground"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="tiktok_username">TikTok username</Label>
                  <Input
                    id="tiktok_username"
                    name="tiktok_username"
                    type="text"
                    placeholder="@username"
                    value={formData.tiktok_username}
                    onChange={handleChange}
                    disabled={isSubmitting}
                    className="border-2 border-foreground"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Country</Label>
                <Select
                  value={formData.country || undefined}
                  onValueChange={(value) => setFormData((prev) => ({ ...prev, country: value }))}
                  disabled={isSubmitting}
                >
                  <SelectTrigger className="border-2 border-foreground">
                    <SelectValue placeholder="Select country (optional)" />
                  </SelectTrigger>
                  <SelectContent>
                    {COUNTRY_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="additional_notes">Additional notes</Label>
                <Textarea
                  id="additional_notes"
                  name="additional_notes"
                  placeholder="What are you most interested in? (optional)"
                  value={formData.additional_notes}
                  onChange={(e) => setFormData((prev) => ({ ...prev, additional_notes: e.target.value }))}
                  disabled={isSubmitting}
                  rows={3}
                  className="border-2 border-foreground resize-none"
                />
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="consent_marketing"
                  checked={formData.consent_marketing}
                  onCheckedChange={(checked) =>
                    setFormData((prev) => ({ ...prev, consent_marketing: checked === true }))
                  }
                  disabled={isSubmitting}
                />
                <Label htmlFor="consent_marketing" className="text-sm font-normal cursor-pointer">
                  I'd like to receive product updates and marketing (optional)
                </Label>
              </div>
              <Button type="submit" className="w-full" disabled={isSubmitting}>
                {isSubmitting ? 'Joining...' : 'Join waitlist'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Waitlist;
