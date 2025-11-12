import { db } from '../firebase';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  Timestamp,
} from 'firebase/firestore';

export interface PlatformSettings {
  id: string;
  platformName: string;
  commissionRate: number;
  taxRate: number;
  currency: string;
  currencySymbol: string;
  minOrderAmount: number;
  freeShippingThreshold: number;
  shippingRates: {
    standard: number;
    express: number;
    overnight: number;
  };
  returnPolicy: {
    days: number;
    conditions: string;
  };
  paymentMethods: string[];
  supportedCountries: string[];
  maintenanceMode: boolean;
  allowGuestCheckout: boolean;
  requireEmailVerification: boolean;
  allowReviews: boolean;
  allowRatings: boolean;
  featuredCategories: string[];
  homepageSettings: {
    showBanner: boolean;
    bannerImage?: string;
    bannerText?: string;
    showFeaturedProducts: boolean;
    showCategories: boolean;
    showHotDeals: boolean;
  };
  emailSettings: {
    fromEmail: string;
    fromName: string;
    orderConfirmation: boolean;
    shippingUpdates: boolean;
    promotions: boolean;
  };
  socialMedia: {
    facebook?: string;
    twitter?: string;
    instagram?: string;
    youtube?: string;
  };
  seoSettings: {
    metaTitle: string;
    metaDescription: string;
    keywords: string[];
  };
  createdAt: Date;
  updatedAt: Date;
}

const SETTINGS_DOC_ID = 'platform_settings';

export const SettingsService = {
  async getSettings(): Promise<PlatformSettings | null> {
    const docRef = doc(db, 'settings', SETTINGS_DOC_ID);
    const docSnap = await getDoc(docRef);
    
    if (!docSnap.exists()) {
      return this.getDefaultSettings();
    }
    
    const data = docSnap.data();
    return {
      id: docSnap.id,
      ...data,
      createdAt: data.createdAt?.toDate() || new Date(),
      updatedAt: data.updatedAt?.toDate() || new Date(),
    } as PlatformSettings;
  },

  async updateSettings(updates: Partial<PlatformSettings>): Promise<void> {
    const docRef = doc(db, 'settings', SETTINGS_DOC_ID);
    const currentDoc = await getDoc(docRef);
    
    if (!currentDoc.exists()) {
      const defaultSettings = this.getDefaultSettings();
      await setDoc(docRef, {
        ...defaultSettings,
        ...updates,
        updatedAt: Timestamp.now(),
      });
    } else {
      await updateDoc(docRef, {
        ...updates,
        updatedAt: Timestamp.now(),
      });
    }
  },

  getDefaultSettings(): PlatformSettings {
    return {
      id: SETTINGS_DOC_ID,
      platformName: 'Amansan-Shop',
      commissionRate: 5,
      taxRate: 0,
      currency: 'GHS',
      currencySymbol: '₵',
      minOrderAmount: 0,
      freeShippingThreshold: 200,
      shippingRates: {
        standard: 10,
        express: 25,
        overnight: 50,
      },
      returnPolicy: {
        days: 30,
        conditions: 'Items must be in original condition with tags attached',
      },
      paymentMethods: ['card', 'mobile_money', 'cash_on_delivery'],
      supportedCountries: ['Ghana'],
      maintenanceMode: false,
      allowGuestCheckout: true,
      requireEmailVerification: false,
      allowReviews: true,
      allowRatings: true,
      featuredCategories: [],
      homepageSettings: {
        showBanner: true,
        showFeaturedProducts: true,
        showCategories: true,
        showHotDeals: true,
      },
      emailSettings: {
        fromEmail: 'noreply@amansan-shop.com',
        fromName: 'Amansan-Shop',
        orderConfirmation: true,
        shippingUpdates: true,
        promotions: true,
      },
      socialMedia: {},
      seoSettings: {
        metaTitle: 'Amansan-Shop - Your Online Shopping Destination',
        metaDescription: 'Shop the latest products at unbeatable prices',
        keywords: ['ecommerce', 'shopping', 'online store'],
      },
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  },
};

