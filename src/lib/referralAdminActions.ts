/**
 * Referral Admin Actions Library
 * Path: /src/lib/referralAdminActions.ts
 *
 * Implements administrative Firestore CRUD operations, bulk code renewals,
 * deposit release flows, and global registration requirements gating.
 */

import { doc, getDoc, setDoc, updateDoc, collection, getDocs, writeBatch, Timestamp } from 'firebase/firestore';
import { db } from './firebase';
import { generateReferralCodeForAgent, TOWN_PREFIX_MAP } from './codeGenerator';
import { MOCK_SEED_AGENTS } from './referralValidation';

export interface AgentRecord {
  agentId: string;
  name: string;
  phone: string;
  town: string;
  permanentCode: string;
  todaysCode: string;
  codeActive: boolean;
  depositConfirmedToday: boolean;
  todaysRegistrations?: number;
  commissionOwed?: number;
}

export interface ReferralSystemSettings {
  enabled: boolean;
  updatedAt?: string;
}

/**
 * Fetch global referral-gated registration requirement status.
 */
export async function getGlobalReferralSettings(): Promise<ReferralSystemSettings> {
  try {
    const docRef = doc(db, 'settings', 'referralSystem');
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      return docSnap.data() as ReferralSystemSettings;
    }
  } catch (err) {
    console.warn("Firestore settings lookup skipped, fetching from LocalStorage mirror:", err);
  }

  // Fallback to LocalStorage
  const localSettings = localStorage.getItem('mng_referral_settings');
  if (localSettings) {
    try {
      return JSON.parse(localSettings);
    } catch (e) {}
  }
  
  // Default is OFF initially
  return { enabled: false };
}

/**
 * Update global referral-gated registration requirement status.
 */
export async function setGlobalReferralSettings(enabled: boolean): Promise<void> {
  const payload: ReferralSystemSettings = {
    enabled,
    updatedAt: new Date().toISOString()
  };

  try {
    const docRef = doc(db, 'settings', 'referralSystem');
    await setDoc(docRef, payload, { merge: true });
  } catch (err) {
    console.warn("Firestore options update skipped, updating LocalStorage mirror:", err);
  }

  localStorage.setItem('mng_referral_settings', JSON.stringify(payload));
}

/**
 * Initialize / fetch the 80 female field agents list.
 * Merges simulated dynamic metric updates for demo fidelity.
 */
export async function getAgentsList(): Promise<AgentRecord[]> {
  let loadedAgents: AgentRecord[] = [];

  try {
    const querySnapshot = await getDocs(collection(db, 'agents'));
    querySnapshot.forEach((docSnap) => {
      loadedAgents.push(docSnap.data() as AgentRecord);
    });
  } catch (err) {
    console.warn("Firestore agents lookup skipped. Sourcing mirrored records:", err);
  }

  // Fallback and seed LocalStorage if not already initialized
  const localAgentsStr = localStorage.getItem('mng_agents_list');
  if (localAgentsStr) {
    try {
      loadedAgents = JSON.parse(localAgentsStr);
    } catch (e) {}
  }

  if (loadedAgents.length === 0) {
    // Produce seed list of 80 agents
    loadedAgents = MOCK_SEED_AGENTS.map((agent, idx) => {
      const code = generateReferralCodeForAgent(idx + 1, agent.town);
      
      // Inject realistic demo metrics
      const todaysRegistrations = idx % 3 === 0 ? 3 : idx % 2 === 0 ? 1 : 0;
      const commissionOwed = idx % 3 === 0 ? 175 : idx % 2 === 0 ? 50 : 0; // Commises in Ethiopian Birr (ETB)

      return {
        ...agent,
        todaysCode: code,
        todaysRegistrations,
        commissionOwed
      };
    });

    // Populate local mock storage
    localStorage.setItem('mng_agents_list', JSON.stringify(loadedAgents));
    
    // Also build a quick lookup dictionary for the code validation system to match codes instantly
    const localCodes: Record<string, any> = {};
    loadedAgents.forEach(a => {
      const expiresAt = new Date();
      expiresAt.setHours(23, 59, 59, 999);
      localCodes[a.todaysCode] = {
        code: a.todaysCode,
        agentId: a.agentId,
        agentName: a.name,
        town: a.town,
        isActive: a.codeActive,
        expiresAt: expiresAt.toISOString()
      };
    });
    localStorage.setItem('mng_referral_codes', JSON.stringify(localCodes));
  }

  return loadedAgents;
}

