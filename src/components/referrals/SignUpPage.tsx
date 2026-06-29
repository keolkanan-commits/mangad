import React, { useState, useEffect, useRef } from 'react';
import { User, Lock, Mail, Briefcase, Truck, KeyRound, AlertTriangle, CheckCircle2, RefreshCw } from 'lucide-react';
import { UserRole } from '../../types';
import { validateReferralCode, ValidationResult } from '../../lib/referralValidation';
import { getGlobalReferralSettings } from '../../lib/referralAdminActions';
import { useLanguage } from '../LanguageContext';
import { getEthiopiaDateSuffix } from '../../lib/codeGenerator';

interface SignUpPageProps {
  role: UserRole;
  setRole: (r: UserRole) => void;
  fullName: string;
  setFullName: (n: string) => void;
  companyName: string;
  setCompanyName: (c: string) => void;
  plateNumber: string;
  setPlateNumber: (p: string) => void;
  phone: string;
  setPhone: (p: string) => void;
  email: string;
  setEmail: (e: string) => void;
  password: string;
  setPassword: (p: string) => void;
  referralCode: string;
  setReferralCode: (c: string) => void;
  isAgreed: boolean;
  setIsAgreed: (a: boolean) => void;
  onValidationChange: (isValid: boolean, agentName?: string) => void;
}

