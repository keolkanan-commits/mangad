import React, { useState, useEffect } from 'react';
import { UserProfile } from '../types';
import { NotificationService, InAppNotification } from '../lib/NotificationService';
import { Bell, Eye, X, CheckSquare } from 'lucide-react';

interface NotificationBellProps {
  user: UserProfile;
}

export default function NotificationBell({ user }: NotificationBellProps) {
  const [notifications, setNotifications] = useState<InAppNotification[]>([]);
  const [dropdownOpen, setDropdownOpen] = useState<boolean>(false);
  const [activeToast, setActiveToast] = useState<InAppNotification | null>(null);

  // Sync general notifications for user
  const syncNotifications = () => {
    const list = NotificationService.getNotificationsForUser(user.uid, user.role);
    setNotifications(list);
  };

  useEffect(() => {
    syncNotifications();

    // Subscribe to real-time broadcasts
    const unsubscribe = NotificationService.subscribe((newNotif) => {
      // Rule: Verify if this notification belongs to this user or their role
      const isRecipient = newNotif.recipientId === user.uid || 
                          newNotif.recipientId === 'all' || 
                          newNotif.recipientRole === user.role;

      if (isRecipient) {
        // Show real-time overlay toast instantly
        setActiveToast(newNotif);
        syncNotifications();

        // Auto-dismiss toast after 4.5 seconds
        setTimeout(() => {
          setActiveToast((prev) => (prev?.id === newNotif.id ? null : prev));
        }, 4500);
      }
    });

    return () => {
      unsubscribe();
    };
  }, [user]);

  const handleMarkAllAsRead = () => {
    NotificationService.markAllAsRead(user.uid);
    syncNotifications();
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="relative font-mono">
      {/* Real-time In-App Floating Toast Alert */}
      {activeToast && (
        <div 
          id="toast-notification-pulse"
          className="fixed top-20 right-4 sm:right-6 max-w-sm w-full bg-slate-900 border border-[#FFD700] p-4 rounded-xl shadow-2xl z-50 animate-bounce duration-700 flex items-start gap-3"
        >
          <div className="w-8 h-8 rounded-full bg-[#FFD700]/10 border border-[#FFD700]/30 flex items-center justify-center flex-shrink-0">
            <span className="text-[#FFD700] text-sm animate-pulse">⚡</span>
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-[#FFD700] uppercase tracking-wider uppercase">System Pulse Alert</span>
              <button 
                onClick={() => setActiveToast(null)} 
                className="text-slate-500 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <h4 className="text-xs font-bold text-white mt-1 leading-snug">{activeToast.title}</h4>
            <p className="text-[10px] text-slate-400 mt-1 font-sans leading-relaxed">{activeToast.body}</p>
          </div>
        </div>
      )}

      {/* Trigger Bell Icon button */}
      <button
        id="notification-bell-trigger"
        onClick={() => setDropdownOpen(!dropdownOpen)}
        className="relative p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer flex items-center justify-center"
        title="View Automated System Alerts"
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span 
            id="unread-notifications-count"
            className="absolute top-1.5 right-1.5 w-4 h-4 bg-red-500 border-2 border-[#0F172A] text-white text-[8px] font-extrabold flex items-center justify-center rounded-full animate-pulse"
          >
            {unreadCount}
          </span>
        )}
      </button>

      {/* Notifications Dropdown Panel */}
      {dropdownOpen && (
        <div 
          id="notification-bell-dropdown"
          className="absolute right-0 mt-2.5 w-80 bg-[#0F172A] border border-slate-800 rounded-xl shadow-2xl overflow-hidden z-50"
        >
          <div className="p-3.5 border-b border-slate-800 flex justify-between items-center bg-slate-950">
            <div>
              <span className="text-[9px] font-bold text-[#FFD700] uppercase tracking-wider block">Real-time Push Stream</span>
              <h4 className="text-xs font-bold text-white uppercase font-mono">System Alerts ({notifications.length})</h4>
            </div>
            {unreadCount > 0 && (
              <button
                onClick={handleMarkAllAsRead}
                className="text-[9px] text-[#FFD700] hover:underline uppercase font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <CheckSquare className="w-3" /> Mark Read
              </button>
            )}
          </div>

          <div className="max-h-72 overflow-y-auto divide-y divide-slate-850/60 p-2.5 bg-[#0F172A] space-y-1.5">
            {notifications.length === 0 ? (
              <div className="py-12 text-center text-[10px] text-slate-500 uppercase tracking-widest font-mono">
                No telemetry alerts logged in profile
              </div>
            ) : (
              notifications.map((notif) => (
                <div 
                  key={notif.id} 
                  className={`p-2.5 rounded-lg border transition-all text-left ${
                    notif.read 
                      ? 'bg-transparent border-transparent opacity-60' 
                      : 'bg-slate-900 border-slate-800 hover:border-[#FFD700]/15'
                  }`}
                >
                  <div className="flex justify-between items-start gap-2">
                    <span className="text-[8px] font-bold uppercase tracking-wider text-[#FFD700] bg-[#FFD700]/5 px-1 py-0.5 rounded border border-[#FFD700]/20">
                      {notif.type}
                    </span>
                    <span className="text-[8px] text-slate-500 font-mono">
                      {new Date(notif.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <h5 className="text-[11px] font-bold text-white mt-1.5 leading-snug">{notif.title}</h5>
                  <p className="text-[10px] text-slate-400 mt-0.5 font-sans leading-normal">{notif.body}</p>
                </div>
              ))
            )}
          </div>

          <div className="p-2 border-t border-slate-800 bg-slate-950/80 text-center text-[8px] text-slate-500 tracking-wider">
            MANGAD ET SECURE TRANSPORTS • TELEMETRY LINK
          </div>
        </div>
      )}
    </div>
  );
}
