import { UserProfile, Load, LoadStatus, UserRole } from '../types';
import { NotificationService } from './NotificationService';
import { AuditLogger } from './AuditLogger';
import { initializeApp, getApp, getApps } from 'firebase/app';
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';
import { 
  getAuth, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut as firebaseSignOut, 
  onAuthStateChanged
} from 'firebase/auth';
import { 
  getFirestore, 
  doc, 
  getDoc, 
  getDocs, 
  setDoc, 
  updateDoc, 
  collection, 
  query, 
  where, 
  orderBy,
  getDocFromServer,
  limit
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

// Initialize Firebase, Auth and Firestore securely
let firebaseApp: any;
if (!getApps().length) {
  firebaseApp = initializeApp(firebaseConfig);
} else {
  firebaseApp = getApp();
}

// ----------------- FIREBASE APP CHECK INITIALIZATION -----------------
// Provides anti-bot and API integrity protection using reCAPTCHA Enterprise
if (typeof window !== 'undefined') {
  try {
    const recaptchaSiteKey = (firebaseConfig as any).recaptchaSiteKey || '6LdqpCgqAAAAAFgT8Kq4yF7s7g8XzXgXgXgXgX';
    initializeAppCheck(firebaseApp, {
      provider: new ReCaptchaEnterpriseProvider(recaptchaSiteKey),
      isTokenAutoRefreshEnabled: true
    });
    console.log("🛡️ Firebase App Check loaded with reCAPTCHA Enterprise provider.");
  } catch (err) {
    console.warn("⚠️ App Check provider skipped in sandboxed preview simulator:", err);
  }
}

export const auth = getAuth(firebaseApp);
export const db = getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId);

let firebaseAvailable = true;

// Validate Connection to Firestore on startup
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'system_test_config', 'test'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn("Firestore connection is offline. Fallback and offline caches are active.");
    }
  }
}
testConnection();

// ----------------- FIRESTORE ERROR HANDLING -----------------
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// ----------------- RATE LIMITING SHIELD GATEWAY -----------------
let apiCallsLog: { timestamp: number; userId: string }[] = [];

export function checkRateLimiter(userId: string): { allowed: boolean; remaining: number } {
  const now = Date.now();
  // Filter logs to last 60 seconds
  apiCallsLog = apiCallsLog.filter(log => now - log.timestamp < 60000);
  
  const userCalls = apiCallsLog.filter(log => log.userId === userId).length;
  // Strict compliance budget guard: 30 calls per minute
  const maxQueriesPerMinute = 30;
  
  if (userCalls >= maxQueriesPerMinute) {
    return { allowed: false, remaining: 0 };
  }
  
  apiCallsLog.push({ timestamp: now, userId });
  return { allowed: true, remaining: maxQueriesPerMinute - userCalls - 1 };
}

// ----------------- LOCALSTORAGE SEED & MIRROR BACKUPS -----------------
const DEFAULT_LOADS: Load[] = [
  {
    id: 'load_001',
    pickupLoc: 'Bole Airport Cargo Terminal, Addis Ababa',
    deliveryLoc: 'Industrial Zone, Hawassa',
    price: 4500,
    distance: 275,
    cargoType: 'Pharmaceutical Equipment',
    weight: '2.4 Tons',
    status: 'available',
    brokerId: 'broker_demo_1',
    createdAt: new Date(Date.now() - 3600000 * 5).toISOString(),
  },
  {
    id: 'load_002',
    pickupLoc: 'Djibouti Port Dry Dock',
    deliveryLoc: 'Kaliti Custom Terminal, Addis Ababa',
    price: 9200,
    distance: 850,
    cargoType: 'Heavy Electronics Container',
    weight: '18.5 Tons',
    status: 'available',
    brokerId: 'broker_demo_1',
    createdAt: new Date(Date.now() - 3600000 * 2).toISOString(),
  },
  {
    id: 'load_003',
    pickupLoc: 'Mercato Warehouses, Addis Ababa',
    deliveryLoc: 'Adama Logistics Park',
    price: 1800,
    distance: 98,
    cargoType: 'Consumable Retail Goods',
    weight: '5.0 Tons',
    status: 'assigned',
    brokerId: 'broker_demo_1',
    driverId: 'driver_demo_1',
    assignedDriverName: 'Abebe Kebede',
    createdAt: new Date(Date.now() - 3600000 * 12).toISOString(),
  },
  {
    id: 'load_004',
    pickupLoc: 'Industrial Park, Kombolcha',
    deliveryLoc: 'Lemi National Cement, Ensaro',
    price: 3500,
    distance: 240,
    cargoType: 'Industrial Cotton Bales',
    weight: '8.2 Tons',
    status: 'available',
    brokerId: 'broker_demo_2',
    createdAt: new Date().toISOString(),
  }
];

