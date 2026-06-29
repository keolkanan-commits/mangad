import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, CheckCircle2, AlertTriangle, Info, BellRing } from 'lucide-react';

export interface ToastItem {
  id: string;
  message: string;
  description?: string;
  type: 'success' | 'error' | 'info' | 'warning';
}

declare global {
  interface Window {
    showToast?: (message: string, type?: ToastItem['type'], description?: string) => void;
  }
}

export default function CustomToast() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    const handleToastEvent = (e: any) => {
      const { message, type = 'info', description } = e.detail || {};
      if (!message) return;

      const newId = Math.random().toString(36).substring(2, 9);
      const newToast: ToastItem = {
        id: newId,
        message,
        description,
        type,
      };

      setToasts((prev) => [...prev, newToast]);

      // Auto dismiss after 5 seconds
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== newId));
      }, 5000);
    };

    window.addEventListener('mangad-app-toast', handleToastEvent);

    // Overwrite the native alert function to redirect to our beautiful custom toast!
    const originalAlert = window.alert;
    window.alert = (msg: any) => {
      // Determine type based on contents or just default to info
      const text = String(msg);
      let type: ToastItem['type'] = 'info';
      let description = '';

      if (text.toLowerCase().includes('success') || text.includes('✓') || text.includes('authorized') || text.includes('complete')) {
        type = 'success';
      } else if (text.toLowerCase().includes('failed') || text.includes('error') || text.includes('exception') || text.includes('exceeded') || text.includes('⚠️')) {
        type = 'warning';
      }

      window.dispatchEvent(
        new CustomEvent('mangad-app-toast', {
          detail: {
            message: text,
            type,
            description: 'System Status Update'
          },
        })
      );
      console.log('[Captured Native Alert]:', msg);
    };

    // Expose professional showToast wrapper on the window object
    window.showToast = (message: string, type: ToastItem['type'] = 'info', description?: string) => {
      window.dispatchEvent(
        new CustomEvent('mangad-app-toast', {
          detail: { message, type, description },
        })
      );
    };

    return () => {
      window.removeEventListener('mangad-app-toast', handleToastEvent);
      window.alert = originalAlert; // Restore on clean up
    };
  }, []);

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  return (
    <div className="fixed top-6 right-6 z-50 flex flex-col gap-3 max-w-sm w-full pointer-events-none">
      <AnimatePresence>
        {toasts.map((toast) => {
          // Color styles depending on active application theme constraints
          let outlineClass = 'border-slate-200/80 bg-white shadow-xl';
          let icon = <Info className="w-5 h-5 text-blue-600" />;
          let accentLeft = 'bg-blue-600';

          if (toast.type === 'success') {
            outlineClass = 'border-emerald-200 bg-emerald-50 dark:bg-emerald-950/20';
            icon = <CheckCircle2 className="w-5 h-5 text-emerald-600" />;
            accentLeft = 'bg-emerald-600';
          } else if (toast.type === 'warning' || toast.type === 'error') {
            outlineClass = 'border-amber-200 bg-amber-50 dark:bg-amber-950/20';
            icon = <AlertTriangle className="w-5 h-5 text-amber-600" />;
            accentLeft = 'bg-amber-600';
          }

          return (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: -20, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.95 }}
              layout
              transition={{ type: 'spring', damping: 25, stiffness: 350 }}
              className={`pointer-events-auto relative overflow-hidden flex items-start gap-3.5 p-4 rounded-xl border shadow-lg ${outlineClass}`}
            >
              {/* Left Color Edge */}
              <div className={`absolute top-0 left-0 bottom-0 w-[4.5px] ${accentLeft}`} />

              <div className="flex-shrink-0 mt-0.5">
                {icon}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-mono font-bold tracking-wider text-slate-800 uppercase dark:text-slate-200">
                    {toast.type === 'success' ? 'Operation Success' : toast.type === 'warning' ? 'Alert Notice' : 'System Notice'}
                  </p>
                  <button
                    onClick={() => removeToast(toast.id)}
                    className="text-slate-400 hover:text-slate-800 dark:hover:text-white transition-colors p-0.5 rounded-full hover:bg-slate-100"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-white mt-1 leading-snug">
                  {toast.message}
                </h4>
                {toast.description && (
                  <p className="text-[10px] text-slate-500 mt-1 font-sans font-medium uppercase tracking-wide">
                    {toast.description}
                  </p>
                )}
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
