import React from 'react';
import { motion } from 'motion/react';
import { Truck, ShieldCheck, ArrowRight, Layers, Activity, Briefcase, User, Menu, X, Sparkles, Globe, Compass, Cpu, Clock, Phone } from 'lucide-react';
import { useLanguage } from './LanguageContext';
import LanguageSwitcher from './LanguageSwitcher';

const cargoTruckImg = new URL('../assets/images/cargo_truck_1781144926848.png', import.meta.url).href;
const isuzuTruckImg = new URL('../assets/images/isuzu_big_mekina_1781145734259.png', import.meta.url).href;

interface LandingPageProps {
  onGetStarted: (role?: 'broker' | 'driver' | 'customer') => void;
  onLogin: () => void;
}

export default function LandingPage({ onGetStarted, onLogin }: LandingPageProps) {
  const { t } = useLanguage();
  const [activeTruckTab, setActiveTruckTab] = React.useState<'heavy' | 'isuzu'>('isuzu');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = React.useState<boolean>(false);

  const features = [
    {
      icon: <Cpu className="w-5 h-5 text-[#D4AF37]" />,
      title: "Smart Broker Dispatch",
      description: "Brokers list cargo profiles, calculate high-precision route radiuses, and dynamically assign dispatch loads to validated nearfield operators within milliseconds."
    },
    {
      icon: <Sparkles className="w-5 h-5 text-[#D4AF37]" />,
      title: "Driver-Centric Interface",
      description: "A tailored cockpit for high-frequency operations, rapid status updates (Picked Up, In Transit, Delivered), and instant digital receipt synchronization."
    },
    {
      icon: <Compass className="w-5 h-5 text-[#D4AF37]" />,
      title: "Interactive Transit Corridors",
      description: "Full fleet geospatial plotting with hardware-accelerated static map interfaces covering our core logistical channels and economic pathways."
    }
  ];

  const industryVerticals = [
    {
      role: 'broker' as const,
      name: "Broker Console",
      sub: "Fleet Allocation",
      desc: "Register with company credentials, compile loading metrics, list inventory targets, and secure active transit drivers immediately.",
      cta: "Access Broker Suite"
    },
    {
      role: 'driver' as const,
      name: "Driver Terminal",
      sub: "Active Fulfillment",
      desc: "Register with Code 3 plates, locate direct shipments in a 50km radius, record transit timestamps, and upload billing receipts.",
      cta: "Join Fleet Pool"
    },
    {
      role: 'customer' as const,
      name: "Customer Portal",
      sub: "Order Auditing",
      desc: "Access verified logistics oversight, post freight requirements, verify direct transport receipts, and track fulfillment milestones.",
      cta: "Access Customer Portal"
    }
  ];

  return (
    <div id="landing-page-root" className="min-h-screen bg-white text-[#0F172A] flex flex-col font-sans selection:bg-[#D4AF37]/20 selection:text-[#0F172A]">
      
      {/* Luxury Golden Top Ribbon */}
      <div className="h-1 w-full bg-gradient-to-r from-amber-600 via-[#D4AF37] to-amber-500 z-50 relative"></div>

      {/* Upper Navigation Rail with custom white background & slate border */}
      <header id="landing-header" className="border-b border-amber-100/40 bg-white/95 backdrop-blur sticky top-0 z-50 transition-all duration-300 shadow-sm shadow-amber-500/[0.02]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          
          {/* Logo & Tagline Group */}
          <div className="flex items-center space-x-3 group cursor-pointer" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
            <div className="relative bg-[#0F172A] p-2.5 rounded-xl text-white flex items-center justify-center font-black tracking-widest text-lg shadow-lg group-hover:shadow-amber-500/10 transition-all duration-300">
              M
              <span className="absolute inset-0 rounded-xl bg-gradient-to-tr from-[#D4AF37] to-amber-400 opacity-0 group-hover:opacity-20 blur-sm transition-opacity duration-300"></span>
            </div>
            <div>
              <span className="font-sans font-black text-xl tracking-tight text-[#0F172A] flex items-center leading-none">
                MANGAD <span className="ml-1.5 font-mono text-[9px] uppercase tracking-widest border border-[#D4AF37]/20 px-2 py-0.5 rounded-full bg-[#FAF7ED] font-black text-[#D4AF37]">4K</span>
              </span>
              <p className="text-[9px] text-[#D4AF37] font-semibold tracking-widest mt-1 uppercase font-mono group-hover:text-amber-600 transition-colors duration-200">{t('landing.tag')}</p>
            </div>
          </div>
          
          {/* Main Desktop Navigation */}
          <nav className="hidden md:flex space-x-8 text-[11px] font-bold tracking-widest uppercase">
            <a href="#features-anchor" className="relative py-2 text-slate-500 hover:text-black transition-colors group">
              Platform Tech
              <span className="absolute bottom-0 left-0 w-0 h-0.5 bg-[#D4AF37] transition-all duration-200 group-hover:w-full"></span>
            </a>
            <a href="#verticals-anchor" className="relative py-2 text-slate-500 hover:text-black transition-colors group">
              Core Consoles
              <span className="absolute bottom-0 left-0 w-0 h-0.5 bg-[#D4AF37] transition-all duration-200 group-hover:w-full"></span>
            </a>
            <a href="#stats-anchor" className="relative py-2 text-slate-500 hover:text-black transition-colors group">
              Fleet Pulse
              <span className="absolute bottom-0 left-0 w-0 h-0.5 bg-[#D4AF37] transition-all duration-200 group-hover:w-full"></span>
            </a>
          </nav>

          {/* Desktop Right Actions */}
          <div className="hidden md:flex items-center space-x-4">
            <LanguageSwitcher />
            <button 
              id="nav-login-btn"
              onClick={onLogin}
              className="text-[#0F172A] hover:bg-slate-50 font-extrabold text-xs transition-all uppercase tracking-widest px-4 py-2.5 rounded-xl border border-transparent hover:border-amber-100/80"
            >
              Sign In
            </button>
            <button 
              id="nav-onboard-btn"
              onClick={() => onGetStarted()}
              className="relative overflow-hidden bg-[#0F172A] hover:bg-slate-900 text-white font-extrabold text-xs uppercase tracking-widest py-3 px-6 rounded-xl shadow-lg hover:shadow-xl hover:shadow-amber-500/5 transition-all transform active:scale-95 duration-200 group"
            >
              {/* Golden metallic gleam transition */}
              <span className="absolute -inset-y-0 -inset-x-12 bg-gradient-to-r from-transparent via-white/10 to-transparent group-hover:animate-shimmer pointer-events-none transform -skew-x-12"></span>
              <span className="text-white font-extrabold tracking-widest flex items-center gap-1.5">
                Get Started <ArrowRight className="w-3.5 h-3.5 text-[#D4AF37]" />
              </span>
            </button>
          </div>

          {/* Mobile Actions and Hamburger Toggle */}
          <div className="flex md:hidden items-center space-x-2">
            <LanguageSwitcher />
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="p-2 text-slate-600 hover:text-black hover:bg-slate-50 rounded-xl transition-all border border-[#E2E8F0]"
              aria-label="Toggle menu"
            >
              {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Swipe Down Responsive Mobile Panel */}
        {isMobileMenuOpen && (
          <motion.div 
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="md:hidden border-t border-[#E2E8F0] bg-white px-4 py-6 space-y-6 shadow-inner"
          >
            <div className="flex flex-col space-y-4 text-xs font-bold tracking-wider uppercase text-center">
              <a 
                href="#features-anchor" 
                onClick={() => setIsMobileMenuOpen(false)}
                className="py-2.5 text-slate-600 hover:text-black border-b border-slate-50"
              >
                Platform Tech
              </a>
              <a 
                href="#verticals-anchor" 
                onClick={() => setIsMobileMenuOpen(false)}
                className="py-2.5 text-slate-600 hover:text-black border-b border-slate-50"
              >
                Core Consoles
              </a>
              <a 
                href="#stats-anchor" 
                onClick={() => setIsMobileMenuOpen(false)}
                className="py-2.5 text-slate-600 hover:text-black border-b border-slate-50"
              >
                Fleet Pulse
              </a>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-4">
              <button 
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  onLogin();
                }}
                className="w-full text-[#0F172A] bg-slate-50 hover:bg-slate-150 font-extrabold text-xs text-center uppercase tracking-widest py-3 rounded-xl border border-[#E2E8F0] transition-colors"
              >
                Sign In
              </button>
              <button 
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  onGetStarted();
                }}
                className="w-full bg-[#0F172A] hover:bg-slate-800 text-white font-extrabold text-xs text-center uppercase tracking-widest py-3 rounded-xl shadow-sm transition-colors"
              >
                Get Started
              </button>
            </div>
          </motion.div>
        )}
      </header>

      {/* Hero Epic Section */}
      <section id="hero-section" className="relative pt-16 pb-20 lg:pt-24 lg:pb-28 overflow-hidden bg-white border-b border-amber-100/30">
        
        {/* Subtle Decorative Corporate Background Grid & Luxury Radial Amber/Gold Glow */}
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#fbf6eb_1px,transparent_1px),linear-gradient(to_bottom,#fbf6eb_1px,transparent_1px)] bg-[size:45px_45px] opacity-40 pointer-events-none"></div>
        <div className="absolute -top-40 -right-40 w-[600px] h-[600px] bg-gradient-to-br from-amber-100/20 via-orange-50/5 to-transparent rounded-full blur-3xl pointer-events-none"></div>
        <div className="absolute top-1/2 left-1/4 w-96 h-96 bg-amber-50/10 rounded-full blur-3xl pointer-events-none"></div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="lg:grid lg:grid-cols-12 lg:gap-12 items-center">
            
            {/* Left Column Content with Geometric Sans Typography hierarchy */}
            <div className="lg:col-span-7 space-y-8">
              <div className="inline-flex items-center space-x-2.5 border border-amber-200/50 rounded-full bg-[#FAF7ED] px-3.5 py-1.5 text-[9px] font-mono font-bold uppercase tracking-widest text-[#D4AF37]">
                <Sparkles className="w-3.5 h-3.5 text-[#D4AF37] animate-pulse" />
                <span>MANGAD PRESTIGE PLATFORM • ENTERPRISE REDESIGN GOLD EDITION</span>
              </div>
              
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-display font-black tracking-tight leading-[1.1] text-transparent bg-clip-text bg-gradient-to-b from-[#0F172A] via-[#1E293B] to-[#0F172A] uppercase">
                {t('landing.hero')}
              </h1>

              <p className="text-sm sm:text-base text-slate-600 font-sans leading-relaxed max-w-xl font-medium">
                {t('landing.sub')}
              </p>

              {/* Action Buttons with modern layout and rounded components */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center space-y-4 sm:space-y-0 sm:space-x-4 max-w-md">
                <button
                  id="hero-primary-btn"
                  onClick={() => onGetStarted()}
                  className="relative overflow-hidden bg-[#0F172A] hover:bg-slate-900 border border-amber-200/10 text-white font-extrabold text-xs uppercase tracking-widest py-4 px-8 rounded-xl text-center shadow-xl hover:shadow-amber-500/15 transition-all flex items-center justify-center space-x-3 group cursor-pointer"
                >
                  <span className="absolute -inset-y-0 -inset-x-12 bg-gradient-to-r from-transparent via-white/10 to-transparent group-hover:animate-shimmer pointer-events-none transform -skew-x-12"></span>
                  <span className="text-white font-extrabold tracking-widest">{t('landing.getStarted')}</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1.5 transition-transform text-[#D4AF37]" />
                </button>
                <a
                  href="#verticals-anchor"
                  className="text-[#0F172A] hover:text-black font-extrabold text-xs uppercase tracking-widest py-4 px-6 text-center border border-amber-200/40 hover:border-amber-400/80 rounded-xl bg-white hover:bg-amber-50/[0.15] transition-all shadow-sm"
                >
                  Explore Workflows
                </a>
              </div>

              {/* Trust Checks badges */}
              <div className="pt-5 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-amber-100/40">
                <div className="flex items-center space-x-2 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                  <ShieldCheck className="w-4 h-4 text-[#D4AF37]" />
                  <span>Code-3 Verified VIP</span>
                </div>
                <div className="flex items-center space-x-2 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                  <ShieldCheck className="w-4 h-4 text-[#D4AF37]" />
                  <span>Radius Optimization</span>
                </div>
                <div className="flex items-center space-x-2 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                  <ShieldCheck className="w-4 h-4 text-[#D4AF37]" />
                  <span>Secure Local Cache</span>
                </div>
              </div>
            </div>

            {/* Right Column Layout Showcase: Software Hub + Physical Fleet Asset Card */}
            <div className="mt-12 lg:mt-0 lg:col-span-5 space-y-6 relative">
              
              {/* Outer decorative glow blob */}
              <div className="absolute -inset-1 bg-gradient-to-r from-[#D4AF37]/5 to-[#0F172A]/5 rounded-2xl blur-xl pointer-events-none"></div>

              {/* Physical Fleet Asset Image (High-Impact Visual) */}
              <motion.div 
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.5 }}
                className="relative bg-white border border-amber-200/40 rounded-2xl overflow-hidden shadow-2xl"
              >
                {/* Fleet Category Switcher */}
                <div className="grid grid-cols-2 border-b border-amber-100/30 bg-slate-50/50">
                  <button
                    onClick={() => setActiveTruckTab('isuzu')}
                    className={`py-3.5 px-4 text-[10px] font-mono font-black uppercase tracking-widest transition-all border-r border-amber-100/20 ${activeTruckTab === 'isuzu' ? 'bg-white text-[#0F172A] border-t-2 border-t-[#D4AF37]' : 'text-slate-400 hover:text-slate-600'}`}
                  >
                    ✦ Big Mekina (10T)
                  </button>
                  <button
                    onClick={() => setActiveTruckTab('heavy')}
                    className={`py-3.5 px-4 text-[10px] font-mono font-black uppercase tracking-widest transition-all ${activeTruckTab === 'heavy' ? 'bg-white text-[#0F172A] border-t-2 border-t-[#D4AF37]' : 'text-slate-400 hover:text-slate-600'}`}
                  >
                    ✦ Heavy Hauler (40T)
                  </button>
                </div>

                <div className="relative group overflow-hidden">
                  <img 
                    src={activeTruckTab === 'isuzu' ? isuzuTruckImg : cargoTruckImg} 
                    alt={activeTruckTab === 'isuzu' ? "Customized Isuzu Transporter Truck" : "Active Fleet Heavy Cargo Hauler"} 
                    className="w-full h-56 object-cover object-center group-hover:scale-105 transition-transform duration-700"
                    referrerPolicy="no-referrer"
                    loading="lazy"
                  />
                  {/* Subtle technical corner badge */}
                  <div className="absolute top-4 left-4 bg-[#0F172A]/95 text-white text-[8px] font-mono uppercase tracking-widest px-2.5 py-1 rounded-md font-bold shadow-lg border border-amber-500/20 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#D4AF37] animate-pulse"></span>
                    {activeTruckTab === 'isuzu' ? 'DELUXE DISTRIBUTION • BIG MEKINA' : 'INTER-STATE FREIGHT CORRIDOR'}
                  </div>
                </div>
                <div className="p-4.5 border-t border-amber-100/30 bg-[#FAFBFD] flex justify-between items-center">
                  <div>
                    <span className="text-[9px] uppercase font-mono font-bold text-[#D4AF37] block tracking-widest">
                      {activeTruckTab === 'isuzu' ? 'REGIONAL LOGISTICS FLEET' : 'HEAVY CARGO PIPELINE'}
                    </span>
                    <span className="text-[#0F172A] font-extrabold text-sm relative">
                      {activeTruckTab === 'isuzu' ? 'Customized Isuzu Transporter' : 'Multi-Axle Heavy-Cargo Carrier'}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-slate-400 font-mono text-[8px] block tracking-wide">CAPACITY</span>
                    <span className="text-[#0F172A] font-mono text-xs font-black">
                      {activeTruckTab === 'isuzu' ? '10 METRIC TONS' : '40 METRIC TONS'}
                    </span>
                  </div>
                </div>
              </motion.div>

              {/* Active Operations Hub Card */}
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.15 }}
                className="relative bg-white border border-amber-200/30 rounded-2xl p-6 shadow-2xl font-sans text-xs overflow-hidden"
              >
                {/* Interface Headers */}
                <div className="flex items-center justify-between pb-4 border-b border-amber-100/40 mb-4 text-slate-500">
                  <span className="text-[10px] font-mono font-black text-[#0F172A] tracking-widest uppercase flex items-center gap-1.5">
                    <Activity className="w-3.5 h-3.5 text-[#D4AF37]" />
                    Active Logistics Hub
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[8px] font-mono text-[#D4AF37] font-bold tracking-widest uppercase">LIVE DISPATCH</span>
                    <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping"></span>
                  </div>
                </div>

                {/* Simulated Content active shipment corridors with clean high-contrast styles */}
                <div className="space-y-3.5 text-slate-700">
                  <div className="p-3.5 border border-amber-100/30 bg-[#FAFBFD] rounded-xl flex items-center justify-between shadow-sm hover:border-amber-200/50 transition-all duration-300">
                    <div>
                      <span className="text-slate-400 font-bold block text-[8px] uppercase tracking-wider mb-0.5">ACTIVE DISPATCH CORRIDOR</span>
                      <span className="text-[#0F172A] font-extrabold text-xs">Addis Ababa ➔ Hawassa</span>
                    </div>
                    <span className="shrink-0 text-[9px] font-mono font-bold text-slate-700 bg-slate-100 border border-slate-200/60 px-2.5 py-1 rounded-full uppercase tracking-wider">In Transit</span>
                  </div>
                  
                  <div className="p-3.5 border border-amber-100/30 bg-[#FAFBFD] rounded-xl flex items-center justify-between shadow-sm hover:border-amber-200/50 transition-all duration-300">
                    <div>
                      <span className="text-slate-400 font-bold block text-[8px] uppercase tracking-wider mb-0.5">COMPLETED DELIVERIES</span>
                      <span className="text-[#0F172A] font-extrabold text-xs">Djibouti Port ➔ Adama</span>
                    </div>
                    <span className="shrink-0 text-[9px] font-mono font-bold text-emerald-800 bg-[#E8F5E9] border border-emerald-200/50 px-2.5 py-1 rounded-full uppercase tracking-wider">Fulfilled</span>
                  </div>

                  <div className="p-3.5 border border-amber-100/30 bg-white rounded-xl">
                    <div className="grid grid-cols-3 gap-2 text-[9px] text-center font-mono font-black uppercase tracking-wider">
                      <div className="border border-slate-100 p-2.5 bg-slate-50/50 rounded-lg">
                        <span className="block text-slate-400">Broker</span>
                      </div>
                      <div className="border border-slate-100 p-2.5 bg-slate-50/50 rounded-lg">
                        <span className="block text-slate-400">Driver</span>
                      </div>
                      <div className="border border-amber-500/20 p-2.5 bg-[#0F172A] text-white rounded-lg flex items-center justify-center gap-1 shadow-md">
                        <span className="text-[#D4AF37]">✦</span>
                        <span className="block">VIP Client</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Footer simulation */}
                <div className="mt-5 pt-4 border-t border-amber-100/30 flex justify-between items-center text-[9px] font-mono font-bold text-[#D4AF37]">
                  <span className="flex items-center gap-1">
                    <span className="w-1.5 h-1.5 bg-[#D4AF37] rounded-full animate-pulse"></span>
                    CONSOLE ID: GZO-MNG-4K
                  </span>
                  <span className="text-slate-400">V3.82 DEPLOYED</span>
                </div>
              </motion.div>
            </div>

          </div>
        </div>
      </section>

      {/* Strategic Value Pillars in off-white backdrop wrapper */}
      <section id="features-anchor" className="py-24 bg-gradient-to-b from-white via-[#FAFBFD] to-[#FAF9F6] relative border-b border-amber-100/30">
        
        {/* Intricate subtle background pattern */}
        <div className="absolute inset-0 bg-[#D4AF37]/[0.012] [mask-image:radial-gradient(ellipse_at_center,white,transparent)] pointer-events-none"></div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <h2 className="text-[10px] font-mono font-black uppercase tracking-widest text-[#D4AF37]">ENGINEERED LOGISTICS PLATFORM</h2>
            <p className="text-3xl sm:text-4xl font-display font-black text-[#0F172A] tracking-tight mt-3 uppercase">
              High-Fidelity Feature Coordinates
            </p>
            <div className="w-16 h-1 bg-gradient-to-r from-[#0F172A] via-[#D4AF37] to-amber-300 mx-auto mt-5 rounded-full"></div>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {features.map((feat, index) => (
              <div 
                key={index} 
                className="group relative bg-white border border-amber-100/40 p-8 rounded-2xl hover:border-amber-300 transition-all hover:translate-y-[-6px] duration-500 shadow-sm hover:shadow-2xl hover:shadow-amber-500/[0.04]"
              >
                {/* Thin top accent gold bar that appears on hover */}
                <span className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-amber-500 to-[#D4AF37] rounded-t-2xl transform scale-x-0 group-hover:scale-x-100 transition-transform duration-500"></span>

                <div className="bg-[#FAF7ED] p-3 w-fit rounded-xl border border-amber-200/50 mb-7 group-hover:bg-[#0F172A] group-hover:border-[#0F172A] transition-all duration-300">
                  {feat.icon}
                </div>
                <h3 className="text-lg font-display font-black text-[#0F172A] mb-3.5 tracking-tight group-hover:text-black transition-colors">{feat.title}</h3>
                <p className="text-slate-600 text-sm leading-relaxed font-sans">{feat.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Role Consoles Hub */}
      <section id="verticals-anchor" className="py-24 relative bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <h2 className="text-[10px] font-mono font-black uppercase tracking-widest text-[#D4AF37]">TREATMENT MATRIX</h2>
            <p className="text-3xl sm:text-4xl font-display font-black text-[#0F172A] tracking-tight mt-3 uppercase">
              Consoles Tailored By System Role
            </p>
            <p className="text-slate-500 mt-3 text-sm max-w-lg mx-auto font-sans leading-relaxed">
              Gain localized oversight, interactive dispatch coordinates, and secure caching layers configured specifically for your logistical workflow.
            </p>
            <div className="w-16 h-1 bg-gradient-to-r from-amber-500 via-[#D4AF37] to-[#0F172A] mx-auto mt-5 rounded-full"></div>
          </div>

          <div className="grid lg:grid-cols-3 gap-8">
            {industryVerticals.map((vert, index) => (
              <div 
                key={index} 
                className="group bg-gradient-to-b from-white to-[#FAFBFD] border-2 border-amber-100/20 hover:border-[#0F172A] rounded-2xl transition-all overflow-hidden flex flex-col justify-between shadow-sm hover:shadow-2xl duration-500"
              >
                <div className="p-8">
                  <div className="flex justify-between items-start mb-6">
                    <div>
                      <h3 className="text-xl font-display font-black text-[#0F172A] tracking-tight group-hover:text-black transition-all">
                        {vert.name}
                      </h3>
                      <p className="text-[10px] font-mono font-black text-[#D4AF37] uppercase tracking-widest mt-1">
                        ✦ {vert.sub}
                      </p>
                    </div>
                    <span className="text-lg font-mono font-black text-amber-500/35">0{index + 1}</span>
                  </div>
                  <p className="text-slate-600 text-sm leading-relaxed font-sans">
                    {vert.desc}
                  </p>
                </div>
                
                <div className="p-8 pt-0">
                  <button 
                    id={`onboard-${vert.role}-btn`}
                    onClick={() => onGetStarted(vert.role)}
                    className="w-full relative overflow-hidden bg-[#0F172A] hover:bg-slate-900 text-white font-extrabold text-[11px] uppercase tracking-widest py-4 border border-amber-200/10 rounded-xl transition-all shadow-md group-hover:shadow-amber-500/10 cursor-pointer"
                  >
                    <span className="absolute -inset-y-0 -inset-x-12 bg-gradient-to-r from-transparent via-white/5 to-transparent hover:animate-shimmer pointer-events-none transform -skew-x-12"></span>
                    <span className="relative z-10 flex items-center justify-center gap-1.5 font-sans font-black">
                      {vert.cta} <ArrowRight className="w-3.5 h-3.5 text-[#D4AF37]" />
                    </span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pulse / System stats section with off-white card items */}
      <section id="stats-anchor" className="py-24 bg-[#FAF9F6] relative border-t border-amber-100/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
            
            <div className="p-8 border border-amber-200/20 bg-white rounded-2xl shadow-sm hover:border-[#D4AF37]/50 hover:shadow-xl transition-all duration-300">
              <span className="block text-4xl font-mono font-black text-[#0F172A]">150km</span>
              <span className="block text-[9px] uppercase tracking-widest text-[#D4AF37] mt-3.5 font-mono font-black">Broker Radius Map</span>
            </div>

            <div className="p-8 border border-amber-200/20 bg-white rounded-2xl shadow-sm hover:border-[#D4AF37]/50 hover:shadow-xl transition-all duration-300">
              <span className="block text-4xl font-mono font-black text-[#0F172A]">50km</span>
              <span className="block text-[9px] uppercase tracking-widest text-[#D4AF37] mt-3.5 font-mono font-black">Driver Nearby Bounds</span>
            </div>

            <div className="p-8 border border-amber-200/20 bg-white rounded-2xl shadow-sm hover:border-[#D4AF37]/50 hover:shadow-xl transition-all duration-300">
              <span className="block text-4xl font-mono font-black text-[#0F172A]">100%</span>
              <span className="block text-[9px] uppercase tracking-widest text-[#D4AF37] mt-3.5 font-mono font-black">Code-3 Vetted Pools</span>
            </div>

            <div className="p-8 border border-amber-200/20 bg-white rounded-2xl shadow-sm hover:border-[#D4AF37]/50 hover:shadow-xl transition-all duration-300">
              <span className="block text-4xl font-mono font-black text-[#0F172A]">&lt; 15m</span>
              <span className="block text-[9px] uppercase tracking-widest text-[#D4AF37] mt-3.5 font-mono font-black">Avg Loading Dispatch</span>
            </div>

          </div>
        </div>
      </section>

      {/* Compact footer with clean corporate signature */}
      <footer id="landing-footer" className="mt-auto border-t border-amber-100/30 bg-white py-16 text-center relative">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-28 h-px bg-gradient-to-r from-transparent via-[#D4AF37] to-transparent"></div>
        
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
          
          {/* Glowing Minimal Logo Mark */}
          <div className="flex justify-center items-center gap-2 mb-4">
            <div className="bg-[#0F172A] p-2 rounded-lg text-[#D4AF37] font-black text-xs shadow-inner">M</div>
            <span className="font-mono text-[9px] tracking-widest uppercase font-black text-slate-500">MANGAD CORE SYSTEM</span>
          </div>

          <div className="text-xs text-slate-400 space-y-2 font-sans tracking-wide">
            <p>© 2026 4K Software Solution. ALL RIGHTS RESERVED.</p>
            <p className="text-slate-500">Developed with prestige by <span className="font-bold text-slate-800">4K Software Solution</span></p>
            <div className="inline-flex items-center space-x-2 bg-slate-50 px-3.5 py-1.5 rounded-full border border-slate-100 mt-2 text-slate-700 font-medium">
              <Phone className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>Operations Desk: <strong className="font-mono text-slate-900">0911277109</strong></span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
