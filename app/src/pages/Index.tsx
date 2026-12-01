import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import HeroSection from "@/components/home/HeroSection";
import CoreValuePillarsSection from "@/components/home/CoreValuePillarsSection";
import PerfectForSection from "@/components/home/PerfectForSection";
import CompetitiveIntelSection from "@/components/home/CompetitiveIntelSection";
import FeaturesSection from "@/components/home/FeaturesSection";
import PricingSection from "@/components/home/PricingSection";
import AgencyPowerFeaturesSection from "@/components/home/AgencyPowerFeaturesSection";
import ContactSection from "@/components/home/ContactSection";
import Footer from "@/components/home/Footer";
import Navbar from "@/components/layout/Navbar";
import { useWhitelabel } from "@/hooks/useWhitelabel";
import { FlickeringGrid } from "@/components/ui/flickering-grid";
import TetrisLoading from "@/components/ui/tetris-loader";
const Index = () => {
  const {
    isAuthenticated,
    isLoading
  } = useAuth();
  const { features } = useWhitelabel();
  const navigate = useNavigate();
  
  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      navigate('/dashboard', {
        replace: true
      });
    } else if (!isLoading && !isAuthenticated && features.disableLandingPage) {
      navigate('/login', {
        replace: true
      });
    }
  }, [isAuthenticated, isLoading, navigate, features.disableLandingPage]);

  // Show loading state while checking authentication
  if (isLoading) {
    return <div className="fixed inset-0 w-full h-full bg-background flex items-center justify-center z-50">
        <TetrisLoading size="sm" speed="fast" />
      </div>;
  }

  // Only show landing page if user is not authenticated
  if (!isAuthenticated) {
    return <div className="min-h-screen bg-background relative">
        {/* Global flickering grid background */}
        <div className="fixed inset-0 z-0 opacity-50 pointer-events-none">
          <FlickeringGrid
            squareSize={4}
            gridGap={6}
            flickerChance={0.3}
            color="rgb(0, 0, 0)"
            maxOpacity={0.15}
            className="w-full h-full"
          />
        </div>
        <div className="relative z-10">
          <Navbar />
          <HeroSection />
          <CoreValuePillarsSection />
          <PerfectForSection />
          <CompetitiveIntelSection />
          <FeaturesSection />
          <PricingSection />
          <AgencyPowerFeaturesSection />
          <ContactSection />
          <Footer />
        </div>
      </div>;
  }

  // This shouldn't be reached due to the useEffect redirect, but just in case
  return null;
};
export default Index;