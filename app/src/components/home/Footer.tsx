import { Link } from 'react-router-dom';
import hindsightLogo from '@/assets/hindsight-logo.png';

const Footer = () => {
  const footerLinks = {
    product: [
      { name: 'Features', href: '#features' },
      { name: 'Join Waitlist', to: '/waitlist' },
      { name: 'Pricing', href: '#pricing' },
      { name: 'Contact', href: '#contact' },
    ],
    policies: [
      { name: 'Pricing Policy', href: '/pricing-policy' },
      { name: 'Shipping Policy', href: '/shipping-policy' },
      { name: 'Terms & Conditions', href: '/terms-and-conditions' },
      { name: 'Privacy Policy', href: '/privacy-policy' },
      { name: 'Cancellation & Refund', href: '/cancellation-refund-policy' },
    ],
  };

  return (
    <footer className="border-t-2 border-foreground relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        {/* Main footer content */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
          {/* Brand section */}
          <div className="lg:col-span-1 text-center sm:text-left">
            <Link to="/" className="inline-flex items-center gap-1.5 mb-4">
              <img src={hindsightLogo} alt="Hindsight" className="h-7 w-7 rounded-full" />
              <span className="text-2xl sm:text-3xl font-extrabold text-foreground" style={{ fontFamily: "'DM Sans', sans-serif" }}>hindsight.social</span>
            </Link>
            <p className="text-sm text-muted-foreground mt-2">
              Serious intelligence for serious social teams.
            </p>
          </div>

          {/* Product Links */}
          <div className="lg:col-span-1 text-center sm:text-left">
            <h3 className="text-foreground font-bold mb-3 uppercase text-sm tracking-wide">Product</h3>
            <ul className="space-y-2 sm:space-y-3">
              {footerLinks.product.map((link) => (
                <li key={link.name}>
                  {'to' in link && link.to ? (
                    <Link to={link.to} className="text-muted-foreground hover:text-foreground transition-colors text-sm font-medium hover:underline">
                      {link.name}
                    </Link>
                  ) : (
                    <a href={link.href} className="text-muted-foreground hover:text-foreground transition-colors text-sm font-medium hover:underline">
                      {link.name}
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </div>

          {/* Policy Links */}
          <div className="lg:col-span-1 text-center sm:text-left">
            <h3 className="text-foreground font-bold mb-3 uppercase text-sm tracking-wide">Policies</h3>
            <ul className="space-y-2 sm:space-y-3">
              {footerLinks.policies.map((link) => {
                const path = 'to' in link && link.to ? link.to : link.href;
                return (
                  <li key={link.name}>
                    {path ? (
                      <Link to={path} className="text-muted-foreground hover:text-foreground transition-colors text-sm font-medium hover:underline">
                        {link.name}
                      </Link>
                    ) : (
                      <span className="text-muted-foreground text-sm font-medium">{link.name}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Powered by section */}
          <div className="lg:col-span-1 text-center sm:text-left lg:text-right">
            <div className="text-muted-foreground text-sm font-medium">Powered by</div>
            <a href="https://zenithmedialabs.com" target="_blank" rel="noopener noreferrer" className="text-foreground font-bold hover:text-primary transition-colors hover:underline">
              Zenith Media Labs
            </a>
          </div>
        </div>

        {/* Bottom section */}
        <div className="border-t-2 border-foreground mt-8 sm:mt-12 pt-6 sm:pt-8">
          <div className="text-center">
            <p className="text-muted-foreground text-sm font-medium">
              © 2025 HindSight. All rights reserved.
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
