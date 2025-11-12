import React, { useState, useEffect } from 'react';
import { MessageSquare, Star, Filter, Search, Store, Package } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { ReviewService, Review } from '../services/reviewService';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Badge } from '../components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '../components/ui/tabs';

type ReviewWithInfo = Review & { productTitle?: string; sellerId?: string; shopName?: string };

const Feedback: React.FC = () => {
  const { user } = useAuth();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [allReviews, setAllReviews] = useState<ReviewWithInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | '1' | '2' | '3' | '4' | '5'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [groupBy, setGroupBy] = useState<'shop' | 'product'>('shop');

  const isSuperUserOrAdmin = user && (user.sellerRole === 'super_user' || user.sellerRole === 'admin');

  useEffect(() => {
    if (user?.id) {
      loadReviews();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const loadReviews = async () => {
    try {
      setLoading(true);
      if (isSuperUserOrAdmin) {
        const allReviewsData = await ReviewService.getAllReviews();
        setAllReviews(allReviewsData);
      } else {
        const sellerReviews = await ReviewService.getSellerReviews(user!.id);
        setReviews(sellerReviews);
      }
    } catch (error) {
      console.error('Error loading reviews:', error);
    } finally {
      setLoading(false);
    }
  };

  const groupedByShop = () => {
    const grouped: Record<string, ReviewWithInfo[]> = {};
    allReviews.forEach(review => {
      const key = review.shopName || 'Unknown Shop';
      if (!grouped[key]) {
        grouped[key] = [];
      }
      grouped[key].push(review);
    });
    return grouped;
  };

  const groupedByProduct = () => {
    const grouped: Record<string, ReviewWithInfo[]> = {};
    allReviews.forEach(review => {
      const key = review.productTitle || 'Unknown Product';
      if (!grouped[key]) {
        grouped[key] = [];
      }
      grouped[key].push(review);
    });
    return grouped;
  };

  const reviewsToDisplay = isSuperUserOrAdmin ? allReviews : reviews;

  const filteredReviews = (isSuperUserOrAdmin ? allReviews : reviews).filter((review: ReviewWithInfo) => {
    const matchesFilter = filter === 'all' || review.rating.toString() === filter;
    const matchesSearch = searchTerm === '' || 
      review.comment.toLowerCase().includes(searchTerm.toLowerCase()) ||
      review.buyerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (review.productTitle && review.productTitle.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (review.shopName && review.shopName.toLowerCase().includes(searchTerm.toLowerCase()));
    return matchesFilter && matchesSearch;
  });

  const averageRating = reviewsToDisplay.length > 0
    ? reviewsToDisplay.reduce((sum, r) => sum + r.rating, 0) / reviewsToDisplay.length
    : 0;

  const ratingDistribution = [5, 4, 3, 2, 1].map(rating => ({
    rating,
    count: reviewsToDisplay.filter(r => r.rating === rating).length,
    percentage: reviewsToDisplay.length > 0
      ? (reviewsToDisplay.filter(r => r.rating === rating).length / reviewsToDisplay.length) * 100
      : 0,
  }));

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
          <MessageSquare className="h-8 w-8" />
          <h1 className="text-3xl font-bold">Feedback & Reviews</h1>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <Card>
          <CardContent className="p-6">
            <div className="text-center">
              <div className="text-4xl font-bold mb-2">{averageRating.toFixed(1)}</div>
              <div className="flex justify-center gap-1 mb-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    className={`h-5 w-5 ${
                      star <= Math.round(averageRating)
                        ? 'fill-yellow-400 text-yellow-400'
                        : 'text-muted-foreground'
                    }`}
                  />
                ))}
              </div>
              <p className="text-sm text-muted-foreground">{reviewsToDisplay.length} total reviews</p>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Rating Distribution</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {ratingDistribution.map(({ rating, count, percentage }) => (
              <div key={rating} className="flex items-center gap-4">
                <div className="flex items-center gap-1 w-20">
                  <span className="text-sm font-medium">{rating}</span>
                  <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                </div>
                <div className="flex-1 bg-muted rounded-full h-2">
                  <div
                    className="bg-yellow-400 h-2 rounded-full"
                    style={{ width: `${percentage}%` }}
                  />
                </div>
                <span className="text-sm text-muted-foreground w-16 text-right">{count}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {isSuperUserOrAdmin && (
        <Card>
          <CardHeader>
            <CardTitle>Group Reviews By</CardTitle>
          </CardHeader>
          <CardContent>
            <Tabs value={groupBy} onValueChange={(v) => setGroupBy(v as 'shop' | 'product')}>
              <TabsList>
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
          {Object.entries(groupedByShop()).map(([shopName, shopReviews]) => (
            <Card key={shopName}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Store className="h-5 w-5" />
                  {shopName} ({shopReviews.length} reviews)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {shopReviews.map((review) => (
                    <div key={review.id} className="p-4 border rounded-lg">
                      <div className="flex items-start gap-4">
                        <div className="h-10 w-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-semibold">
                          {review.buyerName.charAt(0).toUpperCase()}
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center justify-between mb-2">
                            <div>
                              <p className="font-semibold">{review.buyerName}</p>
                              <p className="text-xs text-muted-foreground mt-1">
                                Product: {review.productTitle || 'Unknown Product'}
                              </p>
                              <div className="flex items-center gap-2 mt-1">
                                <div className="flex gap-1">
                                  {[1, 2, 3, 4, 5].map((star) => (
                                    <Star
                                      key={star}
                                      className={`h-4 w-4 ${
                                        star <= review.rating
                                          ? 'fill-yellow-400 text-yellow-400'
                                          : 'text-muted-foreground'
                                      }`}
                                    />
                                  ))}
                                </div>
                                {review.isVerifiedPurchase && (
                                  <Badge variant="secondary" className="text-xs">
                                    Verified Purchase
                                  </Badge>
                                )}
                              </div>
                            </div>
                            <span className="text-sm text-muted-foreground">
                              {new Date(review.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                          <p className="text-sm text-muted-foreground">{review.comment}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : isSuperUserOrAdmin && groupBy === 'product' ? (
        <div className="space-y-6">
          {Object.entries(groupedByProduct()).map(([productName, productReviews]) => (
            <Card key={productName}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Package className="h-5 w-5" />
                  {productName} ({productReviews.length} reviews)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {productReviews.map((review) => (
                    <div key={review.id} className="p-4 border rounded-lg">
                      <div className="flex items-start gap-4">
                        <div className="h-10 w-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-semibold">
                          {review.buyerName.charAt(0).toUpperCase()}
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center justify-between mb-2">
                            <div>
                              <p className="font-semibold">{review.buyerName}</p>
                              <p className="text-xs text-muted-foreground mt-1">
                                Shop: {review.shopName || 'Unknown Shop'}
                              </p>
                              <div className="flex items-center gap-2 mt-1">
                                <div className="flex gap-1">
                                  {[1, 2, 3, 4, 5].map((star) => (
                                    <Star
                                      key={star}
                                      className={`h-4 w-4 ${
                                        star <= review.rating
                                          ? 'fill-yellow-400 text-yellow-400'
                                          : 'text-muted-foreground'
                                      }`}
                                    />
                                  ))}
                                </div>
                                {review.isVerifiedPurchase && (
                                  <Badge variant="secondary" className="text-xs">
                                    Verified Purchase
                                  </Badge>
                                )}
                              </div>
                            </div>
                            <span className="text-sm text-muted-foreground">
                              {new Date(review.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                          <p className="text-sm text-muted-foreground">{review.comment}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardHeader>
            <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
              <CardTitle>All Reviews</CardTitle>
              <div className="flex gap-2 w-full sm:w-auto">
                <div className="relative flex-1 sm:flex-initial">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search reviews..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10"
                  />
                </div>
                <Select value={filter} onValueChange={(v: any) => setFilter(v)}>
                  <SelectTrigger className="w-[140px]">
                    <Filter className="h-4 w-4 mr-2" />
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Ratings</SelectItem>
                    <SelectItem value="5">5 Stars</SelectItem>
                    <SelectItem value="4">4 Stars</SelectItem>
                    <SelectItem value="3">3 Stars</SelectItem>
                    <SelectItem value="2">2 Stars</SelectItem>
                    <SelectItem value="1">1 Star</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {filteredReviews.length === 0 ? (
              <div className="text-center py-12">
                <MessageSquare className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground">No reviews found</p>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredReviews.map((review) => (
                  <Card key={review.id}>
                    <CardContent className="p-4">
                      <div className="flex items-start gap-4">
                        <div className="h-10 w-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-semibold">
                          {review.buyerName.charAt(0).toUpperCase()}
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center justify-between mb-2">
                            <div>
                              <p className="font-semibold">{review.buyerName}</p>
                              <div className="flex items-center gap-2 mt-1">
                                <div className="flex gap-1">
                                  {[1, 2, 3, 4, 5].map((star) => (
                                    <Star
                                      key={star}
                                      className={`h-4 w-4 ${
                                        star <= review.rating
                                          ? 'fill-yellow-400 text-yellow-400'
                                          : 'text-muted-foreground'
                                      }`}
                                    />
                                  ))}
                                </div>
                                {review.isVerifiedPurchase && (
                                  <Badge variant="secondary" className="text-xs">
                                    Verified Purchase
                                  </Badge>
                                )}
                              </div>
                            </div>
                            <span className="text-sm text-muted-foreground">
                              {new Date(review.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                          <p className="text-sm text-muted-foreground mb-2">{review.comment}</p>
                          {review.sellerRating && (
                            <div className="mt-2 pt-2 border-t">
                              <p className="text-xs text-muted-foreground mb-1">Seller Rating:</p>
                              <div className="flex gap-1">
                                {[1, 2, 3, 4, 5].map((star) => (
                                  <Star
                                    key={star}
                                    className={`h-3 w-3 ${
                                      star <= review.sellerRating!
                                        ? 'fill-yellow-400 text-yellow-400'
                                        : 'text-muted-foreground'
                                    }`}
                                  />
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default Feedback;
