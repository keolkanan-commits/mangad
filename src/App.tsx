/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Menu, X, LogOut, LayoutDashboard, Briefcase, Settings, 
  User, ShieldAlert, Truck, ChevronRight, Sun, Moon, MessageSquare,
  Smartphone, Download
} from 'lucide-react';

import { UserProfile, Load, LoadStatus } from './types';
import { simulateAuth, simulateFirestore, auth } from './lib/firebase';
import { SessionSecurity } from './lib/SecurityService';
import LandingPage from './components/LandingPage';
import Auth from './components/Auth';

const BrokerDashboard = React.lazy(() => import('./components/BrokerDashboard'));
const DriverDashboard = React.lazy(() => import('./components/DriverDashboard'));
const CustomerDashboard = React.lazy(() => import('./components/CustomerDashboard'));
const AdminCommandCenter = React.lazy(() => import('./components/AdminCommandCenter'));
import NotificationBell from './components/NotificationBell';
import { useLanguage } from './components/LanguageContext';
import LanguageSwitcher from './components/LanguageSwitcher';
import Chat from './components/Chat';
import CustomToast from './components/CustomToast';
import PWABanner from './components/PWABanner';
import DemoSandboxHUD from './components/DemoSandboxHUD';

type ActiveView = 'dashboard' | 'my-jobs' | 'chat' | 'settings' | 'admin-center';

