
import { useState } from 'react';
import hindsightLogo from '@/assets/hindsight-logo.png';
import { useNavigate, useLocation } from 'react-router-dom';
import { 
  BarChart3, 
  FileText, 
  HelpCircle, 
  User, 
  CreditCard,
  TrendingUp,
  LogOut,
  Menu,
  X,
  Home,
  MessageSquare
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';

const Sidebar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { logout } = useAuth();
  const [isCollapsed, setIsCollapsed] = useState(false);

  const menuItems = [
    {
      icon: Home,
      label: 'Dashboard',
      path: '/dashboard',
    },
    {
      icon: FileText,
      label: 'Reports',
      path: '/reports',
    },
    {
      icon: TrendingUp,
      label: 'Top Posts',
      path: '/top-posts',
    },
    {
      icon: MessageSquare,
      label: 'Feedback',
      path: '/feedback',
    },
    {
      icon: HelpCircle,
      label: 'Support',
      path: '/support',
    },
    {
      icon: User,
      label: 'Profile',
      path: '/profile',
    },
    {
      icon: CreditCard,
      label: 'Subscription',
      path: '/subscription',
    },
  ];

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/');
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  return (
    <div className={`bg-[#1A1A1A] border-r border-gray-800 transition-all duration-300 ${
      isCollapsed ? 'w-16' : 'w-64'
    } flex flex-col h-full`}>
      {/* Header */}
      <div className="p-4 border-b border-gray-800">
        <div className="flex items-center justify-between">
          {!isCollapsed && (
            <div className="flex flex-col space-y-1">
              <div className="flex flex-col">
                <div className="flex items-center gap-1.5">
                  <img src={hindsightLogo} alt="Hindsight" className="h-6 w-6 rounded-full" />
                  <span className="text-xl font-extrabold text-foreground" style={{ fontFamily: "'DM Sans', sans-serif" }}>hindsight.social</span>
                </div>
                <span className="text-xs text-muted-foreground mt-1">
                  by Zenith Media Labs
                </span>
              </div>
            </div>
          )}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="text-gray-400 hover:text-white hover:bg-gray-800"
          >
            {isCollapsed ? <Menu className="h-5 w-5" /> : <X className="h-5 w-5" />}
          </Button>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-4">
        <ul className="space-y-2">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;
            
            return (
              <li key={item.path}>
                <button
                  onClick={() => navigate(item.path)}
                  className={`w-full flex items-center space-x-3 px-3 py-2 rounded-lg transition-colors ${
                    isActive
                      ? 'bg-purple-600 text-white'
                      : 'text-gray-400 hover:text-white hover:bg-gray-800'
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  {!isCollapsed && <span>{item.label}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Footer */}
      <div className="p-4 border-t border-gray-800">
        <button
          onClick={handleLogout}
          className="w-full flex items-center space-x-3 px-3 py-2 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800 transition-colors"
        >
          <LogOut className="h-5 w-5" />
          {!isCollapsed && <span>Logout</span>}
        </button>
      </div>
    </div>
  );
};

export default Sidebar;
