import {
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy
} from 'firebase/firestore';
import {
  createUserWithEmailAndPassword,
  signOut,
  updatePassword,
  EmailAuthProvider,
  reauthenticateWithCredential
} from 'firebase/auth';
import { db, auth, storage } from '../firebase';
import { Seller } from '../types';
import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';

export class UserService {
  static async getSellers(): Promise<Seller[]> {
    try {
      const q = query(
        collection(db, 'users'),
        where('role', '==', 'seller')
      );

      const snapshot = await getDocs(q);
      const sellers = snapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          createdAt: data.createdAt?.toDate() || new Date(),
          updatedAt: data.updatedAt?.toDate() || new Date(),
        } as Seller;
      });

      return sellers.sort((a, b) => {
        const aDate = a.createdAt instanceof Date ? a.createdAt : new Date(a.createdAt);
        const bDate = b.createdAt instanceof Date ? b.createdAt : new Date(b.createdAt);
        return bDate.getTime() - aDate.getTime();
      });
    } catch (error: any) {
      console.error('Error fetching sellers:', error);
      if (error.code === 'failed-precondition') {
        console.warn('Firestore index might be required. Loading users without sorting...');
        const q = query(collection(db, 'users'), where('role', '==', 'seller'));
        const snapshot = await getDocs(q);
        return snapshot.docs.map(doc => {
          const data = doc.data();
          return {
            id: doc.id,
            ...data,
            createdAt: data.createdAt?.toDate() || new Date(),
            updatedAt: data.updatedAt?.toDate() || new Date(),
          } as Seller;
        });
      }
      throw error;
    }
  }

  static async getSeller(id: string): Promise<Seller | null> {
    const docRef = doc(db, 'users', id);
    const docSnap = await getDoc(docRef);
    
    if (docSnap.exists()) {
      const data = docSnap.data();
      return {
        id: docSnap.id,
        ...data,
        createdAt: data.createdAt?.toDate() || new Date(),
        updatedAt: data.updatedAt?.toDate() || new Date(),
      } as Seller;
    }
    
    return null;
  }

  static async getBuyer(id: string): Promise<{ id: string; name: string; email: string } | null> {
    try {
      const docRef = doc(db, 'users', id);
      const docSnap = await getDoc(docRef);
      
      if (docSnap.exists()) {
        const data = docSnap.data();
        return {
          id: docSnap.id,
          name: data.name || 'Unknown Buyer',
          email: data.email || '',
        };
      }
      
      return null;
    } catch (error) {
      console.error('Error fetching buyer:', error);
      return null;
    }
  }

  static async createSeller(
    userData: {
      email: string;
      password: string;
      name: string;
      phone?: string;
      businessName: string;
      sellerRole: 'super_user' | 'admin' | 'normal_seller';
      address?: string;
    },
    currentUserId: string
  ): Promise<Seller> {
    const currentUserBefore = auth.currentUser;
    const currentUserIdBefore = currentUserBefore?.uid;

    const userCredential = await createUserWithEmailAndPassword(
      auth,
      userData.email,
      userData.password
    );

    const newUserId = userCredential.user.uid;

    const seller: any = {
      id: newUserId,
      email: userData.email,
      name: userData.name,
      phone: userData.phone || null,
      address: userData.address || null,
      role: 'seller',
      sellerRole: userData.sellerRole,
      businessName: userData.businessName,
      isApproved: true,
      totalEarnings: 0,
      pendingPayout: 0,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    Object.keys(seller).forEach(key => {
      if (seller[key] === undefined) {
        delete seller[key];
      }
    });

    await setDoc(doc(db, 'users', seller.id), seller);

    await signOut(auth);
    
    return seller as Seller;
  }

  static async updateSellerRole(userId: string, newRole: 'super_user' | 'admin' | 'normal_seller'): Promise<void> {
    await updateDoc(doc(db, 'users', userId), {
      sellerRole: newRole,
      updatedAt: new Date()
    });
  }

  static async updateSeller(userId: string, updates: Partial<Seller>): Promise<void> {
    const updateData: any = {
      ...updates,
      updatedAt: new Date()
    };

    Object.keys(updateData).forEach(key => {
      if (updateData[key] === undefined) {
        delete updateData[key];
      }
    });

    await updateDoc(doc(db, 'users', userId), updateData);
  }

  static async suspendUser(userId: string, suspended: boolean): Promise<void> {
    await updateDoc(doc(db, 'users', userId), {
      isSuspended: suspended,
      updatedAt: new Date()
    });
  }

  static async deleteSeller(userId: string): Promise<void> {
    await deleteDoc(doc(db, 'users', userId));
  }

  static async resetPassword(userId: string, email: string): Promise<void> {
    await updateDoc(doc(db, 'users', userId), {
      isDefaultPassword: true,
      updatedAt: new Date()
    });
  }

  static async updatePasswordInAuth(email: string, newPassword: string): Promise<void> {
    const { sendPasswordResetEmail } = await import('firebase/auth');
    await sendPasswordResetEmail(auth, email);
  }

  static async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    const user = auth.currentUser;
    if (!user || !user.email) {
      throw new Error('No authenticated user');
    }

    const credential = EmailAuthProvider.credential(user.email, currentPassword);
    await reauthenticateWithCredential(user, credential);
    await updatePassword(user, newPassword);

    await updateDoc(doc(db, 'users', user.uid), {
      isDefaultPassword: false,
      updatedAt: new Date()
    });
  }
}