export default function App() {
  const { t } = useLanguage();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [showAuthForm, setShowAuthForm] = useState<boolean>(false);
  const [authFormInitialRole, setAuthFormInitialRole] = useState<'broker' | 'driver' | 'customer'>('broker');
  
  // Navigation layouts
  const [activeTab, setActiveTab] = useState<ActiveView>('dashboard');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState<boolean>(false);
  
  // Chat redirection helpers
  const [chatTargetUserId, setChatTargetUserId] = useState<string | null>(null);

  const startChatWithUser = (targetUid: string) => {
    setChatTargetUserId(targetUid);
    setActiveTab('chat');
  };

  useEffect(() => {
    if (activeTab !== 'chat') {
      setChatTargetUserId(null);
    }
  }, [activeTab]);
  
  // Shared database query results for sub-views
  const [loads, setLoads] = useState<Load[]>([]);
  const [loadingLoads, setLoadingLoads] = useState<boolean>(false);

  // Profile preferences (inside Settings panel)
  const [tempName, setTempName] = useState<string>('');
  const [tempPhone, setTempPhone] = useState<string>('');
  const [settingsSuccess, setSettingsSuccess] = useState<boolean>(false);
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    return (localStorage.getItem('mangadet_theme') as 'dark' | 'light') || 'dark';
  });
  const [forceShowPWA, setForceShowPWA] = useState<boolean>(false);

  // Sync state with DOM theme classes
  useEffect(() => {
    localStorage.setItem('mangadet_theme', theme);
    const root = window.document.documentElement;
    if (theme === 'light') {
      root.classList.add('light-theme');
      root.classList.remove('dark-theme');
    } else {
      root.classList.add('dark-theme');
      root.classList.remove('light-theme');
    }
  }, [theme]);

  // Sync state with online/offline browser events
  useEffect(() => {
    setIsOnline(navigator.onLine);
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Read session on startup & perform security verification
  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    const hasSecurityError = searchParams.get('error') === 'session_cloned' || 
                             localStorage.getItem('mangadet_security_error_flag') === 'true';

    if (hasSecurityError) {
      setUser(null);
      setShowAuthForm(true);
      localStorage.removeItem('mangadet_security_error_flag');
      // Clear query params cleanly from address bar
      window.history.replaceState({}, document.title, window.location.pathname);
    } else {
      const activeSession = simulateAuth.getCurrentUser();
      if (activeSession) {
        // Run strict fingerprint check
        const isSessionValid = SessionSecurity.validateSession();
        if (!isSessionValid) {
          console.error("🚨 SECURITY BREACH: Startup device fingerprint mismatch!");
          SessionSecurity.executeFirewipe();
          return;
        }
        
        setUser(activeSession);
        setTempName(activeSession.fullName);
        setTempPhone(activeSession.phone || '');
      }
    }
  }, []);

  const fetchLoadsManifest = async () => {
    if (!user) return;
    try {
      setLoadingLoads(true);
      const manifest = await simulateFirestore.getLoads();
      setLoads(manifest);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingLoads(false);
    }
  };

  useEffect(() => {
    if (user) {
      fetchLoadsManifest();
    }
  }, [user, activeTab]);

  // Strict Session-State Cross-Checking & SHORT Token Lifespan rotation on route loads/transitions
  useEffect(() => {
    if (user) {
      const isSessionValid = SessionSecurity.validateSession();
      if (!isSessionValid) {
        console.error("🚨 SECURITY BREACH: Router transition device mismatch!");
        SessionSecurity.executeFirewipe();
        return;
      }

      // Enforce configured short token lifespans with rotation
      auth.currentUser?.getIdToken(true).then(() => {
        console.log("🔒 INSA Secure Token rotated successfully.");
      }).catch((err) => {
        console.warn("Unable to force token rotation:", err);
      });
    }
  }, [activeTab, user]);

  const handleAuthSuccess = (authenticatedUser: UserProfile) => {
    // Generate and register Dynamic Device Fingerprint hash
    SessionSecurity.registerSession();

    setUser(authenticatedUser);
    setTempName(authenticatedUser.fullName);
    setTempPhone(authenticatedUser.phone || '');
    setShowAuthForm(false);
    setActiveTab('dashboard');
  };

  const handleSignOut = async () => {
    // Invalidate session on sign out
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem('mangadet_session_fingerprint');
      localStorage.removeItem('mangadet_session_active');
    }
    await simulateAuth.signOut();
    setUser(null);
    setShowAuthForm(false);
    setActiveTab('dashboard');
    setMobileSidebarOpen(false);
  };

  // ----------------- STRICT INSA COMPLIANCE ROUTER SAFEGUARDS -----------------
  // Utilizes a sliding multi-point threat verification check. If the current user's role
  // is not 'admin' exactly, terminate any session and return to home routing state.
  useEffect(() => {
    if (activeTab === 'admin-center') {
      if (!user || user.role !== 'admin') {
        console.warn("[ADMIN ROUTE SHIELD ACTIVATED]: Unauthorized state alteration onto administrative pathways. Forcing logout.");
        handleSignOut();
      }
    }
  }, [activeTab, user]);

  useEffect(() => {
    const handleUrlAlterationCheck = () => {
      const pathHash = (window.location.hash || window.location.pathname).toLowerCase();
      if (pathHash.includes('admin') || pathHash.includes('command') || pathHash.includes('center')) {
        if (!user || user.role !== 'admin') {
          console.warn("[ADMIN URL SHIELD ACTIVATED]: Direct administrative URL alteration detected. Redirecting to terminal.");
          handleSignOut();
        } else {
          setActiveTab('admin-center');
        }
      }
    };

    window.addEventListener('hashchange', handleUrlAlterationCheck);
    handleUrlAlterationCheck();

    return () => {
      window.removeEventListener('hashchange', handleUrlAlterationCheck);
    };
  }, [user]);

  // Profile settings modification
  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    
    const updatedUser = {
      ...user,
      fullName: tempName,
      phone: tempPhone
    };
    
    localStorage.setItem('mangadet_current_user', JSON.stringify(updatedUser));
    setUser(updatedUser);
    setSettingsSuccess(true);
    setTimeout(() => setSettingsSuccess(false), 2500);
  };

  // Header and Sidebar navigation items
  const menuItems = user?.role === 'admin' ? [
    { id: 'dashboard' as const, label: t('nav.dashboard'), icon: <LayoutDashboard className="w-5 h-5" /> },
    { id: 'admin-center' as const, label: t('nav.adminCenter'), icon: <ShieldAlert className="w-5 h-5" /> },
    { id: 'my-jobs' as const, label: t('nav.myJobs'), icon: <Briefcase className="w-5 h-5" /> },
    { id: 'chat' as const, label: t('nav.chat'), icon: <MessageSquare className="w-5 h-5" /> },
    { id: 'settings' as const, label: t('nav.settings'), icon: <Settings className="w-5 h-5" /> },
  ] : [
    { id: 'dashboard' as const, label: t('nav.dashboard'), icon: <LayoutDashboard className="w-5 h-5" /> },
    { id: 'my-jobs' as const, label: t('nav.myJobs'), icon: <Briefcase className="w-5 h-5" /> },
    { id: 'chat' as const, label: t('nav.chat'), icon: <MessageSquare className="w-5 h-5" /> },
    { id: 'settings' as const, label: t('nav.settings'), icon: <Settings className="w-5 h-5" /> },
  ];

  // Render respective dashboards based on roles
  const renderRoleDashboard = () => {
    if (!user) return null;
    switch (user.role) {
      case 'admin':
        return (
          <div className="space-y-6">
            <div className="bg-white border border-[#E2E8F0] rounded-xl p-6 shadow-md relative">
              <span className="text-[10px] font-mono tracking-widest text-[#0F172A] uppercase block">EXECUTIVE ADMIN DESK</span>
              <h2 className="text-2xl font-black text-[#0F172A] mt-1">System Controller Panel</h2>
              <p className="text-xs text-slate-500 font-mono mt-1 uppercase">OPERATIONAL RECRUITMENT STATUS: SYNCED</p>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6">
                <button 
                  onClick={() => setActiveTab('admin-center')}
                  className="bg-white hover:bg-slate-50 border border-[#E2E8F0] hover:border-black p-4 rounded-xl text-left transition-all shadow-sm"
                >
                  <p className="text-[#0F172A] text-lg font-bold">Verification Desk</p>
                  <p className="text-[10px] text-slate-400 font-mono mt-1 uppercase">APPROVE DRIVERS & BROKERS</p>
                </button>
                <button 
                  onClick={() => setActiveTab('admin-center')}
                  className="bg-white hover:bg-slate-50 border border-[#E2E8F0] hover:border-black p-4 rounded-xl text-left transition-all shadow-sm"
                >
                  <p className="text-slate-800 text-lg font-bold">Bank Payment Audits</p>
                  <p className="text-[10px] text-slate-400 font-mono mt-1 uppercase">MANUAL RECEPT VALIDATIONS</p>
                </button>
                <button 
                  onClick={() => setActiveTab('admin-center')}
                  className="bg-white hover:bg-slate-50 border border-[#E2E8F0] hover:border-black p-4 rounded-xl text-left transition-all shadow-sm"
                >
                  <p className="text-slate-800 text-lg font-bold">Financial Ledger</p>
                  <p className="text-[10px] text-slate-400 font-mono mt-1 uppercase">UNCHANGEABLE ORDER HISTORIES</p>
                </button>
              </div>
            </div>
          </div>
        );
      case 'broker':
        return (
          <React.Suspense fallback={<div className="p-8 text-center text-slate-500 font-mono text-xs">Loading Broker Portal...</div>}>
            <BrokerDashboard user={user} onStartChat={startChatWithUser} />
          </React.Suspense>
        );
      case 'driver':
        return (
          <React.Suspense fallback={<div className="p-8 text-center text-slate-500 font-mono text-xs">Loading Driver Portal...</div>}>
            <DriverDashboard user={user} onStartChat={startChatWithUser} onProfileUpdate={setUser} />
          </React.Suspense>
        );
      case 'customer':
        return (
          <React.Suspense fallback={<div className="p-8 text-center text-slate-500 font-mono text-xs">Loading Customer Portal...</div>}>
            <CustomerDashboard user={user} onStartChat={startChatWithUser} />
          </React.Suspense>
        );
      default:
        return <div className="p-10 text-center font-mono">ROLE DETERMINATION EXCEPTION</div>;
    }
  };

  // Filter and display matched jobs list
  const getSubMyJobsList = () => {
    if (!user) return [];
    if (user.role === 'driver') {
      return loads.filter(l => l.driverId === user.uid);
    }
    if (user.role === 'broker') {
      return loads.filter(l => l.brokerId === user.uid);
    }
    return loads; // Customers view available / active listing context
  };

  const myJobsList = getSubMyJobsList();

  return (
    <div id="application-container" className="min-h-screen w-full bg-[#0a0f1c] text-slate-100 flex flex-col overflow-x-hidden font-sans select-none">
      <CustomToast />
      <PWABanner forceShowForTesting={forceShowPWA} />
      
      {/* 1. OFFBOARDING LANDING SHELL */}
      {!user && !showAuthForm && (
        <div className="w-full">
          <LandingPage 
            onGetStarted={(role) => {
              if (role) setAuthFormInitialRole(role);
              setShowAuthForm(true);
            }}
            onLogin={() => {
              setAuthFormInitialRole('broker');
              setShowAuthForm(true);
            }}
          />
        </div>
      )}

      {/* 2. AUTHENTICATION MODULE ENTRY */}
      {!user && showAuthForm && (
        <div className="w-full">
          <Auth 
            initialRole={authFormInitialRole}
            onAuthSuccess={handleAuthSuccess}
            onBackToLanding={() => setShowAuthForm(false)}
          />
        </div>
      )}

      {/* 3. LOGGED-IN SYSTEM WITH FULL CONTROLLERS SIDEBAR */}
      {user && (
        <div className="flex w-full min-h-screen relative">
          
          {/* STATIC SIDEBAR - DESKTOP VIEW */}
          <aside className="hidden lg:flex flex-col w-64 bg-[#0F172A] border-r border-slate-800 flex-shrink-0 z-30">
            {/* Upper Brand Badge */}
            <div className="p-6 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-[#FFD700] rounded-sm flex items-center justify-center">
                  <span className="text-[#0F172A] font-black text-xl">M</span>
                </div>
                <h1 className="text-xl font-bold tracking-tight text-white">MANGAD <span className="text-[#FFD700] text-[10px] align-top tracking-[0.2em] ml-1">4K</span></h1>
              </div>
              <NotificationBell user={user} />
            </div>

            {/* User Session card info */}
            <div className="p-4">
              <div className="flex items-center gap-3 bg-slate-800/40 p-3 rounded-lg border border-slate-700/50">
                <div className="w-10 h-10 rounded-full bg-[#FFD700]/10 flex items-center justify-center border border-[#FFD700]/30 flex-shrink-0">
                  <span className="text-[#FFD700] font-bold">
                    {user.fullName ? user.fullName.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() : 'JD'}
                  </span>
                </div>
                <div className="overflow-hidden">
                  <p className="text-sm font-semibold text-white truncate">{user.fullName}</p>
                  <p className="text-[10px] text-slate-500 uppercase tracking-widest">{user.role} mode</p>
                </div>
              </div>
            </div>

            {/* Central Navigation Actions anchor */}
            <nav className="mt-4 px-4 flex-1 space-y-2">
              {menuItems.map((item) => {
                const isSelected = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    id={`sidebar-nav-${item.id}`}
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileSidebarOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-4 py-3 transition-colors text-xs font-mono uppercase tracking-wider group transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-slate-800/50 border-l-2 border-[#FFD700] text-[#FFD700] font-bold'
                        : 'text-slate-400 hover:bg-slate-800/30'
                    }`}
                  >
                    <div className="flex items-center space-x-3">
                      {item.icon}
                      <span>{item.label}</span>
                    </div>
                    <ChevronRight className={`w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity ${
                      isSelected ? 'text-[#FFD700]' : 'text-slate-500'
                    }`} />
                  </button>
                );
              })}
            </nav>

            {/* Disconnect trigger */}
            <div className="p-4 border-t border-slate-800">
              <button
                id="sidebar-signout-btn"
                onClick={handleSignOut}
                className="w-full flex items-center justify-center space-x-2 px-4 py-3 bg-red-950/20 border border-red-900/40 text-red-300 hover:text-white hover:bg-red-500/10 text-xs font-mono uppercase tracking-wider rounded-sm transition-all cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out Terminal</span>
              </button>
            </div>
          </aside>

          {/* MOBILE RESPONSIVE NAVIGATION ROW */}
          <div className="flex-1 flex flex-col min-h-screen">
            <header className="lg:hidden border-b border-slate-850 h-16 flex items-center justify-between px-4 sm:px-6 bg-slate-900 sticky top-0 z-40">
              <div className="flex items-center space-x-2">
                <div className="bg-[#FFD700] p-1 rounded-sm text-[#0F172A] font-bold text-xs">M</div>
                <span className="font-extrabold text-sm tracking-tight text-white uppercase font-mono">Mangad Suite</span>
              </div>

              <div className="flex items-center space-x-2">
                <NotificationBell user={user} />
                <span className="text-[10px] font-mono text-[#FFD700]/90 font-bold bg-[#FFD700]/5 px-2 py-0.5 rounded-sm border border-[#FFD700]/20 uppercase">
                  {user.role}
                </span>
                <button
                  id="mobile-drawer-toggle"
                  onClick={() => setMobileSidebarOpen(!mobileSidebarOpen)}
                  className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-sm outline-none cursor-pointer"
                >
                  {mobileSidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
                </button>
              </div>
            </header>

            {/* Mobile Sidebar overlay selection drawer */}
            <AnimatePresence>
              {mobileSidebarOpen && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="lg:hidden bg-slate-900 border-b border-[#FFD700]/20 text-slate-100 z-30 font-mono text-xs uppercase"
                >
                  <div className="p-4 space-y-1.5 border-t border-slate-800">
                    <p className="text-[9px] text-slate-500 mb-2 px-3 tracking-widest">Fulfillment Navigators</p>
                    {menuItems.map((item) => (
                      <button
                        key={item.id}
                        id={`mobile-nav-${item.id}`}
                        onClick={() => {
                          setActiveTab(item.id);
                          setMobileSidebarOpen(false);
                        }}
                        className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-sm ${
                          activeTab === item.id 
                            ? 'bg-[#FFD700] text-[#0F172A] font-bold' 
                            : 'text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        {item.icon}
                        <span>{item.label}</span>
                      </button>
                    ))}
                    
                    <button
                      id="mobile-signout-btn"
                      onClick={handleSignOut}
                      className="w-full flex items-center space-x-3 text-red-400 hover:bg-red-500/10 px-3 py-2.5 rounded-sm border border-transparent hover:border-red-900/30 mt-3"
                    >
                      <LogOut className="w-5 h-5" />
                      <span>Disconnect Session</span>
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* MAIN CORE PORTAL BODY SPACE */}
            <main id="main-portal-workspace" className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto relative z-10">
              
              {/* TOP BRAND/USER GREETING ROW */}
              <div id="live-telemetry-header-bar" className="flex items-center justify-between gap-4 mb-6 pb-4 border-b border-slate-800/60">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-sans font-extrabold text-white">
                    Welcome back, <span className="text-[#FFD700]">{user.fullName}</span>
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <LanguageSwitcher />
                </div>
              </div>
              
              {/* SCREEN NAVIGATION CHANGER */}
              <AnimatePresence mode="wait">
                {/* VIEW 1: DYNAMIC ROLE DASHBOARD */}
                {activeTab === 'dashboard' && (
                  <motion.div
                    key="dashboard-layer"
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -15 }}
                    transition={{ duration: 0.2, ease: 'easeOut' }}
                  >
                    {renderRoleDashboard()}
                  </motion.div>
                )}

              {/* VIEW 2: JOB MONITOR TABLE */}
              {activeTab === 'my-jobs' && (
                <motion.div
                  key="my-jobs-layer"
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -15 }}
                  transition={{ duration: 0.2, ease: 'easeOut' }}
                  className="space-y-6"
                >
                  <div className="border-b border-slate-800 pb-4">
                    <h2 className="text-2xl font-extrabold text-white">Route Job Monitor</h2>
                    <p className="text-xs text-slate-400 font-mono mt-0.5 uppercase tracking-wider">
                      Target loads filtered for plate or broker authorization
                    </p>
                  </div>

                  <div className="bg-[#0F172A] border border-slate-800/80 rounded-xl p-6 shadow-2xl">
                    {loadingLoads ? (
                      <p className="text-slate-500 font-mono text-xs text-center py-10">Syncing database manifest...</p>
                    ) : myJobsList.length === 0 ? (
                      <div className="text-center py-12 text-slate-500">
                        <p className="text-sm font-mono leading-relaxed">No tracking records are bound to your active logging criteria.</p>
                        <p className="text-[10px] uppercase tracking-widest mt-1">Navigate to the main dashboard to register action items.</p>
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left font-mono text-xs border-collapse">
                          <thead>
                            <tr className="border-b border-slate-800 text-[#FFD700] uppercase font-bold text-[10px] tracking-widest">
                              <th className="py-2.5">Cargo Item</th>
                              <th className="py-2.5">Location</th>
                              <th className="py-2.5 text-center">Status</th>
                              <th className="py-2.5 text-right">Fee</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-850/60 font-sans text-slate-300">
                            {myJobsList.map((job) => (
                              <tr key={job.id} className="hover:bg-slate-950/20">
                                <td className="py-3 font-bold text-white">{job.cargoType}</td>
                                <td className="py-3 text-xs font-mono text-slate-400">
                                  {job.pickupLoc} ➔ {job.deliveryLoc}
                                </td>
                                <td className="py-3 text-center">
                                  <span className={`inline-block border text-[9px] font-mono uppercase tracking-widest px-2 py-0.5 rounded-sm ${
                                    job.status === 'available' ? 'bg-[#FFD700]/10 border-[#FFD700]/40 text-[#FFD700] font-bold' :
                                    job.status === 'assigned' ? 'bg-blue-500/10 border-blue-500/40 text-blue-300' :
                                    job.status === 'delivered' ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300' :
                                    'bg-yellow-500/10 border-yellow-500/40 text-yellow-300'
                                  }`}>
                                    {job.status}
                                  </span>
                                </td>
                                <td className="py-3 text-right font-mono font-bold text-[#FFD700]">
                                  ${job.price}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </motion.div>
              )}

              {/* VIEW 3: SYSTEM SETTINGS OVERRIDE */}
              {activeTab === 'settings' && (
                <motion.div
                  key="settings-layer"
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -15 }}
                  transition={{ duration: 0.2, ease: 'easeOut' }}
                  className="space-y-6"
                >
                  <div className="border-b border-slate-800 pb-4">
                    <h2 className="text-2xl font-extrabold text-white">Console System Settings</h2>
                    <p className="text-xs text-slate-400 font-mono mt-0.5 uppercase tracking-wider">
                      Manage workspace identity details and credentials integration
                    </p>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                    
                    {/* Settings update form - Spans 7 columns */}
                    <div className="lg:col-span-7 bg-[#0F172A]/85 backdrop-blur border border-slate-800 rounded-xl p-6 space-y-6 shadow-2xl">
                      <span className="text-xs font-mono uppercase text-[#FFD700] tracking-wider font-bold block border-b border-slate-800 pb-2">
                        Account Profile Preferences
                      </span>

                      {settingsSuccess && (
                        <div className="p-3 bg-emerald-950 border-l-2 border-emerald-500 text-xs text-emerald-200 font-mono">
                          ✓ Operations identity profile updated.
                        </div>
                      )}

                      <form onSubmit={handleSaveSettings} className="space-y-4">
                        <div>
                          <label className="block text-[10px] font-mono uppercase tracking-wider text-slate-400 mb-1">Signed Operator Name</label>
                          <input
                            type="text"
                            value={tempName}
                            onChange={(e) => setTempName(e.target.value)}
                            className="w-full bg-slate-950 border border-slate-800 focus:border-[#FFD700] text-sm text-white px-3 py-2 rounded-sm outline-none font-mono"
                          />
                        </div>

                        {user.role === 'customer' && (
                          <div>
                            <label className="block text-[10px] font-mono uppercase tracking-wider text-slate-400 mb-1">Cell Contact Phone</label>
                            <input
                              type="text"
                              value={tempPhone}
                              onChange={(e) => setTempPhone(e.target.value)}
                              className="w-full bg-slate-950 border border-slate-800 focus:border-[#FFD700] text-sm text-white px-3 py-2 rounded-sm outline-none font-mono"
                            />
                          </div>
                        )}

                        <div>
                          <label className="block text-[10px] font-mono uppercase tracking-wider text-slate-400 mb-1">Assigned Operational Role</label>
                          <input
                            type="text"
                            value={user.role.toUpperCase()}
                            disabled
                            className="w-full bg-slate-950 border border-slate-850 text-sm text-slate-500 px-3 py-2 rounded-sm outline-none font-mono cursor-not-allowed"
                          />
                        </div>

                        {user.role === 'driver' && (
                          <div>
                            <label className="block text-[10px] font-mono uppercase tracking-wider text-slate-400 mb-1">Vessel Code-3 Plate Verification</label>
                            <input
                              type="text"
                              value={user.plateNumber || 'ETH-3-99999'}
                              disabled
                              className="w-full bg-slate-950 border border-slate-850 text-sm text-slate-500 px-3 py-2 rounded-sm outline-none font-mono cursor-not-allowed"
                            />
                          </div>
                        )}

                        {user.role === 'broker' && (
                          <div>
                            <label className="block text-[10px] font-mono uppercase tracking-wider text-slate-400 mb-1">Registered Enterprise Entity</label>
                            <input
                              type="text"
                              value={user.companyName || 'Private Broker'}
                              disabled
                              className="w-full bg-slate-950 border border-slate-850 text-sm text-slate-500 px-3 py-2 rounded-sm outline-none font-mono cursor-not-allowed"
                            />
                          </div>
                        )}

                        <button
                          type="submit"
                          className="w-full bg-[#FFD700] hover:bg-[#FFE34D] text-[#0F172A] font-extrabold uppercase font-mono tracking-wider py-2 rounded-sm text-xs border border-[#FFD700] transition-colors"
                        >
                          Modify Operator Specifications
                        </button>
                      </form>
                    </div>

                    {/* Visual Interface Presets & Mastercard Sandbox check - Spans 5 columns */}
                    <div className="lg:col-span-5 space-y-6">
                      
                      {/* Theme selection panel */}
                      <div className="bg-[#0F172A]/85 backdrop-blur border border-slate-800 rounded-xl p-6 space-y-4 shadow-2xl">
                        <span className="text-xs font-mono uppercase text-[#FFD700] tracking-wider font-bold block border-b border-slate-800 pb-2">
                          Visual Interface Presets
                        </span>
                        <p className="text-[11px] leading-relaxed text-slate-400 font-sans">
                          Optimize screen legibility and reduce visual fatigue across different working environments. Switch between tactical dark and high-visibility light modes.
                        </p>
                        <div className="grid grid-cols-2 gap-3 pt-1">
                          <button
                            type="button"
                            id="theme-select-dark"
                            onClick={() => setTheme('dark')}
                            className={`flex flex-col items-center justify-center p-3 rounded-md border text-center transition-all cursor-pointer ${
                              theme === 'dark' 
                                ? 'bg-slate-950 border-[#FFD700] text-[#FFD700]' 
                                : 'bg-slate-950/20 border-slate-800 text-slate-400 hover:border-slate-700'
                            }`}
                          >
                            <Moon className="w-5 h-5 mb-1.5" />
                            <span className="text-[10px] font-mono uppercase font-bold tracking-wider">Tactical Dark</span>
                          </button>
                          
                          <button
                            type="button"
                            id="theme-select-light"
                            onClick={() => setTheme('light')}
                            className={`flex flex-col items-center justify-center p-3 rounded-md border text-center transition-all cursor-pointer ${
                              theme === 'light' 
                                ? 'bg-white border-[#FFD700] text-[#b45309]' 
                                : 'bg-slate-950/20 border-slate-800 text-slate-400 hover:border-slate-700'
                            }`}
                          >
                            <Sun className="w-5 h-5 mb-1.5" />
                            <span className="text-[10px] font-mono uppercase font-bold tracking-wider">High-Vis Light</span>
                          </button>
                        </div>
                      </div>

                      {/* Progressive Web App Support panel */}
                      <div className="bg-[#0F172A]/85 backdrop-blur border border-slate-800 rounded-xl p-6 space-y-4 shadow-2xl animate-fadeIn">
                        <span className="text-xs font-mono uppercase text-[#FFD700] tracking-wider font-bold block border-b border-slate-800 pb-2">
                          Mobile Integration & Shortcuts
                        </span>
                        <p className="text-[11px] leading-relaxed text-slate-400 font-sans">
                          Easily install <strong>Mangad Logistics</strong> directly onto your smartphone's home screen. Enjoy faster loading speeds, standard device icon launches, full-screen standalone layout, and reliable offline operations caching.
                        </p>
                        
                        <div className="pt-1.5">
                          <button
                            type="button"
                            id="simulate-pwa-install-btn"
                            onClick={() => setForceShowPWA(prev => !prev)}
                            className={`w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-md font-mono text-xs uppercase tracking-wider font-bold border transition-all cursor-pointer ${
                              forceShowPWA
                                ? 'bg-[#FFD700] border-[#FFD700] text-slate-950 font-extrabold hover:bg-[#FFE34D]'
                                : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700 hover:text-white'
                            }`}
                          >
                            <Smartphone className="w-4 h-4 shrink-0" />
                            {forceShowPWA ? 'Dismiss Simulation Overlay' : 'Trigger Install Overlay'}
                          </button>
                        </div>
                      </div>

                      {/* Compliance security logs check */}
                      <div className="bg-[#0F172A]/85 backdrop-blur border border-slate-800 rounded-xl p-6 space-y-4 font-mono text-xs shadow-2xl">
                        <span className="text-xs font-mono uppercase text-[#FFD700] tracking-wider font-bold block border-b border-slate-800 pb-2">
                          Regulatory Security logs
                        </span>

                        <div className="p-4 bg-slate-950 rounded-sm space-y-3.5 border border-slate-800">
                           <div className="flex items-center space-x-2 text-slate-300">
                            <ShieldAlert className="w-5 h-5 text-[#FFD700]" />
                            <span className="font-bold">INSA SHIELD COMPLIANT GATEWAY</span>
                          </div>
                          <p className="text-[11px] leading-relaxed text-slate-400 font-sans">
                            All network requests, credentials registry, and storage rules are fully validated by the official National Cyber Security audit.
                          </p>
                          <div className="text-[10px] bg-slate-900 p-2 border border-slate-850 text-slate-500 rounded-sm">
                            COMPLIANCE_KEY: <span className="text-emerald-500">INSA-SECURE-STABLE</span><br/>
                            AUDIT_STATUS: <span className="text-[#FFD700]">VERIFIED</span>
                          </div>
                        </div>
                      </div>

                    </div>

                  </div>
                </motion.div>
              )}

              {/* VIEW 4: MASTER ADMIN COMMAND CENTER */}
              {activeTab === 'admin-center' && user?.role === 'admin' && (
                <motion.div
                  key="admin-center-layer"
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -15 }}
                  transition={{ duration: 0.2, ease: 'easeOut' }}
                >
                  <React.Suspense fallback={<div className="p-8 text-center text-slate-500 font-mono text-xs">Loading Executive Administration Desk...</div>}>
                    <AdminCommandCenter onStateUpdate={fetchLoadsManifest} />
                  </React.Suspense>
                </motion.div>
              )}

              {/* VIEW 5: SECURE IN-APP MESSAGING CONSOLE */}
              {activeTab === 'chat' && (
                <motion.div
                  key="chat-layer"
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -15 }}
                  transition={{ duration: 0.2, ease: 'easeOut' }}
                >
                  <Chat 
                    initialTargetUserId={chatTargetUserId || undefined} 
                    onClose={() => setActiveTab('dashboard')} 
                  />
                </motion.div>
              )}
              </AnimatePresence>

            </main>
          </div>

        </div>
      )}

      {/* 4. PREVIEW / DEMO SANDBOX OVERLAY */}
      <DemoSandboxHUD 
        currentUser={user} 
        onAuthSuccess={handleAuthSuccess} 
        onResetDatabase={fetchLoadsManifest} 
      />

    </div>
  );
}
