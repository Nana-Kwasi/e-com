import {
  collection,
  doc,
  getDocs,
  getDoc,
  updateDoc,
  query,
  where,
  orderBy,
  onSnapshot,
  Timestamp,
} from 'firebase/firestore';
import { db } from '../firebase';
import { Order, OrderStatus } from '../types';

export class OrderService {
  static async getOrdersBySeller(sellerId: string): Promise<Order[]> {
    try {
      const q = query(
        collection(db, 'orders'),
        where('sellerId', '==', sellerId),
        orderBy('createdAt', 'desc')
      );

      const snapshot = await getDocs(q);
      const orders = await Promise.all(
        snapshot.docs.map(async (docSnapshot) => {
          const data = docSnapshot.data();
          
          // Check payment status from payments collection
          const paymentsQuery = query(
            collection(db, 'payments'),
            where('orderId', '==', docSnapshot.id)
          );
          const paymentsSnapshot = await getDocs(paymentsQuery);
          
          let paymentStatus = data.paymentStatus || 'pending';
          if (paymentsSnapshot.docs.length > 0) {
            const paymentData = paymentsSnapshot.docs[0].data();
            paymentStatus = paymentData.status || 'pending';
            
            // Update order if payment status is different
            if (paymentStatus !== data.paymentStatus) {
              await updateDoc(doc(db, 'orders', docSnapshot.id), {
                paymentStatus: paymentStatus,
                updatedAt: Timestamp.now(),
              });
            }
          }
          
          return {
            id: docSnapshot.id,
            orderId: data.orderId || docSnapshot.id,
            ...data,
            paymentStatus: paymentStatus,
            createdAt: data.createdAt?.toDate() || new Date(),
            updatedAt: data.updatedAt?.toDate() || new Date(),
            estimatedDelivery: data.estimatedDelivery?.toDate(),
          } as Order;
        })
      );
      return orders;
    } catch (error: any) {
      if (error.code === 'failed-precondition') {
        console.warn('Firestore index required. Loading orders without orderBy...');
        const q = query(
          collection(db, 'orders'),
          where('sellerId', '==', sellerId)
        );
        const snapshot = await getDocs(q);
        const orders = snapshot.docs.map(doc => {
          const data = doc.data();
          return {
            id: doc.id,
            orderId: data.orderId || doc.id,
            ...data,
            createdAt: data.createdAt?.toDate() || new Date(),
            updatedAt: data.updatedAt?.toDate() || new Date(),
            estimatedDelivery: data.estimatedDelivery?.toDate(),
          } as Order;
        });
        // Sort manually by createdAt
        return orders.sort((a, b) => {
          const aDate = a.createdAt instanceof Date ? a.createdAt : new Date(a.createdAt);
          const bDate = b.createdAt instanceof Date ? b.createdAt : new Date(b.createdAt);
          return bDate.getTime() - aDate.getTime();
        });
      }
      throw error;
    }
  }

  static async getOrder(id: string): Promise<Order | null> {
    const docRef = doc(db, 'orders', id);
    const docSnap = await getDoc(docRef);

    if (docSnap.exists()) {
      const data = docSnap.data();
      
      // Check payment status from payments collection
      const paymentsQuery = query(
        collection(db, 'payments'),
        where('orderId', '==', id)
      );
      const paymentsSnapshot = await getDocs(paymentsQuery);
      
      let paymentStatus = data.paymentStatus || 'pending';
      if (paymentsSnapshot.docs.length > 0) {
        const paymentData = paymentsSnapshot.docs[0].data();
        paymentStatus = paymentData.status || 'pending';
        
        // Update order if payment status is different
        if (paymentStatus !== data.paymentStatus) {
          await updateDoc(docRef, {
            paymentStatus: paymentStatus,
            updatedAt: Timestamp.now(),
          });
        }
      }
      
      return {
        id: docSnap.id,
        orderId: data.orderId || docSnap.id,
        ...data,
        paymentStatus: paymentStatus,
        createdAt: data.createdAt?.toDate() || new Date(),
        updatedAt: data.updatedAt?.toDate() || new Date(),
        estimatedDelivery: data.estimatedDelivery?.toDate(),
      } as Order;
    }
    return null;
  }

  static async updateOrderStatus(orderId: string, status: OrderStatus): Promise<void> {
    await updateDoc(doc(db, 'orders', orderId), {
      status,
      updatedAt: Timestamp.now(),
    });
  }

  static subscribeToSellerOrders(sellerId: string, callback: (orders: Order[]) => void) {
    const q = query(
      collection(db, 'orders'),
      where('sellerId', '==', sellerId),
      orderBy('createdAt', 'desc')
    );

    return onSnapshot(q, 
      (snapshot) => {
        const orders = snapshot.docs.map(doc => {
          const data = doc.data();
          return {
            id: doc.id,
            orderId: data.orderId || doc.id,
            ...data,
            createdAt: data.createdAt?.toDate() || new Date(),
            updatedAt: data.updatedAt?.toDate() || new Date(),
            estimatedDelivery: data.estimatedDelivery?.toDate(),
          } as Order;
        });
        callback(orders);
      },
      (error) => {
        if (error.code === 'failed-precondition') {
          console.warn('Firestore index required for real-time orders. Using fallback query without orderBy...');
          // Fallback to a simpler query without orderBy
          const fallbackQ = query(
            collection(db, 'orders'),
            where('sellerId', '==', sellerId)
          );
          // Set up fallback subscription
          onSnapshot(fallbackQ, (snapshot) => {
        const orders = snapshot.docs.map(doc => {
          const data = doc.data();
          return {
            id: doc.id,
            orderId: data.orderId || doc.id,
            ...data,
            createdAt: data.createdAt?.toDate() || new Date(),
            updatedAt: data.updatedAt?.toDate() || new Date(),
            estimatedDelivery: data.estimatedDelivery?.toDate(),
          } as Order;
        });
        // Sort manually by createdAt
        orders.sort((a, b) => {
              const aDate = a.createdAt instanceof Date ? a.createdAt : new Date(a.createdAt);
              const bDate = b.createdAt instanceof Date ? b.createdAt : new Date(b.createdAt);
              return bDate.getTime() - aDate.getTime();
            });
            callback(orders);
          });
        } else {
          console.error('Error in order subscription:', error);
        }
      }
    );
  }
}
