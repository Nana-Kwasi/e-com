import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Package, ShoppingCart, DollarSign, Truck, Database, CheckCircle, X, Bell } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { Order, Product, Notification } from '../types';
import { OrderService } from '../services/orderService';
import { ProductService } from '../services/productService';
import { UserService } from '../services/userService';
import { NotificationService } from '../services/notificationService';
import { SupportService } from '../services/supportService';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../components/ui/dialog';
import { LineChart, Line, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { collection, getDocs, query, orderBy } from 'firebase/firestore';
import { db } from '../firebase';

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8', '#82ca9d'];

const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const { user, hasPermission } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [allOrders, setAllOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [systemInfo, setSystemInfo] = useState<any>(null);
  const [sellerMap, setSellerMap] = useState<Map<string, string>>(new Map());
  const [productApprovalNotifications, setProductApprovalNotifications] = useState<Notification[]>([]);
  const [showApprovalCard, setShowApprovalCard] = useState(false);
  const [showPopupNotifications, setShowPopupNotifications] = useState(false);
  const [popupNotifications, setPopupNotifications] = useState<Array<{title: string; message: string; type: string}>>([]);

  const isSuperUserOrAdmin = user && (user.sellerRole === 'super_user' || user.sellerRole === 'admin');

  useEffect(() => {
    if (user) {
      loadData();
      loadProductApprovalNotifications();
      loadPopupNotifications();
      const unsubscribe = OrderService.subscribeToSellerOrders(user.id, (updatedOrders) => {
        setOrders(updatedOrders);
        setLoading(false);
        syncPaymentStatus(updatedOrders);
      });
      return () => unsubscribe();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const loadProductApprovalNotifications = async () => {
    if (!user) return;
    try {
      const notifications = await NotificationService.getUserNotifications(user.id);
      const approvalNotifications = notifications.filter(
        (n: any) => n.type === 'product_approval' && !n.isRead
      ) as Notification[];
      setProductApprovalNotifications(approvalNotifications);
      
      // Show card if there are unread approval notifications and it hasn't been dismissed
      const dismissedKey = `approval_card_dismissed_${user.id}`;
      const wasDismissed = localStorage.getItem(dismissedKey);
      if (approvalNotifications.length > 0 && !wasDismissed) {
        setShowApprovalCard(true);
      }
    } catch (error) {
      console.error('Error loading product approval notifications:', error);
    }
  };

  const handleDismissApprovalCard = () => {
    if (user) {
      const dismissedKey = `approval_card_dismissed_${user.id}`;
      localStorage.setItem(dismissedKey, 'true');
      setShowApprovalCard(false);
    }
  };

  const handleMarkAsRead = async (notificationId: string) => {
    if (!user) return;
    try {
      await NotificationService.markAsRead(notificationId, user.id);
      await loadProductApprovalNotifications();
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  };

  const loadPopupNotifications = async () => {
    if (!user) return;
    try {
      const popups: Array<{title: string; message: string; type: string}> = [];
      const dismissedKey = `popup_notifications_dismissed_${user.id}_${new Date().toDateString()}`;
      const wasDismissed = localStorage.getItem(dismissedKey);
      
      if (wasDismissed) return; // Don't show popups if already dismissed today

      // Load unread notifications
      const userNotifications = await NotificationService.getUserNotifications(user.id);
      const unreadNotifications = userNotifications.filter(n => !n.isRead);
      if (unreadNotifications.length > 0) {
        popups.push({
          title: 'New Notifications',
          message: `You have ${unreadNotifications.length} unread notification(s)`,
          type: 'notification',
        });
      }

      if (isSuperUserOrAdmin) {
        // Pending products
        const pendingProducts = await ProductService.getPendingProducts();
        if (pendingProducts.length > 0) {
          popups.push({
            title: 'Pending Product Approvals',
            message: `You have ${pendingProducts.length} product(s) waiting for approval`,
            type: 'pending_product',
          });
        }

        // New support tickets
        const allTickets = await SupportService.getAllTickets();
        const newTickets = allTickets.filter(t => 
          t.status === 'open' && 
          new Date(t.createdAt).getTime() > Date.now() - 24 * 60 * 60 * 1000
        );
        if (newTickets.length > 0) {
          popups.push({
            title: 'New Support Tickets',
            message: `You have ${newTickets.length} new support ticket(s)`,
            type: 'support_ticket',
          });
        }
      } else {
        // New orders for normal sellers
        const orders = await OrderService.getOrdersBySeller(user.id);
        const newOrders = orders.filter(o => 
          new Date(o.createdAt).getTime() > Date.now() - 24 * 60 * 60 * 1000
        );
        if (newOrders.length > 0) {
          popups.push({
            title: 'New Orders',
            message: `You have ${newOrders.length} new order(s)`,
            type: 'new_order',
          });
        }
      }

      if (popups.length > 0) {
        setPopupNotifications(popups);
        setShowPopupNotifications(true);
      }
    } catch (error) {
      console.error('Error loading popup notifications:', error);
    }
  };

  const handleDismissPopupNotifications = () => {
    if (user) {
      const dismissedKey = `popup_notifications_dismissed_${user.id}_${new Date().toDateString()}`;
      localStorage.setItem(dismissedKey, 'true');
      setShowPopupNotifications(false);
    }
  };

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

          if (isSuperUserOrAdmin) {
            try {
              const allOrdersQuery = query(
                collection(db, 'orders'),
                orderBy('createdAt', 'desc')
              );
              const allOrdersSnapshot = await getDocs(allOrdersQuery);
              const allOrdersData = allOrdersSnapshot.docs.map(doc => {
                const data = doc.data();
                const createdAt = data.createdAt?.toDate ? data.createdAt.toDate() : 
                                 data.createdAt instanceof Date ? data.createdAt :
                                 data.createdAt ? new Date(data.createdAt) : new Date();
                const updatedAt = data.updatedAt?.toDate ? data.updatedAt.toDate() :
                                 data.updatedAt instanceof Date ? data.updatedAt :
                                 data.updatedAt ? new Date(data.updatedAt) : new Date();
                return {
                  id: doc.id,
                  ...data,
                  createdAt,
                  updatedAt,
                  estimatedDelivery: data.estimatedDelivery?.toDate ? data.estimatedDelivery.toDate() : 
                                   data.estimatedDelivery instanceof Date ? data.estimatedDelivery :
                                   data.estimatedDelivery ? new Date(data.estimatedDelivery) : undefined,
                } as Order;
              });
              setAllOrders(allOrdersData);
            } catch (error: any) {
              if (error.code === 'failed-precondition') {
                console.warn('Firestore index required. Loading all orders without orderBy...');
                const allOrdersQuery = query(collection(db, 'orders'));
                const allOrdersSnapshot = await getDocs(allOrdersQuery);
                const allOrdersData = allOrdersSnapshot.docs.map(doc => {
                  const data = doc.data();
                  const createdAt = data.createdAt?.toDate ? data.createdAt.toDate() : 
                                   data.createdAt instanceof Date ? data.createdAt :
                                   data.createdAt ? new Date(data.createdAt) : new Date();
                  const updatedAt = data.updatedAt?.toDate ? data.updatedAt.toDate() :
                                   data.updatedAt instanceof Date ? data.updatedAt :
                                   data.updatedAt ? new Date(data.updatedAt) : new Date();
                  return {
                    id: doc.id,
                    ...data,
                    createdAt,
                    updatedAt,
                    estimatedDelivery: data.estimatedDelivery?.toDate ? data.estimatedDelivery.toDate() : 
                                     data.estimatedDelivery instanceof Date ? data.estimatedDelivery :
                                     data.estimatedDelivery ? new Date(data.estimatedDelivery) : undefined,
                  } as Order;
                });
                allOrdersData.sort((a, b) => {
                  const aDate = a.createdAt instanceof Date ? a.createdAt : new Date(a.createdAt);
                  const bDate = b.createdAt instanceof Date ? b.createdAt : new Date(b.createdAt);
                  return bDate.getTime() - aDate.getTime();
                });
                setAllOrders(allOrdersData);
              } else {
                throw error;
              }
            }
          }

          loadSystemInfo();
        } catch (error: any) {
          if (error.code === 'failed-precondition') {
            console.warn('Firestore index required. Some data may not load correctly.');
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

  const loadSellerNames = async () => {
    try {
      const ordersToUse = isSuperUserOrAdmin ? allOrders : orders;
      const uniqueSellerIds = Array.from(new Set(ordersToUse.map(o => o.sellerId)));
      const sellerNameMap = new Map<string, string>();

      await Promise.all(
        uniqueSellerIds.map(async (sellerId) => {
          try {
            const seller = await UserService.getSeller(sellerId);
            if (seller) {
              sellerNameMap.set(sellerId, seller.businessName || seller.name || 'Unknown Shop');
            }
          } catch (error) {
            console.error(`Error loading seller ${sellerId}:`, error);
            sellerNameMap.set(sellerId, 'Unknown Shop');
          }
        })
      );

      setSellerMap(sellerNameMap);
    } catch (error) {
      console.error('Error loading seller names:', error);
    }
  };

  const loadSystemInfo = async () => {
    try {
      const { collection, getDocs } = await import('firebase/firestore');
      const [usersSnapshot, productsSnapshot, ordersSnapshot] = await Promise.all([
        getDocs(collection(db, 'users')),
        getDocs(collection(db, 'products')),
        getDocs(collection(db, 'orders'))
      ]);

      setSystemInfo({
        totalUsers: usersSnapshot.size,
        totalProducts: productsSnapshot.size,
        totalOrders: ordersSnapshot.size,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      console.error('Error loading system info:', error);
    }
  };

  const getTotalEarnings = () => {
    const ordersToUse = isSuperUserOrAdmin ? allOrders : orders;
    return ordersToUse
      .filter(order => order.paymentStatus === 'completed')
      .reduce((total, order) => total + order.totalAmount, 0);
  };

  const getPendingOrders = () => {
    const ordersToUse = isSuperUserOrAdmin ? allOrders : orders;
    return ordersToUse.filter(order =>
      ['order_received', 'processing'].includes(order.status)
    );
  };

  const getRecentOrders = () => {
    const ordersToUse = isSuperUserOrAdmin ? allOrders : orders;
    return ordersToUse.slice(0, 5);
  };

  const getCompletedOrders = () => {
    const ordersToUse = isSuperUserOrAdmin ? allOrders : orders;
    return ordersToUse.filter(order => 
      order.status === 'delivered' && order.paymentStatus === 'completed'
    );
  };

  const getIncompleteOrders = () => {
    const ordersToUse = isSuperUserOrAdmin ? allOrders : orders;
    return ordersToUse.filter(order => 
      order.status !== 'delivered' || order.paymentStatus !== 'completed'
    );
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

  const prepareSalesData = () => {
    const ordersToUse = isSuperUserOrAdmin ? allOrders : orders;
    const productsToUse = isSuperUserOrAdmin ? (systemInfo?.totalProducts || 0) : products.length;
    
    const totalOrders = ordersToUse.length;
    const pendingOrders = ordersToUse.filter(o => 
      ['order_received', 'processing'].includes(o.status)
    ).length;
    const deliveredOrders = ordersToUse.filter(o => 
      o.status === 'delivered'
    ).length;

    // Calculate total money for each category
    const totalOrdersMoney = ordersToUse.reduce((sum, o) => sum + (o.totalAmount || 0), 0);
    const pendingOrdersMoney = ordersToUse
      .filter(o => ['order_received', 'processing'].includes(o.status))
      .reduce((sum, o) => sum + (o.totalAmount || 0), 0);
    const deliveredOrdersMoney = ordersToUse
      .filter(o => o.status === 'delivered')
      .reduce((sum, o) => sum + (o.totalAmount || 0), 0);
    
    // For products, calculate total inventory value (price * stock for all products)
    const totalProductsMoney = products.reduce((sum, product) => {
      const price = product.discount && product.discount > 0
        ? product.price * (1 - product.discount / 100)
        : product.price;
      return sum + (price * (product.stock || 0));
    }, 0);

    return [
      {
        name: 'Total Products',
        value: totalProductsMoney,
        count: productsToUse,
      },
      {
        name: 'Total Orders',
        value: totalOrdersMoney,
        count: totalOrders,
      },
      {
        name: 'Pending Orders',
        value: pendingOrdersMoney,
        count: pendingOrders,
      },
      {
        name: 'Delivered Orders',
        value: deliveredOrdersMoney,
        count: deliveredOrders,
      },
    ];
  };

  const prepareBarChartData = () => {
    const ordersToUse = isSuperUserOrAdmin ? allOrders : orders;
    const productsToUse = isSuperUserOrAdmin ? (systemInfo?.totalProducts || 0) : products.length;
    
    const totalOrders = ordersToUse.length;
    const pendingOrders = ordersToUse.filter(o => 
      ['order_received', 'processing'].includes(o.status)
    ).length;
    const deliveredOrders = ordersToUse.filter(o => 
      o.status === 'delivered'
    ).length;

    return [
      {
        name: 'Total Products',
        value: productsToUse,
      },
      {
        name: 'Total Orders',
        value: totalOrders,
      },
      {
        name: 'Pending Orders',
        value: pendingOrders,
      },
      {
        name: 'Delivered Orders',
        value: deliveredOrders,
      },
    ];
  };

  const prepareOrderStatusData = () => {
    const ordersToUse = isSuperUserOrAdmin ? allOrders : orders;
    const statusCount: Record<string, number> = {};
    
    ordersToUse.forEach(order => {
      statusCount[order.status] = (statusCount[order.status] || 0) + 1;
    });

    return Object.entries(statusCount).map(([name, value]) => ({
      name: name.replace('_', ' ').toUpperCase(),
      value,
    }));
  };

  const preparePaymentStatusData = () => {
    const ordersToUse = isSuperUserOrAdmin ? allOrders : orders;
    const paymentCount: Record<string, number> = {};
    
    ordersToUse.forEach(order => {
      paymentCount[order.paymentStatus] = (paymentCount[order.paymentStatus] || 0) + 1;
    });

    return Object.entries(paymentCount).map(([name, value]) => ({
      name: name.toUpperCase(),
      value,
    }));
  };

  // Load seller names when allOrders changes
  useEffect(() => {
    if (isSuperUserOrAdmin && allOrders.length > 0) {
      loadSellerNames();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allOrders.length, isSuperUserOrAdmin]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  const salesData = prepareSalesData();
  const barChartData = prepareBarChartData();
  const orderStatusData = prepareOrderStatusData();
  const paymentStatusData = preparePaymentStatusData();
  const completedOrders = getCompletedOrders();
  const incompleteOrders = getIncompleteOrders();
  const ordersToUse = isSuperUserOrAdmin ? allOrders : orders;

  const getShopName = (sellerId: string) => {
    return sellerMap.get(sellerId) || 'Loading...';
  };

  const getProductNames = (order: Order) => {
    if (!order.products || order.products.length === 0) return 'No products';
    const names = order.products
      .map(item => item.product?.title || 'Unknown Product')
      .slice(0, 2);
    if (order.products.length > 2) {
      return `${names.join(', ')} (+${order.products.length - 2} more)`;
    }
    return names.join(', ');
  };

  return (
    <div className="p-8 space-y-6">
      <Dialog open={showPopupNotifications} onOpenChange={setShowPopupNotifications}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Bell className="h-5 w-5" />
              New Updates
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            {popupNotifications.map((popup, index) => (
              <div key={index} className="p-3 bg-muted rounded-lg">
                <h4 className="font-semibold text-sm">{popup.title}</h4>
                <p className="text-sm text-muted-foreground mt-1">{popup.message}</p>
              </div>
            ))}
          </div>
          <div className="flex justify-end gap-2 mt-4">
            <Button variant="outline" onClick={handleDismissPopupNotifications}>
              Dismiss
            </Button>
            <Button onClick={() => {
              setShowPopupNotifications(false);
              navigate('/notifications');
            }}>
              View All
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold">Dashboard</h1>
        {isSuperUserOrAdmin && (
          <Badge variant="secondary" className="text-sm">
            {user.sellerRole === 'super_user' ? 'Super User' : 'Admin'} View
          </Badge>
        )}
      </div>

      {showApprovalCard && productApprovalNotifications.length > 0 && (
        <Card className="border-l-4 border-l-green-500 bg-gradient-to-br from-green-50 to-green-100/50 dark:from-green-950/20 dark:to-green-900/10">
          <CardContent className="p-6">
            <div className="flex items-start gap-4">
              <div className="h-12 w-12 rounded-full bg-green-500/20 flex items-center justify-center flex-shrink-0">
                <CheckCircle className="h-6 w-6 text-green-600 dark:text-green-400" />
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-semibold text-green-900 dark:text-green-100 mb-2">
                  Product Approval Updates
                </h3>
                <div className="space-y-2">
                  {productApprovalNotifications.slice(0, 3).map((notification) => (
                    <div key={notification.id} className="p-3 bg-white/50 dark:bg-black/20 rounded-lg">
                      <p className="text-sm font-semibold text-green-900 dark:text-green-100 mb-1">
                        {notification.title}
                      </p>
                      <p className="text-sm text-green-800 dark:text-green-200">
                        {notification.message}
                      </p>
                      {notification.data?.productId && (
                        <Button
                          variant="link"
                          size="sm"
                          className="p-0 h-auto text-green-700 dark:text-green-300 mt-1"
                          onClick={() => {
                            handleMarkAsRead(notification.id);
                            navigate(`/products`);
                          }}
                        >
                          View Product →
                        </Button>
                      )}
                    </div>
                  ))}
                  {productApprovalNotifications.length > 3 && (
                    <p className="text-xs text-green-700 dark:text-green-300 mt-2">
                      +{productApprovalNotifications.length - 3} more notification(s)
                    </p>
                  )}
                </div>
                <div className="flex gap-2 mt-4">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      handleDismissApprovalCard();
                      navigate('/notifications');
                    }}
                    className="text-green-900 dark:text-green-100 border-green-300 dark:border-green-700"
                  >
                    View All Notifications
                  </Button>
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={handleDismissApprovalCard}
                className="h-8 w-8"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card className="border-l-4 border-l-blue-500 bg-gradient-to-br from-blue-50 to-blue-100/50 dark:from-blue-950/20 dark:to-blue-900/10">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-blue-900 dark:text-blue-100">Total Products</CardTitle>
            <div className="h-12 w-12 rounded-full bg-blue-500/20 flex items-center justify-center">
              <Package className="h-6 w-6 text-blue-600 dark:text-blue-400" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-blue-900 dark:text-blue-100">{isSuperUserOrAdmin ? systemInfo?.totalProducts || 0 : products.length}</div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-green-500 bg-gradient-to-br from-green-50 to-green-100/50 dark:from-green-950/20 dark:to-green-900/10">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-green-900 dark:text-green-100">Total Orders</CardTitle>
            <div className="h-12 w-12 rounded-full bg-green-500/20 flex items-center justify-center">
              <ShoppingCart className="h-6 w-6 text-green-600 dark:text-green-400" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-green-900 dark:text-green-100">{ordersToUse.length}</div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-purple-500 bg-gradient-to-br from-purple-50 to-purple-100/50 dark:from-purple-950/20 dark:to-purple-900/10">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-purple-900 dark:text-purple-100">Total Earnings</CardTitle>
            <div className="h-12 w-12 rounded-full bg-purple-500/20 flex items-center justify-center">
              <DollarSign className="h-6 w-6 text-purple-600 dark:text-purple-400" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-purple-900 dark:text-purple-100">{formatPrice(getTotalEarnings())}</div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-orange-500 bg-gradient-to-br from-orange-50 to-orange-100/50 dark:from-orange-950/20 dark:to-orange-900/10">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-orange-900 dark:text-orange-100">Pending Orders</CardTitle>
            <div className="h-12 w-12 rounded-full bg-orange-500/20 flex items-center justify-center">
              <Truck className="h-6 w-6 text-orange-600 dark:text-orange-400" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-orange-900 dark:text-orange-100">{getPendingOrders().length}</div>
          </CardContent>
        </Card>
      </div>

      {/* Tables - Side by side */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Completed Orders</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b bg-muted/50">
                    {isSuperUserOrAdmin && (
                      <th className="p-3 text-left text-sm font-semibold">Shop Name</th>
                    )}
                    <th className="p-3 text-left text-sm font-semibold">Products</th>
                    <th className="p-3 text-left text-sm font-semibold">Amount</th>
                    <th className="p-3 text-left text-sm font-semibold">Status</th>
                    <th className="p-3 text-left text-sm font-semibold">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {completedOrders.slice(0, 10).map((order) => (
                    <tr key={order.id} className="border-b hover:bg-muted/30 transition-colors">
                      {isSuperUserOrAdmin && (
                        <td className="p-3 text-sm">{getShopName(order.sellerId)}</td>
                      )}
                      <td className="p-3 text-sm text-muted-foreground max-w-xs truncate" title={getProductNames(order)}>
                        {getProductNames(order)}
                      </td>
                      <td className="p-3 text-sm">{formatPrice(order.totalAmount)}</td>
                      <td className="p-3">
                        <Badge className={getStatusBadge(order.status)}>
                          {order.status.replace('_', ' ').toUpperCase()}
                        </Badge>
                      </td>
                      <td className="p-3 text-sm text-muted-foreground">
                        {new Date(order.createdAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {completedOrders.length === 0 && (
                <p className="text-center py-8 text-muted-foreground">No completed orders</p>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Incomplete Orders</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b bg-muted/50">
                    {isSuperUserOrAdmin && (
                      <th className="p-3 text-left text-sm font-semibold">Shop Name</th>
                    )}
                    <th className="p-3 text-left text-sm font-semibold">Products</th>
                    <th className="p-3 text-left text-sm font-semibold">Amount</th>
                    <th className="p-3 text-left text-sm font-semibold">Status</th>
                    <th className="p-3 text-left text-sm font-semibold">Payment</th>
                    <th className="p-3 text-left text-sm font-semibold">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {incompleteOrders.slice(0, 10).map((order) => (
                    <tr key={order.id} className="border-b hover:bg-muted/30 transition-colors">
                      {isSuperUserOrAdmin && (
                        <td className="p-3 text-sm">{getShopName(order.sellerId)}</td>
                      )}
                      <td className="p-3 text-sm text-muted-foreground max-w-xs truncate" title={getProductNames(order)}>
                        {getProductNames(order)}
                      </td>
                      <td className="p-3 text-sm">{formatPrice(order.totalAmount)}</td>
                      <td className="p-3">
                        <Badge className={getStatusBadge(order.status)}>
                          {order.status.replace('_', ' ').toUpperCase()}
                        </Badge>
                      </td>
                      <td className="p-3">
                        <Badge variant={order.paymentStatus === 'completed' ? 'default' : 'outline'}>
                          {order.paymentStatus.toUpperCase()}
                        </Badge>
                      </td>
                      <td className="p-3 text-sm text-muted-foreground">
                        {new Date(order.createdAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {incompleteOrders.length === 0 && (
                <p className="text-center py-8 text-muted-foreground">No incomplete orders</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Sales Over Time and Overview Statistics - Same Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Sales Over Time</CardTitle>
          </CardHeader>
          <CardContent>
            {salesData.length === 0 ? (
              <div className="flex items-center justify-center h-[300px] text-muted-foreground">
                <p>No sales data available</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={salesData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip formatter={(value: any) => formatPrice(value)} />
                  <Legend />
                  <Line 
                    type="monotone" 
                    dataKey="value" 
                    stroke="#8884d8" 
                    name="Sales (GHS)"
                    strokeWidth={2}
                    dot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Overview Statistics</CardTitle>
          </CardHeader>
          <CardContent>
            {barChartData.length === 0 ? (
              <div className="flex items-center justify-center h-[300px] text-muted-foreground">
                <p>No data available</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={barChartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="value" name="Count">
                    {barChartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Orders and Quick Actions - Same Row */}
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

      {/* Pie Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Order Status Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            {orderStatusData.length === 0 ? (
              <div className="flex items-center justify-center h-[300px] text-muted-foreground">
                <p>No order data available</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={orderStatusData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, percent }) => `${name}: ${percent ? (percent * 100).toFixed(0) : 0}%`}
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {orderStatusData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Payment Status Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            {paymentStatusData.length === 0 ? (
              <div className="flex items-center justify-center h-[300px] text-muted-foreground">
                <p>No payment data available</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={paymentStatusData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, percent }) => `${name}: ${percent ? (percent * 100).toFixed(0) : 0}%`}
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {paymentStatusData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      <footer className="mt-12 border-t pt-6">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4 text-sm text-muted-foreground">
          <div className="flex items-center gap-4">
            <span>© {new Date().getFullYear()} Amansan-Shop. All rights reserved.</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-2">
              <Database className="h-4 w-4" />
              System Status: <span className="text-green-500 font-semibold">Online</span>
            </span>
            {systemInfo && (
              <span>Last Sync: {new Date(systemInfo.timestamp).toLocaleTimeString()}</span>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Dashboard;
