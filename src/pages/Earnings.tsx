import React, { useState, useEffect } from 'react';
import { DollarSign, TrendingUp } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { Order } from '../types';
import { OrderService } from '../services/orderService';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';

const Earnings: React.FC = () => {
  const { user } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      loadOrders();
    }
  }, [user]);

  const loadOrders = async () => {
    try {
      if (user) {
        const result = await OrderService.getOrdersBySeller(user.id);
        setOrders(result);
      }
    } catch (error) {
      console.error('Error loading orders:', error);
    } finally {
      setLoading(false);
    }
  };

  const totalEarnings = orders
    .filter(order => order.paymentStatus === 'completed')
    .reduce((total, order) => total + order.totalAmount, 0);

  const pendingEarnings = orders
    .filter(order => order.paymentStatus === 'pending')
    .reduce((total, order) => total + order.totalAmount, 0);

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('en-GH', { style: 'currency', currency: 'GHS' }).format(price);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="p-8 space-y-6">
      <h1 className="text-3xl font-bold">Earnings</h1>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Earnings</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatPrice(totalEarnings)}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending Payout</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatPrice(pendingEarnings)}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Orders</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{orders.length}</div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Transaction History</CardTitle>
        </CardHeader>
        <CardContent>
          {orders.length === 0 ? (
            <p className="text-muted-foreground text-center py-8">No orders yet</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b bg-muted">
                    <th className="p-3 text-left font-semibold">Date</th>
                    <th className="p-3 text-left font-semibold">Order ID</th>
                    <th className="p-3 text-left font-semibold">Product Names</th>
                    <th className="p-3 text-left font-semibold">Price</th>
                  </tr>
                </thead>
                <tbody>
                  {orders
                    .filter(o => o.paymentStatus === 'completed')
                    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
                    .map((order) => (
                      <tr key={order.id} className="border-b hover:bg-muted/50">
                        <td className="p-3">
                          {new Date(order.createdAt).toLocaleDateString('en-GB', {
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric'
                          })}
                        </td>
                        <td className="p-3">
                          <span className="font-mono text-sm">{order.orderId || order.id}</span>
                        </td>
                        <td className="p-3">
                          <div className="max-w-md">
                            <p className="text-sm">
                              {(() => {
                                // Group products by product ID and sum quantities
                                const productMap = new Map<string, { title: string; quantity: number }>();
                                order.products.forEach((item) => {
                                  const productId = item.product?.id || item.product?.title || 'unknown';
                                  const title = item.product?.title || 'Unknown Product';
                                  if (productMap.has(productId)) {
                                    const existing = productMap.get(productId)!;
                                    existing.quantity += item.quantity;
                                  } else {
                                    productMap.set(productId, { title, quantity: item.quantity });
                                  }
                                });
                                
                                // Convert map to array and format
                                return Array.from(productMap.values()).map((product, idx) => (
                                  <span key={idx}>
                                    {product.title}
                                    {product.quantity > 1 && ` (x${product.quantity})`}
                                    {idx < productMap.size - 1 && ', '}
                                  </span>
                                ));
                              })()}
                            </p>
                          </div>
                        </td>
                        <td className="p-3">
                          <span className="font-semibold">{formatPrice(order.totalAmount)}</span>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default Earnings;

