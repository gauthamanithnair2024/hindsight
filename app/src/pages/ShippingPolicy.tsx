import { Card, CardContent } from '@/components/ui/card';
import { ArrowLeft, Truck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { HexagonIcon } from '@/components/ui/HexagonIcon';

const ShippingPolicy = () => {
  return (
    <div className="min-h-screen w-full">
      <div className="border-b border-neon-blue/20 glass-effect p-grid-6">
        <div className="flex items-center gap-grid-4">
          <Link 
            to="/" 
            className="text-white hover:text-neon-blue transition-colors p-2 rounded-lg hover:bg-neon-blue/10"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div className="particle-burst">
            <h1 className="text-3xl font-bold font-space gradient-text flex items-center gap-grid-3">
              <HexagonIcon size={40} glowing>
                <Truck className="h-5 w-5 text-white" />
              </HexagonIcon>
              Shipping Policy
            </h1>
            <p className="text-gray-400 mt-1 font-space text-sm">Digital service delivery information</p>
          </div>
        </div>
      </div>

      <div className="flex-1 p-grid-6">
            <Card className="premium-card border-neon-blue/20 max-w-4xl mx-auto">
              <CardContent className="p-8 text-white space-y-6">
                <div className="space-y-4">
                  <h2 className="text-2xl font-bold text-neon-blue">Digital Service Delivery</h2>
                  <p className="text-gray-300 leading-relaxed">
                    HindSight is a digital software-as-a-service (SaaS) platform that provides social media analytics 
                    and insights. As we offer digital services, there is no physical shipping involved.
                  </p>
                </div>

                <div className="space-y-4">
                  <h3 className="text-xl font-semibold text-white">Service Activation</h3>
                  <ul className="space-y-2 text-gray-300 ml-4">
                    <li>• Account access is granted immediately upon successful payment</li>
                    <li>• No waiting period or delivery time required</li>
                    <li>• Services are accessible 24/7 through our web platform</li>
                    <li>• Login credentials are sent to your registered email address</li>
                  </ul>
                </div>

                <div className="space-y-4">
                  <h3 className="text-xl font-semibold text-white">Account Setup</h3>
                  <p className="text-gray-300 leading-relaxed">
                    Once your subscription is active, you can immediately start adding your social media accounts 
                    for analysis. Our platform will begin processing your data within minutes of account connection.
                  </p>
                </div>

                <div className="space-y-4">
                  <h3 className="text-xl font-semibold text-white">Data Processing Time</h3>
                  <ul className="space-y-2 text-gray-300 ml-4">
                    <li>• Initial account analysis: 5-15 minutes</li>
                    <li>• Regular data updates: Every 4-6 hours</li>
                    <li>• Historical data backfill: Up to 24 hours for large accounts</li>
                    <li>• Real-time insights: Available instantly</li>
                  </ul>
                </div>

                <div className="space-y-4">
                  <h3 className="text-xl font-semibold text-white">Technical Support</h3>
                  <p className="text-gray-300 leading-relaxed">
                    Our technical support team is available to assist with any service-related issues. 
                    Support requests are typically responded to within 24 hours during business days.
                  </p>
                </div>

                <div className="space-y-4">
                  <h3 className="text-xl font-semibold text-white">Service Availability</h3>
                  <p className="text-gray-300 leading-relaxed">
                    Our platform maintains 99.9% uptime. In case of any service interruptions, users will be 
                    notified through email and our status page. Service credits may be provided for significant downtime.
                  </p>
                </div>

                <div className="space-y-4">
                  <h3 className="text-xl font-semibold text-white">International Access</h3>
                  <p className="text-gray-300 leading-relaxed">
                    Our digital services are available globally. Users can access the platform from any location 
                    with an internet connection. No geographical restrictions apply.
                  </p>
                </div>

                <div className="space-y-4">
                  <h3 className="text-xl font-semibold text-white">Contact</h3>
                  <p className="text-gray-300 leading-relaxed">
                    For any questions about our service delivery or technical issues, please contact us at:
                    <br />
                    <span className="text-neon-blue">support@hindsight.com</span>
                  </p>
                </div>

                <div className="pt-4 border-t border-gray-700">
                  <p className="text-sm text-gray-400">
                    Last updated: January 2025
                  </p>
                </div>
              </CardContent>
            </Card>
      </div>
    </div>
  );
};

export default ShippingPolicy;