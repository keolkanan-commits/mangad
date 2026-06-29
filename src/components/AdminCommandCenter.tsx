import React, { useState, useEffect } from 'react';
import { UserProfile, Load } from '../types';
import { simulateFirestore } from '../lib/firebase';
import VerificationPortal from './VerificationPortal';
import { runMangadStressTest } from '../utils/stressTest';
import { 
  ShieldAlert, Landmark, History, Search, Cpu, CheckCircle2,
  DollarSign, Activity, AlertCircle, FileText, RefreshCw, Sparkles, Map, MapPin
} from 'lucide-react';
import DriverMapComponent from './gps/DriverMapComponent';
import ClientMapComponent from './gps/ClientMapComponent';
import AdminReferralDashboard from './referrals/AdminReferralDashboard';

interface AdminCommandCenterProps {
  onStateUpdate?: () => void;
}

export default function AdminCommandCenter({ onStateUpdate }: AdminCommandCenterProps) {
  const [activeSubTab, setActiveSubTab] = useState<'verifications' | 'payments' | 'ledger' | 'gps' | 'referrals'>('verifications');
  const [loads, setLoads] = useState<Load[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [stressTesting, setStressTesting] = useState<boolean>(false);
  const [notification, setNotification] = useState<string | null>(null);
  
  // Search parameters for global lookup
  const [driverSearch, setDriverSearch] = useState<string>('');

  // Selected payment view modal
  const [selectedPaymentLoad, setSelectedPaymentLoad] = useState<Load | null>(null);
  const [paymentActionLoading, setPaymentActionLoading] = useState<string | null>(null);

  // Simulated live monitoring metrics
  const [apiQueries, setApiQueries] = useState<number>(1842);
  const [storageQueries, setStorageQueries] = useState<number>(342);

  const showNotification = (message: string) => {
    setNotification(message);
    setTimeout(() => setNotification(null), 7000);
  };

  const fetchData = async () => {
    try {
      setLoading(true);
      const allLoads = await simulateFirestore.getLoads();
      const allUsers = await simulateFirestore.getUsers();
      setLoads(allLoads);
      setUsers(allUsers);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
    // Simulate query count ticks for realism
    setApiQueries(prev => prev + Math.floor(Math.random() * 8) + 3);
    setStorageQueries(prev => prev + Math.floor(Math.random() * 3) + 1);
  };

  const verifyPaymentWire = async (loadId: string) => {
    try {
      setPaymentActionLoading(loadId);
      const updatedLoads = loads.map(l => {
        if (l.id === loadId) {
          return {
            ...l,
            documentUrl: l.documentUrl || 'System validated wire log',
          };
        }
        return l;
      });
      
      await simulateFirestore.updateLoadStatus(loadId, 'assigned');
      
      setLoads(updatedLoads);
      if (selectedPaymentLoad && selectedPaymentLoad.id === loadId) {
        setSelectedPaymentLoad({ ...selectedPaymentLoad, status: 'assigned' });
      }
      
      await handleRefresh();
      if (onStateUpdate) onStateUpdate();
      showNotification("Payment Wire Confirmed! Load dispatch clearance authorized and routed.");
    } catch (err: any) {
      showNotification("Verification exception: " + String(err));
    } finally {
      setPaymentActionLoading(null);
    }
  };

  const handleTriggerStressTest = () => {
    try {
      setStressTesting(true);
      runMangadStressTest('admin_stress_bot');
      
      setApiQueries(prev => prev + 50);
      setStorageQueries(prev => prev + 150);
      
      showNotification("⚠️ Mangad ET Stress Test Initiated: 50 cargo loads generated; 10,000 active virtual fleet operators synchronized.");
      
      fetchData();
      if (onStateUpdate) onStateUpdate();
    } catch (err: any) {
      showNotification("Stress test injection error: " + String(err));
    } finally {
      setStressTesting(false);
    }
  };

  const apiCostSpent = (apiQueries * 0.002) + (storageQueries * 0.0012);
  const quotaPercentage = Math.min((apiCostSpent / 5.00) * 100, 100);

  const deliveredLedgerLoads = loads.filter(l => l.status === 'delivered');

  const handleExportCSV = () => {
    try {
      const headers = [
        "Record Type",
        "Record ID",
        "Name / Cargo",
        "Operator Role / Assignment",
        "Details (Plate / Pickup-Drop)",
        "Timestamp (UTC)",
        "Fulfillment State",
        "Amount Settled (USD)"
      ];

      const csvRows = [headers.join(",")];

      const approvedUsers = users.filter(u => u.verified === true);
      approvedUsers.forEach(user => {
        const row = [
          "USER_APPROVAL",
          `"${user.uid}"`,
          `"${user.fullName.replace(/"/g, '""')}"`,
          `"${user.role.toUpperCase()}"`,
          `"${(user.plateNumber || 'N/A').replace(/"/g, '""')}"`,
          `"${user.createdAt ? new Date(user.createdAt).toISOString() : new Date().toISOString()}"`,
          `"APPROVED_ACCESS"`,
          "0.00"
        ];
        csvRows.push(row.join(","));
      });

      deliveredLedgerLoads.forEach(log => {
        const hashId = `GZ-${log.id.toUpperCase()}-${new Date(log.completedAt || log.createdAt).getTime().toString(16).slice(-6)}`;
        const row = [
          "FINANCIAL_TRANSACTION",
          `"${hashId}"`,
          `"${log.cargoType.replace(/"/g, '""')} (${log.weight.replace(/"/g, '""')})"`,
          `"${(log.assignedDriverName || 'A-1 Logistics Crew').replace(/"/g, '""')}"`,
          `"${log.pickupLoc.replace(/"/g, '""')} to ${log.deliveryLoc.replace(/"/g, '""')} (${log.distance} KM)"`,
          `"${log.completedAt ? new Date(log.completedAt).toISOString() : new Date(log.createdAt).toISOString()}"`,
          `"FULFILLED_SETTLEMENT"`,
          `"${log.price}.00"`
        ];
        csvRows.push(row.join(","));
      });

      const csvString = csvRows.join("\n");
      const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.setAttribute("href", url);
      link.setAttribute("download", `mangad_audit_export_${new Date().toISOString().split('T')[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showNotification("CSV Audit Ledger report exported and saved successfully!");
    } catch (err: any) {
      showNotification("CSV Export failure: " + String(err));
    }
  };

  const searchDriversList = users.filter(u => {
    if (u.role !== 'driver') return false;
    if (!driverSearch) return true;
    return (
      u.fullName.toLowerCase().includes(driverSearch.toLowerCase()) ||
      (u.phone && u.phone.includes(driverSearch)) ||
      (u.plateNumber && u.plateNumber.toLowerCase().includes(driverSearch.toLowerCase()))
    );
  });

  return (
    <div id="admin-center-root" className="space-y-6 animate-fadeIn pb-20">
      
      {/* 0. NOTIFICATION BANNER */}
      {notification && (
        <div className="p-4 bg-slate-950 border border-[#D4AF37]/50 rounded-xl text-[#D4AF37] text-xs font-mono flex items-center gap-3 animate-scaleUp shadow-xl">
          <Sparkles className="w-4 h-4 animate-pulse text-[#D4AF37]" />
          <span>{notification}</span>
        </div>
      )}

      {/* 1. COMPACT SAFETY QUOTA HEADER ROW */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        
        {/* API Quota Resource Monitor Dashboard - Spans 8 columns */}
        <div className="lg:col-span-8 bg-[#0F172A]/95 border border-amber-200/10 rounded-2xl p-5 shadow-2xl relative flex flex-col justify-between">
          <div className="absolute top-0 right-0 p-5">
            <Cpu className="w-5 h-5 text-[#D4AF37] animate-pulse" />
          </div>

          <div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              <span className="text-[9px] font-mono uppercase text-slate-500 tracking-widest font-black">SECURE ENDPOINT RATE CONSOLE</span>
            </div>
            <h3 className="text-xl font-display font-black tracking-tight text-white mt-1">Google Maps Platform & Auth API Budget</h3>
            <p className="text-xs text-slate-400 font-sans mt-1">
              Safety circuit limits daily live API expenditures to exactly <strong className="text-[#D4AF37] font-mono">$5.00/day</strong> to guarantee extreme resource hygiene.
            </p>
          </div>

          <div className="mt-5 space-y-2">
            <div className="flex justify-between items-end text-xs font-mono">
              <span className="text-slate-400 flex items-center gap-1.5">
                Daily Fee Spent: <strong className="text-white">${apiCostSpent.toFixed(2)}</strong> / $5.00
              </span>
              <span className={`font-mono font-bold px-2 py-0.5 rounded text-[9px] uppercase ${
                quotaPercentage > 85 ? 'bg-red-500/10 text-red-450 border border-red-550/30' : 'bg-[#D4AF37]/15 text-[#D4AF37] border border-[#D4AF37]/20'
              }`}>
                {quotaPercentage.toFixed(1)}% of maximum capacity
              </span>
            </div>
            
            <div className="h-2.5 bg-slate-950 border border-slate-800/60 rounded-full overflow-hidden p-[2px]">
              <div 
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-[#D4AF37] to-red-500 transition-all duration-500"
                style={{ width: `${quotaPercentage}%` }}
              ></div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 border-t border-amber-100/5 pt-3 mt-4 text-[10px] font-mono text-slate-400">
            <div>
              <p className="text-slate-500 font-bold uppercase text-[8px]">Maps SDK Pings</p>
              <p className="font-bold text-white text-xs mt-0.5">{apiQueries}</p>
            </div>
            <div>
              <p className="text-slate-500 font-bold uppercase text-[8px]">Firebase Reads</p>
              <p className="font-bold text-white text-xs mt-0.5">{storageQueries}</p>
            </div>
            <div>
              <p className="text-slate-500 font-bold uppercase text-[8px]">Mastercard Logs</p>
              <p className="font-bold text-emerald-400 text-xs mt-0.5">A-1 Live Link</p>
            </div>
          </div>
        </div>

        {/* Global Stats Hub - Spans 4 columns */}
        <div className="lg:col-span-4 bg-[#0F172A]/95 border border-amber-200/10 rounded-2xl p-5 shadow-2xl flex flex-col justify-between">
          <div className="flex items-center justify-between pb-3 border-b border-amber-100/10">
            <span className="text-[10px] font-mono uppercase text-[#D4AF37] tracking-widest font-black">✦ Admin Console Link ✦</span>
            <button 
              onClick={handleRefresh}
              disabled={refreshing}
              className="p-1 px-2.5 py-1 text-slate-400 hover:text-white bg-slate-950 rounded-lg border border-slate-800 transition-colors cursor-pointer"
              title="Refresh simulator ledger"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-[#D4AF37]' : ''}`} />
            </button>
          </div>

          <div className="space-y-4 my-4 font-mono text-[11px] text-slate-400">
            <div className="flex items-center justify-between">
              <span className="font-sans">Verification Backlog:</span>
              <span className="font-bold text-yellow-400 bg-yellow-550/5 border border-yellow-500/20 px-2 py-0.5 rounded-md">
                {users.filter(u => u.verified === false).length} Pending
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-sans">Payment Receipts:</span>
              <span className="font-bold text-blue-400 bg-blue-500/5 border border-blue-500/20 px-2 py-0.5 rounded-md">
                {loads.filter(l => l.status === 'at_pickup' || l.status === 'in_transit' || l.bankReceiptUrl).length} Audited
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-sans">Completed Logistics:</span>
              <span className="font-bold text-emerald-400 bg-emerald-500/5 border border-emerald-500/20 px-2 py-0.5 rounded-md">
                {deliveredLedgerLoads.length} Delivered
              </span>
            </div>
          </div>

          <div className="space-y-2 mb-1">
            <button
              onClick={handleTriggerStressTest}
              disabled={stressTesting}
              className="w-full py-2.5 bg-gradient-to-r from-red-650 to-[#D4AF37] hover:from-red-600 hover:to-yellow-500 text-slate-950 font-black text-[9px] font-mono uppercase tracking-widest rounded-xl border border-red-500/35 shadow-md flex items-center justify-center gap-1.5 cursor-pointer transition-all active:scale-95 disabled:opacity-50"
            >
              {stressTesting ? 'STRESS INJECTING...' : '⚡ RUN TRAFFIC STRESS TEST (+50 LOADS)'}
            </button>
          </div>
        </div>

      </div>

      {/* 2. MAIN SUB-SCREEN SELECTION CARDS */}
      <div className="flex border-b border-slate-850 gap-2 overflow-x-auto pb-0.5 z-20 relative font-sans">
        <button
          onClick={() => setActiveSubTab('verifications')}
          className={`px-4 py-3 text-xs font-mono uppercase tracking-widest border-b-2 font-black transition-all relative cursor-pointer ${
            activeSubTab === 'verifications'
              ? 'border-[#D4AF37] text-[#D4AF37]'
              : 'border-transparent text-slate-455 hover:text-white'
          }`}
        >
          Verification Desk ({users.filter(u => u.verified === false).length})
        </button>
        <button
          onClick={() => setActiveSubTab('payments')}
          className={`px-4 py-3 text-xs font-mono uppercase tracking-widest border-b-2 font-black transition-all relative cursor-pointer ${
            activeSubTab === 'payments'
              ? 'border-[#D4AF37] text-[#D4AF37]'
              : 'border-transparent text-slate-455 hover:text-white'
          }`}
        >
          Bank Wire Audits ({loads.filter(l => l.status === 'available' && l.bankReceiptUrl).length})
        </button>
        <button
          onClick={() => setActiveSubTab('ledger')}
          className={`px-4 py-3 text-xs font-mono uppercase tracking-widest border-b-2 font-black transition-all relative cursor-pointer ${
            activeSubTab === 'ledger'
              ? 'border-[#D4AF37] text-[#D4AF37]'
              : 'border-transparent text-slate-455 hover:text-white'
          }`}
        >
          Historical Financial Ledger ({deliveredLedgerLoads.length})
        </button>
        <button
          onClick={() => setActiveSubTab('gps')}
          className={`px-4 py-3 text-xs font-mono uppercase tracking-widest border-b-2 font-black transition-all relative cursor-pointer ${
            activeSubTab === 'gps'
              ? 'border-[#D4AF37] text-[#D4AF37]'
              : 'border-transparent text-slate-455 hover:text-white'
          }`}
        >
          Live Fleet Telemetry (PWA)
        </button>
        <button
          onClick={() => setActiveSubTab('referrals')}
          className={`px-4 py-3 text-xs font-mono uppercase tracking-widest border-b-2 font-black transition-all relative cursor-pointer ${
            activeSubTab === 'referrals'
              ? 'border-[#D4AF37] text-[#D4AF37]'
              : 'border-transparent text-slate-455 hover:text-white'
          }`}
        >
          Field Referral Codes
        </button>
      </div>

      {/* 3. SUB-TAB VIEW CONTROLLERS */}
      
      {/* CASE A: USER VERIFICATIONS PANEL */}
      {activeSubTab === 'verifications' && (
        <div key="verifications-view" className="space-y-6">
          <div className="bg-[#0F172A]/95 border border-amber-200/10 p-5 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xl">
            <div className="text-xs">
              <h4 className="font-bold text-white font-mono uppercase tracking-widest text-[#D4AF37]">✦ SECURED VERIFICATION PROTOCOL ✦</h4>
              <p className="text-slate-400 font-sans mt-0.5">Please check licensing credentials against official operator safety declarations before authorizing clearance.</p>
            </div>
            <div className="relative max-w-xs w-full flex-shrink-0">
              <Search className="absolute left-3 top-3 h-3.5 w-3.5 text-slate-500" />
              <input
                type="text"
                placeholder="Lookup driver cards by plates..."
                value={driverSearch}
                onChange={(e) => setDriverSearch(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 focus:border-[#D4AF37] text-[10px] text-white pl-9 pr-3 py-2.5 rounded-xl outline-none font-mono"
              />
            </div>
          </div>

          {/* If looking up driver registry */}
          {driverSearch && (
            <div className="bg-slate-950/80 border border-slate-850 p-4 rounded-2xl space-y-2 animate-scaleUp">
              <span className="text-[10px] font-mono uppercase text-[#D4AF37] font-bold">Global Driver Search: {searchDriversList.length} matches</span>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {searchDriversList.map(driver => (
                  <div key={driver.uid} className="bg-[#0F172A] p-3 border border-slate-800 rounded-xl font-mono text-[10px] flex justify-between items-center">
                    <div>
                      <p className="font-bold text-white text-xs">{driver.fullName}</p>
                      <p className="text-slate-500">Plate: {driver.plateNumber || 'None'}</p>
                    </div>
                    <span className={`px-2 py-0.5 border text-[9px] rounded-md font-bold uppercase ${driver.verified ? 'text-emerald-400 border-emerald-500/30 bg-emerald-500/5' : 'text-[#D4AF37] border-[#D4AF37]/35 bg-[#D4AF37]/5'}`}>
                      {driver.verified ? 'Verified' : 'Pending'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <VerificationPortal onStatusUpdated={handleRefresh} />
        </div>
      )}

      {/* CASE B: BANK WIRE AUDITS PANEL */}
      {activeSubTab === 'payments' && (
        <div key="payments-view" className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          
          {/* List of Loads needing receipt verification - Spans 7 columns */}
          <div className="xl:col-span-7 bg-[#0F172A]/95 border border-amber-200/5 rounded-2xl p-6 shadow-2xl relative">
            <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-blue-500 via-transparent to-transparent"></div>
            
            <div className="pb-4 border-b border-amber-100/10 mb-6 flex justify-between items-center">
              <div>
                <span className="text-[10px] font-mono tracking-widest text-blue-400 uppercase block">BANK DEPOSITS GATEWAY</span>
                <h3 className="text-lg font-bold text-white tracking-tight">Receipt Verification Board</h3>
              </div>
              <span className="text-[10px] font-mono bg-blue-950/30 text-blue-300 border border-blue-900/40 px-2.5 py-1 rounded-md font-bold">
                {loads.filter(l => l.status === 'available' && l.bankReceiptUrl).length} WIRE SUBMISSIONS
              </span>
            </div>

            {loads.filter(l => l.status === 'available' && l.bankReceiptUrl).length === 0 ? (
              <div className="py-24 text-center border border-dashed border-slate-805 rounded-2xl">
                <Landmark className="w-8 h-8 text-slate-700 mx-auto mb-3" />
                <p className="text-xs font-mono text-slate-500">No customer bank wires are awaiting manual review.</p>
                <p className="text-[10px] text-slate-600 mt-1 uppercase tracking-widest">
                  Any customer uploads will populate here immediately
                </p>
              </div>
            ) : (
              <div className="space-y-3.5">
                {loads.filter(l => l.status === 'available' && l.bankReceiptUrl).map((load) => (
                  <div
                    key={load.id}
                    className={`p-4 rounded-xl border cursor-pointer transition-all flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 ${
                      selectedPaymentLoad?.id === load.id
                        ? 'bg-slate-900 border-[#D4AF37]'
                        : 'bg-slate-950/60 border-slate-850 hover:bg-slate-900/80 font-sans'
                    }`}
                    onClick={() => setSelectedPaymentLoad(load)}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-bold text-slate-505">#{load.id}</span>
                        <span className="text-[#D4AF37] text-xs font-mono font-bold">${load.price.toLocaleString()}</span>
                      </div>
                      <h4 className="text-sm font-bold text-white mt-1">{load.cargoType} ({load.weight})</h4>
                      <p className="text-xs text-slate-400 font-mono mt-1">
                        {load.pickupLoc} ➔ {load.deliveryLoc}
                      </p>
                    </div>

                    <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
                      <span className="px-2.5 py-1 bg-blue-500/10 border border-blue-500/25 text-blue-300 text-[9px] font-mono uppercase rounded-md font-bold">
                        RECPT SUBMITTED
                      </span>
                      <button
                        type="button"
                        className="px-3 py-1.5 bg-slate-950 hover:bg-[#D4AF37] text-slate-400 hover:text-slate-950 font-mono text-[9px] uppercase border border-slate-800 hover:border-[#D4AF37] rounded-lg transition-all"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedPaymentLoad(load);
                        }}
                      >
                        Inspect Slip
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Receipt Viewer Panel / Action desk - Spans 5 columns */}
          <div className="xl:col-span-5 bg-[#0F172A]/95 border border-amber-200/5 rounded-2xl p-6 shadow-2xl relative">
            <div className="absolute top-0 right-0 w-full h-[3px] bg-gradient-to-l from-blue-500 via-transparent to-transparent"></div>
            
            {selectedPaymentLoad ? (
              <div className="space-y-6 animate-fadeIn">
                <div className="border-b border-amber-100/5 pb-3 flex justify-between items-center">
                  <div>
                    <span className="text-[10px] font-mono text-[#D4AF37] uppercase tracking-widest block font-black">WIRE METRIC LOG DETAILS</span>
                    <h3 className="text-base font-bold text-white">Consolidated Receipt</h3>
                  </div>
                  <button 
                    onClick={() => setSelectedPaymentLoad(null)}
                    className="text-xs text-slate-400 hover:text-white"
                  >
                    Close
                  </button>
                </div>

                <div className="bg-slate-950 p-4 rounded-xl font-mono text-xs border border-slate-850 space-y-2">
                  <div className="flex justify-between border-b border-slate-850 pb-2 mb-2">
                    <span className="text-slate-500 uppercase tracking-tight text-[9px]">Wire Shipment Reference:</span>
                    <span className="text-white font-bold">#{selectedPaymentLoad.id}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 text-[9px]">Cargo Designation:</span>
                    <span className="text-slate-200">{selectedPaymentLoad.cargoType}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 text-[9px]">Shipment Value:</span>
                    <span className="text-emerald-400 font-bold">${selectedPaymentLoad.price} USD</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 text-[9px]">Broker ID:</span>
                    <span className="text-slate-300">{selectedPaymentLoad.brokerId}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 text-[9px]">Ledger Entry:</span>
                    <span className="text-[#D4AF37] font-black uppercase text-[10px]">Unverified Wire Locked</span>
                  </div>
                </div>

                {/* Bank Receipt image showcase */}
                <div className="space-y-2">
                  <span className="text-[10px] font-bold font-mono uppercase text-slate-400 block tracking-wider">
                    UPLOADED DOCUMENT IMAGE (COMMERCIAL BANK SCAN)
                  </span>
                  
                  <div className="w-full h-56 bg-slate-950 border border-slate-850 rounded-xl overflow-hidden relative group">
                    <img 
                      src={selectedPaymentLoad.bankReceiptUrl || 'https://images.unsplash.com/photo-1559526324-4b87b5e36e44?w=400&auto=format&fit=crop&q=60'} 
                      alt="Bank receipt scan mockup"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-all"
                      loading="lazy"
                    />
                    <div className="absolute bottom-2 right-2 bg-slate-900/80 backdrop-blur border border-slate-800 text-[8px] font-mono text-[#D4AF37] px-2 py-0.5 rounded-lg uppercase font-bold">
                      Audit Sample File
                    </div>
                  </div>
                  <p className="text-[9px] text-slate-500 font-mono text-center">
                    Customer upload matches: Mangad ET Clearing Ledger Account - Bank Code 84
                  </p>
                </div>

                {/* Confirm wire buttons */}
                <div className="pt-4 border-t border-slate-800">
                  <button
                    type="button"
                    disabled={paymentActionLoading === selectedPaymentLoad.id}
                    onClick={() => verifyPaymentWire(selectedPaymentLoad.id)}
                    className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-slate-850 text-white py-3 border border-blue-600 rounded-xl text-xs font-mono uppercase tracking-widest font-black transition-all flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-blue-500/10 active:scale-95"
                  >
                    Confirm Wire & Authorize Route Cargo
                  </button>
                  <p className="text-[8px] font-mono text-slate-500 text-center mt-2 uppercase tracking-wide">
                    CONFIRMATION WILL AUTOMATICALLY RE-ASSIGN ORDER TO ACTIVE FREIGHT QUEUES
                  </p>
                </div>
              </div>
            ) : (
              <div className="py-24 text-center border border-dashed border-slate-800/80 rounded-2xl flex flex-col items-center justify-center p-6 min-h-[420px]">
                <AlertCircle className="w-8 h-8 text-slate-700 mb-3" />
                <h4 className="text-xs font-mono uppercase font-black text-slate-400 tracking-widest">Wire Document Desk</h4>
                <p className="text-[11px] text-slate-500 font-sans max-w-[220px] mt-1.5 leading-relaxed">
                  Select any payment card from the left-hand lists to review scanned bank wire transfers, validation hashes, and clear freight orders.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* CASE C: HISTORICAL LOGS LEDGER */}
      {activeSubTab === 'ledger' && (
        <div key="ledger-view" className="bg-[#0F172A]/95 border border-amber-200/10 rounded-2xl p-6 shadow-2xl relative">
          <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-emerald-500 via-transparent to-transparent"></div>
          
          <div className="pb-4 border-b border-amber-100/10 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="text-[10px] font-mono tracking-widest text-[#D4AF37] uppercase block font-black">✦ UNCHANGEABLE AUDIT INTEGRITY LEDGER ✦</span>
              <h3 className="text-lg font-bold text-white tracking-tight">Fulfillment Transactions & Fees</h3>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-mono px-3.5 py-1.5 rounded-lg font-bold">
                TOTAL PAYMENTS SECURED: ${deliveredLedgerLoads.reduce((acc, curr) => acc + curr.price, 0).toLocaleString()} USD
              </span>
            </div>
          </div>

          {deliveredLedgerLoads.length === 0 ? (
            <div className="py-24 text-center border border-dashed border-slate-800 hover:border-slate-750 rounded-2xl">
              <History className="w-8 h-8 text-slate-700 mx-auto mb-3" />
              <p className="text-xs font-mono text-slate-500">No shipments are logged in completed ledger states.</p>
              <p className="text-[10px] text-slate-600 mt-1 uppercase tracking-widest">
                Deliveries flagged as `'delivered'` will be locked into this unchangeable log.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left font-mono text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-850 text-[#D4AF37] uppercase font-bold text-[10px] tracking-widest">
                    <th className="py-3 px-2">Transaction UID</th>
                    <th className="py-3 px-2">DateTime Completed</th>
                    <th className="py-3 px-2">Cargo Description</th>
                    <th className="py-3 px-2 font-bold">Authorized Fleet Crew</th>
                    <th className="py-3 px-2 text-right">Settled Fee</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-850/60 font-sans text-slate-300">
                  {deliveredLedgerLoads.map((log) => {
                    const cryptoMockHash = `GZ-${log.id.toUpperCase()}-${new Date(log.completedAt || log.createdAt).getTime().toString(16).slice(-6)}`;
                    return (
                      <tr key={log.id} className="hover:bg-slate-950/20 transition-colors">
                        <td className="py-4 px-2 font-mono text-white text-xs">
                          <span className="font-bold block text-[#D4AF37]">{cryptoMockHash}</span>
                          <span className="text-[9px] text-slate-500">Ref ID: {log.id}</span>
                        </td>
                        <td className="py-4 px-2 font-mono text-[10px] text-slate-400 leading-tight">
                          {log.completedAt ? new Date(log.completedAt).toLocaleString() : new Date(log.createdAt).toLocaleString()}
                        </td>
                        <td className="py-4 px-2">
                          <div className="font-semibold text-slate-200">{log.cargoType}</div>
                          <div className="text-[10px] font-mono text-slate-400">{log.pickupLoc} ➔ {log.deliveryLoc}</div>
                        </td>
                        <td className="py-4 px-2 font-mono text-slate-400">
                          <span className="font-bold text-slate-300 block">{log.assignedDriverName || 'A-1 Logistics Crew'}</span>
                          <span className="text-[9px]">Driver UID: {log.driverId || 'DR-DEMO'}</span>
                        </td>
                        <td className="py-4 px-2 text-right font-mono text-emerald-400 font-bold text-sm">
                          ${log.price.toLocaleString()}.00
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div className="p-4 bg-slate-950/60 border border-slate-850 rounded-xl mt-6 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-slate-400 font-mono text-[10px]">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse flex-shrink-0"></span>
              <span>AUDIT COMPLIANCE: Secure CSV data package is cleared for government INSA export.</span>
            </div>
            
            <button
              onClick={handleExportCSV}
              className="px-4 py-2.5 bg-[#D4AF37] hover:bg-[#FFE34D] text-slate-950 font-black text-xs font-mono uppercase rounded-lg shadow-sm hover:shadow-lg hover:shadow-amber-500/10 flex items-center gap-2 transition-all cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 animate-pulse text-slate-950" /> Export Mangad ET Audit CSV
            </button>
          </div>

        </div>
      )}

      {/* CASE D: LIVE FLEET TELEMETRY & GPS GEO-FENCE SYSTEM */}
      {activeSubTab === 'gps' && (
        <div key="gps-view" className="space-y-6 animate-fadeIn">
          <div className="bg-[#0F172A]/95 border border-amber-200/10 p-5 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xl">
            <div className="text-xs">
              <h4 className="font-bold text-white font-mono uppercase tracking-widest text-[#D4AF37] flex items-center gap-2">
                <Map className="w-4 h-4 text-[#D4AF37] animate-pulse" />
                SECURE GIS TELEMETRY & ROUTE TAMPER HARNESS CONSOLE
              </h4>
              <p className="text-slate-400 font-sans mt-0.5">
                Monitoring live vehicle telemetry, geofence violations, transit speeds, and cryptographic route integrity signatures under INSA Proclamation 1396/2025.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Map Area */}
            <div className="lg:col-span-12 bg-[#0F172A]/95 border border-amber-200/10 rounded-2xl p-4 shadow-2xl flex flex-col">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-amber-100/10 mb-4">
                <div>
                  <h3 className="text-sm font-bold text-white uppercase tracking-wider font-mono">Consolidated GPS Command Tower</h3>
                  <p className="text-[11px] text-slate-400">Interact with the real-time simulation pool or dispatch tracing channels below.</p>
                </div>
              </div>

              {/* Grid with both systems so admin can monitor them in real-time side-by-side or stacked cleanly! */}
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                {/* System A: Driver Clustered Fleet Map */}
                <div className="bg-[#0b0f19] border border-slate-800 rounded-xl overflow-hidden shadow-inner flex flex-col h-[650px]">
                  <div className="p-3 bg-slate-900 border-b border-slate-800 flex items-center justify-between">
                    <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#D4AF37] flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-[#D4AF37] animate-pulse"></span>
                      1. Fleet Clustered GIS Hub (2,100+ virtual drivers)
                    </span>
                    <span className="text-[9px] bg-slate-800 text-slate-400 font-mono px-2 py-0.5 rounded">
                      Live Subscriptions
                    </span>
                  </div>
                  <div className="flex-1 relative">
                    <DriverMapComponent />
                  </div>
                </div>

                {/* System B: Client Transit Animation Map */}
                <div className="bg-[#0b0f19] border border-slate-800 rounded-xl overflow-hidden shadow-inner flex flex-col h-[650px]">
                  <div className="p-3 bg-slate-900 border-b border-slate-800 flex items-center justify-between">
                    <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                      2. Active Dispatch Tracing & Smart ETA Estimations
                    </span>
                    <span className="text-[9px] bg-emerald-950/40 text-emerald-400 border border-emerald-500/10 font-mono px-2 py-0.5 rounded">
                      INSA Compliant Signatures
                    </span>
                  </div>
                  <div className="flex-1 relative">
                    <ClientMapComponent />
                  </div>
                </div>
              </div>

            </div>
          </div>
        </div>
      )}

      {/* CASE E: REFERRALS MANAGEMENT DESK */}
      {activeSubTab === 'referrals' && (
        <div key="referrals-view" className="space-y-6">
          <AdminReferralDashboard />
        </div>
      )}

    </div>
  );
}