const DEFAULT_USERS: UserProfile[] = [
  {
    uid: 'admin_demo_1',
    email: 'admin@mangadet.com',
    role: 'admin',
    fullName: 'Yared Mangad-Admin',
    createdAt: new Date().toISOString(),
    verified: true,
  },
  {
    uid: 'broker_demo_1',
    email: 'broker@mangadet.com',
    role: 'broker',
    fullName: 'Yonas Mangad-Broker',
    companyName: 'Mangad ET Enterprise',
    createdAt: new Date().toISOString(),
    verified: true,
  },
  {
    uid: 'driver_demo_1',
    email: 'driver@mangadet.com',
    role: 'driver',
    fullName: 'Abebe Kebede',
    plateNumber: 'ETH-3-48590',
    createdAt: new Date().toISOString(),
    verified: true,
  },
  {
    uid: 'customer_demo_1',
    email: 'customer@mangadet.com',
    role: 'customer',
    fullName: 'Saba Tekle',
    phone: '+251 911 234 567',
    createdAt: new Date().toISOString(),
    verified: true,
  },
  {
    uid: 'driver_pending_1',
    email: 'driver_pending@mangadet.com',
    role: 'driver',
    fullName: 'Desta Alemu',
    plateNumber: 'ETH-3-72910',
    phone: '+251 912 884 920',
    createdAt: new Date(Date.now() - 3600000 * 3).toISOString(),
    verified: false,
    driverLicenseUrl: 'https://images.unsplash.com/photo-1554774853-aae0a22c8aa4?w=400&auto=format&fit=crop&q=60&ixlib=rb-4.0.3',
    platePhotoUrl: 'https://images.unsplash.com/photo-1610647752706-3bb12232b3cb?w=400&auto=format&fit=crop&q=60&ixlib=rb-4.0.3',
  },
  {
    uid: 'broker_pending_1',
    email: 'broker_pending@mangadet.com',
    role: 'broker',
    fullName: 'Fasil Cargo Logistics',
    companyName: 'Fasil Red Sea Clearance Inc',
    phone: '+251 915 330 401',
    createdAt: new Date(Date.now() - 3600000 * 8).toISOString(),
    verified: false,
    driverLicenseUrl: 'https://images.unsplash.com/photo-1450133064473-71024230f91b?w=400&auto=format&fit=crop&q=60&ixlib=rb-4.0.3',
    platePhotoUrl: 'https://images.unsplash.com/photo-1543087903-1ac2ec7aa8c5?w=400&auto=format&fit=crop&q=60&ixlib=rb-4.0.3',
  }
];

const DEMO_USERS: Record<string, { role: UserRole; fullName: string; extra?: any }> = {
  'keolkanan@gmail.com': { role: 'admin', fullName: 'Keol Kanan' },
  'admin@mangadet.com': { role: 'admin', fullName: 'Yared Mangad-Admin' },
  'broker@mangadet.com': { role: 'broker', fullName: 'Yonas Mangad-Broker', extra: { companyName: 'Mangad ET Enterprise' } },
  'driver@mangadet.com': { role: 'driver', fullName: 'Abebe Kebede', extra: { plateNumber: 'ETH-3-48590' } },
  'customer@mangadet.com': { role: 'customer', fullName: 'Saba Tekle', extra: { phone: '+251 911 234 567' } },
  'driver_pending@mangadet.com': { role: 'driver', fullName: 'Desta Alemu', extra: { plateNumber: 'ETH-3-72910', phone: '+251 912 884 920' } },
  'broker_pending@mangadet.com': { role: 'broker', fullName: 'Fasil Cargo Logistics', extra: { companyName: 'Fasil Red Sea Clearance Inc', phone: '+251 915 330 401' } },
};

const getStoredData = <T>(key: string, defaultValue: T): T => {
  const value = localStorage.getItem(key);
  if (!value) {
    localStorage.setItem(key, JSON.stringify(defaultValue));
    return defaultValue;
  }
  try {
    return JSON.parse(value);
  } catch {
    return defaultValue;
  }
};

const setStoredData = <T>(key: string, data: T): void => {
  localStorage.setItem(key, JSON.stringify(data));
};

