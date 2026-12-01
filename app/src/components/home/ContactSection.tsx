import { Mail, Calendar, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Link } from 'react-router-dom';
import { VerticalCutReveal } from '@/components/ui/vertical-cut-reveal';

const ContactSection = () => {
  return (
    <section id="contact" className="py-24 relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Final CTA */}
        <div className="text-center mb-16">
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold mb-6 leading-tight">
            <VerticalCutReveal staggerDuration={0.08}>
              Stop Switching Dashboards.
            </VerticalCutReveal>
          </h2>
          <p className="text-2xl font-bold text-foreground mb-4">
            Start Operating Like a Professional Intelligence Team.
          </p>
          <p className="text-lg text-muted-foreground max-w-3xl mx-auto mb-8 leading-relaxed">
            We're launching soon. Join the waitlist for early access and product updates.
          </p>
          <Link to="/waitlist">
            <Button size="lg" className="px-8 py-4 text-lg">
              Join Waitlist
              <ArrowRight className="ml-2 h-5 w-5" />
            </Button>
          </Link>
        </div>

        {/* Contact cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto">
          {/* Email */}
          <div className="border-2 border-foreground bg-card shadow-brutal p-8 text-center hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-brutal-lg transition-all duration-150">
            <div className="w-16 h-16 bg-primary border-2 border-foreground shadow-brutal mx-auto mb-6 flex items-center justify-center">
              <Mail className="h-8 w-8 text-primary-foreground" />
            </div>
            <h3 className="text-xl font-bold mb-4">Email Us</h3>
            <a href="mailto:hello@hindsight.social" className="text-foreground hover:underline text-lg font-bold break-all">
              hello@hindsight.social
            </a>
            <p className="text-muted-foreground text-sm mt-3">We'll respond within 24 hours</p>
          </div>

          {/* Calendly */}
          <div className="border-2 border-foreground bg-card shadow-brutal p-8 text-center hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-brutal-lg transition-all duration-150">
            <div className="w-16 h-16 bg-secondary border-2 border-foreground shadow-brutal mx-auto mb-6 flex items-center justify-center">
              <Calendar className="h-8 w-8" />
            </div>
            <h3 className="text-xl font-bold mb-4">Schedule a Call</h3>
            <a href="https://calendly.com/zenithmediacompany/30min?month=2025-06" target="_blank" rel="noopener noreferrer">
              <Button className="group">
                Book 30min Call
                <ArrowRight className="ml-2 h-4 w-4 group-hover:translate-x-1 transition-transform duration-200" />
              </Button>
            </a>
            <p className="text-muted-foreground text-sm mt-3">Free consultation & demo</p>
          </div>
        </div>
      </div>
    </section>
  );
};

export default ContactSection;