export default function SignUpPage({
  role,
  setRole,
  fullName,
  setFullName,
  companyName,
  setCompanyName,
  plateNumber,
  setPlateNumber,
  phone,
  setPhone,
  email,
  setEmail,
  password,
  setPassword,
  referralCode,
  setReferralCode,
  isAgreed,
  setIsAgreed,
  onValidationChange
}: SignUpPageProps) {
  const { t } = useLanguage();
  const [isGated, setIsGated] = useState<boolean>(false);
  const [checkingCode, setCheckingCode] = useState<boolean>(false);
  const [validationResult, setValidationResult] = useState<ValidationResult | null>(null);
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);

  // 1. Fetch system settings on mount
  useEffect(() => {
    async function loadSettings() {
      const settings = await getGlobalReferralSettings();
      setIsGated(settings.enabled);
    }
    loadSettings();
  }, []);

  // 2. Debounced Referral Code Verification Checking
  useEffect(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    if (!referralCode.trim()) {
      setValidationResult(null);
      onValidationChange(!isGated); // valid only if not gated
      return;
    }

    setCheckingCode(true);
    
    debounceTimerRef.current = setTimeout(async () => {
      const result = await validateReferralCode(referralCode);
      setValidationResult(result);
      setCheckingCode(false);
      onValidationChange(result.isValid, result.agentName);
    }, 600); // 600ms debounce window

    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, [referralCode, isGated]);

  const handleAutoFill = (targetRole: UserRole) => {
    const dateSuffix = getEthiopiaDateSuffix();
    const activeCode = `MNG-ADD-01-${dateSuffix}`;

    setRole(targetRole);
    setReferralCode(activeCode);
    setIsAgreed(true);
    setPassword('DemoPassword#123');

    const randId = Math.floor(100 + Math.random() * 900);
    if (targetRole === 'broker') {
      setFullName('Lulit Tekle');
      setEmail(`lulit.broker.${randId}@mangadet.com`);
      setCompanyName('East Africa Transit Services');
      setPlateNumber('');
      setPhone('');
    } else if (targetRole === 'driver') {
      setFullName('Bekele Wolde');
      setEmail(`bekele.driver.${randId}@mangadet.com`);
      setPlateNumber(`ETH-3-${Math.floor(10000 + Math.random() * 90000)}`);
      setCompanyName('');
      setPhone('');
    } else {
      setFullName('Saron Girma');
      setEmail(`saron.customer.${randId}@mangadet.com`);
      setPhone(`0911${Math.floor(100000 + Math.random() * 900000)}`);
      setCompanyName('');
      setPlateNumber('');
    }
  };

  return (
    <div className="space-y-4 MyContainer animate-fadeIn">
      
      {/* 1. Global Referral Lock Information Banner */}
      {isGated && (
        <div className="p-3 bg-amber-50 border border-amber-200 text-amber-900 rounded-xl flex items-start gap-2.5 text-xs font-sans leading-relaxed">
          <AlertTriangle className="w-5 h-5 shrink-0 text-amber-600 mt-0.5" />
          <div>
            <strong className="font-extrabold uppercase text-[10px] tracking-wider block mb-0.5">Referral Gate Active</strong>
            Registration is currently restricted. You must enter a valid active agent referral code (e.g., MNG-[TOWN]-[AGENT_ID]-[MMDD]) to sign up.
          </div>
        </div>
      )}

      {/* 2. Dynamic Instant Profile Auto-fill Desk */}
      <div id="quick-fill-container" className="p-3.5 bg-slate-50 border border-[#E2E8F0] rounded-xl space-y-2 animate-fadeIn shadow-sm">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold text-[#0F172A] uppercase tracking-widest block">
            ⚡ Quick-Fill Setup
          </span>
          <span className="bg-[#0F172A] text-white text-[8px] font-mono px-1.5 py-0.5 rounded uppercase font-bold tracking-wider">
            1-Click Fill
          </span>
        </div>
        <p className="text-[10px] leading-relaxed text-slate-500 font-sans">
          Avoid the tedious typing! Select your desired role below to instantly auto-populate custom demo details, legitimate validation keys, and mock license credentials.
        </p>
        <div className="grid grid-cols-3 gap-2 pt-1">
          <button
            type="button"
            id="autofill-broker-btn"
            onClick={() => handleAutoFill('broker')}
            className="bg-white hover:bg-slate-100 border border-[#E2E8F0] hover:border-slate-400 text-[#0F172A] hover:text-black py-1.5 px-2 rounded-lg text-[9px] font-mono uppercase font-bold tracking-wider transition-all flex flex-col items-center gap-1 shadow-sm cursor-pointer"
          >
            <span>💼 Broker</span>
          </button>
          <button
            type="button"
            id="autofill-driver-btn"
            onClick={() => handleAutoFill('driver')}
            className="bg-white hover:bg-slate-100 border border-[#E2E8F0] hover:border-slate-400 text-[#0F172A] hover:text-black py-1.5 px-2 rounded-lg text-[9px] font-mono uppercase font-bold tracking-wider transition-all flex flex-col items-center gap-1 shadow-sm cursor-pointer"
          >
            <span>🚛 Driver</span>
          </button>
          <button
            type="button"
            id="autofill-customer-btn"
            onClick={() => handleAutoFill('customer')}
            className="bg-white hover:bg-slate-100 border border-[#E2E8F0] hover:border-slate-400 text-[#0F172A] hover:text-black py-1.5 px-2 rounded-lg text-[9px] font-mono uppercase font-bold tracking-wider transition-all flex flex-col items-center gap-1 shadow-sm cursor-pointer"
          >
            <span>👤 Customer</span>
          </button>
        </div>
      </div>

      {/* 2. Onboard System Role Selector Card Row */}
      <div>
        <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-widest mb-1.5 text-center">
          {t('role.select')}
        </label>
        <div className="grid grid-cols-3 gap-1.5">
          {(['broker', 'driver', 'customer'] as UserRole[]).map((r) => {
            const isSelected = role === r;
            return (
              <button
                key={r}
                type="button"
                id={`role-select-${r}`}
                onClick={() => { setRole(r); }}
                className={`py-2 px-1 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center space-y-1 ${
                  isSelected
                    ? 'bg-[#0F172A] border-[#0F172A] text-white shadow-md'
                    : 'bg-[#F1F5F9] border-[#E2E8F0] text-slate-600 hover:border-slate-400'
                }`}
              >
                {r === 'broker' && <Briefcase className="w-4 h-4" />}
                {r === 'driver' && <Truck className="w-4 h-4" />}
                {r === 'customer' && <User className="w-4 h-4" />}
                <span className="text-[9px] sm:text-[10px] font-sans font-extrabold whitespace-nowrap">
                  {r === 'broker' ? t('role.broker') : r === 'driver' ? t('role.driver') : t('role.customer')}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Name Input */}
      <div>
        <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-widest mb-1">
          {t('settings.fullName')} <span className="text-red-500">*</span>
        </label>
        <div className="relative">
          <User className="absolute left-3.5 top-3.5 h-4.5 w-4.5 text-slate-400" />
          <input
            type="text"
            placeholder="e.g. Abebe Kebede"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full bg-white border border-[#E2E8F0] focus:border-black focus:ring-1 focus:ring-black text-sm text-slate-900 pl-11 pr-4 py-2.5 rounded-lg outline-none transition-all placeholder:text-slate-400"
            required
          />
        </div>
      </div>

      {/* Role Specific Registration Requirements Cards */}
      {role === 'broker' && (
        <div className="p-3 bg-white border border-[#E2E8F0] rounded-xl space-y-1.5 animate-fadeIn shadow-sm">
          <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-widest">
            {t('role.broker')}: {t('Company Name') || 'Company Name'} <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <Briefcase className="absolute left-3.5 top-3.5 h-4.5 w-4.5 text-slate-400" />
            <input
              type="text"
              placeholder="e.g. Abyssinia Transit Cargo Co."
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              className="w-full bg-white border border-[#E2E8F0] focus:border-black focus:ring-1 focus:ring-black text-sm text-slate-900 pl-11 pr-4 py-2.5 rounded-lg outline-none transition-all placeholder:text-slate-400"
              required
            />
          </div>
        </div>
      )}

      {role === 'driver' && (
        <div className="p-3 bg-white border border-[#E2E8F0] rounded-xl space-y-1.5 animate-fadeIn shadow-sm">
          <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-widest">
            {t('role.driver')}: {t('Plate Number (Code 3)') || 'Plate Number (Code 3)'} <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <Truck className="absolute left-3.5 top-3.5 h-4.5 w-4.5 text-slate-400" />
            <input
              type="text"
              placeholder="e.g. ETH-3-48190"
              value={plateNumber}
              onChange={(e) => setPlateNumber(e.target.value)}
              className="w-full bg-white border border-[#E2E8F0] focus:border-black focus:ring-1 focus:ring-black text-sm text-slate-900 pl-11 pr-4 py-2.5 rounded-lg outline-none transition-all placeholder:text-slate-400"
              required
            />
          </div>
        </div>
      )}

      {role === 'customer' && (
        <div className="p-3 bg-white border border-[#E2E8F0] rounded-xl space-y-1.5 animate-fadeIn shadow-sm">
          <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-widest">
            {t('role.customer')}: {t('Phone Number')} <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <User className="absolute left-3.5 top-3.5 h-4.5 w-4.5 text-slate-400" />
            <input
              type="text"
              placeholder="e.g. +251 911 234 567"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full bg-white border border-[#E2E8F0] focus:border-black focus:ring-1 focus:ring-black text-sm text-slate-900 pl-11 pr-4 py-2.5 rounded-lg outline-none transition-all placeholder:text-slate-400"
              required
            />
          </div>
        </div>
      )}

      {/* 4. Real-time Referral Code Verification Input block */}
      <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2 relative">
        <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-widest">
          Referral Agent Code {isGated && <span className="text-red-500">*</span>}
        </label>
        
        <div className="relative">
          <KeyRound className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="e.g. MNG-ADD-01-0619"
            value={referralCode}
            onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
            className="w-full bg-white border border-[#E2E8F0] focus:border-black focus:ring-1 focus:ring-black text-xs font-mono uppercase tracking-widest pl-11 pr-10 py-2.5 rounded-lg outline-none transition-all placeholder:text-slate-450"
            required={isGated}
          />
          {checkingCode && (
            <div className="absolute right-3.5 top-3">
              <RefreshCw className="w-4 h-4 animate-spin text-slate-500" />
            </div>
          )}
        </div>

        {/* Validation Result Prompts */}
        {validationResult && (
          <div className="animate-scaleUp">
            {validationResult.isValid ? (
              <div className="p-2.5 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-lg text-[11px] font-sans flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-extrabold block">✓ CODE VALID</span>
                  Recruited by agent: <strong className="underline text-emerald-950 font-bold">{validationResult.agentName}</strong> ({validationResult.town})
                </div>
              </div>
            ) : (
              <div className="p-2.5 bg-red-50 border border-red-200 text-red-900 rounded-lg text-[11px] font-sans flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-extrabold block">✗ INVALID CODE</span>
                  {validationResult.error}
                </div>
              </div>
            )}
          </div>
        )}

        {!validationResult && !checkingCode && !referralCode && (
          <p className="text-[10px] leading-relaxed text-slate-500 font-sans">
            Enter the daily 14-character alphanumeric referral code issued by your recruited field agent.
          </p>
        )}
      </div>

      {/* 5. Email & Password Inputs */}
      <div>
        <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-widest mb-1">
          {t('auth.email')} <span className="text-red-500">*</span>
        </label>
        <div className="relative">
          <Mail className="absolute left-3.5 top-3.5 h-4.5 w-4.5 text-slate-400" />
          <input
            type="email"
            placeholder="name@mangadet.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full bg-white border border-[#E2E8F0] focus:border-black focus:ring-1 focus:ring-black text-sm text-slate-900 pl-11 pr-4 py-2.5 rounded-lg outline-none transition-all placeholder:text-slate-400"
            required
          />
        </div>
      </div>

      <div>
        <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-widest mb-1">
          {t('Password')} <span className="text-red-500">*</span>
        </label>
        <div className="relative">
          <Lock className="absolute left-3.5 top-3.5 h-4.5 w-4.5 text-slate-400" />
          <input
            type="password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full bg-white border border-[#E2E8F0] focus:border-black focus:ring-1 focus:ring-black text-sm text-slate-900 pl-11 pr-4 py-2.5 rounded-lg outline-none transition-all placeholder:text-slate-400"
            required
          />
        </div>
      </div>

    </div>
  );
}
