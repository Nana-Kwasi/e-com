import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Sidebar from './components/Sidebar';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Products from './pages/Products';
import Orders from './pages/Orders';
import Earnings from './pages/Earnings';
import Reports from './pages/Reports';
import Users from './pages/Users';
import Payouts from './pages/Payouts';
import Settings from './pages/Settings';
import Notifications from './pages/Notifications';
import Feedback from './pages/Feedback';
import Support from './pages/Support';
import ProductApprovals from './pages/ProductApprovals';

function App() {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route
            path="/*"
            element={
              <div className="flex h-screen">
                <Sidebar />
                <main className="flex-1 overflow-y-auto bg-background">
                  <Routes>
                    <Route
                      path="/"
                      element={
                        <ProtectedRoute>
                          <Dashboard />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/products"
                      element={
                        <ProtectedRoute requiredPermission="manage_own_products">
                          <Products />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/orders"
                      element={
                        <ProtectedRoute requiredPermission="view_own_orders">
                          <Orders />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/earnings"
                      element={
                        <ProtectedRoute requiredPermission="view_own_orders">
                          <Earnings />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/reports"
                      element={
                        <ProtectedRoute requiredPermission="access_analytics">
                          <Reports />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/users"
                      element={
                        <ProtectedRoute requiredPermission="manage_users">
                          <Users />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/payouts"
                      element={
                        <ProtectedRoute requiredPermission="manage_payouts">
                          <Payouts />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/settings"
                      element={
                        <ProtectedRoute requiredPermission="system_settings">
                          <Settings />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/notifications"
                      element={
                        <ProtectedRoute>
                          <Notifications />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/feedback"
                      element={
                        <ProtectedRoute>
                          <Feedback />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/support"
                      element={
                        <ProtectedRoute>
                          <Support />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/product-approvals"
                      element={
                        <ProtectedRoute requiredPermission="manage_users">
                          <ProductApprovals />
                        </ProtectedRoute>
                      }
                    />
                    <Route path="*" element={<Navigate to="/" replace />} />
                  </Routes>
                </main>
              </div>
            }
          />
        </Routes>
      </Router>
    </AuthProvider>
  );
}

export default App;
