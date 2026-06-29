import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Send, 
  MessageSquare, 
  User, 
  Users, 
  ShieldCheck, 
  Hash, 
  Search, 
  Truck, 
  Briefcase, 
  Activity, 
  AlertCircle 
} from 'lucide-react';
import { ChatService, ChatRoom, ChatMessage } from '../lib/ChatService';
import { simulateAuth, simulateFirestore } from '../lib/firebase';
import { UserProfile, Load } from '../types';

interface ChatProps {
  initialTargetUserId?: string; // Optional default user to select on load
  onClose?: () => void;
}

export default function Chat({ initialTargetUserId, onClose }: ChatProps) {
  const currentUser = simulateAuth.getCurrentUser();
  
  // States
  const [chatRooms, setChatRooms] = useState<ChatRoom[]>([]);
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [loads, setLoads] = useState<Load[]>([]);
  const [newMessageText, setNewMessageText] = useState('');
  
  // Filter/Search states
  const [searchQuery, setSearchQuery] = useState('');
  const [showDirectory, setShowDirectory] = useState(false);
  const [characterError, setCharacterError] = useState('');

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // Initialize and load users/loads
  useEffect(() => {
    if (!currentUser) return;

    // Load directory of all users
    simulateFirestore.getUsers()
      .then(users => {
        // Exclude current user from candidate lists
        setAllUsers(users.filter(u => u.uid !== currentUser.uid));
      })
      .catch(err => console.warn("Failed fetching users directory for chat setup:", err));

    // Load loads to match broker/driver relations
    simulateFirestore.getLoads()
      .then(fetchedLoads => {
        setLoads(fetchedLoads);
      })
      .catch(err => console.warn("Failed loading active jobs context for chat:", err));

    // Subscribe to chat rooms in real-time
    const unsubscribeRooms = ChatService.subscribeToChatRooms(currentUser.uid, (rooms) => {
      // Sort rooms so that those with more recent active logs bubble up
      const sorted = [...rooms].sort((a, b) => {
        const timeA = new Date(a.lastMessageAt || a.createdAt).getTime();
        const timeB = new Date(b.lastMessageAt || b.createdAt).getTime();
        return timeB - timeA;
      });
      setChatRooms(sorted);
    });

    return () => {
      unsubscribeRooms();
    };
  }, [currentUser?.uid]);

  // Handle direct target redirection (if triggered via another component)
  useEffect(() => {
    if (initialTargetUserId && currentUser && allUsers.length > 0) {
      const targetUser = allUsers.find(u => u.uid === initialTargetUserId);
      if (targetUser) {
        handleStartDirectChat(targetUser);
      }
    }
  }, [initialTargetUserId, allUsers, currentUser]);

  // Subscribe to messages of active room
  useEffect(() => {
    if (!activeRoomId) {
      setMessages([]);
      return;
    }

    const unsubscribeMessages = ChatService.subscribeToMessages(activeRoomId, (msgs) => {
      setMessages(msgs);
    });

    return () => {
      unsubscribeMessages();
    };
  }, [activeRoomId]);

  // Scroll to bottom on updates
  useEffect(() => {
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  }, [messages]);

  // Send message action
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !activeRoomId || !newMessageText.trim()) return;

    if (newMessageText.trim().length > 2000) {
      setCharacterError("Message exceeds the absolute 2000 character security boundary.");
      return;
    }

    const trimmedMsg = newMessageText.trim();
    setNewMessageText('');
    setCharacterError('');

    try {
      await ChatService.sendMessage(
        activeRoomId,
        currentUser.uid,
        currentUser.fullName,
        currentUser.role,
        trimmedMsg
      );
    } catch (err) {
      console.error("Transmission error:", err);
    }
  };

  // Create or switch to direct chat room
  const handleStartDirectChat = async (targetUser: UserProfile) => {
    if (!currentUser) return;
    
    try {
      const roomId = await ChatService.getOrCreateChatRoom(
        currentUser.uid,
        targetUser.uid,
        currentUser.fullName,
        targetUser.fullName,
        currentUser.role,
        targetUser.role
      );
      
      setActiveRoomId(roomId);
      setShowDirectory(false);
    } catch (err) {
      console.error("Failure opening direct communications channel:", err);
    }
  };

  // Helper: Find the display title for a room (the other participant)
  const getRoomRecipientInfo = (room: ChatRoom) => {
    if (!currentUser) return { name: 'Unknown Participant', role: 'operator' };
    
    const otherId = room.participants.find(p => p !== currentUser.uid) || '';
    
    // Check if we already mapped names in the dictionary
    const name = room.p_names?.[otherId] || 'Mangad ET Operator';
    const role = room.p_roles?.[otherId] || 'Member';
    
    return { name, role, uid: otherId };
  };

  // Filter users in the general directory
  const filteredUsers = allUsers.filter(u => {
    const term = searchQuery.toLowerCase();
    return u.fullName.toLowerCase().includes(term) ||
           u.role.toLowerCase().includes(term) ||
           u.email.toLowerCase().includes(term) ||
           (u.companyName && u.companyName.toLowerCase().includes(term)) ||
           (u.plateNumber && u.plateNumber.toLowerCase().includes(term));
  });

  // Broker <-> Assigned Driver relative matching logic
  const getAssignedPartners = () => {
    if (!currentUser) return [];

    const partnersMap = new Map<string, UserProfile>();

    loads.forEach(load => {
      // If current user is a broker and driver is assigned
      if (currentUser.role === 'broker' && load.brokerId === currentUser.uid && load.driverId && load.assignedDriverName) {
        const foundDriverRef = allUsers.find(u => u.uid === load.driverId);
        if (foundDriverRef) {
          partnersMap.set(load.driverId, foundDriverRef);
        } else {
          // Fallback if user profile query is slow/offline
          partnersMap.set(load.driverId, {
            uid: load.driverId,
            fullName: load.assignedDriverName,
            role: 'driver',
            email: 'driver@mangadet.com',
            createdAt: new Date().toISOString()
          });
        }
      }
      // If current user is a driver and load is assigned to this driver
      if (currentUser.role === 'driver' && load.driverId === currentUser.uid && load.brokerId) {
        const foundBrokerRef = allUsers.find(u => u.uid === load.brokerId);
        if (foundBrokerRef) {
          partnersMap.set(load.brokerId, foundBrokerRef);
        } else {
          partnersMap.set(load.brokerId, {
            uid: load.brokerId,
            fullName: 'Platform Broker Operator',
            role: 'broker',
            email: 'broker@mangadet.com',
            createdAt: new Date().toISOString()
          });
        }
      }
      // If current user is an admin - can coordinate with any broker or driver assigned
      if (currentUser.role === 'admin' && load.status !== 'available') {
        if (load.driverId && load.assignedDriverName) {
          const d = allUsers.find(u => u.uid === load.driverId);
          if (d) partnersMap.set(load.driverId, d);
        }
        const b = allUsers.find(u => u.uid === load.brokerId);
        if (b) partnersMap.set(load.brokerId, b);
      }
    });

    return Array.from(partnersMap.values());
  };

  const activePartners = getAssignedPartners();
  const activeRoom = chatRooms.find(r => r.id === activeRoomId);
  const activeRecipient = activeRoom ? getRoomRecipientInfo(activeRoom) : null;

  return (
    <div className="bg-[#0b0f19] border border-slate-800 rounded-xl overflow-hidden shadow-2xl h-[650px] flex flex-col md:flex-row">
      
      {/* SIDEBAR: CHAT CHANNELS & INTERACTION LIST */}
      <div className="w-full md:w-80 border-r border-slate-800 flex flex-col bg-[#0f1624] shrink-0">
        
        {/* SIDEBAR HEADER */}
        <div className="p-4 border-b border-slate-800 flex justify-between items-center bg-[#131b2d]">
          <div className="flex items-center space-x-2">
            <MessageSquare className="w-5 h-5 text-[#FFD700]" />
            <h3 className="font-sans font-black text-sm uppercase tracking-wider text-white">
              Secure Terminals
            </h3>
          </div>
          <button 
            onClick={() => setShowDirectory(!showDirectory)}
            className="p-1 px-2.5 rounded-md border border-[#FFD700]/30 hover:border-[#FFD700] text-[#FFD700] text-[10px] font-mono uppercase tracking-widest transition-all bg-[#FFD700]/5 flex items-center gap-1 cursor-pointer"
          >
            <Users className="w-3.5 h-3.5" />
            <span>Directory</span>
          </button>
        </div>

        {/* WORKSPACE MODE: SHOW CHANNEL LIST OR DIRECTORY OF OPERATORS */}
        <div className="flex-1 overflow-y-auto p-2 space-y-2">
          
          {showDirectory ? (
            // OPERATORS DIRECTORY LAYER
            <div className="space-y-4">
              <div className="px-2 pt-2">
                <span className="text-[10px] font-mono text-slate-400 uppercase tracking-widest block mb-2">
                  SECURE COMPLIANCE DIRECTORY
                </span>
                <div className="relative">
                  <Search className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-slate-500" />
                  <input
                    type="text"
                    placeholder="Filter names, roles, plates..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-[#0a0f18] text-xs font-mono border border-slate-800 rounded py-2 pl-8 pr-3 text-slate-200 outline-none focus:border-[#FFD700]/50"
                  />
                </div>
              </div>

              {/* SECTION: MATCHED JOB OPERATORS */}
              {activePartners.length > 0 && searchQuery === '' && (
                <div className="space-y-1 px-2">
                  <span className="text-[9px] font-semibold font-mono text-[#FFD700] uppercase tracking-wider flex items-center gap-1.5">
                    <Activity className="w-3 h-3 text-[#FFD700] animate-[#FFD700]" />
                    Coordinated Job Match
                  </span>
                  <div className="space-y-1">
                    {activePartners.map(partner => (
                      <button
                        key={partner.uid}
                        onClick={() => handleStartDirectChat(partner)}
                        className="w-full text-left p-2 rounded bg-slate-900/40 hover:bg-[#FFD700]/5 border border-slate-800 hover:border-[#FFD700]/20 flex items-center space-x-3 transition-colors cursor-pointer group"
                      >
                        <div className="w-7 h-7 rounded-full bg-slate-800 flex items-center justify-center text-slate-300 font-mono text-xs border border-slate-700 uppercase group-hover:border-[#FFD700]/30">
                          {partner.fullName.slice(0, 2)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-bold text-white truncate">{partner.fullName}</p>
                          <p className="text-[9px] font-mono text-[#FFD700] uppercase tracking-tight flex items-center gap-1">
                            {partner.role === 'driver' ? <Truck className="w-2.5 h-2.5" /> : <Briefcase className="w-2.5 h-2.5" />}
                            {partner.role} {partner.plateNumber ? `(${partner.plateNumber})` : ''}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* SECTION: GENERAL OPERATOR LIST */}
              <div className="space-y-1 px-2">
                <span className="text-[9px] font-mono text-slate-500 uppercase tracking-wider block">
                  All Active System Registers
                </span>
                <div className="space-y-1">
                  {filteredUsers.length === 0 ? (
                    <p className="text-[10px] text-slate-500 text-center py-4 font-mono">No registered operator matches</p>
                  ) : (
                    filteredUsers.map(userItem => (
                      <button
                        key={userItem.uid}
                        onClick={() => handleStartDirectChat(userItem)}
                        className="w-full text-left p-2 rounded hover:bg-slate-800/50 border border-transparent hover:border-slate-800 flex items-center space-x-3 transition-colors cursor-pointer"
                      >
                        <div className="w-7 h-7 rounded-full bg-slate-800 flex items-center justify-center text-slate-400 font-mono text-xs uppercase">
                          {userItem.fullName.slice(0, 2)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-slate-300 truncate">{userItem.fullName}</p>
                          <p className="text-[9px] font-mono text-slate-500 uppercase tracking-wide">
                            {userItem.role} {userItem.companyName ? `| ${userItem.companyName}` : ''}
                          </p>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            </div>
          ) : (
            // ACTIVE CHANNELS LIST LAYER
            <div className="space-y-1">
              <span className="text-[10px] font-mono text-slate-400 uppercase tracking-widest block px-2 mb-2">
                ACTIVE CHAT ROOMS
              </span>
              {chatRooms.length === 0 ? (
                <div className="text-center py-10 px-4">
                  <MessageSquare className="w-8 h-8 text-slate-700 mx-auto mb-2" />
                  <p className="text-[11px] font-medium text-slate-400">No active dialogues yet</p>
                  <p className="text-[10px] font-mono text-slate-500 mt-1 uppercase">Use the directory database to initiate securely</p>
                </div>
              ) : (
                chatRooms.map(room => {
                  const details = getRoomRecipientInfo(room);
                  const isActive = room.id === activeRoomId;
                  const itemTime = room.lastMessageAt ? new Date(room.lastMessageAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
                  
                  return (
                    <button
                      key={room.id}
                      onClick={() => setActiveRoomId(room.id)}
                      className={`w-full text-left p-2.5 rounded-lg border transition-all flex items-start space-x-3 cursor-pointer ${
                        isActive 
                          ? 'bg-[#FFD700]/10 border-[#FFD700]/50 shadow-lg shadow-[#FFD700]/5' 
                          : 'bg-slate-900/30 border-slate-900 hover:border-slate-800 hover:bg-slate-800/40'
                      }`}
                    >
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-mono font-bold uppercase shrink-0 ${
                        isActive ? 'bg-[#FFD700] text-slate-950' : 'bg-slate-800 text-slate-300'
                      }`}>
                        {details.name.slice(0, 2)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between items-baseline mb-0.5">
                          <h4 className={`text-xs font-bold truncate ${isActive ? 'text-[#FFD700]' : 'text-slate-100'}`}>
                            {details.name}
                          </h4>
                          <span className="text-[8px] font-mono text-slate-500">{itemTime}</span>
                        </div>
                        <p className="text-[8px] font-mono text-[#FFD700] uppercase tracking-wider mb-1">
                          {details.role}
                        </p>
                        <p className="text-[11px] text-slate-400 truncate font-sans">
                          {room.lastMessage}
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          )}

        </div>

        {/* BOTTOM USER BRIEF STATE */}
        <div className="p-3 bg-[#111827] border-t border-slate-800 flex items-center space-x-2.5 select-none text-slate-300">
          <div className="w-7 h-7 rounded bg-slate-800 flex items-center justify-center text-xs border border-slate-700 text-[#FFD700] uppercase font-mono font-bold">
            {currentUser?.fullName.slice(0, 2)}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold text-slate-200 truncate">{currentUser?.fullName}</p>
            <span className="text-[8px] font-mono text-slate-500 uppercase tracking-widest">{currentUser?.role} TERMINAL</span>
          </div>
        </div>

      </div>

      {/* CORE FRAME: LOG WORKSPACE & LIVE DIALOGUE CHANNEL */}
      <div className="flex-1 flex flex-col bg-[#080d15] relative">
        <AnimatePresence mode="wait">
          {activeRoom && activeRecipient ? (
            
            // ACTIVE CHATROOM CHANNEL UI
            <motion.div
              key={activeRoomId}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="flex-1 flex flex-col h-full"
            >
              {/* UPPER BAR */}
              <div className="p-4 bg-[#0f1624] border-b border-slate-800 flex justify-between items-center">
                <div className="flex items-center space-x-3">
                  <div className="w-9 h-9 rounded-full bg-[#FFD700]/10 border border-[#FFD700]/30 flex items-center justify-center text-sm font-bold text-[#FFD700] font-mono">
                    {activeRecipient.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                      {activeRecipient.name}
                      <span className="inline-block w-2 bg-emerald-500 h-2 rounded-full animate-pulse" title="SECURE DIRECT COMMUNICATOR"></span>
                    </h3>
                    <p className="text-[9px] font-mono text-slate-400 uppercase tracking-wider flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#FFD700]" />
                      Verified {activeRecipient.role} • ID: {(activeRecipient.uid || '').slice(0, 8)}
                    </p>
                  </div>
                </div>

                <div className="text-right">
                  <span className="text-[8px] font-mono text-slate-500 bg-[#0a0e17] px-2 py-1 rounded border border-slate-800/80 block uppercase tracking-widest">
                    MANGAD TRANSCEIVER : INSA SHIELDED
                  </span>
                </div>
              </div>

              {/* MESSAGES VIEW CONTAINER */}
              <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-4">
                {messages.length === 0 ? (
                  <div className="text-center py-20">
                    <MessageSquare className="w-12 h-12 text-slate-800 mx-auto mb-3" />
                    <p className="text-sm font-medium text-slate-400">Initialize direct transmission dialog securely.</p>
                    <p className="text-[11px] font-mono text-slate-500 uppercase mt-1">Audit logs are synced and secured permanently.</p>
                  </div>
                ) : (
                  messages.map((msg, index) => {
                    const isSelf = msg.senderId === currentUser?.uid;
                    const msgTime = new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                    
                    return (
                      <div
                        key={msg.id || index}
                        className={`flex ${isSelf ? 'justify-end' : 'justify-start'} animate-fadeIn`}
                      >
                        <div className={`max-w-[80%] md:max-w-[70%]`}>
                          
                          {/* SENDER LABEL (For Non-self or grouped context clarity) */}
                          {!isSelf && (
                            <span className="text-[9px] font-mono text-[#FFD700] uppercase tracking-wide block mb-1 ml-1.5">
                              {msg.senderName} • {msg.senderRole}
                            </span>
                          )}

                          {/* BUBBLE BODY */}
                          <div className={`p-3 rounded-lg text-sm font-sans relative ${
                            isSelf 
                              ? 'bg-[#FFD700]/10 border border-[#FFD700]/30 text-slate-100 rounded-br-none' 
                              : 'bg-slate-900 border border-slate-800 text-slate-100 rounded-bl-none'
                          }`}>
                            <p className="whitespace-pre-wrap break-words leading-relaxed">{msg.content}</p>
                            
                            <div className="mt-1 flex justify-end items-center space-x-1 border-t border-slate-800/30 pt-1 text-[8px] font-mono text-slate-500">
                              <span>{msgTime}</span>
                              {isSelf && <span className="text-[#FFD700]">✓</span>}
                            </div>
                          </div>

                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* INPUT BOX CONTROLS */}
              <div className="p-4 bg-[#0f1624] border-t border-slate-800">
                {characterError && (
                  <div className="mb-2 p-2 bg-red-950/40 border border-red-500/30 rounded text-[10px] text-red-300 font-mono uppercase tracking-wide flex items-center gap-1.5 animate-scaleUp">
                    <AlertCircle className="w-3.5 h-3.5 text-red-400" />
                    {characterError}
                  </div>
                )}

                <form onSubmit={handleSendMessage} className="flex space-x-2">
                  <input
                    type="text"
                    value={newMessageText}
                    onChange={(e) => {
                      setNewMessageText(e.target.value);
                      if (e.target.value.length > 2000) {
                        setCharacterError("Message exceeds 2000 character maximum storage validation.");
                      } else {
                        setCharacterError('');
                      }
                    }}
                    placeholder={`Message ${activeRecipient.name}...`}
                    className="flex-1 bg-[#0a0f18] text-xs font-mono border border-slate-800 rounded-lg px-4 py-2 text-slate-200 outline-none focus:border-[#FFD700] transition-colors"
                  />
                  <button
                    type="submit"
                    disabled={!newMessageText.trim() || !!characterError}
                    className="p-3 bg-[#FFD700] hover:bg-[#FFE34D] disabled:opacity-40 text-slate-950 font-bold rounded-lg transition-colors flex items-center justify-center cursor-pointer shadow-md shadow-[#FFD700]/10"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
                <div className="flex justify-between items-center mt-2 px-1 select-none text-[8px] font-mono text-slate-500">
                  <span>SSL DIRECT CHANNEL SYNC ACTIVE</span>
                  <span className={newMessageText.length > 2000 ? 'text-red-400 font-bold' : ''}>
                    {newMessageText.length} / 2000
                  </span>
                </div>
              </div>

            </motion.div>
          ) : (
            // STANDBY DEFAULT WORKSPACE PANEL
            <motion.div
              key="standby-pane"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex-1 flex flex-col items-center justify-center text-center p-6"
            >
              <div className="p-4 bg-slate-900 border border-slate-800 rounded-full mb-4">
                <MessageSquare className="w-8 h-8 text-[#FFD700]" />
              </div>
              <h3 className="font-sans font-black text-white text-base uppercase tracking-wider">
                Secure Logistics Transceiver
              </h3>
              <p className="text-slate-400 text-xs max-w-sm mt-1.5 font-sans">
                Initiate end-to-end direct encrypted dialogues with verified brokers, fleet carriers, or administrative control nodes.
              </p>
              
              {activePartners.length > 0 && (
                <div className="mt-6 border border-slate-800/80 bg-slate-900/10 rounded-lg p-3 max-w-sm">
                  <span className="text-[9px] font-mono text-slate-500 uppercase tracking-widest block mb-2">
                    ACTIVE LOAD TRANSPORTS (QUICK START)
                  </span>
                  <div className="flex flex-wrap gap-1.5 justify-center">
                    {activePartners.map(partner => (
                      <button
                        key={partner.uid}
                        onClick={() => handleStartDirectChat(partner)}
                        className="p-1.5 px-3 bg-[#FFD700]/5 border border-[#FFD700]/20 hover:border-[#FFD700] text-[#FFD700] text-[10px] font-mono rounded cursor-pointer transition-all"
                      >
                        +{partner.fullName.split(' ')[0]} ({partner.role})
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>

          )}
        </AnimatePresence>
      </div>

    </div>
  );
}
