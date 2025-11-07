import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { Order } from '../types';
import { OrderService } from '../services/orderService';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/dialog';
import { CheckCircle2, Circle } from 'lucide-react';

const Orders: React.FC = () => {
  const { user } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  useEffect(() => {
    if (user) {
      loadOrders();
      const unsubscribe = OrderService.subscribeToSellerOrders(user.id, (updatedOrders) => {
        setOrders(updatedOrders);
        setLoading(false);
      });
      return () => unsubscribe();
    }
  }, [user]);

  const loadOrders = async () => {
    try {
      setLoading(true);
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

  const handleStatusUpdate = async (orderId: string, newStatus: string) => {
    try {
      await OrderService.updateOrderStatus(orderId, newStatus as any);
      loadOrders();
    } catch (error) {
      console.error('Error updating order status:', error);
      alert('Failed to update order status');
    }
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

  const getNextStatus = (currentStatus: string): string[] => {
    const statusFlow: Record<string, string[]> = {
      order_received: ['processing', 'cancelled'],
      processing: ['on_the_way', 'cancelled'],
      on_the_way: ['delivered'],
      delivered: [],
      cancelled: [],
    };
    return statusFlow[currentStatus] || [];
  };

  const getStatusSteps = (order: Order) => {
    const steps = [
      { key: 'order_received', label: 'Order Received' },
      { key: 'processing', label: 'Processing' },
      { key: 'on_the_way', label: 'On the Way' },
      { key: 'delivered', label: 'Delivered' },
    ];

    const currentIndex = steps.findIndex(s => s.key === order.status);
    
    return steps.map((step, index) => ({
      ...step,
      completed: index <= currentIndex,
      current: index === currentIndex,
    }));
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
      <h1 className="text-3xl font-bold">Orders</h1>

      {orders.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center">
            <p className="text-muted-foreground">No orders yet</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const nextStatuses = getNextStatus(order.status);
            return (
              <Card key={order.id}>
                <CardHeader>
                  <div className="flex justify-between items-start">
                    <div>
                      <CardTitle>Order #{order.id.slice(-8)}</CardTitle>
                      <p className="text-sm text-muted-foreground mt-1">
                        {new Date(order.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <Badge className={getStatusBadge(order.status)}>
                      {order.status.replace('_', ' ').toUpperCase()}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-6">
                    {/* Order Status Tracking */}
                    <div className="space-y-4">
                      <h3 className="font-semibold">Order Status</h3>
                      <div className="space-y-4">
                        {getStatusSteps(order).map((step, index) => (
                          <div key={step.key} className="flex items-center gap-4">
                            <div className="flex-shrink-0">
                              {step.completed ? (
                                <CheckCircle2 className="h-6 w-6 text-green-500" />
                              ) : step.current ? (
                                <Circle className="h-6 w-6 text-primary fill-primary" />
                              ) : (
                                <Circle className="h-6 w-6 text-muted-foreground" />
                              )}
                            </div>
                            <div className="flex-1">
                              <p className={`font-semibold ${step.current ? 'text-primary' : step.completed ? 'text-green-500' : 'text-muted-foreground'}`}>
                                {step.label}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="pt-4 border-t space-y-4">
                      <div>
                        <p className="text-sm font-semibold mb-2">Products:</p>
                        <div className="space-y-1">
                          {order.products.map((item, idx) => (
                            <div key={idx} className="flex justify-between text-sm">
                              <span>{item.product.title} x {item.quantity}</span>
                              <span>{formatPrice(item.totalPrice)}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                      <div className="pt-2 border-t">
                        <p className="text-xs text-muted-foreground mb-1">Payment Status:</p>
                        <Badge variant={order.paymentStatus === 'completed' ? 'default' : 'outline'} className="text-xs">
                          {order.paymentStatus === 'completed' ? 'Paid' : 'Pending Payment'}
                        </Badge>
                      </div>
                      <div className="flex justify-between items-center pt-4 border-t">
                        <div>
                          <p className="text-sm text-muted-foreground">Total</p>
                          <p className="text-lg font-bold">{formatPrice(order.totalAmount)}</p>
                        </div>
                        {nextStatuses.length > 0 && (
                          <Select
                            value=""
                            onValueChange={(value) => handleStatusUpdate(order.id, value)}
                          >
                            <SelectTrigger className="w-[180px]">
                              <SelectValue placeholder="Update Status" />
                            </SelectTrigger>
                            <SelectContent>
                              {nextStatuses.map((status) => (
                                <SelectItem key={status} value={status}>
                                  {status.replace('_', ' ').toUpperCase()}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default Orders;
