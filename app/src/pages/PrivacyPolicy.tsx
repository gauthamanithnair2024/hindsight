import { Card, CardContent } from '@/components/ui/card';
import { ArrowLeft, Shield } from 'lucide-react';
import { Link } from 'react-router-dom';
import { HexagonIcon } from '@/components/ui/HexagonIcon';

const PrivacyPolicy = () => {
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
                <Shield className="h-5 w-5 text-white" />
              </HexagonIcon>
              Privacy Policy
            </h1>
            <p className="text-gray-400 mt-1 font-space text-sm">How we collect, use, and protect your data</p>
          </div>
        </div>
      </div>

      <div className="flex-1 p-grid-6">
            <Card className="premium-card border-neon-blue/20 max-w-4xl mx-auto">
              <CardContent className="p-8 text-white space-y-6">
                <div className="space-y-4">
                  <h2 className="text-2xl font-bold text-neon-blue">Our Commitment to Privacy</h2>
                  <p className="text-gray-300 leading-relaxed">
                    HindSight is committed to protecting your privacy and the security of your personal information. 
                    This Privacy Policy explains how we collect, use, and safeguard your data when you use our services.
                  </p>
                </div>

                <div className="space-y-4">
                  <h3 className="text-xl font-semibold text-white">Information We Collect</h3>
                  <div className="space-y-3">
                    <div>
                      <h4 className="text-lg font-medium text-neon-blue">Personal Information</h4>
                      <ul className="space-y-1 text-gray-300 ml-4">
                        <li>• Email address and name for account creation</li>
                        <li>• Payment information for subscription processing</li>
                        <li>• Profile information you provide</li>
                      </ul>
                    </div>
                    <div>
                      <h4 className="text-lg font-medium text-neon-blue">Social Media Data</h4>
                      <ul className="space-y-1 text-gray-300 ml-4">
                        <li>• Public social media analytics and metrics</li>
                        <li>• Post performance data and engagement statistics</li>
                        <li>• Follower demographics and insights</li>
                      </ul>
                    </div>
                    <div>
                      <h4 className="text-lg font-medium text-neon-blue">Usage Information</h4>
                      <ul className="space-y-1 text-gray-300 ml-4">
                        <li>• How you interact with our platform</li>
                        <li>• Feature usage and preferences</li>
                        <li>• Device and browser information</li>
                      </ul>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <h3 className="text-xl font-semibold text-white">How We Use Your Information</h3>
                  <ul className="space-y-2 text-gray-300 ml-4">
                    <li>• Provide social media analytics and insights</li>
                    <li>• Process payments and manage subscriptions</li>
                    <li>• Send service updates and support communications</li>
                    <li>• Improve our platform and develop new features</li>
                    <li>• Ensure platform security and prevent fraud</li>
                  </ul>
                </div>

                <div className="space-y-4">
                  <h3 className="text-xl font-semibold text-white">Data Security</h3>
                  <p className="text-gray-300 leading-relaxed">
                    We implement industry-standard security measures to protect your data:
                  </p>
                  <ul className="space-y-2 text-gray-300 ml-4">
                    <li>• Encryption of data in transit and at rest</li>
                    <li>• Regular security audits and monitoring</li>
                    <li>• Secure payment processing through trusted providers</li>
                    <li>• Limited access to personal data on a need-to-know basis</li>
                  </ul>
                </div>

                <div className="space-y-4">
                  <h3 className="text-xl font-semibold text-white">Data Sharing</h3>
                  <p className="text-gray-300 leading-relaxed">
                    We do not sell your personal information. We may share data only in these limited circumstances:
                  </p>
                  <ul className="space-y-2 text-gray-300 ml-4">
                    <li>• With service providers who assist in platform operations</li>
                    <li>• When required by law or to protect our rights</li>
                    <li>• In connection with a business transfer or merger</li>
                    <li>• With your explicit consent</li>
                  </ul>
                </div>

                <div className="space-y-4">
                  <h3 className="text-xl font-semibold text-white">Your Rights</h3>
                  <p className="text-gray-300 leading-relaxed">
                    You have the following rights regarding your personal data:
                  </p>
                  <ul className="space-y-2 text-gray-300 ml-4">
                    <li>• Access and review your personal information</li>
                    <li>• Correct inaccurate or incomplete data</li>
                    <li>• Request deletion of your personal data</li>
                    <li>• Export your data in a portable format</li>
                    <li>• Opt-out of marketing communications</li>
                  </ul>
                </div>

                <div className="space-y-4">
                  <h3 className="text-xl font-semibold text-white">Cookies and Tracking</h3>
                  <p className="text-gray-300 leading-relaxed">
                    We use cookies and similar technologies to enhance your experience, analyze usage patterns, 
                    and provide personalized features. You can control cookie settings through your browser.
                  </p>
                </div>

                <div className="space-y-4">
                  <h3 className="text-xl font-semibold text-white">Data Retention</h3>
                  <p className="text-gray-300 leading-relaxed">
                    We retain your personal data only as long as necessary to provide our services and comply with legal obligations. 
                    Social media analytics data may be retained for historical analysis purposes with your consent.
                  </p>
                </div>

                <div className="space-y-4">
                  <h3 className="text-xl font-semibold text-white">International Data Transfers</h3>
                  <p className="text-gray-300 leading-relaxed">
                    Your data may be processed in countries other than your own. We ensure appropriate safeguards 
                    are in place to protect your data in accordance with applicable privacy laws.
                  </p>
                </div>

                <div className="space-y-4">
                  <h3 className="text-xl font-semibold text-white">Children's Privacy</h3>
                  <p className="text-gray-300 leading-relaxed">
                    Our services are not intended for individuals under 13 years of age. 
                    We do not knowingly collect personal information from children under 13.
                  </p>
                </div>

                <div className="space-y-4">
                  <h3 className="text-xl font-semibold text-white">Changes to This Policy</h3>
                  <p className="text-gray-300 leading-relaxed">
                    We may update this Privacy Policy from time to time. We will notify you of significant changes 
                    and obtain consent where required by law.
                  </p>
                </div>

                <div className="space-y-4">
                  <h3 className="text-xl font-semibold text-white">Contact Us</h3>
                  <p className="text-gray-300 leading-relaxed">
                    For questions about this Privacy Policy or to exercise your rights, please contact us at:
                    <br />
                    <span className="text-neon-blue">privacy@hindsight.com</span>
                    <br />
                    Data Protection Officer: <span className="text-neon-blue">dpo@hindsight.com</span>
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

export default PrivacyPolicy;