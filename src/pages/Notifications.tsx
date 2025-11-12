import React, { useState, useEffect } from 'react';
import { Bell, Plus, Trash2, Calendar, ShoppingCart, Package, HelpCircle } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { NotificationService, Notification } from '../services/notificationService';
import { OrderService } from '../services/orderService';
import { ProductService } from '../services/productService';
import { SupportService } from '../services/supportService';
import { Card, CardContent } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../components/ui/dialog';
import { Badge } from '../components/ui/badge';

interface SystemNotification {
  id: string;
  title: string;
  message: string;
  type: 'new_order' | 'pending_product' | 'new_support_ticket' | 'system';
  createdAt: Date;
  data?: any;
}

const Notifications: React.FC = () => {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [systemNotifications, setSystemNotifications] = useState<SystemNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    message: '',
    type: 'promotion' as Notification['type'],
    targetAudience: 'all' as 'all' | 'buyers' | 'sellers',
    expiresAt: '',
  });

  const isSuperUserOrAdmin = user && (user.sellerRole === 'super_user' || user.sellerRole === 'admin');

  useEffect(() => {
    if (user?.id) {
      loadNotifications();
      loadSystemNotifications();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const loadNotifications = async () => {
    try {
      setLoading(true);
      const userNotifications = await NotificationService.getUserNotifications(user!.id);
      setNotifications(userNotifications);
    } catch (error) {
      console.error('Error loading notifications:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadSystemNotifications = async () => {
    if (!user) return;
    try {
      const systemNotifs: SystemNotification[] = [];

      if (isSuperUserOrAdmin) {
        // Load pending products
        const pendingProducts = await ProductService.getPendingProducts();
        if (pendingProducts.length > 0) {
          systemNotifs.push({
            id: 'pending_products',
            title: 'Pending Product Approvals',
            message: `You have ${pendingProducts.length} product(s) waiting for approval`,
            type: 'pending_product',
            createdAt: new Date(),
            data: { count: pendingProducts.length },
          });
        }

        // Load new support tickets
        const allTickets = await SupportService.getAllTickets();
        const newTickets = allTickets.filter(t => 
          t.status === 'open' && 
          new Date(t.createdAt).getTime() > Date.now() - 24 * 60 * 60 * 1000
        );
        if (newTickets.length > 0) {
          systemNotifs.push({
            id: 'new_support_tickets',
            title: 'New Support Tickets',
            message: `You have ${newTickets.length} new support ticket(s)`,
            type: 'new_support_ticket',
            createdAt: new Date(),
            data: { count: newTickets.length },
          });
        }
      } else {
        // Load new orders for normal sellers
        const orders = await OrderService.getOrdersBySeller(user.id);
        const newOrders = orders.filter(o => 
          new Date(o.createdAt).getTime() > Date.now() - 24 * 60 * 60 * 1000
        );
        if (newOrders.length > 0) {
          systemNotifs.push({
            id: 'new_orders',
            title: 'New Orders',
            message: `You have ${newOrders.length} new order(s)`,
            type: 'new_order',
            createdAt: new Date(),
            data: { count: newOrders.length },
          });
        }
      }

      setSystemNotifications(systemNotifs);
    } catch (error) {
      console.error('Error loading system notifications:', error);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await NotificationService.createNotification({
        ...formData,
        createdBy: user!.id,
        expiresAt: formData.expiresAt ? new Date(formData.expiresAt) : undefined,
      });
      setIsDialogOpen(false);
      setFormData({
        title: '',
        message: '',
        type: 'promotion',
        targetAudience: 'all',
        expiresAt: '',
      });
      loadNotifications();
    } catch (error) {
      console.error('Error creating notification:', error);
      alert('Failed to create notification');
    }
  };

  const handleDelete = async (id: string) => {
    if (window.confirm('Are you sure you want to delete this notification?')) {
      try {
        await NotificationService.deleteNotification(id);
        loadNotifications();
      } catch (error) {
        console.error('Error deleting notification:', error);
        alert('Failed to delete notification');
      }
    }
  };

  const getTypeColor = (type: string) => {
    const colors: Record<string, string> = {
      order_update: 'bg-blue-500',
      payment: 'bg-green-500',
      promotion: 'bg-yellow-500',
      system: 'bg-gray-500',
      seller_announcement: 'bg-purple-500',
      product_approval: 'bg-green-600',
    };
    return colors[type] || 'bg-gray-500';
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
        <div className="flex items-center gap-2">
          <Bell className="h-8 w-8" />
          <h1 className="text-3xl font-bold">Notifications</h1>
        </div>
        {user && (user.sellerRole === 'super_user' || user.sellerRole === 'admin') && (
          <Button onClick={() => setIsDialogOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Create Notification
          </Button>
        )}
      </div>

      {systemNotifications.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-xl font-semibold">System Notifications</h2>
          {systemNotifications.map((notif) => (
            <Card key={notif.id} className="border-l-4 border-l-blue-500">
              <CardContent className="p-4">
                <div className="flex items-start gap-4">
                  {notif.type === 'new_order' && <ShoppingCart className="h-5 w-5 text-blue-500 mt-1" />}
                  {notif.type === 'pending_product' && <Package className="h-5 w-5 text-yellow-500 mt-1" />}
                  {notif.type === 'new_support_ticket' && <HelpCircle className="h-5 w-5 text-red-500 mt-1" />}
                  <div className="flex-1">
                    <h3 className="font-semibold">{notif.title}</h3>
                    <p className="text-sm text-muted-foreground mt-1">{notif.message}</p>
                    <span className="text-xs text-muted-foreground">
                      {new Date(notif.createdAt).toLocaleString()}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <div className="space-y-4">
        <h2 className="text-xl font-semibold">User Notifications</h2>
        {notifications.length === 0 ? (
          <Card>
            <CardContent className="p-12 text-center">
              <Bell className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground mb-4">No notifications created yet</p>
              {isSuperUserOrAdmin && (
                <Button onClick={() => setIsDialogOpen(true)}>
                  <Plus className="h-4 w-4 mr-2" />
                  Create Your First Notification
                </Button>
              )}
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {notifications.map((notification) => (
              <Card key={notification.id}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-4 flex-1">
                      <Badge className={getTypeColor(notification.type)} />
                      <div className="flex-1">
                        <div className="flex items-center justify-between mb-2">
                          <h3 className="font-semibold">{notification.title}</h3>
                          <div className="flex items-center gap-2">
                            {!notification.isRead && (
                              <Badge variant="default" className="bg-blue-500 text-white text-xs">
                                New
                              </Badge>
                            )}
                            <span className="text-sm text-muted-foreground">
                              {new Date(notification.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                        </div>
                        <p className="text-sm text-muted-foreground mb-2">{notification.message}</p>
                        <div className="flex items-center gap-4 text-xs text-muted-foreground">
                          <span>Type: {notification.type.replace('_', ' ')}</span>
                          {notification.expiresAt && (
                            <span className="flex items-center gap-1">
                              <Calendar className="h-3 w-3" />
                              Expires: {new Date(notification.expiresAt).toLocaleDateString()}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {!notification.isRead && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={async () => {
                            try {
                              await NotificationService.markAsRead(notification.id, user!.id);
                              await loadNotifications();
                            } catch (error) {
                              console.error('Error marking notification as read:', error);
                            }
                          }}
                        >
                          Mark as Read
                        </Button>
                      )}
                      {user && (user.sellerRole === 'super_user' || user.sellerRole === 'admin') && notification.createdBy === user.id && (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(notification.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Create Notification</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label htmlFor="title">Title</Label>
              <Input
                id="title"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                required
                placeholder="Enter notification title"
              />
            </div>
            <div>
              <Label htmlFor="message">Message</Label>
              <textarea
                id="message"
                value={formData.message}
                onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                required
                className="w-full min-h-[120px] px-3 py-2 text-sm rounded-md border border-input bg-background"
                placeholder="Enter notification message"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="type">Type</Label>
                <Select
                  value={formData.type}
                  onValueChange={(v: Notification['type']) => setFormData({ ...formData, type: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="promotion">Promotion</SelectItem>
                    <SelectItem value="seller_announcement">Announcement</SelectItem>
                    <SelectItem value="system">System</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="audience">Target Audience</Label>
                <Select
                  value={formData.targetAudience}
                  onValueChange={(v: 'all' | 'buyers' | 'sellers') => setFormData({ ...formData, targetAudience: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Users</SelectItem>
                    <SelectItem value="buyers">Buyers Only</SelectItem>
                    <SelectItem value="sellers">Sellers Only</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label htmlFor="expiresAt">Expires At (Optional)</Label>
              <Input
                id="expiresAt"
                type="datetime-local"
                value={formData.expiresAt}
                onChange={(e) => setFormData({ ...formData, expiresAt: e.target.value })}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Create Notification</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Notifications;
