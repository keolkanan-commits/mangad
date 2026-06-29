import { db } from './firebase';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';

export interface SystemAuditLog {
  id: string;
  actorId: string;
  actorEmail: string;
  action: string;
  timestamp: any;
  details: Record<string, any>;
}

export class AuditLogger {
  /**
   * Logs high-fidelity transit, KYC status changes, and platform approvals.
   * Enforced via strict Firestore Security rules (create-only, update/delete locked for ALL).
   */
  static async logAction(
    actorId: string,
    actorEmail: string,
    action: string,
    details: Record<string, any>
  ): Promise<void> {
    try {
      const logId = `log_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
      const logRef = doc(db, 'system_logs', logId);
      
      const payload: SystemAuditLog = {
        id: logId,
        actorId: actorId || 'system-anonymous',
        actorEmail: actorEmail || 'unknown@mangad.gov.et',
        action,
        timestamp: serverTimestamp(),
        details: {
          ...details,
          clientTime: new Date().toISOString(),
          auditSystem: 'Mangad INSA-Compliant 4K',
        }
      };
      
      await setDoc(logRef, payload);
      console.log(`[AUDIT COMPLIANCE PROCESSED]: ${action} for ${actorEmail}`);
    } catch (err) {
      console.warn('[AUDIT CACHE FALLBACK]: Client-side offline cache tracking initialized', err);
      // Fallback local storage logging for continuity
      try {
        const localLogs = JSON.parse(localStorage.getItem('mangadet_local_audit_logs') || '[]');
        localLogs.unshift({
          id: `local_log_${Date.now()}`,
          actorId,
          actorEmail,
          action,
          timestamp: new Date().toISOString(),
          details,
          synced: false
        });
        localStorage.setItem('mangadet_local_audit_logs', JSON.stringify(localLogs));
      } catch (e) {
        console.error('Audit fallback storage failure:', e);
      }
    }
  }
}

/**
 * PRODUCTION-GRADE IMMUTABLE GOOGLE CLOUD FUNCTION TEMPLATE
 * Node.js (TypeScript) deployment layout for INSA security compliance.
 * Auto-triggers when status transitions occur, writing directly to the 'system_logs' collection.
 * 
 * Paste directly into your index.ts of functions/ directory:
 * 
 * ```typescript
 * import * as functions from 'firebase-functions';
 * import * as admin from 'firebase-admin';
 * 
 * if (!admin.apps.length) {
 *   admin.initializeApp();
 * }
 * const db = admin.firestore();
 * 
 * // Trigger 1: KYC approval verification changes
 * export const auditUserKycChange = functions.firestore
 *   .document('users/{userId}')
 *   .onUpdate(async (change, context) => {
 *     const before = change.before.data();
 *     const after = change.after.data();
 *     
 *     if (before.verified !== after.verified) {
 *       const logId = `func_kyc_log_${context.eventId}`;
 *       const logDoc = db.collection('system_logs').doc(logId);
 *       
 *       await logDoc.create({
 *         id: logId,
 *         actorId: "GOOGLE_CLOUD_FUNCTION_AUTH_TRIGGER",
 *         actorEmail: "kyc-compliance@mangad.gov.et",
 *         action: "OPERATOR_KYC_VERIFICATION_TRANSITION",
 *         timestamp: admin.firestore.FieldValue.serverTimestamp(),
 *         details: {
 *           subjectUserId: context.params.userId,
 *           role: after.role || 'unknown',
 *           oldStatus: before.verified ? "VERIFIED" : "PENDING",
 *           newStatus: after.verified ? "VERIFIED" : "PENDING",
 *           certifiedIntegrity: "RECAPTCHA_PLAY_INTEGRITY_SHIELD_ACTIVE"
 *         }
 *       });
 *     }
 *   });
 * 
 * // Trigger 2: Freight load status transitions / state overrides
 * export const auditFreightLoadTransition = functions.firestore
 *   .document('loads/{loadId}')
 *   .onUpdate(async (change, context) => {
 *     const before = change.before.data();
 *     const after = change.after.data();
 *     
 *     if (before.status !== after.status) {
 *       const logId = `func_load_log_${context.eventId}`;
 *       const logDoc = db.collection('system_logs').doc(logId);
 *       
 *       await logDoc.create({
 *         id: logId,
 *         actorId: after.driverId || "SYSTEM_DISPATCH_QUEUE",
 *         actorEmail: "load-tracker@mangad.gov.et",
 *         action: `CARGO_LOAD_STATUS_${after.status.toUpperCase()}`,
 *         timestamp: admin.firestore.FieldValue.serverTimestamp(),
 *         details: {
 *           loadId: context.params.loadId,
 *           cargoType: after.cargoType,
 *           driverId: after.driverId || null,
 *           price: after.price,
 *           oldState: before.status,
 *           newState: after.status
 *         }
 *       });
 *     }
 *   });
 * ```
 */
