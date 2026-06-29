import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Download, X, Smartphone, ArrowRight, Grid } from 'lucide-react';
import { useLanguage } from './LanguageContext';

export interface PWABannerProps {
  forceShowForTesting?: boolean;
}

export default function PWABanner({ forceShowForTesting = false }: PWABannerProps) {
  const { t } = useLanguage();
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isVisible, setIsVisible] = useState<boolean>(false);
  const [isDismissed, setIsDismissed] = useState<boolean>(false);

  useEffect(() => {
    // Listen for the browser's native beforeinstallprompt event
    const handleBeforeInstallPrompt = (e: Event) => {
      // Prevent the mini-infobar from appearing on mobile
      e.preventDefault();
      // Stash the event so it can be triggered later.
      setDeferredPrompt(e);
      // Show our custom installation promotion banner
      if (!isDismissed) {
        setIsVisible(true);
      }
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    // Check if app is already running in standalone mode (installed)
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches 
      || (window.navigator as any).standalone 
      || document.referrer.includes('android-app://');

    if (isStandalone) {
      console.log('📱 App is running in standalone mode (already installed)');
    }

    // Dev/Test helper - if requested or forced via prop
    if (forceShowForTesting && !isDismissed) {
      setIsVisible(true);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, [forceShowForTesting, isDismissed]);

  const handleInstallClick = async () => {
    if (!deferredPrompt) {
      // Fallback for simulation / mock trigger
      alert("✨ [PWA Prompt Simulation] In a normal mobile chrome/safari environment, this triggers the native system 'Add to Home Screen' prompt. Since this is in the preview sandbox, the browser blocks standard prompts. It is fully ready for deployment!");
      setIsVisible(false);
      return;
    }

    // Show the native browser install prompt
    deferredPrompt.prompt();

    // Wait for the user to respond to the prompt
    const { outcome } = await deferredPrompt.userChoice;
    console.log(`👤 User response to install prompt: ${outcome}`);

    // We used the prompt, so clear it
    setDeferredPrompt(null);
    setIsVisible(false);
  };

  const handleDismiss = () => {
    setIsDismissed(true);
    setIsVisible(false);
    // Remember dismissal for 24 hours to avoid annoying users
    localStorage.setItem('mangad_pwa_dismissed', Date.now().toString());
  };

  // Check on mount if we dismissed recently
  useEffect(() => {
    const dismissedTime = localStorage.getItem('mangad_pwa_dismissed');
    if (dismissedTime) {
      const parsedTime = parseInt(dismissedTime, 10);
      const oneDay = 24 * 60 * 60 * 1000;
      if (Date.now() - parsedTime < oneDay && !forceShowForTesting) {
        setIsDismissed(true);
        setIsVisible(false);
      }
    }
  }, [forceShowForTesting]);

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          id="pwa-install-banner"
          initial={{ opacity: 0, y: 100, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 100, scale: 0.95 }}
          transition={{ type: 'spring', stiffness: 260, damping: 25 }}
          className="fixed bottom-6 left-4 right-4 md:left-auto md:right-6 md:w-[420px] bg-slate-900 border border-slate-800 text-white rounded-2xl p-4 shadow-2xl z-50 flex flex-col md:flex-row items-start md:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <div className="p-2.5 bg-amber-500/10 border border-amber-500/20 text-amber-500 rounded-xl shrink-0">
              <Smartphone className="w-6 h-6 animate-pulse" />
            </div>
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-white tracking-tight flex items-center gap-1.5 font-sans">
                {t('pwa.title')}
              </h4>
              <p className="text-xs text-slate-400 leading-relaxed font-sans">
                {t('pwa.desc')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 w-full md:w-auto shrink-0 justify-end">
            <button
              onClick={handleDismiss}
              className="px-3 py-2 text-xs font-mono font-medium text-slate-400 hover:text-white transition-colors cursor-pointer"
            >
              {t('pwa.later')}
            </button>
            <button
              onClick={handleInstallClick}
              className="flex items-center gap-1.5 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs uppercase tracking-wider rounded-xl transition-all shadow-lg active:scale-95 cursor-pointer font-sans"
            >
              <Download className="w-3.5 h-3.5" />
              {t('pwa.btn')}
            </button>
          </div>

          {/* Absolute corner close button */}
          <button 
            onClick={handleDismiss}
            className="absolute top-3 right-3 text-slate-550 hover:text-slate-200 transition-colors cursor-pointer p-0.5 rounded-full hover:bg-slate-800"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
