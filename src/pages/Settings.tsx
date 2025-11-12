import React, { useState, useEffect } from 'react';
import { Settings as SettingsIcon, Save } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { SettingsService, PlatformSettings } from '../services/settingsService';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';

const Settings: React.FC = () => {
  const { hasPermission } = useAuth();
  const [settings, setSettings] = useState<PlatformSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      setLoading(true);
      const platformSettings = await SettingsService.getSettings();
      setSettings(platformSettings);
    } catch (error) {
      console.error('Error loading settings:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!settings) return;
    try {
      setSaving(true);
      await SettingsService.updateSettings(settings);
      alert('Settings saved successfully!');
    } catch (error) {
      console.error('Error saving settings:', error);
      alert('Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  const updateSetting = (path: string, value: any) => {
    if (!settings) return;
    const keys = path.split('.');
    const newSettings = { ...settings };
    let current: any = newSettings;
    
    for (let i = 0; i < keys.length - 1; i++) {
      current[keys[i]] = { ...current[keys[i]] };
      current = current[keys[i]];
    }
    
    current[keys[keys.length - 1]] = value;
    setSettings(newSettings);
  };

  if (!hasPermission('system_settings')) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-2">Access Denied</h1>
          <p className="text-muted-foreground">Only Super Users can access system settings.</p>
        </div>
      </div>
    );
  }

  if (loading || !settings) {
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
        <SettingsIcon className="h-8 w-8" />
        <h1 className="text-3xl font-bold">System Settings</h1>
      </div>
        <Button onClick={handleSave} disabled={saving}>
          <Save className="h-4 w-4 mr-2" />
          {saving ? 'Saving...' : 'Save All Settings'}
        </Button>
      </div>

      <Tabs defaultValue="general" className="space-y-6">
        <TabsList>
          <TabsTrigger value="general">General</TabsTrigger>
          <TabsTrigger value="financial">Financial</TabsTrigger>
          <TabsTrigger value="shipping">Shipping</TabsTrigger>
          <TabsTrigger value="features">Features</TabsTrigger>
          <TabsTrigger value="homepage">Homepage</TabsTrigger>
          <TabsTrigger value="email">Email</TabsTrigger>
          <TabsTrigger value="seo">SEO</TabsTrigger>
        </TabsList>

        <TabsContent value="general" className="space-y-4">
      <Card>
        <CardHeader>
              <CardTitle>Platform Information</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label>Platform Name</Label>
                <Input
                  value={settings.platformName}
                  onChange={(e) => updateSetting('platformName', e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Currency</Label>
                  <Input
                    value={settings.currency}
                    onChange={(e) => updateSetting('currency', e.target.value)}
                  />
          </div>
                <div>
                  <Label>Currency Symbol</Label>
                  <Input
                    value={settings.currencySymbol}
                    onChange={(e) => updateSetting('currencySymbol', e.target.value)}
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="financial" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Financial Settings</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
          <div>
            <Label>Commission Rate (%)</Label>
                  <Input
                    type="number"
                    value={settings.commissionRate}
                    onChange={(e) => updateSetting('commissionRate', parseFloat(e.target.value) || 0)}
                  />
                </div>
                <div>
                  <Label>Tax Rate (%)</Label>
                  <Input
                    type="number"
                    value={settings.taxRate}
                    onChange={(e) => updateSetting('taxRate', parseFloat(e.target.value) || 0)}
                  />
                </div>
              </div>
              <div>
                <Label>Minimum Order Amount</Label>
                <Input
                  type="number"
                  value={settings.minOrderAmount}
                  onChange={(e) => updateSetting('minOrderAmount', parseFloat(e.target.value) || 0)}
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="shipping" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Shipping Settings</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label>Free Shipping Threshold</Label>
                <Input
                  type="number"
                  value={settings.freeShippingThreshold}
                  onChange={(e) => updateSetting('freeShippingThreshold', parseFloat(e.target.value) || 0)}
                />
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <Label>Standard Shipping Rate</Label>
                  <Input
                    type="number"
                    value={settings.shippingRates.standard}
                    onChange={(e) => updateSetting('shippingRates.standard', parseFloat(e.target.value) || 0)}
                  />
                </div>
                <div>
                  <Label>Express Shipping Rate</Label>
                  <Input
                    type="number"
                    value={settings.shippingRates.express}
                    onChange={(e) => updateSetting('shippingRates.express', parseFloat(e.target.value) || 0)}
                  />
                </div>
                <div>
                  <Label>Overnight Shipping Rate</Label>
                  <Input
                    type="number"
                    value={settings.shippingRates.overnight}
                    onChange={(e) => updateSetting('shippingRates.overnight', parseFloat(e.target.value) || 0)}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Return Policy (Days)</Label>
                  <Input
                    type="number"
                    value={settings.returnPolicy.days}
                    onChange={(e) => updateSetting('returnPolicy.days', parseInt(e.target.value) || 0)}
                  />
                </div>
                <div>
                  <Label>Return Conditions</Label>
                  <Input
                    value={settings.returnPolicy.conditions}
                    onChange={(e) => updateSetting('returnPolicy.conditions', e.target.value)}
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="features" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Feature Toggles</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <Label>Maintenance Mode</Label>
                  <p className="text-sm text-muted-foreground">Temporarily disable the platform</p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.maintenanceMode}
                  onChange={(e) => updateSetting('maintenanceMode', e.target.checked)}
                  className="h-4 w-4"
                />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <Label>Allow Guest Checkout</Label>
                  <p className="text-sm text-muted-foreground">Allow purchases without account</p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.allowGuestCheckout}
                  onChange={(e) => updateSetting('allowGuestCheckout', e.target.checked)}
                  className="h-4 w-4"
                />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <Label>Require Email Verification</Label>
                  <p className="text-sm text-muted-foreground">Require verified email for registration</p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.requireEmailVerification}
                  onChange={(e) => updateSetting('requireEmailVerification', e.target.checked)}
                  className="h-4 w-4"
                />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <Label>Allow Reviews</Label>
                  <p className="text-sm text-muted-foreground">Enable product reviews</p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.allowReviews}
                  onChange={(e) => updateSetting('allowReviews', e.target.checked)}
                  className="h-4 w-4"
                />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <Label>Allow Ratings</Label>
                  <p className="text-sm text-muted-foreground">Enable product ratings</p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.allowRatings}
                  onChange={(e) => updateSetting('allowRatings', e.target.checked)}
                  className="h-4 w-4"
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="homepage" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Homepage Settings</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <Label>Show Banner</Label>
                </div>
                <input
                  type="checkbox"
                  checked={settings.homepageSettings.showBanner}
                  onChange={(e) => updateSetting('homepageSettings.showBanner', e.target.checked)}
                  className="h-4 w-4"
                />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <Label>Show Featured Products</Label>
                </div>
                <input
                  type="checkbox"
                  checked={settings.homepageSettings.showFeaturedProducts}
                  onChange={(e) => updateSetting('homepageSettings.showFeaturedProducts', e.target.checked)}
                  className="h-4 w-4"
                />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <Label>Show Categories</Label>
                </div>
                <input
                  type="checkbox"
                  checked={settings.homepageSettings.showCategories}
                  onChange={(e) => updateSetting('homepageSettings.showCategories', e.target.checked)}
                  className="h-4 w-4"
                />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <Label>Show Hot Deals</Label>
                </div>
                <input
                  type="checkbox"
                  checked={settings.homepageSettings.showHotDeals}
                  onChange={(e) => updateSetting('homepageSettings.showHotDeals', e.target.checked)}
                  className="h-4 w-4"
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="email" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Email Settings</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>From Email</Label>
                  <Input
                    type="email"
                    value={settings.emailSettings.fromEmail}
                    onChange={(e) => updateSetting('emailSettings.fromEmail', e.target.value)}
                  />
                </div>
                <div>
                  <Label>From Name</Label>
                  <Input
                    value={settings.emailSettings.fromName}
                    onChange={(e) => updateSetting('emailSettings.fromName', e.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>Order Confirmation Emails</Label>
                  <input
                    type="checkbox"
                    checked={settings.emailSettings.orderConfirmation}
                    onChange={(e) => updateSetting('emailSettings.orderConfirmation', e.target.checked)}
                    className="h-4 w-4"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <Label>Shipping Updates</Label>
                  <input
                    type="checkbox"
                    checked={settings.emailSettings.shippingUpdates}
                    onChange={(e) => updateSetting('emailSettings.shippingUpdates', e.target.checked)}
                    className="h-4 w-4"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <Label>Promotions</Label>
                  <input
                    type="checkbox"
                    checked={settings.emailSettings.promotions}
                    onChange={(e) => updateSetting('emailSettings.promotions', e.target.checked)}
                    className="h-4 w-4"
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="seo" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>SEO Settings</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label>Meta Title</Label>
                <Input
                  value={settings.seoSettings.metaTitle}
                  onChange={(e) => updateSetting('seoSettings.metaTitle', e.target.value)}
                />
              </div>
              <div>
                <Label>Meta Description</Label>
                <textarea
                  value={settings.seoSettings.metaDescription}
                  onChange={(e) => updateSetting('seoSettings.metaDescription', e.target.value)}
                  className="w-full min-h-[100px] px-3 py-2 text-sm rounded-md border border-input bg-background"
                />
              </div>
              <div>
                <Label>Keywords (comma-separated)</Label>
                <Input
                  value={settings.seoSettings.keywords.join(', ')}
                  onChange={(e) => updateSetting('seoSettings.keywords', e.target.value.split(',').map(k => k.trim()))}
                />
          </div>
        </CardContent>
      </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default Settings;
