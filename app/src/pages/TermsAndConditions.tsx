import { Card, CardContent } from '@/components/ui/card';
import { ArrowLeft, FileText } from 'lucide-react';
import { Link } from 'react-router-dom';
import { HexagonIcon } from '@/components/ui/HexagonIcon';

const TermsAndConditions = () => {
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
                <FileText className="h-5 w-5 text-white" />
              </HexagonIcon>
              Terms and Conditions
            </h1>
            <p className="text-gray-400 mt-1 font-space text-sm">Legal terms governing the use of our platform</p>
          </div>
        </div>
      </div>

      <div className="flex-1 p-grid-6">
            <Card className="premium-card border-neon-blue/20 max-w-4xl mx-auto">
              <CardContent className="p-8 text-white space-y-6">
                <div className="space-y-4">
                  <h2 className="text-2xl font-bold text-neon-blue">Agreement to Terms</h2>
                  <p className="text-gray-300 leading-relaxed">
                    By accessing and using HindSight ("Service"), you agree to be bound by these Terms and Conditions. 
                    If you disagree with any part of these terms, you may not access the Service.
                  </p>
                </div>

                <div className="space-y-4">
                  <h3 className="text-xl font-semibold text-white">Use License</h3>
                  <p className="text-gray-300 leading-relaxed">
                    Permission is granted to temporarily use HindSight for personal or commercial purposes. This license shall automatically terminate if you violate any of these restrictions.
                  </p>
                  <ul className="space-y-2 text-gray-300 ml-4">
                    <li>• Use the service only for lawful purposes</li>
                    <li>• Do not modify, distribute, or reverse engineer the platform</li>
                    <li>• Respect intellectual property rights</li>
                    <li>• Maintain account security and confidentiality</li>
                  </ul>
                </div>

                <div className="space-y-4">
                  <h3 className="text-xl font-semibold text-white">User Accounts</h3>
                  <p className="text-gray-300 leading-relaxed">
                    Users are responsible for maintaining the confidentiality of their account credentials and for all activities that occur under their account.
                  </p>
                  <ul className="space-y-2 text-gray-300 ml-4">
                    <li>• Provide accurate and complete information</li>
                    <li>• Keep login credentials secure</li>
                    <li>• Notify us immediately of any unauthorized use</li>
                    <li>• You may only create one account per user</li>
                  </ul>
                </div>

                <div className="space-y-4">
                  <h3 className="text-xl font-semibold text-white">Data and Privacy</h3>
                  <p className="text-gray-300 leading-relaxed">
                    We collect and process social media data in accordance with our Privacy Policy. Users consent to data collection necessary for providing analytics services.
                  </p>
                </div>

                <div className="space-y-4">
                  <h3 className="text-xl font-semibold text-white">Payment Terms</h3>
                  <ul className="space-y-2 text-gray-300 ml-4">
                    <li>• Subscriptions are billed in advance</li>
                    <li>• Payments are non-refundable except as stated in our Refund Policy</li>
                    <li>• Users are responsible for all applicable taxes</li>
                    <li>• Failure to pay may result in service suspension</li>
                  </ul>
                </div>

                <div className="space-y-4">
                  <h3 className="text-xl font-semibold text-white">Prohibited Uses</h3>
                  <ul className="space-y-2 text-gray-300 ml-4">
                    <li>• Violating any applicable laws or regulations</li>
                    <li>• Transmitting harmful or malicious code</li>
                    <li>• Attempting to gain unauthorized access to our systems</li>
                    <li>• Using the service to spam or harass others</li>
                    <li>• Reselling or redistributing our services without permission</li>
                  </ul>
                </div>

                <div className="space-y-4">
                  <h3 className="text-xl font-semibold text-white">Service Availability</h3>
                  <p className="text-gray-300 leading-relaxed">
                    We strive to maintain high service availability but do not guarantee uninterrupted access. 
                    We reserve the right to modify, suspend, or discontinue the service at any time.
                  </p>
                </div>

                <div className="space-y-4">
                  <h3 className="text-xl font-semibold text-white">Limitation of Liability</h3>
                  <p className="text-gray-300 leading-relaxed">
                    HindSight shall not be liable for any indirect, incidental, special, consequential, or punitive damages. 
                    Our total liability is limited to the amount paid for the service in the preceding 12 months.
                  </p>
                </div>

                <div className="space-y-4">
                  <h3 className="text-xl font-semibold text-white">Termination</h3>
                  <p className="text-gray-300 leading-relaxed">
                    Either party may terminate this agreement at any time. Upon termination, your right to use the service ceases immediately, and your data may be deleted.
                  </p>
                </div>

                <div className="space-y-4">
                  <h3 className="text-xl font-semibold text-white">Governing Law</h3>
                  <p className="text-gray-300 leading-relaxed">
                    These Terms shall be governed by and construed in accordance with the laws of India. 
                    Any disputes shall be resolved in the courts of Mumbai, India.
                  </p>
                </div>

                <div className="space-y-4">
                  <h3 className="text-xl font-semibold text-white">Changes to Terms</h3>
                  <p className="text-gray-300 leading-relaxed">
                    We reserve the right to modify these terms at any time. Users will be notified of significant changes, 
                    and continued use of the service constitutes acceptance of the modified terms.
                  </p>
                </div>

                <div className="space-y-4">
                  <h3 className="text-xl font-semibold text-white">Contact Information</h3>
                  <p className="text-gray-300 leading-relaxed">
                    For questions about these Terms and Conditions, please contact us at:
                    <br />
                    <span className="text-neon-blue">legal@hindsight.com</span>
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

export default TermsAndConditions;