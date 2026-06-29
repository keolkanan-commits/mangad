import React, { useState } from 'react';
import { UserRole, UserProfile } from '../types';
import { simulateAuth } from '../lib/firebase';
import { Shield, Lock, Mail, User, FileText, Truck, ArrowLeft, Loader2, Briefcase } from 'lucide-react';
import { Sanitizer } from '../lib/SecurityService';
import { useLanguage } from './LanguageContext';
import SignUpPage from './referrals/SignUpPage';

interface AuthProps {
  initialRole?: UserRole;
  onAuthSuccess: (user: UserProfile) => void;
  onBackToLanding: () => void;
}

export default function Auth({ initialRole = 'broker', onAuthSuccess, onBackToLanding }: AuthProps) {
  const { currentLanguage, t } = useLanguage();
  const [isLogin, setIsLogin] = useState<boolean>(true);
  const [role, setRole] = useState<UserRole>(initialRole);
  
  // Input fields
  const [fullName, setFullName] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [companyName, setCompanyName] = useState<string>('');
  const [plateNumber, setPlateNumber] = useState<string>('');
  const [phone, setPhone] = useState<string>('');
  
  // Referral system integrations
  const [referralCode, setReferralCode] = useState<string>('');
  const [referralIsValid, setReferralIsValid] = useState<boolean>(true);
  const [recruitingAgentName, setRecruitingAgentName] = useState<string>('');
  
  // Status states
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isAgreed, setIsAgreed] = useState<boolean>(false);

  // Reset agreement status when toggling login views
  React.useEffect(() => {
    setIsAgreed(false);
  }, [isLogin]);

  // Initialize and check for security audits / session cloning violations
  React.useEffect(() => {
    if (typeof window !== 'undefined') {
      const searchParams = new URLSearchParams(window.location.search);
      const isCloned = searchParams.get('error') === 'session_cloned';
      if (isCloned) {
        setErrorMsg(t('Session Invalid: Security mismatch detected.'));
      }
    }
  }, [t]);

  const getSecurityErrorMessage = () => {
    const defaultError = "⚠️ SECURITY VETO: Prohibited script characters (<, >, {, }, $, /) or SQL injection signatures detected. Input has been securely wiped.";
    const msgs: Record<string, string> = {
      en: "⚠️ SECURITY VETO: Prohibited script characters (<, >, {, }, $, /) or SQL injection signatures detected. Input has been securely wiped.",
      om: "⚠️ MIDHAA NAGEENYAA: Koodiin dhowwame ykn SQL injection mallattoon argameera. Input guutummaatti haqameera.",
      am: "⚠️ የደህንነት ጥሰት፡ የተከለከሉ የኮድ ቁምፊዎች ወይም የ-SQL መርጫ ሙከራ ተገኝቷል። የገባው መረጃ በደህንነት ተሰርዟል።",
      so: "⚠️ DIIDMO NABADGELYADA: Qoraallo mamnuuc ah ama isku Day SQL injection ah ayaa la ogaaday. Macluumaadka waa la tirtiray.",
      ti: "⚠️ ናይ ደህንነት ሓደጋ፡ ዝተኸልከሉ ናይ ኮድ ፊደላት ወይ ናይ SQL መርጫ ፈተነ ተረኺቡ። ጠቕላላ ተደሚሱ ኣሎ።",
      aar: "⚠️ NAGEENYIH EXXA: Reenih yan sekiyon koodik digor ykn SQL injection tuble. Sini xahuuk firisen.",
      aa: "⚠️ NAGEENYIH EXXA: Reenih yan sekiyon koodik digor ykn SQL injection tuble. Sini xahuuk firisen.",
      sid: "⚠️ NAGEENYA VETO: Prohibited characters ykn SQL injection bubble. Sini xawisoota hookki.",
      wal: "⚠️ SECURE VETO: Geessa characters ykn SQL injection. Suntaa wiped cleanly.",
      grg: "⚠️ የደህንነት ጥሰት፡ የተከለከሉ የኮድ ቁምፊዎች ወይም የ-SQL መርጫ ሙከራ ተገኝቷል።",
      gmo: "⚠️ SECURE VETO: Prohibited characters or SQL injection. Input wiped.",
      hdy: "⚠️ SECURE VETO: Prohibited characters or SQL injection. Input wiped.",
      kfa: "⚠️ SECURE VETO: Prohibited characters or SQL injection. Input wiped.",
      any: "⚠️ SECURE VETO: Prohibited characters or SQL injection. Input wiped.",
      nus: "⚠️ SECURE VETO: Prohibited characters or SQL injection. Input wiped."
    };
    return msgs[currentLanguage] || msgs['en'] || defaultError;
  };

  const handleFullNameChange = (val: string) => {
    if (!Sanitizer.validateRegionalInput(val)) {
      setFullName('');
      setErrorMsg(getSecurityErrorMessage());
      return;
    }
    setFullName(val);
  };

  const handleCompanyNameChange = (val: string) => {
    if (!Sanitizer.validateRegionalInput(val)) {
      setCompanyName('');
      setErrorMsg(getSecurityErrorMessage());
      return;
    }
    setCompanyName(val);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    // Validation
    if (!email || !password) {
      setErrorMsg('Mandatory Field Check: Please fill in all credentials.');
      return;
    }

    if (!isLogin && !isAgreed) {
      setErrorMsg('Mandatory Field Check: You must agree to the terms prior to registration.');
      return;
    }

    if (!isLogin) {
      if (!fullName) {
        setErrorMsg('Mandatory Field Check: Please include your Full Name.');
        return;
      }
      if (!Sanitizer.validateRegionalInput(fullName)) {
        setFullName('');
        setErrorMsg(getSecurityErrorMessage());
        return;
      }
    }

    if (!isLogin) {
      if (role === 'broker') {
        if (!companyName) {
          setErrorMsg('Mandatory Field Check: Broker registration requires a valid Company Name.');
          return;
        }
        if (!Sanitizer.validateRegionalInput(companyName)) {
          setCompanyName('');
          setErrorMsg(getSecurityErrorMessage());
          return;
        }
      }
      if (role === 'driver' && !plateNumber) {
        setErrorMsg('Mandatory Field Check: Driver registration requires your Plate Number (Code 3).');
        return;
      }
      if (role === 'customer' && !phone) {
        setErrorMsg('Mandatory Field Check: Customer registration requires contact cell details.');
        return;
      }
      if (!referralIsValid) {
        setErrorMsg('Mandatory Referral Lock: A valid and active referral code is required to sign up.');
        return;
      }
    }

    setLoading(true);

    try {
      if (isLogin) {
        const user = await simulateAuth.signIn(email, password);
        onAuthSuccess(user);
      } else {
        const sanitizedFullName = Sanitizer.cleanInput(fullName);
        const sanitizedCompanyName = companyName ? Sanitizer.cleanInput(companyName) : undefined;
        const sanitizedPlateNumber = plateNumber ? Sanitizer.cleanInput(plateNumber) : undefined;
        let validatedPhone = undefined;

        if (role === 'customer' && phone) {
          const { isValid, formatted } = Sanitizer.validateEthPhone(phone);
          if (!isValid) {
            setErrorMsg('Invalid Ethiopian Phone scale. Must match standard cellular format (+2519... or 09.../07...).');
            setLoading(false);
            return;
          }
          validatedPhone = formatted;
        }

        const secureRole = Sanitizer.sanitizeRole(role);
        const user = await simulateAuth.signUp(email, secureRole, sanitizedFullName, {
          companyName: secureRole === 'broker' ? sanitizedCompanyName : undefined,
          plateNumber: secureRole === 'driver' ? sanitizedPlateNumber : undefined,
          phone: secureRole === 'customer' ? validatedPhone : undefined,
          referredByAgentId: referralCode ? referralCode.split('-').slice(0, 3).join('-') : undefined,
          referralCodeUsed: referralCode || undefined
        }, password);
        onAuthSuccess(user);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Authentication sequence failed. Check credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div id="auth-root" className="min-h-screen bg-white text-[#0F172A] flex flex-col items-center justify-center px-4 relative font-sans selection:bg-[#0F172A]/10 selection:text-[#0F172A]">
      
      {/* Decorative Corporate Grid Background */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#e2e8f0_1px,transparent_1px),linear-gradient(to_bottom,#e2e8f0_1px,transparent_1px)] bg-[size:40px_40px] opacity-15 pointer-events-none"></div>
      
      <div className="absolute top-6 left-6 z-20">
        <button
          onClick={onBackToLanding}
          className="flex items-center space-x-2 text-slate-600 hover:text-black text-xs font-semibold uppercase tracking-wider bg-white px-4 py-2.5 border border-[#E2E8F0] hover:border-black rounded-lg shadow-sm transition-all cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Exit to Terminal</span>
        </button>
      </div>

      <div className="w-full max-w-md sm:max-w-lg z-10 my-2 sm:my-10 px-3 sm:px-0">
        
        {/* Brand Banner with clean typography structure */}
        <div className="text-center mb-2.5 sm:mb-8">
          <span className="font-mono text-[9px] sm:text-[10px] tracking-widest text-[#0F172A] border border-[#E2E8F0] px-2.5 py-0.5 sm:py-1 rounded-full bg-[#F1F5F9]">
            SECURE LOGISTICS TRANSPORTS
          </span>
          <h2 className="text-lg sm:text-2xl font-black tracking-tight text-[#0F172A] mt-1 sm:mt-3 font-sans leading-none">
            MANGAD LOGISTICS PORTAL
          </h2>
          <p className="text-[#475569] text-[9px] sm:text-xs mt-1 sm:mt-1.5 font-sans font-medium uppercase tracking-wider">
            Ethiopian Corporate Dispatch Network
          </p>
        </div>

        {/* Content Card Wrapper with Pure White Canvas Background */}
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 sm:p-8 shadow-xl relative h-auto max-h-[82vh] sm:max-h-[85vh] flex flex-col overflow-hidden">
          
          {/* Top Line accent */}
          <div className="absolute top-0 left-0 w-full h-1 bg-[#0F172A] rounded-t-2xl z-10"></div>

          {/* Form Header Component */}
          <div id="auth-form-card-header" className="text-center pt-2 pb-5 shrink-0">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A] font-sans">
              {isLogin ? t('Sign In') : t('Sign Up')}
            </h1>
          </div>

          {/* Subheading Menu - Tab Selector */}
          <div className="grid grid-cols-2 gap-2 mb-4 border-b border-[#E2E8F0] pb-4 shrink-0">
            <button
               id="tab-login"
               type="button"
               onClick={() => { setIsLogin(true); setErrorMsg(null); }}
               className={`py-2.5 sm:py-3 text-xs font-mono uppercase tracking-widest rounded-lg transition-all border ${
                 isLogin
                   ? 'bg-[#0F172A] border-[#0F172A] text-white font-bold shadow-sm'
                   : 'bg-[#F1F5F9] border-[#E2E8F0] text-slate-600 hover:text-[#0F172A] hover:bg-slate-100'
               }`}
            >
              {t('auth.login')}
            </button>
            <button
               id="tab-register"
               type="button"
               onClick={() => { setIsLogin(false); setErrorMsg(null); }}
               className={`py-2.5 sm:py-3 text-xs font-mono uppercase tracking-widest rounded-lg transition-all border ${
                 !isLogin
                   ? 'bg-[#0F172A] border-[#0F172A] text-white font-bold shadow-sm'
                   : 'bg-[#F1F5F9] border-[#E2E8F0] text-slate-600 hover:text-[#0F172A] hover:bg-slate-100'
               }`}
            >
              {t('auth.createAccount')}
            </button>
          </div>

          {/* Form Content is flex-1 and scrollable */}
          <form onSubmit={handleSubmit} className="flex-1 flex flex-col overflow-hidden">
            {/* Scrollable Fields list container to optimize viewport usage and guarantee bottom toggle button visibility */}
            <div className="flex-1 overflow-y-auto custom-scrollbar pr-1 pb-3 space-y-4">
              {!isLogin ? (
                <SignUpPage
                  role={role}
                  setRole={setRole}
                  fullName={fullName}
                  setFullName={handleFullNameChange}
                  companyName={companyName}
                  setCompanyName={setCompanyName}
                  plateNumber={plateNumber}
                  setPlateNumber={setPlateNumber}
                  phone={phone}
                  setPhone={setPhone}
                  email={email}
                  setEmail={setEmail}
                  password={password}
                  setPassword={setPassword}
                  referralCode={referralCode}
                  setReferralCode={setReferralCode}
                  isAgreed={isAgreed}
                  setIsAgreed={setIsAgreed}
                  onValidationChange={(isValid, agentName) => {
                    setReferralIsValid(isValid);
                    setRecruitingAgentName(agentName || '');
                  }}
                />
              ) : (
                <div className="space-y-4">
                  {/* Email Field with Clean White Canvas Background, Refined boundary border, Focus deep black */}
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-widest mb-1">
                      {t('auth.email')} <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-3.5 top-3.5 h-4.5 w-4.5 text-slate-400" />
                      <input
                        type="email"
                        id="field-email"
                        placeholder="name@mangadet.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full bg-white border border-[#E2E8F0] focus:border-black focus:ring-1 focus:ring-black text-sm text-slate-900 pl-11 pr-4 py-2.5 sm:py-3 rounded-lg outline-none transition-all placeholder:text-slate-400"
                        required
                      />
                    </div>
                  </div>

                  {/* Password Field with Clean White Canvas Background, Refined boundary border, Focus deep black */}
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-widest mb-1">
                      {t('Password')} <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <Lock className="absolute left-3.5 top-3.5 h-4.5 w-4.5 text-slate-400" />
                      <input
                        type="password"
                        id="field-password"
                        placeholder="••••••••"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full bg-white border border-[#E2E8F0] focus:border-black focus:ring-1 focus:ring-black text-sm text-slate-900 pl-11 pr-4 py-2.5 sm:py-3 rounded-lg outline-none transition-all placeholder:text-slate-400"
                        required
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Locked Bottom Action Group: Kept static at the bottom so it is always 100% visible on all mobile devices */}
            <div className="border-t border-[#E2E8F0] pt-3 mt-auto shrink-0 space-y-2.5">
              {/* Electronic Agreement Checkbox Row - Pinned directly above the submit button */}
              {!isLogin && (
                <div id="electronic-agreement-container" className="flex items-start space-x-2.5 py-1.5 animate-fadeIn">
                  <input
                    type="checkbox"
                    id="electronic-agreement-checkbox"
                    checked={isAgreed}
                    onChange={(e) => setIsAgreed(e.target.checked)}
                    className="mt-0.5 h-4.5 w-4.5 shrink-0 rounded border border-[#E2E8F0] checked:bg-[#0F172A] checked:border-[#0F172A] focus:border-black focus:ring-1 focus:ring-black accent-[#0F172A] cursor-pointer transition-all outline-none"
                    required
                  />
                  <label
                    htmlFor="electronic-agreement-checkbox"
                    className="text-xs sm:text-sm text-slate-600 font-medium leading-tight select-none cursor-pointer text-left"
                  >
                    {t('electronic_agreement_notice')}
                  </label>
                </div>
              )}

              {/* Error message logs container */}
              {errorMsg && (
                <div className="bg-red-50 border-l-4 border-red-500 p-3 rounded-r-lg text-xs text-red-800 font-medium animate-fadeIn">
                  {errorMsg}
                </div>
              )}

              {/* Solid Dark Color Primary Button with Crisp White Text Labels, smooth transit hover state */}
              <button
                type="submit"
                id="submit-auth-btn"
                disabled={loading || (!isLogin && !isAgreed)}
                className={`w-full font-bold text-xs uppercase tracking-widest py-3 sm:py-3.5 rounded-xl transition-all duration-200 focus:outline-none flex items-center justify-center space-x-2 shadow-md cursor-pointer shrink-0 ${
                  !isLogin && !isAgreed
                    ? 'bg-[#E2E8F0] text-slate-400 border border-[#E2E8F0] cursor-not-allowed shadow-none'
                    : 'bg-[#0F172A] hover:bg-[#1E293B] text-white'
                }`}
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-white" />
                    <span>Configuring Workspace Portal...</span>
                  </>
                ) : (
                  <span>{isLogin ? t('auth.login') : t('auth.signUp')}</span>
                )}
              </button>

              {/* On-Screen Quick-Toggle Trigger Link: Now fully pinned of bottom actions area */}
              <div className="text-center shrink-0">
                <button
                  type="button"
                  onClick={() => { setIsLogin(!isLogin); setErrorMsg(null); }}
                  className="text-xs font-bold text-slate-600 hover:text-[#0F172A] transition-colors focus:outline-none py-1.5"
                >
                  {isLogin ? (
                    <span>{t('auth.noAccount')} <span id="toggle-signup" className="font-extrabold text-[#0F172A] underline">{t('auth.signUp')}</span></span>
                  ) : (
                    <span>{t('auth.hasAccount')} <span id="toggle-signin" className="font-extrabold text-[#0F172A] underline">{t('auth.login')}</span></span>
                  )}
                </button>
              </div>
            </div>
          </form>

        </div>
 
        {/* Verification & Footprints */}
        <div className="flex flex-col items-center justify-center space-y-2.5 mt-6 text-slate-400 text-[11px]">
          <div className="flex items-center space-x-2 bg-slate-50 border border-[#E2E8F0] rounded-full px-3 py-1 text-[10px] font-mono">
            <Shield className="w-3.5 h-3.5 text-slate-500" />
            <span>Authorized Corporate Operational Access Only.</span>
          </div>
          
          {/* Footer Branding Component */}
          <div className="text-[10px] text-slate-400 font-sans tracking-wide text-center space-y-0.5">
            <div>© 2026 4K Software Solution ALL RIGHTS RESERVED.</div>
            <div>developed by <span className="font-semibold text-slate-700 dark:text-slate-300">4K Software Solution</span></div>
            <div>Phone Number <span className="font-semibold text-slate-700 dark:text-slate-300">0911277109</span></div>
          </div>
        </div>

      </div>
    </div>
  );
}
