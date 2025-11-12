import {
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  updateDoc,
  query,
  where,
  orderBy,
  Timestamp,
} from 'firebase/firestore';
import { db } from '../firebase';
import { SupportTicket, SupportResponse } from '../types';

export const SupportService = {
  async createTicket(ticket: Omit<SupportTicket, 'id' | 'createdAt' | 'updatedAt' | 'responses'>): Promise<string> {
    const ticketData: any = {
      sellerId: ticket.sellerId,
      sellerName: ticket.sellerName,
      shopName: ticket.shopName,
      subject: ticket.subject,
      message: ticket.message,
      status: ticket.status,
      priority: ticket.priority,
      category: ticket.category,
      responses: [],
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    };
    
    // Only include productId and productName if they are defined
    if (ticket.productId) {
      ticketData.productId = ticket.productId;
    }
    if (ticket.productName) {
      ticketData.productName = ticket.productName;
    }
    
    const docRef = await addDoc(collection(db, 'supportTickets'), ticketData);
    return docRef.id;
  },

  async getTicketsBySeller(sellerId: string): Promise<SupportTicket[]> {
    try {
      const q = query(
        collection(db, 'supportTickets'),
        where('sellerId', '==', sellerId),
        orderBy('createdAt', 'desc')
      );
      const snapshot = await getDocs(q);
      return snapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : 
                     data.createdAt instanceof Date ? data.createdAt :
                     data.createdAt ? new Date(data.createdAt) : new Date(),
          updatedAt: data.updatedAt?.toDate ? data.updatedAt.toDate() :
                     data.updatedAt instanceof Date ? data.updatedAt :
                     data.updatedAt ? new Date(data.updatedAt) : new Date(),
          resolvedAt: data.resolvedAt?.toDate ? data.resolvedAt.toDate() :
                      data.resolvedAt instanceof Date ? data.resolvedAt :
                      data.resolvedAt ? new Date(data.resolvedAt) : undefined,
          responses: (data.responses || []).map((r: any) => ({
            ...r,
            createdAt: r.createdAt?.toDate ? r.createdAt.toDate() :
                       r.createdAt instanceof Date ? r.createdAt :
                       r.createdAt ? new Date(r.createdAt) : new Date(),
          })),
        } as SupportTicket;
      });
    } catch (error: any) {
      if (error.code === 'failed-precondition') {
        console.warn('Firestore index required. Loading tickets without orderBy...');
        const q = query(
          collection(db, 'supportTickets'),
          where('sellerId', '==', sellerId)
        );
        const snapshot = await getDocs(q);
        const tickets = snapshot.docs.map(doc => {
          const data = doc.data();
          return {
            id: doc.id,
            ...data,
            createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : 
                       data.createdAt instanceof Date ? data.createdAt :
                       data.createdAt ? new Date(data.createdAt) : new Date(),
            updatedAt: data.updatedAt?.toDate ? data.updatedAt.toDate() :
                       data.updatedAt instanceof Date ? data.updatedAt :
                       data.updatedAt ? new Date(data.updatedAt) : new Date(),
            resolvedAt: data.resolvedAt?.toDate ? data.resolvedAt.toDate() :
                        data.resolvedAt instanceof Date ? data.resolvedAt :
                        data.resolvedAt ? new Date(data.resolvedAt) : undefined,
            responses: (data.responses || []).map((r: any) => ({
              ...r,
              createdAt: r.createdAt?.toDate ? r.createdAt.toDate() :
                         r.createdAt instanceof Date ? r.createdAt :
                         r.createdAt ? new Date(r.createdAt) : new Date(),
            })),
          } as SupportTicket;
        });
        return tickets.sort((a, b) => {
          const aDate = a.createdAt instanceof Date ? a.createdAt : new Date(a.createdAt);
          const bDate = b.createdAt instanceof Date ? b.createdAt : new Date(b.createdAt);
          return bDate.getTime() - aDate.getTime();
        });
      }
      throw error;
    }
  },

  async getAllTickets(): Promise<SupportTicket[]> {
    try {
      const q = query(
        collection(db, 'supportTickets'),
        orderBy('createdAt', 'desc')
      );
      const snapshot = await getDocs(q);
      return snapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : 
                     data.createdAt instanceof Date ? data.createdAt :
                     data.createdAt ? new Date(data.createdAt) : new Date(),
          updatedAt: data.updatedAt?.toDate ? data.updatedAt.toDate() :
                     data.updatedAt instanceof Date ? data.updatedAt :
                     data.updatedAt ? new Date(data.updatedAt) : new Date(),
          resolvedAt: data.resolvedAt?.toDate ? data.resolvedAt.toDate() :
                      data.resolvedAt instanceof Date ? data.resolvedAt :
                      data.resolvedAt ? new Date(data.resolvedAt) : undefined,
          responses: (data.responses || []).map((r: any) => ({
            ...r,
            createdAt: r.createdAt?.toDate ? r.createdAt.toDate() :
                       r.createdAt instanceof Date ? r.createdAt :
                       r.createdAt ? new Date(r.createdAt) : new Date(),
          })),
        } as SupportTicket;
      });
    } catch (error: any) {
      if (error.code === 'failed-precondition') {
        console.warn('Firestore index required. Loading all tickets without orderBy...');
        const q = query(collection(db, 'supportTickets'));
        const snapshot = await getDocs(q);
        const tickets = snapshot.docs.map(doc => {
          const data = doc.data();
          return {
            id: doc.id,
            ...data,
            createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : 
                       data.createdAt instanceof Date ? data.createdAt :
                       data.createdAt ? new Date(data.createdAt) : new Date(),
            updatedAt: data.updatedAt?.toDate ? data.updatedAt.toDate() :
                       data.updatedAt instanceof Date ? data.updatedAt :
                       data.updatedAt ? new Date(data.updatedAt) : new Date(),
            resolvedAt: data.resolvedAt?.toDate ? data.resolvedAt.toDate() :
                        data.resolvedAt instanceof Date ? data.resolvedAt :
                        data.resolvedAt ? new Date(data.resolvedAt) : undefined,
            responses: (data.responses || []).map((r: any) => ({
              ...r,
              createdAt: r.createdAt?.toDate ? r.createdAt.toDate() :
                         r.createdAt instanceof Date ? r.createdAt :
                         r.createdAt ? new Date(r.createdAt) : new Date(),
            })),
          } as SupportTicket;
        });
        return tickets.sort((a, b) => {
          const aDate = a.createdAt instanceof Date ? a.createdAt : new Date(a.createdAt);
          const bDate = b.createdAt instanceof Date ? b.createdAt : new Date(b.createdAt);
          return bDate.getTime() - aDate.getTime();
        });
      }
      throw error;
    }
  },

  async getTicket(id: string): Promise<SupportTicket | null> {
    const docRef = doc(db, 'supportTickets', id);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      const data = docSnap.data();
      return {
        id: docSnap.id,
        ...data,
        sellerMessageCount: data.sellerMessageCount || 0,
        createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : 
                   data.createdAt instanceof Date ? data.createdAt :
                   data.createdAt ? new Date(data.createdAt) : new Date(),
        updatedAt: data.updatedAt?.toDate ? data.updatedAt.toDate() :
                   data.updatedAt instanceof Date ? data.updatedAt :
                   data.updatedAt ? new Date(data.updatedAt) : new Date(),
        resolvedAt: data.resolvedAt?.toDate ? data.resolvedAt.toDate() :
                    data.resolvedAt instanceof Date ? data.resolvedAt :
                    data.resolvedAt ? new Date(data.resolvedAt) : undefined,
        responses: (data.responses || []).map((r: any) => ({
          ...r,
          createdAt: r.createdAt?.toDate ? r.createdAt.toDate() :
                     r.createdAt instanceof Date ? r.createdAt :
                     r.createdAt ? new Date(r.createdAt) : new Date(),
        })),
      } as SupportTicket;
    }
    return null;
  },

  async addResponse(ticketId: string, response: Omit<SupportResponse, 'id' | 'createdAt'>): Promise<void> {
    const ticketRef = doc(db, 'supportTickets', ticketId);
    const ticket = await this.getTicket(ticketId);
    if (!ticket) throw new Error('Ticket not found');

    const newResponse: SupportResponse = {
      ...response,
      id: `response_${Date.now()}`,
      createdAt: new Date(),
    };

    const updatedResponses = [...(ticket.responses || []), newResponse];
    
    const updates: any = {
      responses: updatedResponses.map(r => ({
        ...r,
        createdAt: Timestamp.fromDate(r.createdAt),
      })),
      updatedAt: Timestamp.now(),
    };

    // If seller is responding to a resolved ticket, increment message count
    if (response.userRole === 'seller' && (ticket.status === 'resolved' || ticket.status === 'closed')) {
      const currentCount = ticket.sellerMessageCount || 0;
      updates.sellerMessageCount = currentCount + 1;
      // Reopen ticket if seller responds to resolved ticket
      if (currentCount < 3) {
        updates.status = 'reopened';
        updates.resolvedAt = null;
        updates.resolvedBy = null;
      }
    } else if (response.userRole !== 'seller') {
      // Admin/super user response sets status to in_progress
      updates.status = 'in_progress';
    }
    
    await updateDoc(ticketRef, updates);
  },

  async updateTicketStatus(ticketId: string, status: SupportTicket['status'], resolvedBy?: string): Promise<void> {
    const ticketRef = doc(db, 'supportTickets', ticketId);
    const updates: any = {
      status,
      updatedAt: Timestamp.now(),
    };
    
    if (status === 'resolved' || status === 'closed') {
      updates.resolvedAt = Timestamp.now();
      if (resolvedBy) {
        updates.resolvedBy = resolvedBy;
      }
      // Reset seller message count when resolved
      updates.sellerMessageCount = 0;
    } else if (status === 'reopened') {
      // When reopening, set status to in_progress and clear resolvedAt
      updates.status = 'in_progress';
      updates.resolvedAt = null;
      updates.resolvedBy = null;
      updates.sellerMessageCount = 0;
    }
    
    await updateDoc(ticketRef, updates);
  },

  async reopenTicket(ticketId: string): Promise<void> {
    await this.updateTicketStatus(ticketId, 'reopened');
  },

  async getTicketsGroupedByShop(): Promise<Record<string, SupportTicket[]>> {
    const tickets = await this.getAllTickets();
    const grouped: Record<string, SupportTicket[]> = {};
    
    tickets.forEach(ticket => {
      const key = ticket.shopName || 'Unknown Shop';
      if (!grouped[key]) {
        grouped[key] = [];
      }
      grouped[key].push(ticket);
    });
    
    return grouped;
  },

  async getTicketsGroupedByProduct(): Promise<Record<string, SupportTicket[]>> {
    const tickets = await this.getAllTickets();
    const grouped: Record<string, SupportTicket[]> = {};
    
    tickets.forEach(ticket => {
      if (ticket.productId && ticket.productName) {
        const key = `${ticket.productName} (${ticket.productId})`;
        if (!grouped[key]) {
          grouped[key] = [];
        }
        grouped[key].push(ticket);
      }
    });
    
    return grouped;
  },
};