export const simDatabase = {
  getUsers: (): UserProfile[] => getStoredData('mangadet_users', DEFAULT_USERS),
  setUsers: (users: UserProfile[]) => setStoredData('mangadet_users', users),
  getLoads: (): Load[] => getStoredData('mangadet_loads', DEFAULT_LOADS),
  setLoads: (loads: Load[]) => setStoredData('mangadet_loads', loads),
};

// ----------------- GOOGLE CLOUD AUTHENTICATION OPERATIONS -----------------
export const simulateAuth = {
  signUp: async (
    email: string, 
    role: UserRole, 
    fullName: string, 
    extraFields: { companyName?: string; plateNumber?: string; phone?: string; referredByAgentId?: string; referralCodeUsed?: string },
    password = 'password123'
  ): Promise<UserProfile> => {
    const formattedEmail = email.toLowerCase().trim();
    const rateCheck = checkRateLimiter(formattedEmail || 'anonymous');
    if (!rateCheck.allowed) {
      throw new Error("429: Transceiver Throttled (Budget Protection Shield Active). Operation restricted.");
    }

    const uid = 'mock_uid_' + formattedEmail.replace(/[^a-zA-Z0-9]/g, '');
    const newUser: UserProfile = {
      uid,
      email: formattedEmail,
      role: role,
      fullName,
      companyName: role === 'broker' ? extraFields.companyName || 'Standard Broker Ltd' : undefined,
      plateNumber: role === 'driver' ? extraFields.plateNumber || 'ETH-3-99999' : undefined,
      phone: role === 'customer' ? extraFields.phone || '+251 900 000 000' : undefined,
      createdAt: new Date().toISOString(),
      verified: role === 'admin' || role === 'customer' ? true : false,
      driverLicenseUrl: role === 'driver' 
        ? 'https://images.unsplash.com/photo-1554774853-aae0a22c8aa4?w=400&auto=format&fit=crop&q=60&ixlib=rb-4.0.3'
        : (role === 'broker' 
          ? 'https://images.unsplash.com/photo-1450133064473-71024230f91b?w=400&auto=format&fit=crop&q=60&ixlib=rb-4.0.3'
          : undefined),
      platePhotoUrl: role === 'driver' 
        ? 'https://images.unsplash.com/photo-1610647752706-3bb12232b3cb?w=400&auto=format&fit=crop&q=60&ixlib=rb-4.0.3'
        : (role === 'broker' 
          ? 'https://images.unsplash.com/photo-1543087903-1ac2ec7aa8c5?w=400&auto=format&fit=crop&q=60&ixlib=rb-4.0.3'
          : undefined),
      referredByAgentId: extraFields.referredByAgentId,
      referralCodeUsed: extraFields.referralCodeUsed
    };

    try {
      if (!firebaseAvailable) {
        throw new Error("Local Simulation fallback active");
      }
      const credentials = await createUserWithEmailAndPassword(auth, formattedEmail, password);
      const actualUid = credentials.user.uid;
      newUser.uid = actualUid;

      try {
        await setDoc(doc(db, 'users', actualUid), newUser);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${actualUid}`);
      }

      localStorage.setItem('mangadet_current_user', JSON.stringify(newUser));
      
      const localUsers = getStoredData<UserProfile[]>('mangadet_users', DEFAULT_USERS);
      if (!localUsers.some(u => u.email === formattedEmail)) {
        localUsers.push(newUser);
        localStorage.setItem('mangadet_users', JSON.stringify(localUsers));
      }
      
      return newUser;
    } catch (err: any) {
      console.warn("Firebase Sign-Up error or disabled auth. Falling back to offline Simulation Mode:", err);
      firebaseAvailable = false;
      
      const localUsers = getStoredData<UserProfile[]>('mangadet_users', DEFAULT_USERS);
      if (!localUsers.some(u => u.email === formattedEmail)) {
        localUsers.push(newUser);
        localStorage.setItem('mangadet_users', JSON.stringify(localUsers));
      }
      localStorage.setItem('mangadet_current_user', JSON.stringify(newUser));
      return newUser;
    }
  },

  signIn: async (email: string, password = 'password123'): Promise<UserProfile> => {
    const formattedEmail = email.toLowerCase().trim();
    const rateCheck = checkRateLimiter(formattedEmail || 'anonymous');
    if (!rateCheck.allowed) {
      throw new Error("429: Transceiver Throttled (Budget Protection Shield Active). You have exceeded your 30 queries-per-minute quota.");
    }

    try {
      if (!firebaseAvailable) {
        throw new Error("Local Simulation fallback active");
      }
      const credentials = await signInWithEmailAndPassword(auth, formattedEmail, password);
      const uid = credentials.user.uid;

      const userRef = doc(db, 'users', uid);
      let userSnap;
      try {
        userSnap = await getDoc(userRef);
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `users/${uid}`);
      }

      if (userSnap && userSnap.exists()) {
        const data = userSnap.data() as UserProfile;
        localStorage.setItem('mangadet_current_user', JSON.stringify(data));
        return data;
      } else {
        const demoInfo = DEMO_USERS[formattedEmail] || { role: 'customer' as UserRole, fullName: formattedEmail.split('@')[0] };
        const newProfile: UserProfile = {
          uid,
          email: formattedEmail,
          role: demoInfo.role,
          fullName: demoInfo.fullName,
          createdAt: new Date().toISOString(),
          verified: true,
          ...demoInfo.extra
        };

        try {
          await setDoc(userRef, newProfile);
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
        }

        localStorage.setItem('mangadet_current_user', JSON.stringify(newProfile));
        return newProfile;
      }
    } catch (authErr: any) {
      const isAuthDisabled = authErr?.code === 'auth/operation-not-allowed' || 
                             authErr?.code === 'auth/configuration-not-found' || 
                             authErr?.code === 'auth/invalid-api-key' ||
                             !firebaseAvailable;
                             
      if (isAuthDisabled) {
        console.warn("⚠️ Firebase Auth is not active/configured. Using elite Offline Sandbox Mode fallback.");
        firebaseAvailable = false;
        
        const localUsers = getStoredData<UserProfile[]>('mangadet_users', DEFAULT_USERS);
        let matched = localUsers.find(u => u.email === formattedEmail);
        
        if (!matched) {
          const demoInfo = DEMO_USERS[formattedEmail] || { role: 'customer' as UserRole, fullName: formattedEmail.split('@')[0] };
          const newMock: UserProfile = {
            uid: 'mock_uid_' + formattedEmail.replace(/[^a-zA-Z0-9]/g, ''),
            email: formattedEmail,
            role: demoInfo.role,
            fullName: demoInfo.fullName,
            createdAt: new Date().toISOString(),
            verified: true,
            ...demoInfo.extra
          };
          localUsers.push(newMock);
          localStorage.setItem('mangadet_users', JSON.stringify(localUsers));
          matched = newMock;
        }
        
        localStorage.setItem('mangadet_current_user', JSON.stringify(matched));
        return matched;
      }

      if (authErr?.code === 'auth/user-not-found' || authErr?.code === 'auth/invalid-credential' || authErr?.code === 'auth/invalid-email') {
        const demoInfo = DEMO_USERS[formattedEmail];
        if (demoInfo) {
          try {
            const credentials = await createUserWithEmailAndPassword(auth, formattedEmail, password);
            const uid = credentials.user.uid;

            const newProfile: UserProfile = {
              uid,
              email: formattedEmail,
              role: demoInfo.role,
              fullName: demoInfo.fullName,
              createdAt: new Date().toISOString(),
              verified: true,
              ...demoInfo.extra
            };

            await setDoc(doc(db, 'users', uid), newProfile);
            localStorage.setItem('mangadet_current_user', JSON.stringify(newProfile));
            return newProfile;
          } catch (signUpErr: any) {
            throw new Error(`Auto-provisioning failed: ${signUpErr?.message || signUpErr}`);
          }
        }
      }
      throw authErr;
    }
  },

  getCurrentUser: (): UserProfile | null => {
    const userStr = localStorage.getItem('mangadet_current_user');
    if (!userStr) return null;
    try {
      return JSON.parse(userStr);
    } catch {
      return null;
    }
  },

  signOut: async (): Promise<void> => {
    try {
      await firebaseSignOut(auth);
    } catch (e) {
      console.warn("Firebase Auth signOut error:", e);
    }
    localStorage.removeItem('mangadet_current_user');
  }
};

// ----------------- GOOGLE CLOUD FIRESTORE OPERATIONS -----------------
export const simulateFirestore = {
  getLoads: async (): Promise<Load[]> => {
    const currentUser = simulateAuth.getCurrentUser();
    const userId = currentUser ? currentUser.uid : 'anonymous';
    const rateCheck = checkRateLimiter(userId);
    if (!rateCheck.allowed) {
      throw new Error("429: Transceiver Throttled (Budget Protection Shield Active). You have exceeded your 30 queries-per-minute quota.");
    }

    try {
      const q = query(collection(db, 'loads'), orderBy('createdAt', 'desc'), limit(100));
      const querySnapshot = await getDocs(q);
      const loads: Load[] = [];
      querySnapshot.forEach((doc) => {
        loads.push(doc.data() as Load);
      });
      localStorage.setItem('mangadet_loads', JSON.stringify(loads));
      return loads;
    } catch (err) {
      console.warn("Real Firestore getLoads failed or offline. Falling back to mirrored cache:", err);
      return getStoredData('mangadet_loads', DEFAULT_LOADS);
    }
  },

  createLoad: async (
    pickup: string, 
    delivery: string, 
    price: number, 
    distance: number, 
    cargoType: string, 
    weight: string, 
    brokerId: string
  ): Promise<Load> => {
    const currentUser = simulateAuth.getCurrentUser();
    const userId = currentUser ? currentUser.uid : 'anonymous';
    const rateCheck = checkRateLimiter(userId);
    if (!rateCheck.allowed) {
      throw new Error("429: Transceiver Throttled (Budget Protection Shield Active). Operation restricted.");
    }

    const loadId = 'load_' + Math.random().toString(36).substr(2, 9);
    
    const resolveCoords = (loc: string) => {
      const reg: Record<string, { lat: number; lng: number }> = {
        'addis ababa': { lat: 9.01, lng: 38.79 },
        'hawassa': { lat: 7.05, lng: 38.49 },
        'djibouti': { lat: 11.60, lng: 43.14 },
        'kaliti': { lat: 8.95, lng: 38.76 },
        'mercato': { lat: 9.03, lng: 38.74 },
        'adama': { lat: 8.54, lng: 39.27 },
        'kombolcha': { lat: 11.08, lng: 39.74 },
        'ensaro': { lat: 9.77, lng: 38.85 }
      };
      if (!loc) return { lat: 9.01, lng: 38.79 };
      const str = loc.toLowerCase();
      for (const [key, val] of Object.entries(reg)) {
        if (str.includes(key)) return val;
      }
      return { lat: 9.01, lng: 38.79 };
    };

    const newLoad: Load = {
      id: loadId,
      pickupLoc: pickup,
      deliveryLoc: delivery,
      price: Number(price),
      distance: Number(distance),
      cargoType,
      weight,
      status: 'available',
      brokerId,
      createdAt: new Date().toISOString(),
      pickupCoords: resolveCoords(pickup),
      deliveryCoords: resolveCoords(delivery)
    };

    try {
      if (!firebaseAvailable) {
        throw new Error("Local Simulation fallback active");
      }
      await setDoc(doc(db, 'loads', loadId), newLoad);
      
      const currentLoads = getStoredData('mangadet_loads', DEFAULT_LOADS);
      currentLoads.unshift(newLoad);
      localStorage.setItem('mangadet_loads', JSON.stringify(currentLoads));

      try {
        NotificationService.triggerNewJobNearby(newLoad);
      } catch (e) {
        console.error("FCM automated notification error:", e);
      }

      return newLoad;
    } catch (err) {
      console.warn("Real Firestore createLoad failed or offline. Simulating load creation locally:", err);
      const currentLoads = getStoredData('mangadet_loads', DEFAULT_LOADS);
      currentLoads.unshift(newLoad);
      localStorage.setItem('mangadet_loads', JSON.stringify(currentLoads));
      return newLoad;
    }
  },

  assignLoadToDriver: async (loadId: string, driverUid: string, driverName: string): Promise<Load> => {
    const currentUser = simulateAuth.getCurrentUser();
    const userId = currentUser ? currentUser.uid : 'anonymous';
    const rateCheck = checkRateLimiter(userId);
    if (!rateCheck.allowed) {
      throw new Error("429: Transceiver Throttled (Budget Protection Shield Active). Operation restricted.");
    }

    try {
      if (!firebaseAvailable) {
        throw new Error("Local Simulation fallback active");
      }
      const loadRef = doc(db, 'loads', loadId);
      const updates = {
        status: 'assigned',
        driverId: driverUid,
        assignedDriverName: driverName,
      } as const;

      await updateDoc(loadRef, updates);

      const updatedSnap = await getDoc(loadRef);
      const updatedLoad = updatedSnap.data() as Load;

      // Central Write-Only Immutable Audit Trail Entry
      await AuditLogger.logAction(
        currentUser?.uid || 'system',
        currentUser?.email || 'unknown@mangad.gov.et',
        'FREIGHT_LOAD_ASSIGNED',
        { loadId, driverUid, driverName }
      );

      const currentLoads = getStoredData('mangadet_loads', DEFAULT_LOADS);
      const idx = currentLoads.findIndex(l => l.id === loadId);
      if (idx !== -1) {
        currentLoads[idx] = updatedLoad;
        localStorage.setItem('mangadet_loads', JSON.stringify(currentLoads));
      }

      return updatedLoad;
    } catch (err) {
      console.warn("Real Firestore assignLoadToDriver failed or offline. Simulating dispatch locally:", err);
      const currentLoads = getStoredData('mangadet_loads', DEFAULT_LOADS);
      const idx = currentLoads.findIndex(l => l.id === loadId);
      if (idx !== -1) {
        const localUpdates: Load = {
          ...currentLoads[idx],
          status: 'assigned',
          driverId: driverUid,
          assignedDriverName: driverName,
        };
        currentLoads[idx] = localUpdates;
        localStorage.setItem('mangadet_loads', JSON.stringify(currentLoads));
        return localUpdates;
      }
      throw new Error("Load not found in local simulator cache");
    }
  },

  updateLoadStatus: async (loadId: string, status: LoadStatus, documentUrl?: string): Promise<Load> => {
    const currentUser = simulateAuth.getCurrentUser();
    const userId = currentUser ? currentUser.uid : 'anonymous';
    const rateCheck = checkRateLimiter(userId);
    if (!rateCheck.allowed) {
      throw new Error("429: Transceiver Throttled (Budget Protection Shield Active). Operation restricted.");
    }

    try {
      if (!firebaseAvailable) {
        throw new Error("Local Simulation fallback active");
      }
      const loadRef = doc(db, 'loads', loadId);
      const loadSnap = await getDoc(loadRef);
      if (!loadSnap.exists()) throw new Error("Load not found in Firestore");

      const currentData = loadSnap.data() as Load;
      const completedAt = (status === 'delivered' && currentData.status !== 'delivered')
        ? new Date().toISOString()
        : currentData.completedAt || null;

      const updates: any = {
        status,
        completedAt
      };
      if (documentUrl !== undefined) {
        updates.documentUrl = documentUrl;
      }

      await updateDoc(loadRef, updates);

      const updatedSnap = await getDoc(loadRef);
      const updatedLoad = updatedSnap.data() as Load;

      // Central Write-Only Immutable Audit Trail Entry
      await AuditLogger.logAction(
        currentUser?.uid || 'system',
        currentUser?.email || 'unknown@mangad.gov.et',
        `CARGO_LOAD_STATUS_${status.toUpperCase()}`,
        { loadId, oldStatus: currentData.status, newStatus: status, documentUrl }
      );

      const currentLoads = getStoredData('mangadet_loads', DEFAULT_LOADS);
      const idx = currentLoads.findIndex(l => l.id === loadId);
      if (idx !== -1) {
        currentLoads[idx] = updatedLoad;
        localStorage.setItem('mangadet_loads', JSON.stringify(currentLoads));
      }

      if (status === 'delivered' && currentData.status !== 'delivered') {
        try {
          NotificationService.triggerJobDelivered(updatedLoad);
        } catch (e) {
          console.error("Delivered status alerts error:", e);
        }
      }

      return updatedLoad;
    } catch (err) {
      console.warn("Real Firestore updateLoadStatus failed or offline. Simulating status transition locally:", err);
      const currentLoads = getStoredData('mangadet_loads', DEFAULT_LOADS);
      const idx = currentLoads.findIndex(l => l.id === loadId);
      if (idx !== -1) {
        const currentData = currentLoads[idx];
        const completedAt = (status === 'delivered' && currentData.status !== 'delivered')
          ? new Date().toISOString()
          : currentData.completedAt || undefined;

        const updatedLoad: Load = {
          ...currentData,
          status,
          completedAt,
        };
        if (documentUrl !== undefined) {
          updatedLoad.documentUrl = documentUrl;
        }

        currentLoads[idx] = updatedLoad;
        localStorage.setItem('mangadet_loads', JSON.stringify(currentLoads));

        if (status === 'delivered' && currentData.status !== 'delivered') {
          try {
            NotificationService.triggerJobDelivered(updatedLoad);
          } catch (e) {
            console.error("Delivered status alerts error:", e);
          }
        }

        return updatedLoad;
      }
      throw new Error("Load not found in local simulator cache");
    }
  },

  uploadBankReceipt: async (loadId: string, bankReceiptUrl: string): Promise<Load> => {
    const currentUser = simulateAuth.getCurrentUser();
    const userId = currentUser ? currentUser.uid : 'anonymous';
    const rateCheck = checkRateLimiter(userId);
    if (!rateCheck.allowed) {
      throw new Error("429: Transceiver Throttled (Budget Protection Shield Active). Operation restricted.");
    }

    try {
      if (!firebaseAvailable) {
        throw new Error("Local Simulation fallback active");
      }
      const loadRef = doc(db, 'loads', loadId);
      await updateDoc(loadRef, { bankReceiptUrl });

      const updatedSnap = await getDoc(loadRef);
      const updatedLoad = updatedSnap.data() as Load;

      // Central Write-Only Immutable Audit Trail Entry
      await AuditLogger.logAction(
        currentUser?.uid || 'system',
        currentUser?.email || 'unknown@mangad.gov.et',
        'FINANCIAL_BANK_RECEIPT_UPLOAD',
        { loadId, bankReceiptUrl }
      );

      const currentLoads = getStoredData('mangadet_loads', DEFAULT_LOADS);
      const idx = currentLoads.findIndex(l => l.id === loadId);
      if (idx !== -1) {
        currentLoads[idx] = updatedLoad;
        localStorage.setItem('mangadet_loads', JSON.stringify(currentLoads));
      }

      return updatedLoad;
    } catch (err) {
      console.warn("Real Firestore uploadBankReceipt failed or offline. Simulating payment upload locally:", err);
      const currentLoads = getStoredData('mangadet_loads', DEFAULT_LOADS);
      const idx = currentLoads.findIndex(l => l.id === loadId);
      if (idx !== -1) {
        const updatedLoad: Load = {
          ...currentLoads[idx],
          bankReceiptUrl
        };
        currentLoads[idx] = updatedLoad;
        localStorage.setItem('mangadet_loads', JSON.stringify(currentLoads));
        return updatedLoad;
      }
      throw new Error("Load not found in local simulator cache");
    }
  },

  getDrivers: async (): Promise<UserProfile[]> => {
    try {
      const q = query(collection(db, 'users'), where('role', '==', 'driver'), limit(100));
      const querySnapshot = await getDocs(q);
      const drivers: UserProfile[] = [];
      querySnapshot.forEach((doc) => {
        drivers.push(doc.data() as UserProfile);
      });
      return drivers;
    } catch (err) {
      const cachedUsers = getStoredData('mangadet_users', DEFAULT_USERS);
      return cachedUsers.filter(u => u.role === 'driver');
    }
  },

  getUsers: async (): Promise<UserProfile[]> => {
    try {
      const q = query(collection(db, 'users'), limit(100));
      const querySnapshot = await getDocs(q);
      const users: UserProfile[] = [];
      querySnapshot.forEach((doc) => {
        users.push(doc.data() as UserProfile);
      });
      localStorage.setItem('mangadet_users', JSON.stringify(users));
      return users;
    } catch (err) {
      return getStoredData('mangadet_users', DEFAULT_USERS);
    }
  },

  verifyUserProfile: async (uid: string, verified: boolean): Promise<UserProfile> => {
    const currentUser = simulateAuth.getCurrentUser();
    const userId = currentUser ? currentUser.uid : 'anonymous';
    const rateCheck = checkRateLimiter(userId);
    if (!rateCheck.allowed) {
      throw new Error("429: Transceiver Throttled (Budget Protection Shield Active). Operation restricted.");
    }

    try {
      if (!firebaseAvailable) {
        throw new Error("Local Simulation fallback active");
      }
      const userRef = doc(db, 'users', uid);
      await updateDoc(userRef, { verified });

      const userSnap = await getDoc(userRef);
      const updatedProfile = userSnap.data() as UserProfile;

      // Central Write-Only Immutable Audit Trail Entry
      await AuditLogger.logAction(
        currentUser?.uid || 'system',
        currentUser?.email || 'unknown@mangad.gov.et',
        'OPERATOR_KYC_VERIFICATION_APPROVED',
        { targetUid: uid, updatedState: verified }
      );

      if (currentUser && currentUser.uid === uid) {
        localStorage.setItem('mangadet_current_user', JSON.stringify(updatedProfile));
      }

      // Sync local storage users cache
      try {
        const cachedUsersStr = localStorage.getItem('mangadet_users');
        if (cachedUsersStr) {
          const cachedUsers = JSON.parse(cachedUsersStr) as UserProfile[];
          const idx = cachedUsers.findIndex(u => u.uid === uid);
          if (idx !== -1) {
            cachedUsers[idx].verified = verified;
            localStorage.setItem('mangadet_users', JSON.stringify(cachedUsers));
          }
        }
      } catch (e) {
        console.warn("Local storage users sync failed", e);
      }

      return updatedProfile;
    } catch (err) {
      console.warn("Real Firestore verifyUserProfile failed or offline. Simulating verification locally:", err);
      
      const cachedUsers = getStoredData<UserProfile[]>('mangadet_users', DEFAULT_USERS);
      const idx = cachedUsers.findIndex(u => u.uid === uid);
      let updatedProfile: UserProfile;
      if (idx !== -1) {
        cachedUsers[idx].verified = verified;
        updatedProfile = cachedUsers[idx];
        localStorage.setItem('mangadet_users', JSON.stringify(cachedUsers));
      } else {
        const demoInfo = DEMO_USERS[uid] || { role: 'driver' as UserRole, fullName: 'Desta Alemu' };
        updatedProfile = {
          uid,
          email: uid + '@simulation.local',
          role: demoInfo.role,
          fullName: demoInfo.fullName,
          createdAt: new Date().toISOString(),
          verified,
          ...demoInfo.extra
        };
        cachedUsers.push(updatedProfile);
        localStorage.setItem('mangadet_users', JSON.stringify(cachedUsers));
      }

      if (currentUser && currentUser.uid === uid) {
        localStorage.setItem('mangadet_current_user', JSON.stringify(updatedProfile));
      }
      return updatedProfile;
    }
  },

  updateUserProfile: async (uid: string, data: Partial<UserProfile>): Promise<UserProfile> => {
    const currentUser = simulateAuth.getCurrentUser();
    const userId = currentUser ? currentUser.uid : 'anonymous';
    const rateCheck = checkRateLimiter(userId);
    if (!rateCheck.allowed) {
      throw new Error("429: Transceiver Throttled (Budget Protection Shield Active). Operation restricted.");
    }

    try {
      const userRef = doc(db, 'users', uid);
      await updateDoc(userRef, data);

      const userSnap = await getDoc(userRef);
      const updatedProfile = userSnap.data() as UserProfile;

      await AuditLogger.logAction(
        currentUser?.uid || 'system',
        currentUser?.email || 'unknown@mangad.gov.et',
        'OPERATOR_PROFILE_UPDATED',
        { targetUid: uid, updatedFields: Object.keys(data) }
      );

      // Mirror back to local storage and cached users
      if (currentUser && currentUser.uid === uid) {
        localStorage.setItem('mangadet_current_user', JSON.stringify(updatedProfile));
      }
      
      try {
        const cachedUsersStr = localStorage.getItem('mangadet_users');
        if (cachedUsersStr) {
          const cachedUsers = JSON.parse(cachedUsersStr) as UserProfile[];
          const idx = cachedUsers.findIndex(u => u.uid === uid);
          if (idx !== -1) {
            cachedUsers[idx] = { ...cachedUsers[idx], ...data };
            localStorage.setItem('mangadet_users', JSON.stringify(cachedUsers));
          }
        }
      } catch (e) {
        console.warn("Local storage users sync failed", e);
      }

      return updatedProfile;
    } catch (err) {
      console.warn("Real Firestore updateUserProfile failed or offline. Simulating update locally:", err);
      const updatedProfile = {
        ...(currentUser && currentUser.uid === uid ? currentUser : {}),
        uid,
        ...data
      } as UserProfile;

      if (currentUser && currentUser.uid === uid) {
        localStorage.setItem('mangadet_current_user', JSON.stringify(updatedProfile));
      }

      try {
        const cachedUsersStr = localStorage.getItem('mangadet_users');
        if (cachedUsersStr) {
          const cachedUsers = JSON.parse(cachedUsersStr) as UserProfile[];
          const idx = cachedUsers.findIndex(u => u.uid === uid);
          if (idx !== -1) {
            const finalProfile = { ...cachedUsers[idx], ...data };
            cachedUsers[idx] = finalProfile;
            localStorage.setItem('mangadet_users', JSON.stringify(cachedUsers));
            return finalProfile;
          }
        }
      } catch (e) {
        console.warn("Local storage users sync failed", e);
      }

      return updatedProfile;
    }
  }
};

export const isFirebaseActive = () => firebaseAvailable;
