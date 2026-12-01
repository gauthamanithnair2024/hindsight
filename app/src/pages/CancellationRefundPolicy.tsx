import { Card, CardContent } from '@/components/ui/card';
import { ArrowLeft, RotateCcw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { HexagonIcon } from '@/components/ui/HexagonIcon';

const CancellationRefundPolicy = () => {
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
                <RotateCcw className="h-5 w-5 text-white" />
              </HexagonIcon>
              Cancellation & Refund Policy
            </h1>
            <p className="text-gray-400 mt-1 font-space text-sm">Our cancellation and refund terms</p>
          </div>
        </div>
      </div>

      <div className="flex-1 p-grid-6">
            <Card className="premium-card border-neon-blue/20 max-w-4xl mx-auto">
              <CardContent className="p-8 text-white space-y-6">
                <div className="space-y-4">
                  <h2 className="text-2xl font-bold text-neon-blue">Subscription Cancellation</h2>
                  <p className="text-gray-300 leading-relaxed">
                    You can cancel your HindSight subscription at any time through your account settings or by contacting our support team. 
                    Please note our strict no-refund policy outlined below.
                  </p>
                </div>

                <div className="space-y-4">
                  <h3 className="text-xl font-semibold text-white">How to Cancel</h3>
                  <ul className="space-y-2 text-gray-300 ml-4">
                    <li>• Log into your HindSight account and go to Account Settings</li>
                    <li>• Navigate to the Subscription section</li>
                    <li>• Click "Cancel Subscription" and follow the prompts</li>
                    <li>• Alternatively, email us at <span className="text-neon-blue">support@hindsight.com</span></li>
                  </ul>
                </div>

                <div className="space-y-4">
                  <h3 className="text-xl font-semibold text-white">Cancellation Effects</h3>
                  <ul className="space-y-2 text-gray-300 ml-4">
                    <li>• Your subscription will remain active until the end of the current billing period</li>
                    <li>• You will continue to have access to all features until the subscription expires</li>
                    <li>• Auto-renewal will be disabled to prevent future charges</li>
                    <li>• You will receive a confirmation email of the cancellation</li>
                  </ul>
                </div>

                <div className="space-y-4">
                  <h3 className="text-xl font-semibold text-white">No Refund Policy</h3>
                  <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-4">
                    <p className="text-red-400 font-semibold mb-2">IMPORTANT: All sales are final</p>
                    <p className="text-gray-300 leading-relaxed">
                      HindSight operates a strict no-refund policy. All payments are final and non-refundable under any circumstances, 
                      including but not limited to change of mind, failure to use the service, or dissatisfaction with features.
                    </p>
                  </div>
                </div>

                <div className="space-y-4">
                  <h3 className="text-xl font-semibold text-white">Platform Failure Exception</h3>
                  <p className="text-gray-300 leading-relaxed">
                    The only exception to our no-refund policy is in the event of complete platform failure where:
                  </p>
                  <ul className="space-y-2 text-gray-300 ml-4">
                    <li>• The HindSight platform becomes completely inaccessible for more than 7 consecutive days</li>
                    <li>• We are unable to restore service within a reasonable timeframe</li>
                    <li>• We officially announce discontinuation of the service</li>
                  </ul>
                  <p className="text-gray-300 leading-relaxed mt-3">
                    In such cases, pro-rated refunds may be provided at our sole discretion for the unused portion of your subscription.
                  </p>
                </div>

                <div className="space-y-4">
                  <h3 className="text-xl font-semibold text-white">Refund Processing Time</h3>
                  <p className="text-gray-300 leading-relaxed">
                    For eligible refunds due to platform failure or mistakes on our part:
                  </p>
                  <ul className="space-y-2 text-gray-300 ml-4">
                    <li>• Refund processing will be initiated within 2-3 business days of approval</li>
                    <li>• The amount will be credited to your original payment method within 5-7 working days</li>
                    <li>• You will receive email confirmation once the refund has been processed</li>
                    <li>• Bank processing times may vary depending on your financial institution</li>
                  </ul>
                </div>

                <div className="space-y-4">
                  <h3 className="text-xl font-semibold text-white">What is NOT Refundable</h3>
                  <ul className="space-y-2 text-gray-300 ml-4">
                    <li>• Change of mind or buyer's remorse</li>
                    <li>• Failure to use the service or access features</li>
                    <li>• Temporary service interruptions or maintenance</li>
                    <li>• Dissatisfaction with service results or features</li>
                    <li>• Technical issues on your end (internet, device compatibility, etc.)</li>
                    <li>• Account termination due to Terms of Service violations</li>
                    <li>• Inability to obtain desired analytics results</li>
                    <li>• Any reason other than complete platform failure</li>
                  </ul>
                </div>

                <div className="space-y-4">
                  <h3 className="text-xl font-semibold text-white">Free Account</h3>
                  <p className="text-gray-300 leading-relaxed">
                    Every user receives one free account forever. We recommend thoroughly testing our platform using your free account 
                    before upgrading to a paid subscription to ensure it meets your needs.
                  </p>
                </div>

                <div className="space-y-4">
                  <h3 className="text-xl font-semibold text-white">Account Data After Cancellation</h3>
                  <ul className="space-y-2 text-gray-300 ml-4">
                    <li>• Your data will be retained for 30 days after cancellation</li>
                    <li>• You can reactivate your account within 30 days to restore access</li>
                    <li>• After 30 days, your data may be permanently deleted</li>
                    <li>• You can request data export before cancellation</li>
                  </ul>
                </div>

                <div className="space-y-4">
                  <h3 className="text-xl font-semibold text-white">Contact for Support</h3>
                  <p className="text-gray-300 leading-relaxed">
                    For cancellation assistance or questions about this policy, please contact us at:
                    <br />
                    <span className="text-neon-blue">support@hindsight.com</span>
                    <br />
                    Response time: Within 24 hours during business days
                  </p>
                </div>

                <div className="space-y-4">
                  <h3 className="text-xl font-semibold text-white">Policy Changes</h3>
                  <p className="text-gray-300 leading-relaxed">
                    We may update this Cancellation and Refund Policy from time to time. 
                    Changes will not affect existing subscriptions retroactively.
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

export default CancellationRefundPolicy;