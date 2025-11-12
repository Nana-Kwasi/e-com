import React, { useState, useEffect } from 'react';
import { CheckCircle, XCircle, AlertTriangle, Package, Store, Clock, MoreVertical, Eye } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { ProductService } from '../services/productService';
import { Product } from '../types';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { Textarea } from '../components/ui/textarea';
import { Label } from '../components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../components/ui/dialog';
import { UserService } from '../services/userService';
import { NotificationService } from '../services/notificationService';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../components/ui/dropdown-menu';

const ProductApprovals: React.FC = () => {
  const { user } = useAuth();
  const [pendingProducts, setPendingProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isViewDialogOpen, setIsViewDialogOpen] = useState(false);
  const [approvalNote, setApprovalNote] = useState('');
  const [actionType, setActionType] = useState<'approve' | 'reject' | 'suspend' | null>(null);
  const [sellerMap, setSellerMap] = useState<Map<string, string>>(new Map());

  useEffect(() => {
    if (user) {
      loadPendingProducts();
    }
  }, [user]);

  const loadPendingProducts = async () => {
    try {
      setLoading(true);
      const products = await ProductService.getPendingProducts();
      setPendingProducts(products);

      // Load seller names
      const uniqueSellerIds = Array.from(new Set(products.map(p => p.sellerId)));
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
      console.error('Error loading pending products:', error);
      alert('Error loading pending products. Please check the console for details.');
    } finally {
      setLoading(false);
    }
  };

  const getShopName = (sellerId: string) => {
    return sellerMap.get(sellerId) || 'Loading...';
  };

  const handleApprove = (product: Product) => {
    setSelectedProduct(product);
    setActionType('approve');
    setApprovalNote('');
    setIsDialogOpen(true);
  };

  const handleReject = (product: Product) => {
    setSelectedProduct(product);
    setActionType('reject');
    setApprovalNote('');
    setIsDialogOpen(true);
  };

  const handleSuspend = (product: Product) => {
    setSelectedProduct(product);
    setActionType('suspend');
    setApprovalNote('');
    setIsDialogOpen(true);
  };

  const handleView = (product: Product) => {
    setSelectedProduct(product);
    setIsViewDialogOpen(true);
  };

  const handleSubmitAction = async () => {
    if (!selectedProduct || !actionType || !user) return;

    try {
      await ProductService.updateProductApproval(
        selectedProduct.id,
        actionType === 'approve' ? 'approved' : actionType === 'reject' ? 'rejected' : 'suspended',
        user.id,
        approvalNote || undefined
      );

      // Send notification to seller
      try {
        if (actionType === 'approve') {
          await NotificationService.createNotification({
            userId: selectedProduct.sellerId,
            title: 'Product Approved',
            message: `Your product "${selectedProduct.title}" has been approved and is now live on the platform.`,
            type: 'product_approval',
            targetAudience: [selectedProduct.sellerId],
            isRead: false,
            data: { productId: selectedProduct.id, productTitle: selectedProduct.title },
          });
        } else if (actionType === 'reject') {
          await NotificationService.createNotification({
            userId: selectedProduct.sellerId,
            title: 'Product Rejected',
            message: `Your product "${selectedProduct.title}" has been rejected.${approvalNote ? ` Reason: ${approvalNote}` : ''}`,
            type: 'product_approval',
            targetAudience: [selectedProduct.sellerId],
            isRead: false,
            data: { productId: selectedProduct.id, productTitle: selectedProduct.title },
          });
        } else {
          await NotificationService.createNotification({
            userId: selectedProduct.sellerId,
            title: 'Product Suspended',
            message: `Your product "${selectedProduct.title}" has been suspended.${approvalNote ? ` Reason: ${approvalNote}` : ''}`,
            type: 'product_approval',
            targetAudience: [selectedProduct.sellerId],
            isRead: false,
            data: { productId: selectedProduct.id, productTitle: selectedProduct.title },
          });
        }
      } catch (notifError) {
        console.error('Error sending notification:', notifError);
      }

      setIsDialogOpen(false);
      setSelectedProduct(null);
      setActionType(null);
      setApprovalNote('');
      await loadPendingProducts();
    } catch (error) {
      console.error('Error updating product approval:', error);
      alert('Failed to update product approval');
    }
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('en-GH', { style: 'currency', currency: 'GHS' }).format(price);
  };

  const getTimeSinceCreation = (createdAt: Date) => {
    const now = new Date();
    const diff = now.getTime() - createdAt.getTime();
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const days = Math.floor(hours / 24);
    
    if (days > 0) {
      return `${days} day${days > 1 ? 's' : ''} ago`;
    }
    return `${hours} hour${hours > 1 ? 's' : ''} ago`;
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
          <Package className="h-8 w-8" />
          <h1 className="text-3xl font-bold">Product Approvals</h1>
        </div>
        <Badge variant="secondary" className="text-sm">
          {pendingProducts.length} Pending
        </Badge>
      </div>

      {pendingProducts.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center">
            <CheckCircle className="h-16 w-16 text-green-500 mx-auto mb-4" />
            <p className="text-lg font-semibold mb-2">All Clear!</p>
            <p className="text-muted-foreground">No products pending approval.</p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Pending Products</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b bg-muted">
                    <th className="p-3 text-left font-semibold">Product</th>
                    <th className="p-3 text-left font-semibold">Shop Name</th>
                    <th className="p-3 text-left font-semibold">Price</th>
                    <th className="p-3 text-left font-semibold">Category</th>
                    <th className="p-3 text-left font-semibold">Stock</th>
                    <th className="p-3 text-left font-semibold">Submitted</th>
                    <th className="p-3 text-left font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pendingProducts.map((product) => (
                    <tr key={product.id} className="border-b hover:bg-muted/50">
                      <td className="p-3">
                        <div className="flex items-center gap-3">
                          {product.images && product.images.length > 0 && (
                            <img
                              src={product.images[0]}
                              alt={product.title}
                              className="w-12 h-12 object-cover rounded-md"
                            />
                          )}
                          <div>
                            <p className="font-semibold">{product.title}</p>
                            <p className="text-sm text-muted-foreground line-clamp-1">{product.description}</p>
                          </div>
                        </div>
                      </td>
                      <td className="p-3">
                        <div className="flex items-center gap-2">
                          <Store className="h-4 w-4 text-muted-foreground" />
                          <span>{getShopName(product.sellerId)}</span>
                        </div>
                      </td>
                      <td className="p-3 font-semibold">{formatPrice(product.price)}</td>
                      <td className="p-3">
                        <Badge variant="outline">{product.category}</Badge>
                      </td>
                      <td className="p-3">{product.stock}</td>
                      <td className="p-3">
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <Clock className="h-4 w-4" />
                          {getTimeSinceCreation(product.createdAt)}
                        </div>
                      </td>
                      <td className="p-3">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon">
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => handleView(product)}>
                              <Eye className="h-4 w-4 mr-2" />
                              View
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleApprove(product)} className="text-green-600">
                              <CheckCircle className="h-4 w-4 mr-2" />
                              Approve
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleSuspend(product)} className="text-orange-600">
                              <AlertTriangle className="h-4 w-4 mr-2" />
                              Suspend
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleReject(product)} className="text-red-600">
                              <XCircle className="h-4 w-4 mr-2" />
                              Reject
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Action Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {actionType === 'approve' && 'Approve Product'}
              {actionType === 'reject' && 'Reject Product'}
              {actionType === 'suspend' && 'Suspend Product'}
            </DialogTitle>
          </DialogHeader>
          {selectedProduct && (
            <div className="space-y-4">
              <div>
                <p className="text-sm font-semibold mb-1">Product:</p>
                <p className="text-sm text-muted-foreground">{selectedProduct.title}</p>
              </div>
              <div>
                <Label htmlFor="approvalNote">
                  {actionType === 'approve' ? 'Approval Note (Optional)' : 'Reason (Required)'}
                </Label>
                <Textarea
                  id="approvalNote"
                  value={approvalNote}
                  onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setApprovalNote(e.target.value)}
                  placeholder={
                    actionType === 'approve'
                      ? 'Add any notes about this approval...'
                      : 'Please provide a reason for rejection/suspension...'
                  }
                  className="min-h-[100px]"
                  required={actionType !== 'approve'}
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleSubmitAction}
              className={
                actionType === 'approve'
                  ? 'bg-green-600 hover:bg-green-700'
                  : actionType === 'reject'
                  ? 'bg-red-600 hover:bg-red-700'
                  : 'bg-orange-600 hover:bg-orange-700'
              }
            >
              {actionType === 'approve' && 'Approve'}
              {actionType === 'reject' && 'Reject'}
              {actionType === 'suspend' && 'Suspend'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* View Product Modal */}
      <Dialog open={isViewDialogOpen} onOpenChange={setIsViewDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Product Details</DialogTitle>
          </DialogHeader>
          {selectedProduct && (
            <div className="space-y-6">
              {/* Product Images */}
              {selectedProduct.images && selectedProduct.images.length > 0 && (
                <div>
                  <h3 className="font-semibold mb-3">Product Images</h3>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {selectedProduct.images.map((image, index) => (
                      <img
                        key={index}
                        src={image}
                        alt={`${selectedProduct.title} ${index + 1}`}
                        className="w-full h-32 object-cover rounded-md border"
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* Product Information */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <h3 className="font-semibold mb-2">Product Name</h3>
                  <p className="text-muted-foreground">{selectedProduct.title}</p>
                </div>
                <div>
                  <h3 className="font-semibold mb-2">Price</h3>
                  <p className="text-lg font-bold">{formatPrice(selectedProduct.price)}</p>
                </div>
                <div>
                  <h3 className="font-semibold mb-2">Category</h3>
                  <Badge variant="outline">{selectedProduct.category}</Badge>
                </div>
                <div>
                  <h3 className="font-semibold mb-2">Stock</h3>
                  <p className="text-muted-foreground">{selectedProduct.stock} units</p>
                </div>
              </div>

              {/* Description */}
              <div>
                <h3 className="font-semibold mb-2">Description</h3>
                <p className="text-muted-foreground whitespace-pre-wrap">{selectedProduct.description}</p>
              </div>

              {/* Seller Information */}
              <div className="border-t pt-4">
                <h3 className="font-semibold mb-3">Seller Information</h3>
                <div className="flex items-center gap-2">
                  <Store className="h-4 w-4 text-muted-foreground" />
                  <span>{getShopName(selectedProduct.sellerId)}</span>
                </div>
              </div>

              {/* Submission Date */}
              <div className="border-t pt-4">
                <h3 className="font-semibold mb-2">Submission Date</h3>
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Clock className="h-4 w-4" />
                  <span>{new Date(selectedProduct.createdAt).toLocaleString()}</span>
                </div>
              </div>

              {/* Additional Product Information */}
              {(selectedProduct.brand || selectedProduct.sku || selectedProduct.color || selectedProduct.size) && (
                <div className="border-t pt-4">
                  <h3 className="font-semibold mb-3">Additional Information</h3>
                  <div className="grid grid-cols-2 gap-4">
                    {selectedProduct.brand && (
                      <div>
                        <p className="text-sm text-muted-foreground">Brand</p>
                        <p className="font-semibold">{selectedProduct.brand}</p>
                      </div>
                    )}
                    {selectedProduct.sku && (
                      <div>
                        <p className="text-sm text-muted-foreground">SKU</p>
                        <p className="font-semibold">{selectedProduct.sku}</p>
                      </div>
                    )}
                    {selectedProduct.color && (
                      <div>
                        <p className="text-sm text-muted-foreground">Color</p>
                        <p className="font-semibold">{selectedProduct.color}</p>
                      </div>
                    )}
                    {selectedProduct.size && (
                      <div>
                        <p className="text-sm text-muted-foreground">Size</p>
                        <p className="font-semibold">{selectedProduct.size}</p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsViewDialogOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ProductApprovals;
