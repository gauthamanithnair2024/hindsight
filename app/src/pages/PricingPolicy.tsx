import { Card, CardContent } from '@/components/ui/card';
import { ArrowLeft, DollarSign } from 'lucide-react';
import { Link } from 'react-router-dom';
import { HexagonIcon } from '@/components/ui/HexagonIcon';
import { useDocumentMeta } from '@/hooks/useDocumentMeta';

const PricingPolicy = () => {
  useDocumentMeta();
  
  return (
    <div className="min-h-screen w-full">
      <div className="border-b border-neon-blue/20 glass-effect p-grid-6">
        <div className="flex items-center gap-grid-4">
          <Link to="/" className="text-white hover:text-neon-blue transition-colors p-2 rounded-lg hover:bg-neon-blue/10">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div className="particle-burst">
            <h1 className="text-3xl font-bold font-space gradient-text flex items-center gap-grid-3">
              <HexagonIcon size={40} glowing><DollarSign className="h-5 w-5 text-white" /></HexagonIcon>
              Pricing Policy
            </h1>
            <p className="text-gray-400 mt-1 font-space text-sm">Our transparent pricing structure and policies</p>
          </div>
        </div>
      </div>

      <div className="flex-1 p-grid-6">
        <Card className="premium-card border-neon-blue/20 max-w-4xl mx-auto">
          <CardContent className="p-8 text-white space-y-6">
            <div className="space-y-4">
              <h2 className="text-2xl font-bold text-neon-blue">Pricing Structure</h2>
              <p className="text-gray-300 leading-relaxed">
                HindSight offers three monthly subscription tiers designed for different scales of influencer marketing, 
                from individual brand marketers to large agencies.
              </p>
            </div>

            <div className="space-y-4">
              <h3 className="text-xl font-semibold text-white">Subscription Plans</h3>
              <ul className="space-y-2 text-gray-300 ml-4">
                <li>• <strong>Starter ($19/mo):</strong> Up to 5 influencer slots, 5 PDF reports/month, compare up to 2 influencers</li>
                <li>• <strong>Pro ($49/mo):</strong> Up to 25 influencer slots, unlimited PDF reports, compare up to 4, priority support</li>
                <li>• <strong>Agency ($99/mo):</strong> Unlimited influencer slots, unlimited reports, compare up to 10, white-label reports</li>
              </ul>
            </div>

            <div className="space-y-4">
              <h3 className="text-xl font-semibold text-white">Payment Terms</h3>
              <ul className="space-y-2 text-gray-300 ml-4">
                <li>• All subscriptions are billed monthly in advance</li>
                <li>• Multi-month subscriptions available (1, 3, 6, or 12 months)</li>
                <li>• Payments are processed securely through Razorpay</li>
                <li>• All prices are in Indian Rupees (INR) and include applicable taxes</li>
                <li>• Subscription auto-renews unless cancelled before the renewal date</li>
              </ul>
            </div>

            <div className="space-y-4">
              <h3 className="text-xl font-semibold text-white">Price Changes</h3>
              <p className="text-gray-300 leading-relaxed">
                We reserve the right to modify our pricing at any time. Existing subscribers will be notified 
                at least 30 days in advance of any price changes. Price changes will only affect your subscription 
                upon renewal.
              </p>
            </div>

            <div className="space-y-4">
              <h3 className="text-xl font-semibold text-white">Free Tier</h3>
              <p className="text-gray-300 leading-relaxed">
                Every user gets one free influencer slot forever. Analyze one influencer with full access to 
                credibility scores and analytics at no cost. No credit card required.
              </p>
            </div>

            <div className="space-y-4">
              <h3 className="text-xl font-semibold text-white">Currency and Taxes</h3>
              <p className="text-gray-300 leading-relaxed">
                All prices are displayed in Indian Rupees (INR). USD prices shown are approximate. 
                Applicable taxes, including GST, are included in the displayed price.
              </p>
            </div>

            <div className="space-y-4">
              <h3 className="text-xl font-semibold text-white">Contact</h3>
              <p className="text-gray-300 leading-relaxed">
                For questions about our pricing or to discuss custom enterprise solutions, please contact us at:
                <br /><span className="text-neon-blue">support@hindsight.com</span>
              </p>
            </div>

            <div className="pt-4 border-t border-gray-700">
              <p className="text-sm text-gray-400">Last updated: February 2026</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default PricingPolicy;
