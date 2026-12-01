import { useState } from 'react';
import hindsightLogo from '@/assets/hindsight-logo.png';
import { Link } from 'react-router-dom';
import { Menu } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { BannerDisplay } from '@/components/layout/BannerDisplay';
import { Sheet, SheetContent, SheetFooter } from '@/components/ui/sheet';

const Navbar = () => {
  const [open, setOpen] = useState(false);
  const { isAuthenticated } = useAuth();

  const scrollToSection = (sectionId: string) => {
    const element = document.getElementById(sectionId);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
      setOpen(false);
    }
  };

  const navLinks = [
  { name: 'Features', id: 'features' },
  { name: 'Pricing', id: 'pricing' },
  { name: 'Contact', id: 'contact' }];


  return (
    <header className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-[95%] max-w-3xl">
      <nav className="flex items-center justify-between gap-4 rounded-full border-2 border-foreground bg-background/90 backdrop-blur-md px-4 py-2 shadow-brutal-sm">
        {/* Logo */}
        <Link to="/" className="flex items-center gap-1.5 shrink-0">
          <img src={hindsightLogo} alt="Hindsight" className="h-7 w-7 rounded-full" />
          <span className="text-base sm:text-lg font-extrabold text-foreground" style={{ fontFamily: "'DM Sans', sans-serif" }}>hindsight.social</span>
        </Link>

        {/* Desktop nav links */}
        <div className="hidden lg:flex items-center gap-1">
          {navLinks.map((link) =>
          <button
            key={link.name}
            onClick={() => scrollToSection(link.id)}
            className="px-4 py-2 text-sm font-bold text-foreground rounded-full hover:bg-secondary transition-colors">

              {link.name}
            </button>
          )}
        </div>

        {/* Desktop actions */}
        <div className="hidden lg:flex items-center gap-2 shrink-0">
          {isAuthenticated && <BannerDisplay />}
          {isAuthenticated ?
          <Link to="/dashboard">
              <Button className="rounded-full">Dashboard</Button>
            </Link> :

          <>
              <Link to="/login">
                <Button variant="ghost" className="rounded-full">Login</Button>
              </Link>
              <Link to="/waitlist">
                <Button className="rounded-full">Join Waitlist</Button>
              </Link>
            </>
          }
        </div>

        {/* Mobile menu */}
        <div className="lg:hidden flex items-center gap-2">
          {isAuthenticated && <BannerDisplay />}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setOpen(!open)}
            className="rounded-full">

            <Menu className="h-5 w-5" />
          </Button>
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetContent side="right" className="bg-background border-l-2 border-foreground">
              <div className="flex flex-col gap-4 mt-8">
                {navLinks.map((link) =>
                <button
                  key={link.name}
                  onClick={() => scrollToSection(link.id)}
                  className="text-left text-lg font-bold text-foreground hover:text-primary transition-colors px-4 py-2">

                    {link.name}
                  </button>
                )}
              </div>
              <SheetFooter className="mt-auto flex flex-col gap-3 px-4">
                {isAuthenticated ?
                <Link to="/dashboard" onClick={() => setOpen(false)}>
                    <Button className="w-full rounded-full">Dashboard</Button>
                  </Link> :

                <>
                    <Link to="/login" onClick={() => setOpen(false)}>
                      <Button variant="outline" className="w-full rounded-full">Login</Button>
                    </Link>
                    <Link to="/waitlist" onClick={() => setOpen(false)}>
                      <Button className="w-full rounded-full">Join Waitlist</Button>
                    </Link>
                  </>
                }
              </SheetFooter>
            </SheetContent>
          </Sheet>
        </div>
      </nav>
    </header>);

};

export default Navbar;