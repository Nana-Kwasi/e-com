import React from 'react';
import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  DollarSign,
  BarChart3,
  Users,
  Wallet,
  Settings,
  Bell,
  MessageSquare,
  HelpCircle,
  LogOut,
  CheckSquare,
} from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { cn } from '../lib/utils';

const Sidebar: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, hasPermission, signOut } = useAuth();

  const menuItems = [
    { text: 'Dashboard', icon: LayoutDashboard, path: '/', permission: null },
    { text: 'Products', icon: Package, path: '/products', permission: 'manage_own_products' },
    { text: 'Orders', icon: ShoppingCart, path: '/orders', permission: 'view_own_orders' },
    { text: 'Earnings', icon: DollarSign, path: '/earnings', permission: 'view_own_orders' },
    { text: 'Reports', icon: BarChart3, path: '/reports', permission: 'access_analytics' },
    { text: 'Users', icon: Users, path: '/users', permission: 'manage_users' },
    { text: 'Product Approvals', icon: CheckSquare, path: '/product-approvals', permission: 'manage_users' },
    { text: 'Payouts', icon: Wallet, path: '/payouts', permission: 'manage_payouts' },
    { text: 'Settings', icon: Settings, path: '/settings', permission: 'system_settings' },
    { text: 'Notifications', icon: Bell, path: '/notifications', permission: null },
    { text: 'Feedback', icon: MessageSquare, path: '/feedback', permission: null },
    { text: 'Support', icon: HelpCircle, path: '/support', permission: null },
  ];

  const filteredMenuItems = menuItems.filter(
    (item) => !item.permission || hasPermission(item.permission)
  );

  const handleSignOut = async () => {
    await signOut();
    navigate('/login');
  };

  return (
    <aside className="w-64 bg-card border-r border-border h-screen flex flex-col">
      <div className="p-4 border-b border-border">
        <h2 className="text-xl font-bold text-foreground mb-4">
          {user && (user as any).businessName ? (user as any).businessName : 'Seller Portal'}
        </h2>
        {user && (
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-semibold">
              {user.name.charAt(0).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold truncate">{user.name}</p>
              <Badge variant="secondary" className="text-xs">
                {(user as any).sellerRole?.replace('_', ' ').toUpperCase() || 'SELLER'}
              </Badge>
            </div>
          </div>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto p-4 space-y-1">
        {filteredMenuItems.map((item) => {
          const Icon = item.icon;
          const isActive = location.pathname === item.path;
          return (
            <button
              key={item.text}
              onClick={() => navigate(item.path)}
              className={cn(
                'w-full flex items-center gap-3 px-3 py-2 rounded-md transition-colors',
                isActive
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              )}
            >
              <Icon className="h-5 w-5" />
              <span className="text-sm font-medium">{item.text}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-border">
        <Button
          variant="ghost"
          className="w-full justify-start text-muted-foreground hover:text-foreground"
          onClick={handleSignOut}
        >
          <LogOut className="h-5 w-5 mr-3" />
          <span className="text-sm font-medium">Sign Out</span>
        </Button>
      </div>
    </aside>
  );
};

export default Sidebar;