/**
 * Save agents list back to storage
 */
async function saveAgentsListToStorage(agents: AgentRecord[]): Promise<void> {
  // Update local storage mirror
  localStorage.setItem('mng_agents_list', JSON.stringify(agents));

  // Build code lookup table accordingly
  const localCodes: Record<string, any> = {};
  agents.forEach(a => {
    const expiresAt = new Date();
    expiresAt.setHours(23, 59, 59, 999);
    localCodes[a.todaysCode] = {
      code: a.todaysCode,
      agentId: a.agentId,
      agentName: a.name,
      town: a.town,
      isActive: a.codeActive,
      expiresAt: expiresAt.toISOString()
    };
  });
  localStorage.setItem('mng_referral_codes', JSON.stringify(localCodes));

  // Attempt Firestore batch updates asynchronously in the background
  try {
    const batch = writeBatch(db);
    for (const agent of agents) {
      const docRef = doc(db, 'agents', agent.agentId);
      batch.set(docRef, agent, { merge: true });
    }
    await batch.commit();
  } catch (err) {
    // Suppress console spam if Firestore permissions aren't set up yet
  }
}

/**
 * Submit Agent Money Deposit Confirmation (Deposit-Gating unlock toggle).
 */
export async function submitAgentDeposit(agentId: string, confirmed: boolean): Promise<AgentRecord[]> {
  const list = await getAgentsList();
  const updated = list.map(a => {
    if (a.agentId === agentId) {
      // If releasing lock, auto generate next code immediately
      const idNum = parseInt(a.agentId.replace("AG-", ""), 10);
      const newCode = generateReferralCodeForAgent(idNum, a.town);
      return {
        ...a,
        depositConfirmedToday: confirmed,
        codeActive: confirmed,
        todaysCode: confirmed ? newCode : a.todaysCode
      };
    }
    return a;
  });

  await saveAgentsListToStorage(updated);
  return updated;
}

/**
 * Deactivate code for a specific agent.
 */
export async function deactivateAgentCode(agentId: string): Promise<AgentRecord[]> {
  const list = await getAgentsList();
  const updated = list.map(a => {
    if (a.agentId === agentId) {
      return { ...a, codeActive: false };
    }
    return a;
  });

  await saveAgentsListToStorage(updated);
  return updated;
}

/**
 * Manually renew or regenerate code for an individual agent.
 */
export async function renewAgentCode(agentId: string): Promise<AgentRecord[]> {
  const list = await getAgentsList();
  const updated = list.map(a => {
    if (a.agentId === agentId) {
      const idNum = parseInt(a.agentId.replace("AG-", ""), 10);
      const newCode = generateReferralCodeForAgent(idNum, a.town);
      return {
        ...a,
        todaysCode: newCode,
        codeActive: true,
        depositConfirmedToday: true // Force release gate if manual renew
      };
    }
    return a;
  });

  await saveAgentsListToStorage(updated);
  return updated;
}

/**
 * BULK RENEW ACTION: Rejuvenates codes for ALL active agents.
 */
export async function bulkRenewAllCodes(): Promise<AgentRecord[]> {
  const list = await getAgentsList();
  const updated = list.map(a => {
    const idNum = parseInt(a.agentId.replace("AG-", ""), 10);
    const newCode = generateReferralCodeForAgent(idNum, a.town);
    return {
      ...a,
      todaysCode: newCode,
      codeActive: true,
      depositConfirmedToday: true
    };
  });

  await saveAgentsListToStorage(updated);
  return updated;
}

/**
 * BULK DEACTIVATE ACTION: Temproarily locks out all agent signups.
 */
export async function bulkDeactivateAllCodes(): Promise<AgentRecord[]> {
  const list = await getAgentsList();
  const updated = list.map(a => ({
    ...a,
    codeActive: false
  }));

  await saveAgentsListToStorage(updated);
  return updated;
}
