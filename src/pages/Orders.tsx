import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { Order } from '../types';
import { OrderService } from '../services/orderService';
import { UserService } from '../services/userService';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { Input } from '../components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { CheckCircle2, Circle, Search, ArrowUpDown, User, Calendar, CreditCard, Package, MapPin } from 'lucide-react';

const Orders: React.FC = () => {
  const { user } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [filteredOrders, setFilteredOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [buyerMap, setBuyerMap] = useState<Map<string, string>>(new Map());

  useEffect(() => {
    if (user) {
      loadOrders();
      const unsubscribe = OrderService.subscribeToSellerOrders(user.id, (updatedOrders) => {
        // Filter out delivered orders
        const activeOrders = updatedOrders.filter(o => o.status !== 'delivered');
        setOrders(activeOrders);
        setLoading(false);
      });
      return () => unsubscribe();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  useEffect(() => {
    filterAndSortOrders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orders, searchQuery, statusFilter, sortOrder]);

  const loadOrders = async () => {
    try {
      setLoading(true);
      if (user) {
        const result = await OrderService.getOrdersBySeller(user.id);
        // Filter out delivered orders
        const activeOrders = result.filter(o => o.status !== 'delivered');
        setOrders(activeOrders);
        
        // Load buyer names
        const uniqueBuyerIds = Array.from(new Set(activeOrders.map(o => o.buyerId)));
        const buyerNameMap = new Map<string, string>();
        
        await Promise.all(
          uniqueBuyerIds.map(async (buyerId) => {
            try {
              const buyer = await UserService.getBuyer(buyerId);
              if (buyer) {
                buyerNameMap.set(buyerId, buyer.name || 'Unknown Buyer');
              }
            } catch (error) {
              console.error(`Error loading buyer ${buyerId}:`, error);
              buyerNameMap.set(buyerId, 'Unknown Buyer');
            }
          })
        );
        
        setBuyerMap(buyerNameMap);
      }
    } catch (error) {
      console.error('Error loading orders:', error);
    } finally {
      setLoading(false);
    }
  };

  const filterAndSortOrders = () => {
    let filtered = [...orders];

    // Filter by search query (Order ID)
    if (searchQuery.trim()) {
      filtered = filtered.filter(order => {
        const orderId = order.orderId || order.id;
        return orderId.toLowerCase().includes(searchQuery.toLowerCase());
      });
    }

    // Filter by status
    if (statusFilter !== 'all') {
      filtered = filtered.filter(order => order.status === statusFilter);
    }

    // Sort by Order ID
    filtered.sort((a, b) => {
      const aOrderId = a.orderId || a.id;
      const bOrderId = b.orderId || b.id;
      if (sortOrder === 'asc') {
        return aOrderId.localeCompare(bOrderId);
      } else {
        return bOrderId.localeCompare(aOrderId);
      }
    });

    setFilteredOrders(filtered);
  };

  const handleStatusUpdate = async (orderId: string, newStatus: string) => {
    try {
      await OrderService.updateOrderStatus(orderId, newStatus as any);
      await loadOrders();
    } catch (error) {
      console.error('Error updating order status:', error);
      alert('Failed to update order status');
    }
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('en-GH', { style: 'currency', currency: 'GHS' }).format(price);
  };

  const getStatusBadge = (status: string) => {
    const statusMap: Record<string, { color: string; label: string }> = {
      order_received: { color: 'bg-blue-500', label: '📦 Order Received' },
      processing: { color: 'bg-yellow-500', label: '⏳ Processing' },
      on_the_way: { color: 'bg-purple-500', label: '🚚 On the Way' },
      delivered: { color: 'bg-green-500', label: '✅ Delivered' },
      cancelled: { color: 'bg-red-500', label: '❌ Cancelled' },
    };
    return statusMap[status] || { color: 'bg-gray-500', label: status };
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

  const getBuyerName = (buyerId: string) => {
    return buyerMap.get(buyerId) || 'Loading...';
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
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">Orders</h1>
        <Badge variant="secondary" className="text-sm">
          {filteredOrders.length} {filteredOrders.length === 1 ? 'Order' : 'Orders'}
        </Badge>
      </div>

      {/* Search and Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="md:col-span-2">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search by Order ID..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            <div>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="Filter by Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="order_received">📦 Order Received</SelectItem>
                  <SelectItem value="processing">⏳ Processing</SelectItem>
                  <SelectItem value="on_the_way">🚚 On the Way</SelectItem>
                  <SelectItem value="delivered">✅ Delivered</SelectItem>
                  <SelectItem value="cancelled">❌ Cancelled</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Button
                variant="outline"
                onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
                className="w-full"
              >
                <ArrowUpDown className="h-4 w-4 mr-2" />
                Sort: {sortOrder === 'asc' ? 'Ascending' : 'Descending'}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {filteredOrders.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center">
            <Package className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground">
              {searchQuery || statusFilter !== 'all' 
                ? 'No orders match your filters' 
                : 'No orders yet'}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredOrders.map((order) => {
            const nextStatuses = getNextStatus(order.status);
            const statusInfo = getStatusBadge(order.status);
            const orderId = order.orderId || order.id;
            
            return (
              <Card key={order.id}>
                <CardHeader>
                  <div className="flex justify-between items-start">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        <Package className="h-5 w-5" />
                        Order ID: {orderId}
                      </CardTitle>
                      <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Calendar className="h-4 w-4" />
                          {new Date(order.createdAt).toLocaleDateString()}
                        </span>
                        <span className="flex items-center gap-1">
                          <User className="h-4 w-4" />
                          {getBuyerName(order.buyerId)}
                        </span>
                      </div>
                    </div>
                    <Badge className={statusInfo.color}>
                      {statusInfo.label}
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

                    {/* Products */}
                    <div className="pt-4 border-t space-y-4">
                      <h3 className="font-semibold mb-3">Products</h3>
                      <div className="space-y-3">
                        {order.products.map((item, idx) => (
                          <div key={idx} className="flex items-center gap-4 p-3 bg-muted rounded-lg">
                            {item.product.images && item.product.images.length > 0 && (
                              <img
                                src={item.product.images[0]}
                                alt={item.product.title}
                                className="w-16 h-16 object-cover rounded-md"
                              />
                            )}
                            <div className="flex-1">
                              <p className="font-semibold">{item.product.title}</p>
                              <p className="text-sm text-muted-foreground">
                                Quantity: {item.quantity} × {formatPrice(item.price)}
                              </p>
                            </div>
                            <p className="font-semibold">{formatPrice(item.totalPrice)}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Customer Information */}
                    <div className="pt-4 border-t space-y-3">
                      <h3 className="font-semibold mb-2">Customer Information</h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="flex items-start gap-2">
                          <User className="h-4 w-4 text-muted-foreground mt-1" />
                          <div>
                            <p className="text-sm text-muted-foreground">Customer Name</p>
                            <p className="font-semibold">{getBuyerName(order.buyerId)}</p>
                          </div>
                        </div>
                        <div className="flex items-start gap-2">
                          <MapPin className="h-4 w-4 text-muted-foreground mt-1" />
                          <div>
                            <p className="text-sm text-muted-foreground">Shipping Address</p>
                            <p className="font-semibold text-sm">
                              {order.shippingAddress.street}, {order.shippingAddress.city}, {order.shippingAddress.state}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-start gap-2">
                          <CreditCard className="h-4 w-4 text-muted-foreground mt-1" />
                          <div>
                            <p className="text-sm text-muted-foreground">Payment Status</p>
                            <Badge variant={order.paymentStatus === 'completed' ? 'default' : 'outline'} className="text-xs">
                              {order.paymentStatus === 'completed' ? 'Paid' : 'Pending Payment'}
                            </Badge>
                          </div>
                        </div>
                        <div className="flex items-start gap-2">
                          <Calendar className="h-4 w-4 text-muted-foreground mt-1" />
                          <div>
                            <p className="text-sm text-muted-foreground">Order Date</p>
                            <p className="font-semibold text-sm">
                              {new Date(order.createdAt).toLocaleString()}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Total and Actions */}
                    <div className="flex justify-between items-center pt-4 border-t">
                      <div>
                        <p className="text-sm text-muted-foreground">Total Amount</p>
                        <p className="text-2xl font-bold">{formatPrice(order.totalAmount)}</p>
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
                                {getStatusBadge(status).label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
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
