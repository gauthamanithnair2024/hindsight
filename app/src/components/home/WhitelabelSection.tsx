import { Palette, Settings, Globe, Zap, Building2, Crown, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';

const WhitelabelSection = () => {
  const features = [
    {
      icon: Palette,
      title: "Custom Branding",
      description: "Complete customization of colors, logos, and app name to match your brand identity perfectly.",
      color: "text-purple-400",
      bgColor: "from-purple-500/20 to-purple-600/20"
    },
    {
      icon: Settings,
      title: "Feature Control",
      description: "Enable or disable specific features, routes, and functionalities to create a tailored experience.",
      color: "text-blue-400", 
      bgColor: "from-blue-500/20 to-blue-600/20"
    },
    {
      icon: Globe,
      title: "Your Domain",
      description: "Deploy under your own domain with complete white-label solution for seamless brand integration.",
      color: "text-green-400",
      bgColor: "from-green-500/20 to-green-600/20"
    }
  ];

  const benefits = [
    "Complete visual customization",
    "Your branding everywhere", 
    "Custom domain deployment",
    "Feature-level control",
    "Client-ready solution",
    "No HindSight branding"
  ];

  return (
    <section className="py-24 bg-black/40 relative overflow-hidden">
      {/* Background effects */}
      <div className="absolute inset-0 opacity-20">
        <div className="absolute top-1/3 left-1/4 w-96 h-96 bg-purple-500/30 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '0.5s' }}></div>
        <div className="absolute bottom-1/3 right-1/4 w-96 h-96 bg-blue-500/30 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '2s' }}></div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Section header */}
        <div className="text-center mb-16">
          <div className="inline-flex items-center space-x-2 glass-effect border border-purple-500/30 rounded-full px-4 py-2 mb-6">
            <Crown className="h-4 w-4 text-purple-400" />
            <span className="text-sm text-purple-300 font-semibold">Enterprise Solution</span>
          </div>
          
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-white mb-6 leading-tight">
            White-label
            <span className="gradient-text"> Your Way</span>
          </h2>
          <p className="text-xl text-gray-300 max-w-3xl mx-auto leading-relaxed">
            Transform HindSight into your own branded social media analytics platform. Perfect for agencies, consultants, and businesses.
          </p>
        </div>

        {/* Features grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-16">
          {features.map((feature, index) => (
            <div
              key={index}
              className="premium-card border border-white/10 rounded-2xl p-8 hover:border-white/20 transition-all duration-300 group hover:scale-105 relative overflow-hidden"
            >
              <div className={`absolute inset-0 bg-gradient-to-br ${feature.bgColor} opacity-0 group-hover:opacity-100 transition-opacity duration-300`}></div>
              <div className="relative z-10">
                <div className={`${feature.color} mb-6 group-hover:scale-110 transition-transform duration-300`}>
                  <feature.icon className="h-12 w-12" />
                </div>
                <h3 className="text-xl font-semibold text-white mb-4">
                  {feature.title}
                </h3>
                <p className="text-base text-gray-300 leading-relaxed">
                  {feature.description}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Main showcase */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 mb-16">
          {/* Benefits */}
          <div className="premium-card border border-purple-500/30 rounded-2xl p-8 hover:border-purple-400/50 transition-all duration-300">
            <div className="flex items-center space-x-3 mb-6">
              <div className="p-2 bg-purple-500/20 rounded-lg">
                <Building2 className="h-6 w-6 text-purple-400" />
              </div>
              <h3 className="text-2xl font-bold text-purple-400">Perfect for Business</h3>
            </div>
            <p className="text-gray-300 mb-6 text-base leading-relaxed">
              Launch your own branded social media analytics platform without the development cost and time investment.
            </p>
            <ul className="space-y-3 text-gray-300 text-base">
              {benefits.map((benefit, index) => (
                <li key={index} className="flex items-center space-x-3">
                  <div className="w-2 h-2 bg-purple-400 rounded-full"></div>
                  <span>{benefit}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Use cases */}
          <div className="premium-card border border-blue-500/30 rounded-2xl p-8 hover:border-blue-400/50 transition-all duration-300">
            <div className="flex items-center space-x-3 mb-6">
              <div className="p-2 bg-blue-500/20 rounded-lg">
                <Sparkles className="h-6 w-6 text-blue-400" />
              </div>
              <h3 className="text-2xl font-bold text-blue-400">Who Benefits?</h3>
            </div>
            <div className="space-y-6">
              <div className="p-4 bg-blue-500/5 rounded-lg border border-blue-500/20">
                <h4 className="font-semibold text-blue-300 mb-2">Digital Agencies</h4>
                <p className="text-gray-300 text-sm">Offer social media analytics as a service to your clients under your own brand</p>
              </div>
              <div className="p-4 bg-purple-500/5 rounded-lg border border-purple-500/20">
                <h4 className="font-semibold text-purple-300 mb-2">Consultants</h4>
                <p className="text-gray-300 text-sm">Provide professional analytics reports with your branding and domain</p>
              </div>
              <div className="p-4 bg-green-500/5 rounded-lg border border-green-500/20">
                <h4 className="font-semibold text-green-300 mb-2">Enterprise</h4>
                <p className="text-gray-300 text-sm">Internal analytics platform for multiple teams and departments</p>
              </div>
            </div>
          </div>
        </div>

        {/* CTA */}
        <div className="text-center">
          <div className="premium-card border border-gradient-to-r from-purple-500/30 to-blue-500/30 rounded-2xl p-8 max-w-3xl mx-auto hover:border-purple-400/50 transition-all duration-300">
            <h3 className="text-2xl font-bold text-white mb-4">
              Ready to Launch Your Own Analytics Platform?
            </h3>
            <p className="text-gray-300 mb-6 text-lg leading-relaxed">
              Get started with white-labeling and transform HindSight into your branded solution
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <a href="#contact">
                <Button className="w-full sm:w-auto bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white px-8 py-3 text-lg font-semibold transition-all duration-300 hover:scale-105 hover:shadow-xl hover:shadow-purple-500/25 group">
                  Contact for White-label
                  <Crown className="ml-2 h-5 w-5 group-hover:scale-110 transition-transform duration-200" />
                </Button>
              </a>
              <Link to="/waitlist">
                <Button variant="outline" className="w-full sm:w-auto border-purple-500/50 text-purple-300 hover:bg-purple-500/10 px-8 py-3 text-lg transition-all duration-300 hover:scale-105">
                  Join Waitlist
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default WhitelabelSection;