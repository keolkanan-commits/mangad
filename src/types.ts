export type UserRole = 'admin' | 'broker' | 'driver' | 'customer';

export interface UserProfile {
  uid: string;
  email: string;
  role: UserRole;
  fullName: string;
  phone?: string;
  // Specific role fields
  companyName?: string; // For Brokers
  plateNumber?: string; // For Drivers (Code 3)
  truckType?: string; // For Drivers (e.g. Flatbed, Dry Van, Box Truck)
  driverLicenseNumber?: string; // For Drivers
  createdAt: string;
  verified?: boolean; // Multi-stage verification lock
  driverLicenseUrl?: string; // Driver license file/image
  platePhotoUrl?: string; // Plate Number physical photo file/image
  referredByAgentId?: string; // Daily female field agent ID (commission attribution)
  referralCodeUsed?: string; // Alphanumeric code redeemed on signup
}

export type LoadStatus = 'available' | 'assigned' | 'at_pickup' | 'in_transit' | 'delivered';

export interface Load {
  id: string;
  pickupLoc: string;
  deliveryLoc: string;
  price: number;
  distance: number; // in km
  cargoType: string;
  weight: string;
  status: LoadStatus;
  brokerId: string;
  driverId?: string;
  assignedDriverName?: string;
  documentUrl?: string; // Transit document/delivery proof URL
  bankReceiptUrl?: string; // Payment bank receipt URL
  createdAt: string;
  completedAt?: string; // for strict financial log audits
  pickupCoords?: { lat: number; lng: number };
  deliveryCoords?: { lat: number; lng: number };
}

export interface DriverState {
  uid: string;
  fullName: string;
  plateNumber: string;
  status: 'idle' | 'busy';
  currentCoordinates?: { lat: number; lng: number };
}
