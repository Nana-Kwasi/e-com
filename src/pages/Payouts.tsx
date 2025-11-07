import React, { useState, useEffect } from 'react';
import { Wallet, Send } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';

const Payouts: React.FC = () => {
  const { hasPermission } = useAuth();
  const [sellers, setSellers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!hasPermission('manage_payouts')) {
      return;
    }
    // TODO: Implement seller payout fetching
    setLoading(false);
  }, [hasPermission]);

  const handleDisburse = async (sellerId: string, amount: number) => {
    // TODO: Implement payout disbursement
    console.log('Disburse payout:', sellerId, amount);
    alert(`Payout of GHS ${amount} will be disbursed to seller ${sellerId}`);
  };

  if (!hasPermission('manage_payouts')) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-2">Access Denied</h1>
          <p className="text-muted-foreground">Only Super Users can manage payouts.</p>
        </div>
      </div>
    );
  }

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('en-GH', { style: 'currency', currency: 'GHS' }).format(price);
  };

  return (
    <div className="p-8 space-y-6">
      <div className="flex items-center gap-2">
        <Wallet className="h-8 w-8" />
        <h1 className="text-3xl font-bold">Payout Management</h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Seller Payouts</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : sellers.length === 0 ? (
            <p className="text-muted-foreground text-center py-8">No pending payouts</p>
          ) : (
            <div className="space-y-4">
              {sellers.map((seller) => (
                <div key={seller.id} className="flex items-center justify-between p-4 border rounded-lg">
                  <div>
                    <p className="font-semibold">{seller.name}</p>
                    <p className="text-sm text-muted-foreground">
                      Pending Payout: {formatPrice(seller.pendingPayout || 0)}
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    <Badge variant="secondary">{formatPrice(seller.pendingPayout || 0)}</Badge>
                    <Button
                      onClick={() => handleDisburse(seller.id, seller.pendingPayout || 0)}
                      disabled={!seller.pendingPayout || seller.pendingPayout === 0}
                    >
                      <Send className="h-4 w-4 mr-2" />
                      Disburse
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default Payouts;

