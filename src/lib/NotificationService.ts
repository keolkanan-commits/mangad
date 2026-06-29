import { Load, UserProfile } from '../types';
import { simDatabase } from './firebase';

export interface InAppNotification {
  id: string;
  recipientId: string; // specific user UID or 'all'
  recipientRole?: 'driver' | 'broker' | 'customer';
  title: string;
  body: string;
  type: 'new_job' | 'delivered' | 'rate_limit';
  metadata: {
    loadId: string;
    cargoType?: string;
    distance?: number;
  };
  createdAt: string;
  read: boolean;
}

// Simple pub-sub listener mechanism for real-time reactive in-app toasts
type NotificationListener = (notif: InAppNotification) => void;
const listeners = new Set<NotificationListener>();

export const NotificationService = {
  // Subscribe to real-time incoming notification events (e.g. for toast popups)
  subscribe(listener: NotificationListener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  // Broadcast a notification to active subscribers
  broadcast(notif: InAppNotification) {
    listeners.forEach((listener) => {
      try {
        listener(notif);
      } catch (err) {
        console.error("Error invoking notification listener:", err);
      }
    });
  },

  // Get notifications for a specific user
  getNotificationsForUser(userUid: string, userRole: 'driver' | 'broker' | 'customer' | 'admin'): InAppNotification[] {
    const allNotifs: InAppNotification[] = JSON.parse(localStorage.getItem('mangadet_notifications') || '[]');
    
    return allNotifs.filter(n => 
      n.recipientId === userUid || 
      n.recipientId === 'all' ||
      (n.recipientRole === userRole)
    ).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  // Mark all notifications as read for a user
  markAllAsRead(userUid: string) {
    const allNotifs: InAppNotification[] = JSON.parse(localStorage.getItem('mangadet_notifications') || '[]');
    const updated = allNotifs.map(n => {
      if (n.recipientId === userUid || n.recipientId === 'all') {
        return { ...n, read: true };
      }
      return n;
    });
    localStorage.setItem('mangadet_notifications', JSON.stringify(updated));
  },

  // Triggered when a cargo load is posted (FCM simulation for drivers within 50km)
  triggerNewJobNearby(load: Load) {
    // 1. Fetch all drivers from sim database
    const users = simDatabase.getUsers();
    const drivers = users.filter(u => u.role === 'driver');
    
    // Resolve load pickup coordinates
    const loadCoords = resolveLoadPickupCoords(load.pickupLoc);
    const notificationsToPersist: InAppNotification[] = [];

    drivers.forEach(driver => {
      // Driver starting coordinate mock matching getDriverCoords in BrokerDashboard
      const driverCoords = getDriverSimulatedCoords(driver);
      
      // Calculate Haversine distance
      const distanceKm = getHaversineDistanceKmValue(
        loadCoords.lat,
        loadCoords.lng,
        driverCoords.lat,
        driverCoords.lng
      );

      // Rule: Within 50km radius
      if (distanceKm <= 50) {
        const notif: InAppNotification = {
          id: `notif_${Math.random().toString(36).substr(2, 9)}`,
          recipientId: driver.uid,
          recipientRole: 'driver',
          title: '🚨 New Cargo Job Nearby!',
          body: `A new available cargo load "${load.cargoType}" (${load.weight}) is located ${distanceKm.toFixed(1)} km away. Accept now!`,
          type: 'new_job',
          metadata: {
            loadId: load.id,
            cargoType: load.cargoType,
            distance: distanceKm
          },
          createdAt: new Date().toISOString(),
          read: false
        };

        notificationsToPersist.push(notif);
        // Instant broadcast for active session
        this.broadcast(notif);
      }
    });

    // Save notifications to LocalStorage
    const allNotifs: InAppNotification[] = JSON.parse(localStorage.getItem('mangadet_notifications') || '[]');
    localStorage.setItem('mangadet_notifications', JSON.stringify([...allNotifs, ...notificationsToPersist]));
  },

  // Triggered when a driver marks a job as 'delivered' (Push logic to Broker & Customer instantly)
  triggerJobDelivered(load: Load) {
    const notificationsToPersist: InAppNotification[] = [];

    // 1. Notify the Broker
    if (load.brokerId) {
      const brokerNotif: InAppNotification = {
        id: `notif_${Math.random().toString(36).substr(2, 9)}`,
        recipientId: load.brokerId,
        recipientRole: 'broker',
        title: '📦 Shipment Delivered Successfully!',
        body: `Driver "${load.assignedDriverName || 'Fleet Operator'}" has updated Order #${load.id} status to Delivered. Review client invoice and Code-3 compliance receipt.`,
        type: 'delivered',
        metadata: {
          loadId: load.id,
          cargoType: load.cargoType
        },
        createdAt: new Date().toISOString(),
        read: false
      };
      notificationsToPersist.push(brokerNotif);
      this.broadcast(brokerNotif);
    }

    // 2. Notify the Customers / Clients
    // In our sim database we can push to all customers, or find related customers
    const users = simDatabase.getUsers();
    const customers = users.filter(u => u.role === 'customer');
    
    customers.forEach(customer => {
      const customerNotif: InAppNotification = {
        id: `notif_${Math.random().toString(36).substr(2, 9)}`,
        recipientId: customer.uid,
        recipientRole: 'customer',
        title: '🔔 Your Consignment Saved Securely!',
        body: `Order #${load.id} ("${load.cargoType}") has been officially fulfilled at the delivery point. Your Proof of Delivery receipt is now ready for view.`,
        type: 'delivered',
        metadata: {
          loadId: load.id,
          cargoType: load.cargoType
        },
        createdAt: new Date().toISOString(),
        read: false
      };
      notificationsToPersist.push(customerNotif);
      this.broadcast(customerNotif);
    });

    const allNotifs: InAppNotification[] = JSON.parse(localStorage.getItem('mangadet_notifications') || '[]');
    localStorage.setItem('mangadet_notifications', JSON.stringify([...allNotifs, ...notificationsToPersist]));
  }
};

// Coordinate helpers replicated cleanly to keep service self-contained & decoupled
function getDriverSimulatedCoords(drv: UserProfile): { lat: number; lng: number } {
  if (drv.uid === 'driver_demo_1') return { lat: 9.02, lng: 38.75 }; // Addis Ababa
  if (drv.uid === 'driver_pending_1') return { lat: 7.05, lng: 38.49 }; // Hawassa
  const saltLat = (drv.fullName.charCodeAt(0) % 10) * 0.08;
  const saltLng = (drv.fullName.charCodeAt(1) % 10) * 0.08;
  return { lat: 9.01 + saltLat, lng: 38.79 + saltLng };
}

function resolveLoadPickupCoords(pickup: string): { lat: number; lng: number } {
  const norm = pickup.toLowerCase();
  if (norm.includes('addis') || norm.includes('bole')) return { lat: 9.02, lng: 38.75 };
  if (norm.includes('hawassa')) return { lat: 7.05, lng: 38.49 };
  if (norm.includes('kombolcha') || norm.includes('mekelle')) return { lat: 11.08, lng: 39.73 };
  if (norm.includes('djibouti')) return { lat: 11.58, lng: 43.14 };
  if (norm.includes('lemi') || norm.includes('ensaro')) return { lat: 9.78, lng: 38.92 };
  if (norm.includes('adama')) return { lat: 8.54, lng: 39.27 };
  return { lat: 9.03, lng: 38.74 }; // Default to central Addis
}

function getHaversineDistanceKmValue(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Earth radius in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}
