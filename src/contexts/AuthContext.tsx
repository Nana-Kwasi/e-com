import React, { createContext, useContext, useEffect, useState } from 'react';
import { Seller } from '../types';
import { AuthService } from '../services/authService';

interface AuthContextType {
  user: Seller | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<Seller>;
  signUp: (userData: Partial<Seller> & { password: string }) => Promise<Seller>;
  signOut: () => Promise<void>;
  hasPermission: (permission: string) => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

const PERMISSIONS = {
  super_user: [
    'manage_users',
    'assign_roles',
    'system_settings',
    'access_analytics',
    'manage_payouts',
    'approve_products',
    'manage_orders',
    'manage_own_products',
    'post_products',
    'place_orders',
    'view_own_orders'
  ],
  admin: [
    'manage_users',
    'approve_products',
    'manage_orders',
    'access_analytics',
    'manage_own_products',
    'post_products',
    'place_orders',
    'view_own_orders'
  ],
  normal_seller: [
    'manage_own_products',
    'post_products',
    'place_orders',
    'view_own_orders',
    'access_analytics'
  ]
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<Seller | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = AuthService.onAuthStateChange((user) => {
      setUser(user as Seller);
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  const signIn = async (email: string, password: string): Promise<Seller> => {
    const user = await AuthService.signIn(email, password);
    const seller = user as Seller;
    setUser(seller);
    return seller;
  };

  const signUp = async (userData: Partial<Seller> & { password: string }): Promise<Seller> => {
    const user = await AuthService.signUp(userData);
    const seller = user as Seller;
    setUser(seller);
    return seller;
  };

  const signOut = async () => {
    await AuthService.signOut();
    setUser(null);
  };

  const hasPermission = (permission: string): boolean => {
    if (!user) return false;
    const userPermissions = PERMISSIONS[user.sellerRole] || [];
    return userPermissions.includes(permission);
  };

  const value = {
    user,
    loading,
    signIn,
    signUp,
    signOut,
    hasPermission
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};
