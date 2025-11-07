import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Package, ShoppingCart, DollarSign, Truck } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { Order, Product } from '../types';
import { OrderService } from '../services/orderService';
import { ProductService } from '../services/productService';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';

const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const { user, hasPermission } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      loadData();
      const unsubscribe = OrderService.subscribeToSellerOrders(user.id, (updatedOrders) => {
        setOrders(updatedOrders);
        setLoading(false);
        // Sync payment status in background
        syncPaymentStatus(updatedOrders);
      });
      return () => unsubscribe();
    }
  }, [user]);

  const syncPaymentStatus = async (orders: Order[]) => {
    const { collection, query, where, getDocs, updateDoc, doc, Timestamp } = await import('firebase/firestore');
    const { db } = await import('../firebase');
    
    for (const order of orders) {
      const paymentsQuery = query(
        collection(db, 'payments'),
        where('orderId', '==', order.id)
      );
      const paymentsSnapshot = await getDocs(paymentsQuery);
      
      if (paymentsSnapshot.docs.length > 0) {
        const paymentData = paymentsSnapshot.docs[0].data();
        const paymentStatus = paymentData.status || 'pending';
        
        // Update order if payment status is different
        if (paymentStatus !== order.paymentStatus) {
          await updateDoc(doc(db, 'orders', order.id), {
            paymentStatus: paymentStatus,
            updatedAt: Timestamp.now(),
          });
        }
      }
    }
  };

  const loadData = async () => {
    try {
      setLoading(true);
      if (user) {
        try {
          const [ordersData, productsData] = await Promise.all([
            OrderService.getOrdersBySeller(user.id),
            ProductService.getProductsBySeller(user.id)
          ]);
          setOrders(ordersData);
          setProducts(productsData);
        } catch (error: any) {
          // Handle Firestore index errors gracefully
          if (error.code === 'failed-precondition') {
            console.warn('Firestore index required. Some data may not load correctly.');
            // Try to load data without complex queries
            try {
              const productsData = await ProductService.getProductsBySeller(user.id);
              setProducts(productsData);
            } catch (e) {
              console.error('Error loading products:', e);
            }
          } else {
            throw error;
          }
        }
      }
    } catch (error) {
      console.error('Error loading dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const getTotalEarnings = () => {
    return orders
      .filter(order => order.paymentStatus === 'completed')
      .reduce((total, order) => total + order.totalAmount, 0);
  };

  const getPendingOrders = () => {
    return orders.filter(order =>
      ['order_received', 'processing'].includes(order.status)
    );
  };

  const getRecentOrders = () => {
    return orders.slice(0, 5);
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('en-GH', { style: 'currency', currency: 'GHS' }).format(price);
  };

  const getStatusBadge = (status: string) => {
    const statusMap: Record<string, string> = {
      order_received: 'bg-blue-500',
      processing: 'bg-yellow-500',
      on_the_way: 'bg-purple-500',
      delivered: 'bg-green-500',
      cancelled: 'bg-red-500',
    };
    return statusMap[status] || 'bg-gray-500';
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
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold">Dashboard</h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Products</CardTitle>
            <Package className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{products.length}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Orders</CardTitle>
            <ShoppingCart className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{orders.length}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Earnings</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatPrice(getTotalEarnings())}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending Orders</CardTitle>
            <Truck className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{getPendingOrders().length}</div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Recent Orders</CardTitle>
          </CardHeader>
          <CardContent>
            {getRecentOrders().length === 0 ? (
              <p className="text-muted-foreground text-center py-8">No orders yet</p>
            ) : (
              <div className="space-y-4">
                {getRecentOrders().map((order) => (
                  <div key={order.id} className="flex items-center justify-between p-4 border rounded-lg hover:bg-accent/50 transition-colors cursor-pointer" onClick={() => navigate(`/orders`)}>
                    <div>
                      <p className="font-semibold">Order #{order.id.slice(-8)}</p>
                      <p className="text-sm text-muted-foreground">
                        {order.products.length} items - {formatPrice(order.totalAmount)}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {new Date(order.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <Badge className={getStatusBadge(order.status)}>
                        {order.status.replace('_', ' ').toUpperCase()}
                      </Badge>
                      <Badge variant={order.paymentStatus === 'completed' ? 'default' : 'outline'} className="text-xs">
                        {order.paymentStatus === 'completed' ? 'Paid' : 'Pending'}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Quick Actions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {hasPermission('post_products') && (
              <Button className="w-full" onClick={() => navigate('/products?add=true')}>
                Add New Product
              </Button>
            )}
            {hasPermission('view_own_orders') && (
              <Button variant="outline" className="w-full" onClick={() => navigate('/orders')}>
                View All Orders
              </Button>
            )}
            {hasPermission('access_analytics') && (
              <Button variant="outline" className="w-full" onClick={() => navigate('/reports')}>
                View Reports
              </Button>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Dashboard;
