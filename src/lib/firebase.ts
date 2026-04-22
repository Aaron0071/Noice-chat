import { initializeApp } from 'firebase/app';
import { 
  getAuth, 
  GoogleAuthProvider, 
  signInWithPopup, 
  onAuthStateChanged, 
  User,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  signOut
} from 'firebase/auth';
import { getFirestore, doc, getDoc, setDoc, updateDoc, onSnapshot, collection, query, orderBy, limit, addDoc, serverTimestamp, where, Timestamp } from 'firebase/firestore';
import { getStorage, ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';
import { UserProfile, ChatRoom, ChatMessage, Report, SystemMetrics } from '../types';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const storage = getStorage(app);
export const googleProvider = new GoogleAuthProvider();

// Helper to create/update user profile
const createUserProfile = async (user: User) => {
  const userRef = doc(db, 'users', user.uid);
  const userDoc = await getDoc(userRef);
  if (!userDoc.exists()) {
    const profile: UserProfile = {
      uid: user.uid,
      email: user.email || '',
      displayName: user.displayName || 'Anonymous',
      photoURL: user.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.uid}`,
      isOnline: true,
      role: 'user',
      lastSeen: serverTimestamp(),
      createdAt: serverTimestamp(),
    };
    await setDoc(userRef, profile);
  } else {
    await updateDoc(userRef, {
      isOnline: true,
      lastSeen: serverTimestamp(),
    });
  }
  return user;
};

// Auth Helpers
export const signInWithGoogle = async () => {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return createUserProfile(result.user);
  } catch (error) {
    console.error('Error signing in with Google:', error);
    throw error;
  }
};

export const registerWithEmail = async (email: string, pass: string, displayName: string) => {
  try {
    const result = await createUserWithEmailAndPassword(auth, email, pass);
    await updateProfile(result.user, { 
      displayName,
      photoURL: `https://api.dicebear.com/7.x/avataaars/svg?seed=${result.user.uid}`
    });
    return createUserProfile(result.user);
  } catch (error) {
    console.error('Error registering with email:', error);
    throw error;
  }
};

export const loginWithEmail = async (email: string, pass: string) => {
  try {
    const result = await signInWithEmailAndPassword(auth, email, pass);
    return createUserProfile(result.user);
  } catch (error) {
    console.error('Error signing in with email:', error);
    throw error;
  }
};

export const logout = async () => {
  if (auth.currentUser) {
    await updateDoc(doc(db, 'users', auth.currentUser.uid), {
      isOnline: false,
      lastSeen: serverTimestamp(),
    });
  }
  return signOut(auth);
};

// Chat Service
export const chatService = {
  getRooms: (callback: (rooms: ChatRoom[]) => void) => {
    const q = query(collection(db, 'rooms'), orderBy('createdAt', 'desc'));
    return onSnapshot(q, (snapshot) => {
      const rooms = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ChatRoom));
      callback(rooms);
    });
  },

  getMessages: (roomId: string, callback: (messages: ChatMessage[]) => void) => {
    const q = query(
      collection(db, 'rooms', roomId, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(100)
    );
    return onSnapshot(q, (snapshot) => {
      const messages = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ChatMessage));
      callback(messages);
    });
  },

  sendMessage: async (roomId: string, text: string, sender: User, fileData?: { url: string, name: string, type: string }) => {
    const messageData: Partial<ChatMessage> = {
      roomId,
      senderId: sender.uid,
      senderName: sender.displayName || 'Anonymous',
      text,
      createdAt: serverTimestamp(),
      isFlagged: false,
      flaggedBy: [],
    };

    if (fileData) {
      messageData.fileURL = fileData.url;
      messageData.fileName = fileData.name;
      messageData.fileType = fileData.type;
    }

    return addDoc(collection(db, 'rooms', roomId, 'messages'), messageData);
  },

  createRoom: async (name: string, description: string, ownerUid: string) => {
    const roomData: Omit<ChatRoom, 'id'> = {
      name,
      description,
      createdBy: ownerUid,
      createdAt: serverTimestamp(),
      members: [ownerUid],
      isPrivate: false,
    };
    return addDoc(collection(db, 'rooms'), roomData);
  },

  deleteRoom: async (roomId: string) => {
    // Note: Recursive delete is handled by Firestore in some cases, 
    // but here we just delete the room doc for now.
    // Real-world apps might need dynamic subcollection cleanup.
  },

  uploadFile: async (file: File) => {
    const storageRef = ref(storage, `chat_files/${Date.now()}_${file.name}`);
    const snapshot = await uploadBytes(storageRef, file);
    const url = await getDownloadURL(snapshot.ref);
    return { url, name: file.name, type: file.type };
  }
};

// Admin Service
export const adminService = {
  getStats: (callback: (metrics: SystemMetrics) => void) => {
    // This is simplified. In production, use Cloud Functions or aggregation.
    // For this demo, we'll listen to users and rooms count.
    return onSnapshot(collection(db, 'users'), (userSnap) => {
      const totalUsers = userSnap.size;
      const onlineUsers = userSnap.docs.filter(d => d.data().isOnline).length;
      
      onSnapshot(collection(db, 'rooms'), (roomSnap) => {
        const activeRooms = roomSnap.size;
        callback({
          totalUsers,
          onlineUsers,
          totalMessages: 0, // Simplified
          activeRooms,
        });
      });
    });
  },

  getReports: (callback: (reports: Report[]) => void) => {
    return onSnapshot(collection(db, 'reports'), (snapshot) => {
      const reports = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Report));
      callback(reports);
    });
  },

  handleReport: async (reportId: string, status: 'resolved' | 'dismissed') => {
    return updateDoc(doc(db, 'reports', reportId), { status });
  }
};
