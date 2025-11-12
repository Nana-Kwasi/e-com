import React, { useState, useEffect } from 'react';
import { Plus, Edit, Trash2, Flame, X, Upload, Package, MoreVertical } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { Product } from '../types';
import { ProductService } from '../services/productService';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../components/ui/dialog';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../components/ui/dropdown-menu';
import { storage } from '../firebase';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';

const Products: React.FC = () => {
  const { user } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    price: '',
    category: '',
    stock: '',
    discount: '',
    isHotDeal: false,
    images: [] as string[],
    gender: '' as 'men' | 'women' | 'unisex' | '',
    // Additional product information
    brand: '',
    sku: '',
    model: '',
    weight: '',
    dimensions: '',
    material: '',
    ingredients: '',
    warranty: '',
    condition: 'new' as 'new' | 'used' | 'refurbished',
    shippingInfo: '',
    returnPolicy: '',
    size: '', // For clothing, shoes, some sports items
    color: '', // For clothing, shoes, some products
    author: '', // For books
    pages: '', // For books
    expirationDate: '', // For food, beauty products
  });
  const [uploadingImages, setUploadingImages] = useState(false);
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [showReviewMessage, setShowReviewMessage] = useState(false);

  useEffect(() => {
    if (user) {
      loadProducts();
    }
  }, [user]);

  const loadProducts = async () => {
    try {
      setLoading(true);
      if (user) {
        const result = await ProductService.getProductsBySeller(user.id);
        setProducts(result);
      }
    } catch (error) {
      console.error('Error loading products:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    if (submitting || uploadingImages) return;

    setSubmitting(true);

    try {
      let imageUrls: string[] = [];
      
      // Try to upload images, but don't fail the whole product creation if it fails
      if (imageFiles.length > 0) {
        try {
          imageUrls = await uploadImages();
        } catch (uploadError: any) {
          console.warn('Image upload failed, continuing without uploaded images:', uploadError);
          // Ask user if they want to proceed without images
          const proceedWithoutImages = window.confirm(
            'Failed to upload images. This is likely because Firebase Storage rules need to be configured. ' +
            'Would you like to create the product without images? You can add images later after configuring Storage rules.'
          );
          
          if (!proceedWithoutImages) {
            setSubmitting(false);
            return;
          }
          
          // Use existing images from formData if any
          imageUrls = formData.images || [];
        }
      } else {
        // No new images to upload, use existing ones
        imageUrls = formData.images || [];
      }

      const isNormalSeller = user.sellerRole === 'normal_seller';
      
      const productData: any = {
        sellerId: user.id,
        title: formData.title,
        description: formData.description,
        price: parseFloat(formData.price),
        category: formData.category,
        stock: parseInt(formData.stock),
        discount: formData.discount ? parseFloat(formData.discount) : undefined,
        isHotDeal: formData.isHotDeal,
        images: imageUrls,
        isActive: isNormalSeller ? false : true, // Normal sellers need approval
        approvalStatus: isNormalSeller ? 'pending' : 'approved', // Set approval status
      };

      // Add gender if category is Clothing, Shoes, or Sports
      if (['Clothing', 'Shoes', 'Sports'].includes(formData.category) && formData.gender) {
        productData.gender = formData.gender;
      }

      // Add additional product information fields
      if (formData.brand) productData.brand = formData.brand;
      if (formData.sku) productData.sku = formData.sku;
      if (formData.model) productData.model = formData.model;
      if (formData.weight) productData.weight = formData.weight;
      if (formData.dimensions) productData.dimensions = formData.dimensions;
      if (formData.material) productData.material = formData.material;
      if (formData.ingredients) productData.ingredients = formData.ingredients;
      if (formData.warranty) productData.warranty = formData.warranty;
      if (formData.condition) productData.condition = formData.condition;
      if (formData.shippingInfo) productData.shippingInfo = formData.shippingInfo;
      if (formData.returnPolicy) productData.returnPolicy = formData.returnPolicy;
      if (formData.size) productData.size = formData.size;
      if (formData.color) productData.color = formData.color;
      if (formData.author) productData.author = formData.author;
      if (formData.pages) productData.pages = formData.pages;
      if (formData.expirationDate) productData.expirationDate = formData.expirationDate;

      if (editingProduct) {
        await ProductService.updateProduct(editingProduct.id, productData);
      } else {
        await ProductService.createProduct(productData);
        // Show review message for normal sellers
        if (isNormalSeller) {
          setShowReviewMessage(true);
        }
      }
      
      setIsDialogOpen(false);
      resetForm();
      await loadProducts();
      
      if (imageFiles.length > 0 && imageUrls.length === 0) {
        alert('Product created successfully, but images could not be uploaded. Please configure Firebase Storage rules and add images later.');
      }
    } catch (error: any) {
      console.error('Error saving product:', error);
      let errorMessage = 'Failed to save product';
      
      if (error.message) {
        errorMessage = error.message;
      }
      
      alert(errorMessage);
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (product: Product) => {
    setEditingProduct(product);
    setFormData({
      title: product.title,
      description: product.description,
      price: product.price.toString(),
      category: product.category,
      stock: product.stock.toString(),
      discount: product.discount?.toString() || '',
      isHotDeal: product.isHotDeal,
      images: product.images || [],
      gender: product.gender || '',
      brand: (product as any).brand || '',
      sku: (product as any).sku || '',
      model: (product as any).model || '',
      weight: (product as any).weight || '',
      dimensions: (product as any).dimensions || '',
      material: (product as any).material || '',
      ingredients: (product as any).ingredients || '',
      warranty: (product as any).warranty || '',
      condition: (product as any).condition || 'new',
      shippingInfo: (product as any).shippingInfo || '',
      returnPolicy: (product as any).returnPolicy || '',
      size: (product as any).size || '',
      color: (product as any).color || '',
      author: (product as any).author || '',
      pages: (product as any).pages || '',
      expirationDate: (product as any).expirationDate || '',
    });
    setImageFiles([]);
    setImagePreviews([]);
    setIsDialogOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this product?')) return;
    try {
      await ProductService.deleteProduct(id);
      loadProducts();
    } catch (error) {
      console.error('Error deleting product:', error);
      alert('Failed to delete product');
    }
  };

  const resetForm = () => {
    setFormData({
      title: '',
      description: '',
      price: '',
      category: '',
      stock: '',
      discount: '',
      isHotDeal: false,
      images: [],
      gender: '',
      brand: '',
      sku: '',
      model: '',
      weight: '',
      dimensions: '',
      material: '',
      ingredients: '',
      warranty: '',
      condition: 'new',
      shippingInfo: '',
      returnPolicy: '',
      size: '',
      color: '',
      author: '',
      pages: '',
      expirationDate: '',
    });
    setEditingProduct(null);
    setImageFiles([]);
    setImagePreviews([]);
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    if (imageFiles.length + files.length > 10) {
      alert('Maximum 10 images allowed');
      return;
    }

    const newFiles = [...imageFiles, ...files];
    setImageFiles(newFiles);

    const previews = files.map(file => URL.createObjectURL(file));
    setImagePreviews([...imagePreviews, ...previews]);
  };

  const removeImage = (index: number) => {
    const newFiles = imageFiles.filter((_, i) => i !== index);
    const newPreviews = imagePreviews.filter((_, i) => i !== index);
    setImageFiles(newFiles);
    setImagePreviews(newPreviews);
    
    if (index < formData.images.length) {
      const newImages = formData.images.filter((_, i) => i !== index);
      setFormData({ ...formData, images: newImages });
    }
  };

  const uploadImages = async (): Promise<string[]> => {
    if (imageFiles.length === 0) return formData.images || [];

    if (!user) {
      throw new Error('User must be authenticated to upload images');
    }

    setUploadingImages(true);
    
    try {
      const uploadPromises = imageFiles.map(async (file, index) => {
        try {
          const timestamp = Date.now();
          const randomId = Math.random().toString(36).substring(2, 9);
          const safeFileName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
          const fileName = `${timestamp}_${user.id}_${randomId}_${safeFileName}`;
          const storageRef = ref(storage, `products/${fileName}`);
          
          console.log('Uploading file:', {
            fileName,
            fileSize: file.size,
            fileType: file.type,
            storagePath: `products/${fileName}`
          });
          
          await uploadBytes(storageRef, file);
          const downloadURL = await getDownloadURL(storageRef);
          
          console.log('Upload successful:', downloadURL);
          return downloadURL;
        } catch (error: any) {
          console.error('Error uploading file:', file.name, error);
          console.error('Full error details:', {
            code: error.code,
            message: error.message,
            serverResponse: error.serverResponse,
            customData: error.customData
          });
          
          // Re-throw with better error message
          if (error.code === 'storage/unauthorized') {
            throw new Error('Storage upload unauthorized. Firebase Storage rules need to be configured.');
          } else if (error.code === 'storage/unknown') {
            const errorInfo = error.message || error.serverResponse?.message || 'Unknown error';
            throw new Error(`Storage upload failed: ${errorInfo}. Firebase Storage rules need to be configured.`);
          } else if (error.code === 'storage/quota-exceeded') {
            throw new Error('Storage quota exceeded. Please check your Firebase Storage usage.');
          } else if (error.code === 'storage/invalid-argument') {
            throw new Error('Invalid file. Please ensure the file is a valid image.');
          } else if (error.code === 'storage/retry-limit-exceeded') {
            throw new Error('Upload failed after multiple attempts. Please try again.');
          }
          
          throw new Error(`Failed to upload ${file.name}: ${error.message || error.code || 'Unknown error'}`);
        }
      });

      const urls = await Promise.all(uploadPromises);
      return [...(formData.images || []), ...urls];
    } catch (error: any) {
      console.error('Error in uploadImages:', error);
      throw error;
    } finally {
      setUploadingImages(false);
    }
  };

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
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold">Products</h1>
        <Button onClick={() => { resetForm(); setIsDialogOpen(true); }}>
          <Plus className="h-4 w-4 mr-2" />
          Add Product
        </Button>
      </div>

      {showReviewMessage && (
        <Card className="border-l-4 border-l-blue-500 bg-gradient-to-br from-blue-50 to-blue-100/50 dark:from-blue-950/20 dark:to-blue-900/10">
          <CardContent className="p-6">
            <div className="flex items-start gap-4">
              <div className="h-12 w-12 rounded-full bg-blue-500/20 flex items-center justify-center flex-shrink-0">
                <Package className="h-6 w-6 text-blue-600 dark:text-blue-400" />
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-semibold text-blue-900 dark:text-blue-100 mb-2">
                  Product Under Review
                </h3>
                <p className="text-sm text-blue-800 dark:text-blue-200 mb-3">
                  Your product has been submitted successfully and is now under review. Our team will review it within 24 hours, maximum 48 hours.
                </p>
                <p className="text-xs text-blue-700 dark:text-blue-300 mb-4">
                  If you don't receive any feedback after 48 hours of posting your product, please go to the <strong>Support</strong> screen to report to System support.
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowReviewMessage(false)}
                  className="text-blue-900 dark:text-blue-100 border-blue-300 dark:border-blue-700"
                >
                  Got it
                </Button>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setShowReviewMessage(false)}
                className="h-8 w-8"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingProduct ? 'Edit Product' : 'Add New Product'}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="title">Product Title *</Label>
                  <Input
                    id="title"
                    required
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="category">Category *</Label>
                  <Select
                    value={formData.category}
                    onValueChange={(value) => setFormData({ ...formData, category: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select category" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Electronics">Electronics</SelectItem>
                      <SelectItem value="Clothing">Clothing</SelectItem>
                      <SelectItem value="Shoes">Shoes</SelectItem>
                      <SelectItem value="Food">Food</SelectItem>
                      <SelectItem value="Home & Garden">Home & Garden</SelectItem>
                      <SelectItem value="Sports">Sports</SelectItem>
                      <SelectItem value="Books">Books</SelectItem>
                      <SelectItem value="Beauty">Beauty</SelectItem>
                      <SelectItem value="Automotive">Automotive</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              {['Clothing', 'Shoes', 'Sports'].includes(formData.category) && (
                <div>
                  <Label htmlFor="gender">Gender *</Label>
                  <Select
                    value={formData.gender}
                    onValueChange={(value) => setFormData({ ...formData, gender: value as 'men' | 'women' | 'unisex' })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select gender" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="men">Men</SelectItem>
                      <SelectItem value="women">Women</SelectItem>
                      <SelectItem value="unisex">Unisex</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div>
                <Label htmlFor="description">Description *</Label>
                <textarea
                  id="description"
                  required
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full min-h-[100px] px-3 py-2 text-sm rounded-md border border-input bg-background"
                />
              </div>
              <div>
                <Label htmlFor="images">Product Images (Max 10)</Label>
                <div className="space-y-4">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {formData.images.map((image, index) => (
                      <div key={index} className="relative group">
                        <img
                          src={image}
                          alt={`Product ${index + 1}`}
                          className="w-full h-24 object-cover rounded-md border"
                        />
                        <button
                          type="button"
                          onClick={() => removeImage(index)}
                          className="absolute top-1 right-1 bg-destructive text-destructive-foreground rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                    {imagePreviews.map((preview, index) => (
                      <div key={`preview-${index}`} className="relative group">
                        <img
                          src={preview}
                          alt={`Preview ${index + 1}`}
                          className="w-full h-24 object-cover rounded-md border"
                        />
                        <button
                          type="button"
                          onClick={() => removeImage(formData.images.length + index)}
                          className="absolute top-1 right-1 bg-destructive text-destructive-foreground rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                  <div>
                    <input
                      type="file"
                      id="images"
                      accept="image/*"
                      multiple
                      onChange={handleImageChange}
                      className="hidden"
                    />
                    <Label htmlFor="images" className="cursor-pointer">
                      <div className="border-2 border-dashed border-input rounded-md p-4 text-center hover:bg-accent transition-colors">
                        <Upload className="h-6 w-6 mx-auto mb-2" />
                        <p className="text-sm text-muted-foreground">
                          Click to upload images or drag and drop
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          PNG, JPG, GIF up to 10MB each
                        </p>
                      </div>
                    </Label>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <Label htmlFor="price">Price (GHS) *</Label>
                  <Input
                    id="price"
                    type="number"
                    step="0.01"
                    required
                    value={formData.price}
                    onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="stock">Stock *</Label>
                  <Input
                    id="stock"
                    type="number"
                    required
                    value={formData.stock}
                    onChange={(e) => setFormData({ ...formData, stock: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="discount">Discount (%)</Label>
                  <Input
                    id="discount"
                    type="number"
                    step="0.01"
                    value={formData.discount}
                    onChange={(e) => setFormData({ ...formData, discount: e.target.value })}
                  />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="isHotDeal"
                  checked={formData.isHotDeal}
                  onChange={(e) => setFormData({ ...formData, isHotDeal: e.target.checked })}
                  className="h-4 w-4"
                />
                <Label htmlFor="isHotDeal">Mark as Hot Deal</Label>
              </div>

              {/* Additional Product Information - Category Specific */}
              {formData.category && (
                <div className="border-t pt-4 mt-4">
                  <h3 className="font-semibold mb-4">Additional Product Information</h3>
                  
                  {/* Common fields for all categories */}
                  <div className="grid grid-cols-2 gap-4 mb-4">
                    <div>
                      <Label htmlFor="brand">Brand</Label>
                      <Input
                        id="brand"
                        value={formData.brand}
                        onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
                        placeholder="e.g., Apple, Nike"
                      />
                    </div>
                    <div>
                      <Label htmlFor="sku">SKU / Model Number</Label>
                      <Input
                        id="sku"
                        value={formData.sku}
                        onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                        placeholder="e.g., SKU-12345"
                      />
                    </div>
                  </div>

                  {/* Electronics specific fields */}
                  {formData.category === 'Electronics' && (
                    <>
                      <div className="grid grid-cols-2 gap-4 mb-4">
                        <div>
                          <Label htmlFor="model">Model</Label>
                          <Input
                            id="model"
                            value={formData.model}
                            onChange={(e) => setFormData({ ...formData, model: e.target.value })}
                            placeholder="e.g., iPhone 17 Pro"
                          />
                        </div>
                        <div>
                          <Label htmlFor="warranty">Warranty</Label>
                          <Input
                            id="warranty"
                            value={formData.warranty}
                            onChange={(e) => setFormData({ ...formData, warranty: e.target.value })}
                            placeholder="e.g., 1 year, 6 months"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-4 mb-4">
                        <div>
                          <Label htmlFor="weight">Weight</Label>
                          <Input
                            id="weight"
                            value={formData.weight}
                            onChange={(e) => setFormData({ ...formData, weight: e.target.value })}
                            placeholder="e.g., 1.5 kg"
                          />
                        </div>
                        <div>
                          <Label htmlFor="dimensions">Dimensions</Label>
                          <Input
                            id="dimensions"
                            value={formData.dimensions}
                            onChange={(e) => setFormData({ ...formData, dimensions: e.target.value })}
                            placeholder="e.g., 10 x 5 x 3 cm"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-4 mb-4">
                        <div>
                          <Label htmlFor="condition">Condition</Label>
                          <Select
                            value={formData.condition}
                            onValueChange={(value) => setFormData({ ...formData, condition: value as 'new' | 'used' | 'refurbished' })}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="new">New</SelectItem>
                              <SelectItem value="used">Used</SelectItem>
                              <SelectItem value="refurbished">Refurbished</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    </>
                  )}

                  {/* Clothing specific fields */}
                  {formData.category === 'Clothing' && (
                    <>
                      <div className="grid grid-cols-2 gap-4 mb-4">
                        <div>
                          <Label htmlFor="material">Material</Label>
                          <Input
                            id="material"
                            value={formData.material}
                            onChange={(e) => setFormData({ ...formData, material: e.target.value })}
                            placeholder="e.g., Cotton, Polyester, Silk"
                          />
                        </div>
                        <div>
                          <Label htmlFor="size">Size</Label>
                          <Input
                            id="size"
                            value={formData.size}
                            onChange={(e) => setFormData({ ...formData, size: e.target.value })}
                            placeholder="e.g., S, M, L, XL or 32, 34, 36"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-4 mb-4">
                        <div>
                          <Label htmlFor="color">Color</Label>
                          <Input
                            id="color"
                            value={formData.color}
                            onChange={(e) => setFormData({ ...formData, color: e.target.value })}
                            placeholder="e.g., Red, Blue, Black"
                          />
                        </div>
                        <div>
                          <Label htmlFor="weight">Weight</Label>
                          <Input
                            id="weight"
                            value={formData.weight}
                            onChange={(e) => setFormData({ ...formData, weight: e.target.value })}
                            placeholder="e.g., 0.3 kg"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-4 mb-4">
                        <div>
                          <Label htmlFor="condition">Condition</Label>
                          <Select
                            value={formData.condition}
                            onValueChange={(value) => setFormData({ ...formData, condition: value as 'new' | 'used' | 'refurbished' })}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="new">New</SelectItem>
                              <SelectItem value="used">Used</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    </>
                  )}

                  {/* Shoes specific fields */}
                  {formData.category === 'Shoes' && (
                    <>
                      <div className="grid grid-cols-2 gap-4 mb-4">
                        <div>
                          <Label htmlFor="material">Material</Label>
                          <Input
                            id="material"
                            value={formData.material}
                            onChange={(e) => setFormData({ ...formData, material: e.target.value })}
                            placeholder="e.g., Leather, Canvas, Synthetic"
                          />
                        </div>
                        <div>
                          <Label htmlFor="size">Size</Label>
                          <Input
                            id="size"
                            value={formData.size}
                            onChange={(e) => setFormData({ ...formData, size: e.target.value })}
                            placeholder="e.g., 7, 8, 9, 10 or EU 40, 42, 44"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-4 mb-4">
                        <div>
                          <Label htmlFor="color">Color</Label>
                          <Input
                            id="color"
                            value={formData.color}
                            onChange={(e) => setFormData({ ...formData, color: e.target.value })}
                            placeholder="e.g., Black, White, Brown"
                          />
                        </div>
                        <div>
                          <Label htmlFor="weight">Weight</Label>
                          <Input
                            id="weight"
                            value={formData.weight}
                            onChange={(e) => setFormData({ ...formData, weight: e.target.value })}
                            placeholder="e.g., 0.5 kg"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-4 mb-4">
                        <div>
                          <Label htmlFor="condition">Condition</Label>
                          <Select
                            value={formData.condition}
                            onValueChange={(value) => setFormData({ ...formData, condition: value as 'new' | 'used' | 'refurbished' })}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="new">New</SelectItem>
                              <SelectItem value="used">Used</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    </>
                  )}

                  {/* Sports specific fields */}
                  {formData.category === 'Sports' && (
                    <>
                      <div className="grid grid-cols-2 gap-4 mb-4">
                        <div>
                          <Label htmlFor="material">Material</Label>
                          <Input
                            id="material"
                            value={formData.material}
                            onChange={(e) => setFormData({ ...formData, material: e.target.value })}
                            placeholder="e.g., Polyester, Nylon, Rubber"
                          />
                        </div>
                        <div>
                          <Label htmlFor="size">Size (if applicable)</Label>
                          <Input
                            id="size"
                            value={formData.size}
                            onChange={(e) => setFormData({ ...formData, size: e.target.value })}
                            placeholder="e.g., S, M, L or One Size"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-4 mb-4">
                        <div>
                          <Label htmlFor="weight">Weight</Label>
                          <Input
                            id="weight"
                            value={formData.weight}
                            onChange={(e) => setFormData({ ...formData, weight: e.target.value })}
                            placeholder="e.g., 0.8 kg"
                          />
                        </div>
                        <div>
                          <Label htmlFor="condition">Condition</Label>
                          <Select
                            value={formData.condition}
                            onValueChange={(value) => setFormData({ ...formData, condition: value as 'new' | 'used' | 'refurbished' })}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="new">New</SelectItem>
                              <SelectItem value="used">Used</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    </>
                  )}

                  {/* Food specific fields */}
                  {formData.category === 'Food' && (
                    <>
                      <div className="grid grid-cols-2 gap-4 mb-4">
                        <div>
                          <Label htmlFor="ingredients">Ingredients</Label>
                          <Input
                            id="ingredients"
                            value={formData.ingredients}
                            onChange={(e) => setFormData({ ...formData, ingredients: e.target.value })}
                            placeholder="List all ingredients"
                          />
                        </div>
                        <div>
                          <Label htmlFor="weight">Weight / Volume</Label>
                          <Input
                            id="weight"
                            value={formData.weight}
                            onChange={(e) => setFormData({ ...formData, weight: e.target.value })}
                            placeholder="e.g., 500g, 1L"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-4 mb-4">
                        <div>
                          <Label htmlFor="expirationDate">Expiration Date</Label>
                          <Input
                            id="expirationDate"
                            type="date"
                            value={formData.expirationDate}
                            onChange={(e) => setFormData({ ...formData, expirationDate: e.target.value })}
                          />
                        </div>
                      </div>
                    </>
                  )}

                  {/* Home & Garden specific fields */}
                  {formData.category === 'Home & Garden' && (
                    <>
                      <div className="grid grid-cols-2 gap-4 mb-4">
                        <div>
                          <Label htmlFor="material">Material</Label>
                          <Input
                            id="material"
                            value={formData.material}
                            onChange={(e) => setFormData({ ...formData, material: e.target.value })}
                            placeholder="e.g., Wood, Metal, Plastic, Ceramic"
                          />
                        </div>
                        <div>
                          <Label htmlFor="weight">Weight</Label>
                          <Input
                            id="weight"
                            value={formData.weight}
                            onChange={(e) => setFormData({ ...formData, weight: e.target.value })}
                            placeholder="e.g., 2.5 kg"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-4 mb-4">
                        <div>
                          <Label htmlFor="dimensions">Dimensions</Label>
                          <Input
                            id="dimensions"
                            value={formData.dimensions}
                            onChange={(e) => setFormData({ ...formData, dimensions: e.target.value })}
                            placeholder="e.g., 50 x 30 x 20 cm"
                          />
                        </div>
                        <div>
                          <Label htmlFor="warranty">Warranty (if applicable)</Label>
                          <Input
                            id="warranty"
                            value={formData.warranty}
                            onChange={(e) => setFormData({ ...formData, warranty: e.target.value })}
                            placeholder="e.g., 1 year"
                          />
                        </div>
                      </div>
                    </>
                  )}

                  {/* Automotive specific fields */}
                  {formData.category === 'Automotive' && (
                    <>
                      <div className="grid grid-cols-2 gap-4 mb-4">
                        <div>
                          <Label htmlFor="model">Model / Part Number</Label>
                          <Input
                            id="model"
                            value={formData.model}
                            onChange={(e) => setFormData({ ...formData, model: e.target.value })}
                            placeholder="e.g., Model XYZ-123"
                          />
                        </div>
                        <div>
                          <Label htmlFor="material">Material</Label>
                          <Input
                            id="material"
                            value={formData.material}
                            onChange={(e) => setFormData({ ...formData, material: e.target.value })}
                            placeholder="e.g., Steel, Aluminum, Plastic"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-4 mb-4">
                        <div>
                          <Label htmlFor="weight">Weight</Label>
                          <Input
                            id="weight"
                            value={formData.weight}
                            onChange={(e) => setFormData({ ...formData, weight: e.target.value })}
                            placeholder="e.g., 5 kg"
                          />
                        </div>
                        <div>
                          <Label htmlFor="dimensions">Dimensions</Label>
                          <Input
                            id="dimensions"
                            value={formData.dimensions}
                            onChange={(e) => setFormData({ ...formData, dimensions: e.target.value })}
                            placeholder="e.g., 30 x 20 x 10 cm"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-4 mb-4">
                        <div>
                          <Label htmlFor="warranty">Warranty</Label>
                          <Input
                            id="warranty"
                            value={formData.warranty}
                            onChange={(e) => setFormData({ ...formData, warranty: e.target.value })}
                            placeholder="e.g., 1 year"
                          />
                        </div>
                        <div>
                          <Label htmlFor="condition">Condition</Label>
                          <Select
                            value={formData.condition}
                            onValueChange={(value) => setFormData({ ...formData, condition: value as 'new' | 'used' | 'refurbished' })}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="new">New</SelectItem>
                              <SelectItem value="used">Used</SelectItem>
                              <SelectItem value="refurbished">Refurbished</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    </>
                  )}

                  {/* Books specific fields */}
                  {formData.category === 'Books' && (
                    <>
                      <div className="grid grid-cols-2 gap-4 mb-4">
                        <div>
                          <Label htmlFor="model">ISBN</Label>
                          <Input
                            id="model"
                            value={formData.model}
                            onChange={(e) => setFormData({ ...formData, model: e.target.value })}
                            placeholder="e.g., 978-0-123456-78-9"
                          />
                        </div>
                        <div>
                          <Label htmlFor="author">Author</Label>
                          <Input
                            id="author"
                            value={formData.author}
                            onChange={(e) => setFormData({ ...formData, author: e.target.value })}
                            placeholder="e.g., John Doe"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-4 mb-4">
                        <div>
                          <Label htmlFor="pages">Number of Pages</Label>
                          <Input
                            id="pages"
                            type="number"
                            value={formData.pages}
                            onChange={(e) => setFormData({ ...formData, pages: e.target.value })}
                            placeholder="e.g., 350"
                          />
                        </div>
                        <div>
                          <Label htmlFor="weight">Weight</Label>
                          <Input
                            id="weight"
                            value={formData.weight}
                            onChange={(e) => setFormData({ ...formData, weight: e.target.value })}
                            placeholder="e.g., 0.3 kg"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-4 mb-4">
                        <div>
                          <Label htmlFor="dimensions">Dimensions</Label>
                          <Input
                            id="dimensions"
                            value={formData.dimensions}
                            onChange={(e) => setFormData({ ...formData, dimensions: e.target.value })}
                            placeholder="e.g., 20 x 15 x 2 cm"
                          />
                        </div>
                        <div>
                          <Label htmlFor="condition">Condition</Label>
                          <Select
                            value={formData.condition}
                            onValueChange={(value) => setFormData({ ...formData, condition: value as 'new' | 'used' | 'refurbished' })}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="new">New</SelectItem>
                              <SelectItem value="used">Used</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    </>
                  )}

                  {/* Beauty specific fields */}
                  {formData.category === 'Beauty' && (
                    <>
                      <div className="grid grid-cols-2 gap-4 mb-4">
                        <div>
                          <Label htmlFor="weight">Volume / Weight</Label>
                          <Input
                            id="weight"
                            value={formData.weight}
                            onChange={(e) => setFormData({ ...formData, weight: e.target.value })}
                            placeholder="e.g., 50ml, 100g"
                          />
                        </div>
                        <div>
                          <Label htmlFor="ingredients">Key Ingredients</Label>
                          <Input
                            id="ingredients"
                            value={formData.ingredients}
                            onChange={(e) => setFormData({ ...formData, ingredients: e.target.value })}
                            placeholder="List key ingredients"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-4 mb-4">
                        <div>
                          <Label htmlFor="expirationDate">Expiration Date</Label>
                          <Input
                            id="expirationDate"
                            type="date"
                            value={formData.expirationDate}
                            onChange={(e) => setFormData({ ...formData, expirationDate: e.target.value })}
                          />
                        </div>
                      </div>
                    </>
                  )}

                  {/* Common fields for all categories */}
                  <div className="grid grid-cols-2 gap-4 mb-4">
                    <div>
                      <Label htmlFor="shippingInfo">Shipping Information</Label>
                      <Input
                        id="shippingInfo"
                        value={formData.shippingInfo}
                        onChange={(e) => setFormData({ ...formData, shippingInfo: e.target.value })}
                        placeholder="e.g., Free shipping, Ships in 2-3 days"
                      />
                    </div>
                    <div>
                      <Label htmlFor="returnPolicy">Return Policy</Label>
                      <Input
                        id="returnPolicy"
                        value={formData.returnPolicy}
                        onChange={(e) => setFormData({ ...formData, returnPolicy: e.target.value })}
                        placeholder="e.g., 30 days return"
                      />
                    </div>
                  </div>
                </div>
              )}

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => { setIsDialogOpen(false); resetForm(); }}>
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting || uploadingImages}>
                  {submitting || uploadingImages
                    ? (uploadingImages ? 'Uploading images...' : 'Saving...')
                    : editingProduct
                    ? 'Update Product'
                    : 'Create Product'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

      {loading ? (
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
        </div>
      ) : products.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center">
            <p className="text-muted-foreground mb-4">No products yet</p>
            <Button onClick={() => { resetForm(); setIsDialogOpen(true); }}>
              Add Your First Product
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Products ({products.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b bg-muted">
                    <th className="p-3 text-left font-semibold">Image</th>
                    <th className="p-3 text-left font-semibold">Product Name</th>
                    <th className="p-3 text-left font-semibold">Category</th>
                    <th className="p-3 text-left font-semibold">Price</th>
                    <th className="p-3 text-left font-semibold">Stock</th>
                    <th className="p-3 text-left font-semibold">Status</th>
                    <th className="p-3 text-left font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((product) => (
                    <tr key={product.id} className="border-b hover:bg-muted/50">
                      <td className="p-3">
                        {product.images && product.images.length > 0 ? (
                          <img
                            src={product.images[0]}
                            alt={product.title}
                            className="w-16 h-16 object-cover rounded-md"
                          />
                        ) : (
                          <div className="w-16 h-16 bg-muted rounded-md flex items-center justify-center">
                            <Package className="h-6 w-6 text-muted-foreground" />
                          </div>
                        )}
                      </td>
                      <td className="p-3">
                        <div>
                          <p className="font-semibold">{product.title}</p>
                          <p className="text-sm text-muted-foreground line-clamp-1">{product.description}</p>
                        </div>
                      </td>
                      <td className="p-3">
                        <Badge variant="outline">{product.category}</Badge>
                      </td>
                      <td className="p-3">
                        <div>
                          <p className="font-semibold">{formatPrice(product.price)}</p>
                          {product.discount && (
                            <p className="text-xs text-muted-foreground line-through">
                              {formatPrice(product.price / (1 - product.discount / 100))}
                            </p>
                          )}
                        </div>
                      </td>
                      <td className="p-3">{product.stock}</td>
                      <td className="p-3">
                        <div className="flex flex-col gap-1">
                          {product.isHotDeal && (
                            <Badge className="bg-red-500 text-xs">
                              <Flame className="h-3 w-3 mr-1" />
                              Hot Deal
                            </Badge>
                          )}
                          {product.approvalStatus === 'pending' && (
                            <Badge variant="outline" className="bg-yellow-50 text-yellow-700 border-yellow-300 text-xs">
                              Pending
                            </Badge>
                          )}
                          {product.approvalStatus === 'approved' && (
                            <Badge variant="outline" className="bg-green-50 text-green-700 border-green-300 text-xs">
                              Approved
                            </Badge>
                          )}
                          {product.approvalStatus === 'rejected' && (
                            <Badge variant="outline" className="bg-red-50 text-red-700 border-red-300 text-xs">
                              Rejected
                            </Badge>
                          )}
                          {product.approvalStatus === 'suspended' && (
                            <Badge variant="outline" className="bg-orange-50 text-orange-700 border-orange-300 text-xs">
                              Suspended
                            </Badge>
                          )}
                          {product.isActive ? (
                            <Badge variant="outline" className="bg-green-50 text-green-700 border-green-300 text-xs">
                              Active
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="bg-gray-50 text-gray-700 border-gray-300 text-xs">
                              Inactive
                            </Badge>
                          )}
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
                            <DropdownMenuItem onClick={() => handleEdit(product)}>
                              <Edit className="h-4 w-4 mr-2" />
                              Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem 
                              onClick={() => handleDelete(product.id)}
                              className="text-red-600"
                            >
                              <Trash2 className="h-4 w-4 mr-2" />
                              Delete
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
    </div>
  );
};

export default Products;
