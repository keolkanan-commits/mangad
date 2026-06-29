import { 
  db, 
  auth, 
  handleFirestoreError, 
  OperationType 
} from './firebase';
import { 
  doc, 
  setDoc, 
  getDoc, 
  getDocs, 
  updateDoc, 
  collection, 
  query, 
  where, 
  orderBy, 
  onSnapshot,
  getDocFromServer,
  limit
} from 'firebase/firestore';

export interface ChatRoom {
  id: string;
  participants: string[];
  lastMessage?: string;
  lastMessageAt?: string;
  createdAt: string;
  p_names?: Record<string, string>; // uid -> Name
  p_roles?: Record<string, string>; // uid -> Role
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderRole: string;
  content: string;
  createdAt: string;
}

export const ChatService = {
  /**
   * Resolves or provisions a distinct 1-on-1 secure chat room between two users
   */
  async getOrCreateChatRoom(
    userAId: string, 
    userBId: string, 
    userAName: string, 
    userBName: string,
    userARole: string,
    userBRole: string
  ): Promise<string> {
    const participants = [userAId, userBId].sort();
    const chatId = `direct_${participants[0]}_${participants[1]}`;
    const chatRef = doc(db, 'chats', chatId);

    try {
      const snap = await getDoc(chatRef);
      if (snap.exists()) {
        return chatId;
      }

      const newRoom: ChatRoom = {
        id: chatId,
        participants,
        lastMessage: 'Channel initialized secure log.',
        lastMessageAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
        p_names: {
          [userAId]: userAName,
          [userBId]: userBName
        },
        p_roles: {
          [userAId]: userARole,
          [userBId]: userBRole
        }
      };

      await setDoc(chatRef, newRoom);
      return chatId;
    } catch (error) {
      // Offline fallback: Use dynamic local backups if Firestore rejects or times out
      console.warn("Real Firestore chat generation failed. Initiating secure client simulation backup.", error);
      const localChats = localStorage.getItem('mangadet_sim_chats');
      const rooms: ChatRoom[] = localChats ? JSON.parse(localChats) : [];
      if (!rooms.some(r => r.id === chatId)) {
        rooms.push({
          id: chatId,
          participants,
          lastMessage: 'Local simulated channel initialized.',
          lastMessageAt: new Date().toISOString(),
          createdAt: new Date().toISOString(),
          p_names: {
            [userAId]: userAName,
            [userBId]: userBName
          },
          p_roles: {
            [userAId]: userARole,
            [userBId]: userBRole
          }
        });
        localStorage.setItem('mangadet_sim_chats', JSON.stringify(rooms));
      }
      return chatId;
    }
  },

  /**
   * Subscribes to real-time updates of all active chats involving the current user
   */
  subscribeToChatRooms(userId: string, onUpdate: (rooms: ChatRoom[]) => void): () => void {
    const p = 'chats';
    try {
      const q = query(
        collection(db, 'chats'),
        where('participants', 'array-contains', userId),
        limit(50)
      );

      return onSnapshot(q, (snapshot) => {
        const rooms: ChatRoom[] = [];
        snapshot.forEach((docSnap) => {
          rooms.push(docSnap.data() as ChatRoom);
        });
        // Back up to LocalStorage for resilient fallback
        localStorage.setItem('mangadet_sim_chats', JSON.stringify(rooms));
        onUpdate(rooms);
      }, (err) => {
        // Handle compliance error reporting
        handleFirestoreError(err, OperationType.LIST, p);
      });
    } catch (error) {
      console.warn("Subscribing to real-time Firestore chat rooms failed. Loading local simulated cache.");
      const localChats = localStorage.getItem('mangadet_sim_chats');
      const backupRooms: ChatRoom[] = localChats ? JSON.parse(localChats) : [];
      onUpdate(backupRooms);
      return () => {};
    }
  },

  /**
   * Subscribes to direct messages stream of an individual chat workspace
   */
  subscribeToMessages(chatId: string, onUpdate: (messages: ChatMessage[]) => void): () => void {
    const p = `chats/${chatId}/messages`;
    try {
      const q = query(
        collection(db, 'chats', chatId, 'messages'),
        orderBy('createdAt', 'asc'),
        limit(100)
      );

      return onSnapshot(q, (snapshot) => {
        const messages: ChatMessage[] = [];
        snapshot.forEach((docSnap) => {
          messages.push(docSnap.data() as ChatMessage);
        });
        localStorage.setItem(`mangadet_sim_messages_${chatId}`, JSON.stringify(messages));
        onUpdate(messages);
      }, (err) => {
        handleFirestoreError(err, OperationType.LIST, p);
      });
    } catch (error) {
      console.warn(`Subscribing to messages of workspace ${chatId} failed. Sourcing from client database.`);
      const localMsgs = localStorage.getItem(`mangadet_sim_messages_${chatId}`);
      const backupMsgs: ChatMessage[] = localMsgs ? JSON.parse(localMsgs) : [];
      onUpdate(backupMsgs);
      return () => {};
    }
  },

  /**
   * appends a message to a direct chat room subcollection and updates parent chat metadata
   */
  async sendMessage(
    chatId: string, 
    senderId: string, 
    senderName: string, 
    senderRole: string, 
    content: string
  ): Promise<void> {
    const messageId = `msg_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
    const msgPath = `chats/${chatId}/messages/${messageId}`;
    const now = new Date().toISOString();

    const newMessage: ChatMessage = {
      id: messageId,
      senderId,
      senderName,
      senderRole,
      content,
      createdAt: now
    };

    try {
      // 1. Write the message subcollection document
      await setDoc(doc(db, 'chats', chatId, 'messages', messageId), newMessage);
      
      // 2. Update the parent room's last message tracker (or ignore if it's updated separately)
      const chatRef = doc(db, 'chats', chatId);
      await updateDoc(chatRef, {
        lastMessage: content,
        lastMessageAt: now
      });

    } catch (error) {
      // If Firestore denies or is disconnected, update cache synchronously
      console.warn("Firestore message transmission failed. Falling back to safe client buffer.", error);
      
      // Append to local message logs
      const localMsgs = localStorage.getItem(`mangadet_sim_messages_${chatId}`);
      const messages: ChatMessage[] = localMsgs ? JSON.parse(localMsgs) : [];
      messages.push(newMessage);
      localStorage.setItem(`mangadet_sim_messages_${chatId}`, JSON.stringify(messages));

      // Update parent list
      const localChats = localStorage.getItem('mangadet_sim_chats');
      const rooms: ChatRoom[] = localChats ? JSON.parse(localChats) : [];
      const roomIdx = rooms.findIndex(r => r.id === chatId);
      if (roomIdx !== -1) {
        rooms[roomIdx].lastMessage = content;
        rooms[roomIdx].lastMessageAt = now;
        localStorage.setItem('mangadet_sim_chats', JSON.stringify(rooms));
      }

      // If user has specific Firestore violation context
      if (error instanceof Error && error.message.includes('permission')) {
        handleFirestoreError(error, OperationType.WRITE, msgPath);
      }
    }
  }
};
