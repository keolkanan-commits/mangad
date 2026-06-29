import React, { useState } from 'react';
import { 
  Terminal, ShieldCheck, Users, RefreshCw, ChevronDown, ChevronUp, Check, 
  HelpCircle, UserCheck, ShieldAlert, KeyRound, Lightbulb
} from 'lucide-react';
import { UserProfile } from '../types';
import { simulateAuth, simulateFirestore } from '../lib/firebase';

interface DemoSandboxHUDProps {
  onAuthSuccess: (user: UserProfile) => void;
  onResetDatabase?: () => void;
  currentUser: UserProfile | null;
}

export default function DemoSandboxHUD({ onAuthSuccess, onResetDatabase, currentUser }: DemoSandboxHUDProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeStep, setActiveStep] = useState<number>(0);

  const demoAccounts = [
    {
      role: 'admin' as const,
      email: 'admin@mangadet.com',
      name: 'Abebe Admin',
      badge: 'Admin Desk',
      desc: 'Verify applications, audit logs, inspect system-wide financial transactions.',
      color: 'border-red-500/30 text-red-400 bg-red-500/5'
    },
    {
      role: 'broker' as const,
      email: 'broker@mangadet.com',
      name: 'L-1 Logistics',
      badge: 'Logistics Broker',
      desc: 'Create loads, view dynamic delivery routes, verify carrier paperwork.',
      color: 'border-blue-500/30 text-blue-400 bg-blue-500/5'
    },
    {
      role: 'driver' as const,
      email: 'driver@mangadet.com',
      name: 'Abebe Kebede',
      badge: 'Active Carrier',
      desc: 'Accept loads, update GPS coords, complete cargo status, and upload POD receipts.',
      color: 'border-amber-500/30 text-[#D4AF37] bg-amber-500/5'
    },
    {
      role: 'customer' as const,
      email: 'customer@mangadet.com',
      name: 'Abdi Cargo Owner',
      badge: 'Cargo Customer',
      desc: 'View listed order history, track deliveries, download signed receipts.',
      color: 'border-emerald-500/30 text-emerald-400 bg-emerald-500/5'
    }
  ];

  const handleQuickLogin = async (email: string) => {
    try {
      const profile = await simulateAuth.signIn(email, 'password123');
      onAuthSuccess(profile);
      setIsOpen(false);
    } catch (e: any) {
      alert("Quick login error: " + e.message);
    }
  };

  const handleFullReset = () => {
    if (window.confirm("This will clear your local simulation databases and re-seed with clean default data. Proceed?")) {
      localStorage.clear();
      if (onResetDatabase) {
        onResetDatabase();
      }
      window.location.reload();
    }
  };

  const handleQuickVerifyAll = async () => {
    try {
      const users = await simulateFirestore.getUsers();
      let verifiedCount = 0;
      for (const u of users) {
        if (!u.verified) {
          await simulateFirestore.verifyUserProfile(u.uid, true);
          verifiedCount++;
        }
      }
      alert(`Successfully auto-verified ${verifiedCount} pending carriers/brokers via instant government ledger!`);
      window.location.reload();
    } catch (e: any) {
      alert("Verification error: " + e.message);
    }
  };

  const tutorialSteps = [
    {
      title: "1. Create Cargo (Broker)",
      desc: "Log in as Broker, fill out a new load profile (or use pre-fill shortcuts), and list it as available.",
      badge: "Broker"
    },
    {
      title: "2. Assign & Update (Driver)",
      desc: "Switch to Driver, accept the active cargo, toggle GPS source simulation, transition status, and upload POD proof.",
      badge: "Driver"
    },
    {
      title: "3. Audit & Oversight (Admin)",
      desc: "Enter the Executive Admin Desk to view continuous transaction ledger reports and verify new users.",
      badge: "Admin"
    }
  ];

  return (
    <div className="fixed bottom-4 right-4 z-50 max-w-sm w-full bg-[#0F172A] border border-amber-500/30 rounded-2xl shadow-2xl overflow-hidden font-sans">
      {/* Header bar */}
      <div 
        onClick={() => setIsOpen(!isOpen)}
        className="bg-slate-950 px-4 py-3 flex items-center justify-between cursor-pointer border-b border-slate-800"
      >
        <div className="flex items-center gap-2">
          <Terminal className="w-4 h-4 text-[#D4AF37] animate-pulse" />
          <span className="text-[11px] font-mono uppercase tracking-wider text-slate-200 font-bold">
            Mangad ET • Preview Sandbox Console
          </span>
        </div>
        {isOpen ? (
          <ChevronDown className="w-4 h-4 text-slate-400" />
        ) : (
          <ChevronUp className="w-4 h-4 text-slate-400" />
        )}
      </div>

      {/* Main Sandbox Actions */}
      {isOpen ? (
        <div className="p-4 space-y-4 max-h-[75vh] overflow-y-auto bg-slate-950/95 backdrop-blur">
          
          {/* Quick instructions / tips */}
          <div className="p-3 bg-amber-500/5 border border-amber-500/15 rounded-lg space-y-1">
            <div className="flex items-center gap-1.5 text-[10px] font-mono text-[#D4AF37] font-bold uppercase">
              <Lightbulb className="w-3.5 h-3.5" />
              <span>Logistics Sandbox Guide</span>
            </div>
            <p className="text-[11px] text-slate-300 leading-relaxed font-sans">
              Test end-to-end freight distribution in real-time by switching between our mock agency roles instantly below.
            </p>
          </div>

          {/* Quick Roles Section */}
          <div className="space-y-2">
            <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 block font-bold border-b border-slate-800 pb-1">
              1-Click Instant Logins
            </span>
            <div className="grid grid-cols-2 gap-2">
              {demoAccounts.map((account) => {
                const isCurrent = currentUser?.email === account.email;
                return (
                  <button
                    key={account.role}
                    onClick={() => handleQuickLogin(account.email)}
                    className={`p-2.5 rounded-xl border text-left transition-all hover:scale-[1.02] active:scale-95 text-xs relative ${
                      isCurrent 
                        ? 'border-[#D4AF37] bg-amber-500/10 text-white font-extrabold shadow-lg shadow-amber-500/5'
                        : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-700 hover:text-white'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[9px] uppercase tracking-wider font-bold block opacity-75">
                        {account.badge}
                      </span>
                      {isCurrent && <Check className="w-3 h-3 text-[#D4AF37]" />}
                    </div>
                    <span className="block mt-1 font-bold truncate">{account.name}</span>
                    <span className="text-[9px] text-slate-400 block truncate mt-0.5">{account.email}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Core Walkthrough/Checklist */}
          <div className="space-y-2">
            <div className="flex items-center justify-between border-b border-slate-800 pb-1">
              <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 block font-bold">
                Logistics Flow Walkthrough
              </span>
              <span className="text-[9px] font-mono text-[#D4AF37]">Step {activeStep + 1} of 3</span>
            </div>
            
            <div className="p-3 bg-slate-900 border border-slate-800 rounded-xl space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono font-bold text-white uppercase">
                  {tutorialSteps[activeStep].title}
                </span>
                <span className="text-[9px] font-mono bg-slate-800 px-2 py-0.5 rounded text-slate-300">
                  {tutorialSteps[activeStep].badge}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                {tutorialSteps[activeStep].desc}
              </p>
              
              <div className="flex items-center justify-between pt-1">
                <button
                  onClick={() => setActiveStep((prev) => (prev - 1 + 3) % 3)}
                  className="text-[9px] font-mono text-slate-400 hover:text-white"
                >
                  ◀ Prev
                </button>
                <div className="flex items-center gap-1">
                  {[0, 1, 2].map((i) => (
                    <span 
                      key={i} 
                      className={`w-1.5 h-1.5 rounded-full transition-all ${
                        activeStep === i ? 'bg-[#D4AF37]' : 'bg-slate-700'
                      }`}
                    />
                  ))}
                </div>
                <button
                  onClick={() => setActiveStep((prev) => (prev + 1) % 3)}
                  className="text-[9px] font-mono text-[#D4AF37] hover:text-amber-400 font-bold"
                >
                  Next ▶
                </button>
              </div>
            </div>
          </div>

          {/* Sandbox Controls */}
          <div className="space-y-2">
            <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 block font-bold border-b border-slate-800 pb-1">
              Sandbox Control Tools
            </span>
            <div className="flex flex-col gap-2">
              <button
                onClick={handleQuickVerifyAll}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-emerald-950/40 hover:bg-emerald-950/80 border border-emerald-500/20 text-emerald-300 hover:text-white text-[10px] font-mono uppercase tracking-wider rounded-lg transition-all"
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>Auto-Verify All Users</span>
              </button>

              <button
                onClick={handleFullReset}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-slate-900 hover:bg-slate-850 border border-slate-800 text-slate-300 hover:text-white text-[10px] font-mono uppercase tracking-wider rounded-lg transition-all"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Reset Local Databases</span>
              </button>
            </div>
          </div>

          {/* Active Profile Info */}
          {currentUser && (
            <div className="p-2.5 bg-slate-900 border border-slate-850 rounded-xl text-center text-[10px] font-mono text-slate-500">
              Logged in as <span className="text-white font-bold">{currentUser.fullName}</span> ({currentUser.role})
            </div>
          )}

        </div>
      ) : (
        <div className="px-4 py-2 bg-slate-950/40 text-center text-[10px] font-mono text-slate-400 flex items-center justify-between gap-2 border-t border-slate-850/30">
          <span>Switch profiles instantly anytime.</span>
          <button 
            onClick={() => setIsOpen(true)}
            className="text-[#D4AF37] font-bold hover:underline"
          >
            Expand ↗
          </button>
        </div>
      )}
    </div>
  );
}
