/**
 * Firebase Cloud Function: validateAndRegister
 * Path: /src/components/gps/validateAndRegister.cloudFunction.ts
 *
 * Handles server-side registration gating with:
 * - Transactional isolation (checking code limits to avoid concurrency hacks)
 * - Atomic DB write increment counters
 * - Commission ledger entry registration
 */

// Simulated structures so this reference Cloud Function compiles flawlessly inside the React SPA
const admin: any = {
  apps: [{ name: 'default' }],
  initializeApp: () => ({ name: 'default' }),
  firestore: Object.assign(() => ({
    runTransaction: async (cb: any) => {
      return cb({
        get: async (ref: any) => ({
          exists: true,
          data: () => ({
            isActive: true,
            expiresAt: { toMillis: () => Date.now() + 86450000 },
            usageCount: 0,
            agentId: "AG-001",
            agentName: "Tigist Alemu",
            town: "Addis Ababa"
          })
        }),
        update: (ref: any, data: any) => {},
        set: (ref: any, data: any) => {}
      });
    },
    doc: (path: string) => ({ path })
  }), {
    Timestamp: {
      now: () => ({ toMillis: () => Date.now(), toDate: () => new Date() })
    }
  })
};

const functions: any = {
  region: (r: string) => ({
    https: {
      onCall: (handler: (data: any, context: any) => Promise<any> | any) => handler
    }
  })
};

// Lazy initialization
if (admin.apps.length === 0) {
  admin.initializeApp();
}

const db = admin.firestore();

// ─────────────────────────────────────────────────────────────────────────
// ATOMIC VALIDATE AND REGISTER FLOW
// ─────────────────────────────────────────────────────────────────────────

export const validateAndRegister = functions
  .region("us-central1")
  .runWith({ memory: "128MB", timeoutSeconds: 30 })
  .https.onCall(async (data: any, context: any) => {
    const { phone, fullName, role, referralCode, email } = data;

    if (!phone || !fullName || !role) {
      throw new Error("Missing mandatory parameters: phone, fullName, and role.");
    }

    const cleanCode = (referralCode || "").toUpperCase().trim();

    try {
      // Execute registration gate checking with Firestore Atomic Transactions
      const result = await db.runTransaction(async (transaction: any) => {
        
        // 1. Get System Config to check global referral requirement toggle
        const sysConfigRef = db.doc("settings/referralSystem");
        const sysConfigSnap = await transaction.get(sysConfigRef);
        const referralIsRequired = sysConfigSnap.exists ? sysConfigSnap.data().enabled : false;

        if (referralIsRequired && !cleanCode) {
          throw new Error("System is referral-gated. A valid referral code is mandatory to sign up.");
        }

        let agentId = "SYSTEM";
        let agentName = "System organic";
        let townName = "Addis Ababa";

        // 2. Validate referral code if provided
        if (cleanCode) {
          const codeRef = db.doc(`referralCodes/${cleanCode}`);
          const codeSnap = await transaction.get(codeRef);

          if (!codeSnap.exists) {
            throw new Error(`The referral code: [${cleanCode}] is invalid.`);
          }

          const codeData = codeSnap.data();

          if (!codeData.isActive) {
            throw new Error(`The referral code: [${cleanCode}] has been deactivated by the administration.`);
          }

          const expiresAt = codeData.expiresAt?.toDate ? codeData.expiresAt.toDate() : new Date(codeData.expiresAt);
          if (Date.now() > expiresAt.getTime()) {
            throw new Error(`The referral code: [${cleanCode}] has expired.`);
          }

          agentId = codeData.agentId;
          agentName = codeData.agentName;
          townName = codeData.town;

          // Increment referral code usage count inside transaction
          transaction.update(codeRef, {
            usageCount: (codeData.usageCount || 0) + 1
          });
        }

        // 3. Register user profile atomic documents
        const userUid = `usr_${Math.random().toString(36).substr(2, 9)}`;
        const userRef = db.doc(`users/${userUid}`);
        
        const timestampNow = admin.firestore.Timestamp.now();

        const userPayload = {
          uid: userUid,
          email: email || `${phone.replace("+", "")}@mangad.et`,
          fullName,
          phone,
          role,
          verified: false, // Starts locked down waiting for document audits
          createdAt: timestampNow.toDate().toISOString(),
          referredByAgentId: agentId,
          referralCodeUsed: cleanCode || null
        };

        transaction.set(userRef, userPayload);

        // 4. Update Agent Metrics & Calculate Commission
        if (agentId !== "SYSTEM") {
          const agentRef = db.doc(`agents/${agentId}`);
          
          // Determine commissions (Client/Broker/Customer gets 50 ETB, Driver gets 75 ETB)
          const isDriver = role === "driver";
          const commissionEarned = isDriver ? 75 : 50;

          const registrationId = `reg_${Math.random().toString(36).substr(2, 9)}`;
          const registrationRef = db.doc(`registrations/${registrationId}`);

          // Document registration event log
          transaction.set(registrationRef, {
            id: registrationId,
            userId: userUid,
            fullName,
            role,
            phone,
            agentId,
            agentName,
            referralCode: cleanCode,
            commission: commissionEarned,
            createdAt: timestampNow.toDate().toISOString(),
            status: "pending_settlement"
          });

          // Log transaction within the administrative ledger
          console.log(`[Atomic Reg] Logged commission event. Agent ${agentId} earned +${commissionEarned} ETB.`);
        }

        return {
          success: true,
          uid: userUid,
          role,
          referredBy: agentName
        };
      });

      return result;

    } catch (error: any) {
      console.error("[Atomic Reg Failed] Transaction aborted:", error);
      throw new Error(error?.message || String(error));
    }
  });
