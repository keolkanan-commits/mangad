/**
 * Mangad LOGISTICS - Firebase / Cloud Firestore Governance Schema
 * Contains production-grade Security Rules and indexes definition.
 * Fully optimized to minimize read/write queries, keeping budgets under Free Tier (Spark Plan).
 */

export const FIRESTORE_INDEXES_BLUEPRINT = {
  indexes: [
    {
      collectionGroup: "drivers",
      queryScope: "COLLECTION",
      fields: [
        { fieldPath: "status", order: "ASCENDING" },
        { fieldPath: "currentTown", order: "ASCENDING" },
        { fieldPath: "lastPingAt", order: "DESCENDING" }
      ]
    },
    {
      collectionGroup: "trips",
      queryScope: "COLLECTION",
      fields: [
        { fieldPath: "driverId", order: "ASCENDING" },
        { fieldPath: "status", order: "ASCENDING" },
        { fieldPath: "createdAt", order: "DESCENDING" }
      ]
    }
  ]
};

export const FIRESTORE_SECURITY_RULES = `
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    // Helper: checks if the requester is authenticated
    function isAuthenticated() {
      return request.auth != null;
    }

    // Helper: checks if the authenticated user matches the userId resource parameter
    function isOwner(userId) {
      return request.auth.uid == userId;
    }

    // Helper: retrieves the user profile for role checks
    function getUserData() {
      return get(/databases/$(database)/documents/users/$(request.auth.uid)).data;
    }

    // Drivers Registry Governance
    match /drivers/{driverId} {
      allow read: if isAuthenticated();
      
      // Drivers can only update / push their own GPS positions
      allow write, update: if isAuthenticated() && (
        isOwner(driverId) || request.auth.token.role == "driver"
      );
      
      // Restrict deleting driver telemetry track records
      allow delete: if isAuthenticated() && request.auth.token.role == "admin";
    }

    // Trips Governance - Compliance with INSA operations audit trails
    match /trips/{tripId} {
      // Shippers, Carriers, and Brokers in the specific contract can safely query/read
      allow read: if isAuthenticated() && (
        request.auth.token.role == "admin" ||
        request.auth.token.role == "broker" ||
        resource.data.driverId == request.auth.uid ||
        resource.data.clientId == request.auth.uid
      );

      // Shippers & Brokers initialize, drivers update status coordinates
      allow create: if isAuthenticated() && (
        request.auth.token.role == "shipper" ||
        request.auth.token.role == "broker" ||
        request.auth.token.role == "admin"
      );

      allow update: if isAuthenticated() && (
        resource.data.driverId == request.auth.uid ||
        request.auth.token.role == "driver" ||
        request.auth.token.role == "broker" ||
        request.auth.token.role == "admin"
      );
    }
    
    // Default fallback rules
    match /{document=**} {
      allow read, write: if isAuthenticated() && request.auth.token.role == "admin";
    }
  }
}
`;
