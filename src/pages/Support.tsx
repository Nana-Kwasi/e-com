import React, { useState, useEffect } from 'react';
import { HelpCircle, MessageSquare, Send, Store, Package, User, AlertCircle, CheckCircle, Clock } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { SupportService } from '../services/supportService';
import { SupportTicket } from '../types';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { Textarea } from '../components/ui/textarea';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../components/ui/dialog';
import { Tabs, TabsList, TabsTrigger } from '../components/ui/tabs';
import { ProductService } from '../services/productService';
import { Product } from '../types';

const Support: React.FC = () => {
  const { user } = useAuth();
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [allTickets, setAllTickets] = useState<SupportTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [responseMessages, setResponseMessages] = useState<Record<string, string>>({});
  const [groupBy, setGroupBy] = useState<'shop' | 'product' | 'none'>('none');
  const [products, setProducts] = useState<Product[]>([]);
  const [showTicketTypeDialog, setShowTicketTypeDialog] = useState(false);
  const [ticketType, setTicketType] = useState<'new' | 'old'>('new');
  const [oldTickets, setOldTickets] = useState<SupportTicket[]>([]);
  const [selectedOldTicket, setSelectedOldTicket] = useState<string>('');

  const isSuperUserOrAdmin = user && (user.sellerRole === 'super_user' || user.sellerRole === 'admin');

  const [formData, setFormData] = useState({
    subject: '',
    message: '',
    category: 'product_approval' as 'product_approval' | 'technical' | 'payment' | 'other',
    productId: '',
    priority: 'medium' as 'low' | 'medium' | 'high' | 'urgent',
  });

  useEffect(() => {
    if (user) {
      loadTickets();
      if (isSuperUserOrAdmin) {
        loadAllTickets();
      }
      if (!isSuperUserOrAdmin) {
        loadProducts();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, isSuperUserOrAdmin]);

  const loadTickets = async () => {
    try {
      setLoading(true);
      if (user) {
        const userTickets = await SupportService.getTicketsBySeller(user.id);
        setTickets(userTickets);
        // Load old/resolved tickets for reopening
        const resolvedTickets = userTickets.filter(t => 
          t.status === 'resolved' || t.status === 'closed'
        );
        setOldTickets(resolvedTickets);
      }
    } catch (error) {
      console.error('Error loading tickets:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadAllTickets = async () => {
    try {
      const all = await SupportService.getAllTickets();
      setAllTickets(all);
    } catch (error) {
      console.error('Error loading all tickets:', error);
    }
  };

  const loadProducts = async () => {
    try {
      if (user) {
        const sellerProducts = await ProductService.getProductsBySeller(user.id);
        setProducts(sellerProducts);
      }
    } catch (error) {
      console.error('Error loading products:', error);
    }
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    try {
      const product = formData.productId ? products.find(p => p.id === formData.productId) : null;
      
      const ticketData: any = {
        sellerId: user.id,
        sellerName: user.name,
        shopName: (user as any).businessName || user.name,
        subject: formData.subject,
        message: formData.message,
        status: 'open',
        priority: formData.priority,
        category: formData.category,
      };
      
      // Only include productId and productName if they exist
      if (formData.productId) {
        ticketData.productId = formData.productId;
      }
      if (product?.title) {
        ticketData.productName = product.title;
      }
      
      await SupportService.createTicket(ticketData);

      setFormData({
        subject: '',
        message: '',
        category: 'product_approval',
        productId: '',
        priority: 'medium',
      });
      setIsDialogOpen(false);
      await loadTickets();
      alert('Support ticket created successfully!');
    } catch (error) {
      console.error('Error creating ticket:', error);
      alert('Failed to create support ticket');
    }
  };

  const handleAddResponse = async (ticketId: string) => {
    const message = responseMessages[ticketId]?.trim();
    if (!user || !message) return;

    const ticket = tickets.find(t => t.id === ticketId) || allTickets.find(t => t.id === ticketId);
    if (!ticket) return;

    // Check if seller has exceeded message limit on resolved tickets
    if (!isSuperUserOrAdmin && (ticket.status === 'resolved' || ticket.status === 'closed')) {
      const sellerMessageCount = ticket.sellerMessageCount || 0;
      if (sellerMessageCount >= 3) {
        alert('You have reached the maximum limit of 3 feedback messages for this resolved ticket. Please create a new ticket if you need further assistance.');
        return;
      }
    }

    // Prevent admin from responding after resolving
    if (isSuperUserOrAdmin && (ticket.status === 'resolved' || ticket.status === 'closed')) {
      alert('This ticket has been resolved. You cannot send messages to resolved tickets.');
      return;
    }

    try {
      await SupportService.addResponse(ticketId, {
        ticketId,
        userId: user.id,
        userName: user.name,
        userRole: isSuperUserOrAdmin ? (user.sellerRole === 'super_user' ? 'super_user' : 'admin') : 'seller',
        message,
      });

      setResponseMessages({ ...responseMessages, [ticketId]: '' });
      await loadTickets();
      if (isSuperUserOrAdmin) {
        await loadAllTickets();
      }
    } catch (error) {
      console.error('Error adding response:', error);
      alert('Failed to add response');
    }
  };

  const handleUpdateStatus = async (ticketId: string, status: SupportTicket['status']) => {
    if (!user) return;

    try {
      await SupportService.updateTicketStatus(ticketId, status, user.id);
      await loadTickets();
      if (isSuperUserOrAdmin) {
        await loadAllTickets();
      }
    } catch (error) {
      console.error('Error updating ticket status:', error);
      alert('Failed to update ticket status');
    }
  };

  const handleReopenTicket = async (ticketId: string) => {
    if (!user) return;

    try {
      await SupportService.reopenTicket(ticketId);
      await loadTickets();
      if (isSuperUserOrAdmin) {
        await loadAllTickets();
      }
      alert('Ticket reopened successfully!');
      setShowTicketTypeDialog(false);
      setSelectedOldTicket('');
      setTicketType('new');
    } catch (error) {
      console.error('Error reopening ticket:', error);
      alert('Failed to reopen ticket');
    }
  };

  const handleTicketTypeSelection = () => {
    if (ticketType === 'old') {
      if (!selectedOldTicket) {
        alert('Please select a ticket to reopen');
        return;
      }
      handleReopenTicket(selectedOldTicket);
    } else {
      setShowTicketTypeDialog(false);
      setIsDialogOpen(true);
    }
  };

  const groupedByShop = () => {
    const grouped: Record<string, SupportTicket[]> = {};
    allTickets.forEach(ticket => {
      const key = ticket.shopName || 'Unknown Shop';
      if (!grouped[key]) {
        grouped[key] = [];
      }
      grouped[key].push(ticket);
    });
    return grouped;
  };

  const groupedByProduct = () => {
    const grouped: Record<string, SupportTicket[]> = {};
    allTickets.forEach(ticket => {
      if (ticket.productId && ticket.productName) {
        const key = `${ticket.productName} (${ticket.sellerName})`;
        if (!grouped[key]) {
          grouped[key] = [];
        }
        grouped[key].push(ticket);
      }
    });
    return grouped;
  };

  const getStatusBadge = (status: SupportTicket['status']) => {
    const variants: Record<SupportTicket['status'], any> = {
      open: { variant: 'default' as const, icon: AlertCircle, text: 'Open' },
      in_progress: { variant: 'secondary' as const, icon: Clock, text: 'In Progress' },
      resolved: { variant: 'outline' as const, icon: CheckCircle, text: 'Resolved' },
      closed: { variant: 'outline' as const, icon: CheckCircle, text: 'Closed' },
      reopened: { variant: 'secondary' as const, icon: AlertCircle, text: 'Reopened' },
    };
    return variants[status] || variants.open;
  };

  const ticketsToDisplay = isSuperUserOrAdmin ? allTickets : tickets;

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
          <HelpCircle className="h-8 w-8" />
          <h1 className="text-3xl font-bold">Support & Help</h1>
        </div>
        {!isSuperUserOrAdmin && (
          <Button onClick={() => setShowTicketTypeDialog(true)}>
            <MessageSquare className="h-4 w-4 mr-2" />
            Create Ticket
          </Button>
        )}
      </div>

      {isSuperUserOrAdmin && (
        <Card>
          <CardHeader>
            <CardTitle>Group Tickets By</CardTitle>
          </CardHeader>
          <CardContent>
            <Tabs value={groupBy} onValueChange={(v) => setGroupBy(v as 'shop' | 'product' | 'none')}>
              <TabsList>
                <TabsTrigger value="none">All Tickets</TabsTrigger>
                <TabsTrigger value="shop">
                  <Store className="h-4 w-4 mr-2" />
                  Shop Name
                </TabsTrigger>
                <TabsTrigger value="product">
                  <Package className="h-4 w-4 mr-2" />
                  Product Name
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </CardContent>
        </Card>
      )}

      {isSuperUserOrAdmin && groupBy === 'shop' ? (
        <div className="space-y-6">
          {Object.entries(groupedByShop()).map(([shopName, shopTickets]) => (
            <Card key={shopName}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Store className="h-5 w-5" />
                  {shopName} ({shopTickets.length} tickets)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {shopTickets.map((ticket) => (
                    <Card key={ticket.id} className="border-l-4 border-l-blue-500">
                      <CardHeader>
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <CardTitle className="text-lg">{ticket.subject}</CardTitle>
                            <p className="text-sm text-muted-foreground mt-1">
                              {ticket.productName && (
                                <span className="flex items-center gap-1">
                                  <Package className="h-3 w-3" />
                                  {ticket.productName}
                                </span>
                              )}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge {...getStatusBadge(ticket.status)}>
                              {getStatusBadge(ticket.status).text}
                            </Badge>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div>
                          <p className="text-sm font-semibold mb-1">Message:</p>
                          <p className="text-sm text-muted-foreground">{ticket.message}</p>
                        </div>

                        {ticket.responses && ticket.responses.length > 0 && (
                          <div>
                            <p className="text-sm font-semibold mb-2">Responses:</p>
                            <div className="space-y-2">
                              {ticket.responses.map((response) => (
                                <div key={response.id} className="p-3 bg-muted rounded-lg">
                                  <div className="flex items-center justify-between mb-1">
                                    <span className="text-sm font-semibold">{response.userName}</span>
                                    <span className="text-xs text-muted-foreground">
                                      {new Date(response.createdAt).toLocaleString()}
                                    </span>
                                  </div>
                                  <p className="text-sm">{response.message}</p>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        <div className="flex gap-2">
                          <Input
                            placeholder="Type your response..."
                            value={responseMessages[ticket.id] || ''}
                            onChange={(e) => setResponseMessages({ ...responseMessages, [ticket.id]: e.target.value })}
                            onKeyPress={(e) => {
                              if (e.key === 'Enter' && e.ctrlKey) {
                                handleAddResponse(ticket.id);
                              }
                            }}
                          />
                          <Button onClick={() => handleAddResponse(ticket.id)}>
                            <Send className="h-4 w-4" />
                          </Button>
                        </div>

                        <div className="flex gap-2">
                          {ticket.status !== 'resolved' && ticket.status !== 'closed' && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleUpdateStatus(ticket.id, 'resolved')}
                            >
                              Mark as Resolved
                            </Button>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : isSuperUserOrAdmin && groupBy === 'product' ? (
        <div className="space-y-6">
          {Object.entries(groupedByProduct()).map(([productKey, productTickets]) => (
            <Card key={productKey}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Package className="h-5 w-5" />
                  {productKey} ({productTickets.length} tickets)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {productTickets.map((ticket) => (
                    <Card key={ticket.id} className="border-l-4 border-l-blue-500">
                      <CardHeader>
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <CardTitle className="text-lg">{ticket.subject}</CardTitle>
                            <p className="text-sm text-muted-foreground mt-1">
                              <span className="flex items-center gap-1">
                                <Store className="h-3 w-3" />
                                {ticket.shopName}
                              </span>
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge {...getStatusBadge(ticket.status)}>
                              {getStatusBadge(ticket.status).text}
                            </Badge>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div>
                          <p className="text-sm font-semibold mb-1">Message:</p>
                          <p className="text-sm text-muted-foreground">{ticket.message}</p>
                        </div>

                        {ticket.responses && ticket.responses.length > 0 && (
                          <div>
                            <p className="text-sm font-semibold mb-2">Responses:</p>
                            <div className="space-y-2">
                              {ticket.responses.map((response) => (
                                <div key={response.id} className="p-3 bg-muted rounded-lg">
                                  <div className="flex items-center justify-between mb-1">
                                    <span className="text-sm font-semibold">{response.userName}</span>
                                    <span className="text-xs text-muted-foreground">
                                      {new Date(response.createdAt).toLocaleString()}
                                    </span>
                                  </div>
                                  <p className="text-sm">{response.message}</p>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        <div className="flex gap-2">
                          <Input
                            placeholder="Type your response..."
                            value={responseMessages[ticket.id] || ''}
                            onChange={(e) => setResponseMessages({ ...responseMessages, [ticket.id]: e.target.value })}
                            onKeyPress={(e) => {
                              if (e.key === 'Enter' && e.ctrlKey) {
                                handleAddResponse(ticket.id);
                              }
                            }}
                          />
                          <Button onClick={() => handleAddResponse(ticket.id)}>
                            <Send className="h-4 w-4" />
                          </Button>
                        </div>

                        <div className="flex gap-2">
                          {ticket.status !== 'resolved' && ticket.status !== 'closed' && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleUpdateStatus(ticket.id, 'resolved')}
                            >
                              Mark as Resolved
                            </Button>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {ticketsToDisplay.length === 0 ? (
            <Card>
              <CardContent className="p-12 text-center">
                <HelpCircle className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
                <p className="text-lg font-semibold mb-2">No Support Tickets</p>
                <p className="text-muted-foreground">
                  {isSuperUserOrAdmin
                    ? 'No support tickets found.'
                    : 'You haven\'t created any support tickets yet.'}
                </p>
              </CardContent>
            </Card>
          ) : (
            ticketsToDisplay.map((ticket) => (
              <Card key={ticket.id} className="border-l-4 border-l-blue-500">
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <CardTitle className="text-lg">{ticket.subject}</CardTitle>
                      <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground">
                        {ticket.shopName && (
                          <span className="flex items-center gap-1">
                            <Store className="h-3 w-3" />
                            {ticket.shopName}
                          </span>
                        )}
                        {ticket.productName && (
                          <span className="flex items-center gap-1">
                            <Package className="h-3 w-3" />
                            {ticket.productName}
                          </span>
                        )}
                        <span className="flex items-center gap-1">
                          <User className="h-3 w-3" />
                          {ticket.sellerName}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge {...getStatusBadge(ticket.status)}>
                        {getStatusBadge(ticket.status).text}
                      </Badge>
                      <Badge variant="outline">{ticket.priority}</Badge>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <p className="text-sm font-semibold mb-1">Message:</p>
                    <p className="text-sm text-muted-foreground">{ticket.message}</p>
                  </div>

                  {ticket.responses && ticket.responses.length > 0 && (
                    <div>
                      <p className="text-sm font-semibold mb-2">Responses:</p>
                      <div className="space-y-2">
                        {ticket.responses.map((response) => (
                          <div key={response.id} className="p-3 bg-muted rounded-lg">
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-sm font-semibold">{response.userName}</span>
                              <span className="text-xs text-muted-foreground">
                                {new Date(response.createdAt).toLocaleString()}
                              </span>
                            </div>
                            <p className="text-sm">{response.message}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {isSuperUserOrAdmin && ticket.status !== 'resolved' && ticket.status !== 'closed' && (
                    <div className="flex gap-2">
                      <Input
                        placeholder="Type your response..."
                        value={responseMessages[ticket.id] || ''}
                        onChange={(e) => setResponseMessages({ ...responseMessages, [ticket.id]: e.target.value })}
                        onKeyPress={(e) => {
                          if (e.key === 'Enter' && e.ctrlKey) {
                            handleAddResponse(ticket.id);
                          }
                        }}
                      />
                      <Button onClick={() => handleAddResponse(ticket.id)}>
                        <Send className="h-4 w-4" />
                      </Button>
                    </div>
                  )}

                  {!isSuperUserOrAdmin && (
                    <div className="space-y-2">
                      {(ticket.status === 'open' || ticket.status === 'in_progress' || ticket.status === 'reopened' || 
                        (ticket.status === 'resolved' && (ticket.sellerMessageCount || 0) < 3) ||
                        (ticket.status === 'closed' && (ticket.sellerMessageCount || 0) < 3)) && (
                        <div className="flex gap-2">
                          <Input
                            placeholder="Type your response..."
                            value={responseMessages[ticket.id] || ''}
                            onChange={(e) => setResponseMessages({ ...responseMessages, [ticket.id]: e.target.value })}
                            onKeyPress={(e) => {
                              if (e.key === 'Enter' && e.ctrlKey) {
                                handleAddResponse(ticket.id);
                              }
                            }}
                          />
                          <Button onClick={() => handleAddResponse(ticket.id)}>
                            <Send className="h-4 w-4" />
                          </Button>
                        </div>
                      )}
                      {(ticket.status === 'resolved' || ticket.status === 'closed') && (
                        <p className="text-xs text-muted-foreground">
                          Feedback messages remaining: {3 - (ticket.sellerMessageCount || 0)}/3
                        </p>
                      )}
                    </div>
                  )}

                  {isSuperUserOrAdmin && (
                    <div className="flex gap-2">
                      {ticket.status !== 'resolved' && ticket.status !== 'closed' && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleUpdateStatus(ticket.id, 'resolved')}
                        >
                          Mark as Resolved
                        </Button>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}

      <Dialog open={showTicketTypeDialog} onOpenChange={setShowTicketTypeDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create or Reopen Ticket</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Select Option</Label>
              <Select value={ticketType} onValueChange={(v) => setTicketType(v as 'new' | 'old')}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="new">Create New Ticket</SelectItem>
                  <SelectItem value="old">Reopen Old Ticket</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {ticketType === 'old' && (
              <div>
                <Label>Select Ticket to Reopen</Label>
                {oldTickets.length === 0 ? (
                  <p className="text-sm text-muted-foreground mt-2">No resolved tickets available to reopen.</p>
                ) : (
                  <Select value={selectedOldTicket} onValueChange={setSelectedOldTicket}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a ticket" />
                    </SelectTrigger>
                    <SelectContent>
                      {oldTickets.map((ticket) => (
                        <SelectItem key={ticket.id} value={ticket.id}>
                          {ticket.subject} - {ticket.status} ({new Date(ticket.createdAt).toLocaleDateString()})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
            )}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => {
                setShowTicketTypeDialog(false);
                setTicketType('new');
                setSelectedOldTicket('');
              }}>
                Cancel
              </Button>
              <Button onClick={handleTicketTypeSelection} disabled={ticketType === 'old' && !selectedOldTicket}>
                {ticketType === 'old' ? 'Reopen Ticket' : 'Continue'}
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Create Support Ticket</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateTicket} className="space-y-4">
            <div>
              <Label htmlFor="category">Category *</Label>
              <Select
                value={formData.category}
                onValueChange={(value) => setFormData({ ...formData, category: value as any })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="product_approval">Product Approval</SelectItem>
                  <SelectItem value="technical">Technical Issue</SelectItem>
                  <SelectItem value="payment">Payment Issue</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {formData.category === 'product_approval' && (
              <div>
                <Label htmlFor="productId">Product (Optional)</Label>
                <Select
                  value={formData.productId || undefined}
                  onValueChange={(value) => setFormData({ ...formData, productId: value === 'none' ? '' : value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select a product" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    {products.map((product) => (
                      <SelectItem key={product.id} value={product.id}>
                        {product.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div>
              <Label htmlFor="subject">Subject *</Label>
              <Input
                id="subject"
                required
                value={formData.subject}
                onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                placeholder="Brief description of your issue"
              />
            </div>

            <div>
              <Label htmlFor="message">Message *</Label>
              <Textarea
                id="message"
                required
                value={formData.message}
                onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setFormData({ ...formData, message: e.target.value })}
                placeholder="Describe your issue in detail..."
                className="min-h-[150px]"
              />
            </div>

            <div>
              <Label htmlFor="priority">Priority</Label>
              <Select
                value={formData.priority}
                onValueChange={(value) => setFormData({ ...formData, priority: value as any })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="urgent">Urgent</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Create Ticket</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Support;
