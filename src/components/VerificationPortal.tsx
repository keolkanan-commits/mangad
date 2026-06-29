import React, { useState, useEffect } from 'react';
import { UserProfile } from '../types';
import { simulateFirestore } from '../lib/firebase';
import { 
  CheckCircle, XCircle, Search, ShieldCheck, 
  FileText, CreditCard, Clock, Phone, Hash, Eye, ArrowRight 
} from 'lucide-react';

interface VerificationPortalProps {
  onStatusUpdated?: () => void;
}

export default function VerificationPortal({ onStatusUpdated }: VerificationPortalProps) {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'driver' | 'broker'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'verified'>('all');
  
  // Selected user for credential inspection modal/drawer
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const allUsers = await simulateFirestore.getUsers();
      // Only keep drivers and brokers for verification
      const targetUsers = allUsers.filter(u => u.role === 'driver' || u.role === 'broker');
      setUsers(targetUsers);
    } catch (err) {
      console.error("Failed to load users for verification queue", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleToggleVerification = async (uid: string, currentStatus: boolean) => {
    try {
      setActionLoading(uid);
      const newStatus = !currentStatus;
      const updated = await simulateFirestore.verifyUserProfile(uid, newStatus);
      
      const targetUser = users.find(u => u.uid === uid);
      if (newStatus && targetUser) {
        // Trigger simulated SMS and in-app Welcome alert via NotificationService
        try {
          const { NotificationService } = await import('../lib/NotificationService');
          NotificationService.broadcast({
            id: `welcome_${Math.random().toString(36).substr(2, 9)}`,
            recipientId: uid,
            recipientRole: targetUser.role as any,
            title: '👋 Welcome to Mangad!',
            body: `Welcome to Mangad, ${targetUser.fullName}! You are now active! Your plate credentials ${targetUser.plateNumber || ''} have been authorized by Ministry regulators.`,
            type: 'new_job',
            metadata: { loadId: 'welcome', cargoType: 'Onboarding completed' },
            createdAt: new Date().toISOString(),
            read: false
          });
          
          alert(`✓ Operator verified successfully!\n📡 Ethiocloud Carrier SMS dispatched to ${targetUser.phone || '+251-9-XXXX-XXXX'}:\n"Welcome to Mangad - You are now active!"`);
        } catch (notifErr) {
          console.error("Failed to post onboarding broadcast:", notifErr);
        }
      } else {
        alert("Verification status revoked.");
      }
      
      // Update local state
      setUsers(prev => prev.map(u => u.uid === uid ? { ...u, verified: newStatus } : u));
      
      if (selectedUser && selectedUser.uid === uid) {
        setSelectedUser({ ...selectedUser, verified: newStatus });
      }
      
      if (onStatusUpdated) {
        onStatusUpdated();
      }
    } catch (err) {
      alert("Verification update failed: " + err);
    } finally {
      setActionLoading(null);
    }
  };

  // Searching by plate number, phone, email, or name
  const filteredUsers = users.filter(user => {
    const matchesSearch = 
      user.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      user.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (user.phone && user.phone.includes(searchQuery)) ||
      (user.plateNumber && user.plateNumber.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesRole = roleFilter === 'all' || user.role === roleFilter;
    
    const isVerified = user.verified === true;
    const matchesStatus = 
      statusFilter === 'all' || 
      (statusFilter === 'verified' && isVerified) || 
      (statusFilter === 'pending' && !isVerified);

    return matchesSearch && matchesRole && matchesStatus;
  });

  return (
    <div id="verification-portal-root" className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      
      {/* LEFT PORTLET: Interactive Queue & Search Indexes */}
      <div className="xl:col-span-7 bg-[#0F172A]/90 border border-slate-800 rounded-xl p-6 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-[#FFD700] via-transparent to-transparent"></div>
        
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800 mb-6">
          <div>
            <span className="text-[10px] font-mono tracking-widest text-[#FFD700] uppercase block">CREDENTIAL VERIFICATION QUEUE</span>
            <h3 className="text-lg font-bold text-white tracking-tight">Active Registrants</h3>
          </div>
          <span className="text-[10px] font-mono bg-slate-900 border border-slate-800 px-2.5 py-1 text-slate-400">
            {filteredUsers.length} ENTITIES INDEXED
          </span>
        </div>

        {/* Filters and Inputs row */}
        <div className="space-y-4 mb-6">
          <div className="relative">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-500" />
            <input
              type="text"
              placeholder="Filter by phone, plate number ETH-3, email, name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 focus:border-[#FFD700] text-xs text-white pl-10 pr-4 py-2.5 rounded-md outline-none transition-all font-mono"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[9px] font-mono text-slate-500 mb-1 uppercase">Filter Role</label>
              <div className="flex rounded-md bg-slate-950 p-1 border border-slate-800">
                {(['all', 'driver', 'broker'] as const).map(role => (
                  <button
                    key={role}
                    onClick={() => setRoleFilter(role)}
                    className={`flex-1 text-[9px] font-mono uppercase py-1.5 rounded transition-all ${
                      roleFilter === role 
                        ? 'bg-[#FFD700] text-[#0F172A] font-bold' 
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {role}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[9px] font-mono text-slate-500 mb-1 uppercase">Approval Status</label>
              <div className="flex rounded-md bg-slate-950 p-1 border border-slate-800">
                {(['all', 'pending', 'verified'] as const).map(status => (
                  <button
                    key={status}
                    onClick={() => setStatusFilter(status)}
                    className={`flex-1 text-[9px] font-mono uppercase py-1.5 rounded transition-all ${
                      statusFilter === status 
                        ? 'bg-[#FFD700] text-[#0F172A] font-bold' 
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {status}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Main Users Table / List */}
        {loading ? (
          <div className="py-20 text-center font-mono text-xs text-slate-500 animate-pulse">
            Querying active secure authentication records...
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="py-16 text-center border border-dashed border-slate-800 rounded-lg">
            <p className="font-mono text-xs text-slate-500">No applicants match your filter logic.</p>
            <p className="text-[10px] text-slate-600 mt-1 uppercase tracking-widest">Verify constraints in status or search strings</p>
          </div>
        ) : (
          <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
            {filteredUsers.map((item) => {
              const checkIsVerified = item.verified === true;
              const isSelected = selectedUser?.uid === item.uid;
              return (
                <div
                  key={item.uid}
                  className={`p-3.5 rounded-lg border transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                    isSelected 
                      ? 'bg-slate-800/80 border-[#FFD700]' 
                      : 'bg-slate-900/40 border-slate-800/80 hover:border-slate-700 hover:bg-slate-800/30'
                  }`}
                  onClick={() => setSelectedUser(item)}
                >
                  <div className="flex items-start gap-3">
                    <div className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs flex-shrink-0 ${
                      item.role === 'driver' 
                        ? 'bg-blue-950/60 text-blue-400 border border-blue-900/50' 
                        : 'bg-purple-950/60 text-purple-400 border border-purple-900/50'
                    }`}>
                      {item.fullName.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-white hover:text-[#FFD700] transition-colors">
                          {item.fullName}
                        </span>
                        <span className={`text-[8px] font-mono font-bold uppercase tracking-widest px-1.5 py-0.5 rounded ${
                          item.role === 'driver' ? 'bg-blue-500/15 text-blue-400' : 'bg-purple-500/15 text-purple-400'
                        }`}>
                          {item.role}
                        </span>
                      </div>
                      
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-0.5 mt-1 font-mono text-[10px] text-slate-400">
                        {item.plateNumber && (
                          <span className="flex items-center gap-1">
                            <Hash className="w-3 h-3 text-[#FFD700]" /> Plate: <strong className="text-white">{item.plateNumber}</strong>
                          </span>
                        )}
                        {item.phone && (
                          <span className="flex items-center gap-1">
                            <Phone className="w-3 h-3 text-slate-500" /> Phone: {item.phone}
                          </span>
                        )}
                        <span className="sm:col-span-2 text-slate-500 text-[9px] mt-0.5">
                          Registered: {new Date(item.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 justify-end self-end sm:self-center">
                    <span className={`flex items-center gap-1 px-2.5 py-1 text-[9px] font-mono uppercase tracking-wider rounded border ${
                      checkIsVerified 
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400 font-bold' 
                        : 'bg-yellow-500/10 border-yellow-500/30 text-yellow-400 animate-pulse'
                    }`}>
                      {checkIsVerified ? 'A-1 Verified' : 'Pending Approvals'}
                    </span>
                    <button
                      type="button"
                      className="px-2.5 py-1.5 bg-slate-850 hover:bg-[#FFD700] text-slate-300 hover:text-[#0F172A] border border-slate-700/60 rounded text-[10px] font-mono uppercase transition-all"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedUser(item);
                      }}
                    >
                      Inspect
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* RIGHT PORTLET: Document Inspector & Single-Action Verifier */}
      <div className="xl:col-span-5 bg-[#0F172A]/90 border border-slate-800 rounded-xl p-6 shadow-2xl relative">
        <div className="absolute top-0 right-0 w-full h-[3px] bg-gradient-to-l from-[#FFD700] via-transparent to-transparent"></div>
        
        {selectedUser ? (
          <div className="space-y-6">
            <div className="border-b border-slate-800 pb-4">
              <div className="flex justify-between items-start">
                <div>
                  <span className="text-[10px] font-mono text-[#FFD700] uppercase block">EXAMINER HUB</span>
                  <h3 className="text-base font-bold text-white tracking-tight">{selectedUser.fullName}</h3>
                </div>
                <button 
                  onClick={() => setSelectedUser(null)}
                  className="text-xs font-mono text-slate-500 hover:text-white"
                >
                  Clear Inspect
                </button>
              </div>
              <p className="text-[10px] text-slate-400 font-mono mt-1 uppercase">
                ID: {selectedUser.uid} • Email: {selectedUser.email}
              </p>
            </div>

            {/* License Plates and Phone details */}
            <div className="bg-slate-950 p-4 border border-slate-850 rounded-lg space-y-2.5 text-xs font-mono">
              <div className="flex justify-between">
                <span className="text-slate-500 uppercase font-bold text-[9px]">Operator Role:</span>
                <span className="text-white uppercase font-bold text-xs">{selectedUser.role}</span>
              </div>
              {selectedUser.companyName && (
                <div className="flex justify-between">
                  <span className="text-slate-500 uppercase font-bold text-[9px]">Enterprise Node:</span>
                  <span className="text-white text-right font-medium">{selectedUser.companyName}</span>
                </div>
              )}
              {selectedUser.plateNumber && (
                <div className="flex justify-between">
                  <span className="text-slate-500 uppercase font-bold text-[9px]">Code-3 Plate Assignment:</span>
                  <span className="text-yellow-400 font-black">{selectedUser.plateNumber}</span>
                </div>
              )}
              {selectedUser.phone && (
                <div className="flex justify-between">
                  <span className="text-slate-500 uppercase font-bold text-[9px]">Registered Contact:</span>
                  <span className="text-slate-300">{selectedUser.phone}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-slate-500 uppercase font-bold text-[9px]">State Financial Registry:</span>
                <span className="text-emerald-500 font-bold">✓ Ledger Synced & Audited</span>
              </div>
            </div>

            {/* Document photo showcase */}
            <div className="space-y-4">
              <span className="text-[10px] font-mono text-slate-500 uppercase tracking-widest block font-bold">
                PHYSICAL FILE ATTACHMENTS (SIMULATED FIREBASE BLOB)
              </span>

              <div className="grid grid-cols-2 gap-3">
                <div className="bg-slate-950 border border-slate-800 rounded-lg p-2 flex flex-col items-center">
                  <span className="text-[9px] font-mono text-slate-400 uppercase tracking-tight mb-2 flex items-center gap-1.5">
                    <CreditCard className="w-3.5 h-3.5 text-blue-400" /> License Card
                  </span>
                  <div className="w-full h-28 bg-slate-900 rounded border border-slate-800 overflow-hidden relative group">
                    <img 
                      src={selectedUser.driverLicenseUrl || "https://images.unsplash.com/photo-1554774853-aae0a22c8aa4?w=400&auto=format&fit=crop&q=60"} 
                      alt="Driver license photo simulation"
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    />
                    <div className="absolute inset-0 bg-slate-950/80 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center p-2 text-center text-[8px] font-mono text-slate-300 pointer-events-none">
                      License Verified by Staff Log 5
                    </div>
                  </div>
                </div>

                <div className="bg-slate-950 border border-slate-800 rounded-lg p-2 flex flex-col items-center">
                  <span className="text-[9px] font-mono text-slate-400 uppercase tracking-tight mb-2 flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-purple-400" /> Code-3 Registry
                  </span>
                  <div className="w-full h-28 bg-slate-900 rounded border border-slate-800 overflow-hidden relative group">
                    <img 
                      src={selectedUser.platePhotoUrl || "https://images.unsplash.com/photo-1610647752706-3bb12232b3cb?w=400&auto=format&fit=crop&q=60"} 
                      alt="Plate number registry photo simulation"
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    />
                    <div className="absolute inset-0 bg-slate-950/80 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center p-2 text-center text-[8px] font-mono text-slate-300 pointer-events-none">
                      Code-3 Plate Record matching {selectedUser.plateNumber || 'ETH'}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Approval Action button */}
            <div className="pt-4 border-t border-slate-800">
              <button
                type="button"
                disabled={actionLoading === selectedUser.uid}
                onClick={() => handleToggleVerification(selectedUser.uid, selectedUser.verified || false)}
                className={`w-full py-3 rounded text-xs font-mono uppercase tracking-widest font-black transition-all flex items-center justify-center gap-2 border cursor-pointer ${
                  selectedUser.verified 
                    ? 'bg-red-950/40 border-red-800 text-red-400 hover:bg-red-500/10' 
                    : 'bg-[#FFD700] hover:bg-[#FFE34D] border-[#FFD700] text-[#0F172A]'
                }`}
              >
                {actionLoading === selectedUser.uid ? (
                  <span>Processing secure ledger flip...</span>
                ) : selectedUser.verified ? (
                  <>
                    <XCircle className="w-4 h-4" /> Revoke Verification Approval
                  </>
                ) : (
                  <>
                    <CheckCircle className="w-4 h-4" /> Approve & Unlock App Access
                  </>
                )}
              </button>
              
              <div className="text-center mt-2.5">
                <span className="text-[9px] text-slate-500 font-mono block">
                  Clicking authorizes full freight dispatch capabilities. Logged to Staff UID.
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="py-24 text-center border border-dashed border-slate-800/80 rounded-xl flex flex-col items-center justify-center p-6 min-h-[460px]">
            <ShieldCheck className="w-10 h-10 text-slate-700 mb-3" />
            <h4 className="text-xs font-mono uppercase font-bold text-slate-400 tracking-wider">Credential Inspector Terminal</h4>
            <p className="text-[11px] text-slate-500 font-sans max-w-[240px] mt-1.5 leading-relaxed">
              Select any candidate from the registry sidebar on the left to examine licenses, Code-3 plate photometrics, and flip clearance states instantly.
            </p>
          </div>
        )}
      </div>

    </div>
  );
}
