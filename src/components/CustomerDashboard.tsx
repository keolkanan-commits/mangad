import React, { useState, useEffect } from 'react';
import { UserProfile, Load } from '../types';
import { simulateFirestore } from '../lib/firebase';
import { MapPin, Clock, MessageSquare, AlertCircle, Sparkles, CheckCircle2 } from 'lucide-react';

interface CustomerDashboardProps {
  user: UserProfile;
  onStartChat?: (targetUid: string) => void;
}

export default function CustomerDashboard({ user, onStartChat }: CustomerDashboardProps) {
  const [cargoOrders, setCargoOrders] = useState<Load[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [actionStatus, setActionStatus] = useState<string | null>(null);

  // Fetch all orders
  const loadOrders = async () => {
    try {
      setLoading(true);
      const allLoads = await simulateFirestore.getLoads();
      // Customers view available and transit cargos
      setCargoOrders(allLoads);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, []);

  const handleScanReceipt = async (orderId: string) => {
    try {
      await simulateFirestore.uploadBankReceipt(
        orderId, 
        'https://images.unsplash.com/photo-1559526324-4b87b5e36e44?w=400&auto=format&fit=crop&q=60'
      );
      setActionStatus("Bank Wire receipt scanned & uploaded. Operations unit notified for clearance auditing!");
      setTimeout(() => setActionStatus(null), 6000);
      loadOrders();
    } catch (err: any) {
      setActionStatus("Error uploading: " + String(err));
      setTimeout(() => setActionStatus(null), 5000);
    }
  };

  return (
    <div id="customer-dashboard-root" className="space-y-6 animate-fadeIn text-slate-100">
      
      {/* Header Panel */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-amber-100/10 pb-6">
        <div>
          <div className="flex items-center space-x-2">
            <span className="w-2 h-2 rounded-full bg-[#D4AF37] animate-pulse"></span>
            <span className="text-[10px] font-mono uppercase tracking-widest text-[#D4AF37] font-black">✦ Customer Account Portal ✦</span>
          </div>
          <h1 className="text-3xl font-display font-black tracking-tight text-white mt-1">
            Cargo Booking Board
          </h1>
          <p className="text-xs text-slate-400 font-mono mt-1">
            CLIENT CONTACT: <span className="text-white hover:text-[#D4AF37] transition-colors font-mono font-bold">{user.phone || '+251 911 000 000'}</span>
          </p>
        </div>

        <div className="p-3.5 bg-[#0F172A]/90 border border-amber-200/10 rounded-xl text-right self-start font-mono text-xs">
          <span className="text-slate-550 uppercase tracking-wider block text-[9px] font-bold">Authorized Account Domain</span>
          <span className="text-[#D4AF37] font-bold">{user.fullName}</span>
        </div>
      </div>

      {actionStatus && (
        <div className="p-4 bg-slate-950 border border-[#D4AF37]/45 rounded-xl text-[#D4AF37] text-xs font-mono flex items-center gap-3 animate-scaleUp">
          <Sparkles className="w-4 h-4 animate-pulse flex-shrink-0" />
          <span>{actionStatus}</span>
        </div>
      )}

      <div className="bg-[#0F172A]/95 border border-amber-200/10 rounded-2xl p-6 shadow-2xl">
        <div className="flex items-center justify-between pb-3.5 border-b border-amber-100/10 mb-5">
          <h3 className="text-sm font-mono uppercase text-[#D4AF37] tracking-widest font-black">My Scheduled Cargo Shipments</h3>
          <span className="text-[9px] font-mono text-slate-500 uppercase">Secure Tracking Area</span>
        </div>
        
        {loading ? (
          <div className="text-center py-20 font-mono text-xs text-slate-500 animate-pulse">Retrieving transit logs...</div>
        ) : cargoOrders.length === 0 ? (
          <div className="text-center py-20 bg-slate-950/40 border border-slate-850 rounded-xl p-6">
            <AlertCircle className="w-8 h-8 text-slate-650 mx-auto mb-2" />
            <p className="text-slate-400 font-mono text-xs uppercase tracking-wide">No booked cargo logs recorded under profile.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {cargoOrders.map((order) => (
              <div key={order.id} className="bg-slate-950/90 border border-slate-850/90 hover:border-[#D4AF37]/35 p-5 rounded-2xl space-y-4 transition-all group">
                <div className="flex justify-between items-start">
                  <div>
                    <span className="text-[10px] font-mono text-[#D4AF37] uppercase tracking-wider font-bold block">{order.cargoType}</span>
                    <div className="flex flex-wrap items-center gap-2 mt-1.5">
                      <h4 className="font-bold text-white text-sm">{order.weight} Weight Cargo</h4>
                      {onStartChat && (
                        <button
                          onClick={() => onStartChat(order.brokerId)}
                          className="px-2 py-0.5 rounded-md border border-[#D4AF37]/30 text-[#D4AF37] text-[9px] font-mono hover:bg-[#D4AF37]/15 flex items-center gap-1 transition-all cursor-pointer"
                          title="Message Coordinator"
                        >
                          <MessageSquare className="w-3 h-3 text-[#D4AF37]" />
                          <span>Broker</span>
                        </button>
                      )}
                    </div>
                  </div>
                  <span className={`text-[9px] font-mono uppercase px-2 py-1 rounded-md border tracking-wider font-bold ${
                    order.status === 'available' ? 'bg-[#D4AF37]/10 border-[#D4AF37]/45 text-[#D4AF37]' :
                    order.status === 'assigned' ? 'bg-blue-500/10 border-blue-500/40 text-blue-300' :
                    order.status === 'delivered' ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300 font-bold' :
                    'bg-slate-500/10 border-slate-500/40 text-slate-350'
                  }`}>
                    {order.status.replace('_', ' ')}
                  </span>
                </div>

                <div className="space-y-2 font-mono text-[11px] text-slate-400 leading-normal border-y border-slate-900/60 py-3">
                  <div className="flex items-center space-x-2">
                    <MapPin className="w-3.5 h-3.5 text-slate-550 flex-shrink-0" />
                    <span><strong className="text-slate-500 uppercase text-[9px] mr-1">Pickup:</strong> {order.pickupLoc}</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <MapPin className="w-3.5 h-3.5 text-[#D4AF37] flex-shrink-0" />
                    <span><strong className="text-slate-550 uppercase text-[9px] mr-1">Drop:</strong> {order.deliveryLoc}</span>
                  </div>
                </div>

                {order.assignedDriverName && (
                  <div className="flex items-center space-x-2 text-[11px] font-mono text-slate-400 bg-slate-900/30 p-2.5 rounded-lg border border-slate-900">
                    <Clock className="w-4 h-4 text-[#D4AF37]" />
                    <span>Allocated Fleet Driver: <span className="text-white font-bold">{order.assignedDriverName}</span></span>
                  </div>
                )}

                {order.status === 'available' && !order.bankReceiptUrl && (
                  <div className="pt-2 flex items-center justify-between gap-2 flex-wrap sm:flex-nowrap">
                    <span className="text-[10px] text-slate-400 font-mono">Freight Payout: <strong className="text-white font-bold">${order.price.toLocaleString()}</strong></span>
                    <button
                      type="button"
                      onClick={() => handleScanReceipt(order.id)}
                      className="px-3.5 py-2 bg-[#D4AF37] hover:bg-[#FFE34D] text-slate-950 text-[10px] uppercase font-mono tracking-wider font-black rounded-lg cursor-pointer transition-all shadow-md active:scale-95 text-center"
                    >
                      Scan Bank Wire Receipt
                    </button>
                  </div>
                )}

                {order.status === 'available' && order.bankReceiptUrl && (
                  <div className="pt-2 text-right">
                    <span className="inline-block text-[9px] font-mono tracking-widest text-[#D4AF37] bg-[#D4AF37]/5 border border-[#D4AF37]/30 px-3 py-1.5 rounded-lg font-bold">
                      ✓ BANK WIRE SUBMITTED (AWAITING AUDIT)
                    </span>
                  </div>
                )}

                {order.status === 'delivered' && order.documentUrl && (
                  <div className="mt-2 text-right">
                    <a
                      href={order.documentUrl}
                      target="_blank"
                      referrerPolicy="no-referrer"
                      rel="noopener noreferrer"
                      className="text-xs text-[#D4AF37] hover:underline font-mono inline-flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> View Delivery Receipt PDF
                    </a>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

    </div>
  );
}
