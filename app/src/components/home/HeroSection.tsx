import { ArrowRight, Star, Calendar } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Link } from 'react-router-dom';
import { SparklesText } from '@/components/ui/sparkles-text';
import { VerticalCutReveal } from '@/components/ui/vertical-cut-reveal';

const HeroSection = () => {
  return (
    <section className="relative min-h-screen flex items-center justify-center overflow-hidden w-screen pt-24 md:pt-28">
      <div className="relative container mx-auto px-4 sm:px-6 lg:px-8 text-center z-10">
        {/* Main heading */}
        <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl xl:text-8xl font-bold mb-6 leading-tight mt-12">
          <span className="text-foreground block mb-2">
            <VerticalCutReveal splitBy="characters" staggerDuration={0.04}>
              The Intelligence Layer for
            </VerticalCutReveal>
          </span>
          <SparklesText
            text="Modern Social Agencies"
            className="text-foreground block my-0 py-[18px]"
            colors={{ first: "#EAB308", second: "#000000" }}
            sparklesCount={12}
          />
        </h1>

        {/* Subheading */}
        <p className="text-xl sm:text-2xl md:text-3xl text-muted-foreground mb-6 max-w-4xl mx-auto px-4 leading-relaxed">
          Monitor growth, engagement, and credibility — across Instagram, YouTube & TikTok.
        </p>
        <div className="text-base sm:text-lg text-muted-foreground mb-8 max-w-2xl mx-auto space-y-1">
          <p>No credentials required. No dashboard chaos. No manual reporting bottlenecks.</p>
        </div>

        {/* Waitlist / early access copy */}
        <p className="text-lg text-foreground font-medium mb-4 max-w-xl mx-auto">
          Get early access and launch updates. Limited spots.
        </p>

        {/* Free trial highlight – tied to waitlist */}
        <div className="mb-8">
          <div className="inline-flex items-center justify-center border-2 border-foreground bg-card shadow-brutal px-6 py-4">
            <div className="text-center">
              <p className="text-lg sm:text-xl font-bold mb-1">
                Join the waitlist: early access + <span className="font-black">1 free tracked profile</span> at launch (no credit card).
              </p>
            </div>
          </div>
        </div>

        {/* CTA Buttons */}
        <div className="flex flex-col sm:flex-row gap-4 justify-center items-center mb-12 px-4">
          <Link to="/waitlist">
            <Button size="lg" className="w-full sm:w-auto px-8 py-4 text-lg">
              Join Waitlist
              <ArrowRight className="ml-2 h-5 w-5" />
            </Button>
          </Link>
          <a href="https://calendly.com/zenithmediacompany/30min?month=2025-06" target="_blank" rel="noopener noreferrer">
            <Button variant="outline" size="lg" className="w-full sm:w-auto px-8 py-4 text-lg">
              <Calendar className="mr-2 h-5 w-5" />
              Book a Demo
            </Button>
          </a>
        </div>

        {/* Subhead */}
        <div className="max-w-4xl mx-auto mb-16">
          <p className="text-lg text-muted-foreground leading-relaxed">
            HindSight is a serious social media analytics and influencer intelligence platform built for agencies, in-house teams, and brands managing performance at scale.
          </p>
        </div>

        {/* Social proof */}
        <div className="flex flex-col sm:flex-row items-center justify-center space-y-4 sm:space-y-0 sm:space-x-12 text-muted-foreground px-4 mb-16">
          <div className="flex items-center space-x-2">
            <div className="flex -space-x-2">
              <img src="/placeholder.svg" alt="User profile" className="w-8 h-8 rounded-full border-2 border-foreground object-cover" />
              <img src="/placeholder.svg" alt="User profile" className="w-8 h-8 rounded-full border-2 border-foreground object-cover" />
              <img src="/placeholder.svg" alt="User profile" className="w-8 h-8 rounded-full border-2 border-foreground object-cover" />
            </div>
            <span className="text-sm">
              <span className="font-bold">5,000+</span> profiles tracked
            </span>
          </div>
          <div className="text-sm flex items-center space-x-2">
            <Star className="h-4 w-4 text-secondary fill-current" />
            <span>Trusted by agencies managing thousands of creator relationships</span>
          </div>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
