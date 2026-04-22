/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { 
  MessageSquare, 
  Users, 
  Search, 
  Settings, 
  Plus, 
  Send, 
  Paperclip, 
  Smile, 
  Video, 
  Phone, 
  Info,
  Shield,
  LayoutDashboard,
  LogOut,
  ChevronRight,
  AlertCircle,
  Clock,
  CheckCircle2,
  Lock
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from './lib/utils';
import { 
  auth, 
  signInWithGoogle, 
  logout, 
  chatService, 
  adminService, 
  db,
  loginWithEmail,
  registerWithEmail 
} from './lib/firebase';

const AuthScreen = () => {
  const [isRegistering, setIsRegistering] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setAuthLoading(true);

    try {
      if (isRegistering) {
        if (!displayName) throw new Error('Display name is required');
        await registerWithEmail(email, password, displayName);
      } else {
        await loginWithEmail(email, password);
      }
    } catch (err: any) {
      setError(err.message || 'Authentication failed');
    } finally {
      setAuthLoading(false);
    }
  };

  return (
    <div className="h-screen w-screen flex flex-col items-center justify-center p-8 bg-[#0f172a] text-center overflow-y-auto">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md glass p-10 rounded-[2.5rem]"
      >
        <div className="w-20 h-20 bg-indigo-600 rounded-3xl mb-8 flex items-center justify-center shadow-2xl shadow-indigo-500/20 mx-auto">
          <MessageSquare className="w-10 h-10 text-white" />
        </div>
        <h1 className="text-3xl font-black tracking-tighter mb-2">NOICE CHAT</h1>
        <p className="text-white/40 mb-8 text-sm">Secure real-time communication</p>

        <form onSubmit={handleSubmit} className="space-y-4">
          {isRegistering && (
            <input 
              type="text" 
              placeholder="Display Name" 
              className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 px-6 text-sm focus:outline-none focus:border-indigo-500/50 transition-all font-medium"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              required
            />
          )}
          <input 
            type="email" 
            placeholder="Email Address" 
            className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 px-6 text-sm focus:outline-none focus:border-indigo-500/50 transition-all font-medium"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <input 
            type="password" 
            placeholder="Password" 
            className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 px-6 text-sm focus:outline-none focus:border-indigo-500/50 transition-all font-medium"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          {error && <p className="text-red-400 text-xs font-bold">{error}</p>}

          <button 
            type="submit"
            disabled={authLoading}
            className="w-full bg-indigo-600 hover:bg-indigo-500 py-4 rounded-2xl font-bold transition-all shadow-lg shadow-indigo-500/20 disabled:opacity-50"
          >
            {authLoading ? 'Please wait...' : (isRegistering ? 'Create Account' : 'Sign In')}
          </button>
        </form>

        <div className="my-8 flex items-center gap-4 text-white/20">
          <div className="flex-1 h-px bg-white/10"></div>
          <span className="text-[10px] font-bold uppercase tracking-widest">or</span>
          <div className="flex-1 h-px bg-white/10"></div>
        </div>

        <button 
          onClick={() => signInWithGoogle()}
          className="w-full glass-dark hover:bg-white/5 py-4 rounded-2xl font-bold flex items-center justify-center gap-4 transition-all"
        >
          <img src="https://www.google.com/favicon.ico" className="w-5 h-5" alt="Google" />
          Continue with Google
        </button>

        <p className="mt-8 text-xs text-white/30 font-medium">
          {isRegistering ? 'Already have an account?' : "Don't have an account?"}
          <button 
            onClick={() => setIsRegistering(!isRegistering)}
            className="ml-2 text-indigo-400 hover:underline font-bold"
          >
            {isRegistering ? 'Sign In' : 'Register Now'}
          </button>
        </p>
      </motion.div>
    </div>
  );
};
import { onAuthStateChanged, User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { UserProfile, ChatRoom, ChatMessage, Report, SystemMetrics } from './types';
import { format } from 'date-fns';

type View = 'chat' | 'admin';

export default function App() {
  const [activeView, setActiveView] = useState<View>('chat');
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  // Chat State
  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [activeRoom, setActiveRoom] = useState<ChatRoom | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  
  // Admin State
  const [metrics, setMetrics] = useState<SystemMetrics>({ totalUsers: 0, onlineUsers: 0, totalMessages: 0, activeRooms: 0 });
  const [reports, setReports] = useState<Report[]>([]);

  const messageEndRef = useRef<HTMLDivElement>(null);

  // Auth Effect
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (user) {
        const userDoc = await getDoc(doc(db, 'users', user.uid));
        if (userDoc.exists()) {
          setUserProfile(userDoc.data() as UserProfile);
        }
      } else {
        setUserProfile(null);
      }
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  // Room & Messages Effect
  useEffect(() => {
    if (!currentUser) return;
    const unsubRooms = chatService.getRooms(setRooms);
    return () => unsubRooms();
  }, [currentUser]);

  useEffect(() => {
    if (!activeRoom) return;
    const unsubMessages = chatService.getMessages(activeRoom.id, setMessages);
    return () => unsubMessages();
  }, [activeRoom]);

  // Admin Effect
  useEffect(() => {
    if (activeView !== 'admin' || userProfile?.role !== 'admin') return;
    const unsubStats = adminService.getStats(setMetrics);
    const unsubReports = adminService.getReports(setReports);
    return () => {
      unsubStats();
      unsubReports();
    };
  }, [activeView, userProfile]);

  // Auto Scroll
  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendMessage = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if ((!newMessage.trim() && !isUploading) || !currentUser || !activeRoom) return;

    try {
      await chatService.sendMessage(activeRoom.id, newMessage, currentUser);
      setNewMessage('');
    } catch (error) {
      console.error('Failed to send message:', error);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !currentUser || !activeRoom) return;

    setIsUploading(true);
    try {
      const fileData = await chatService.uploadFile(file);
      await chatService.sendMessage(activeRoom.id, `Sent a file: ${file.name}`, currentUser, fileData);
    } catch (error) {
      console.error('Upload failed:', error);
    } finally {
      setIsUploading(false);
    }
  };

  const handleCreateRoom = async () => {
    const name = prompt('Room Name:');
    if (!name || !currentUser) return;
    try {
      await chatService.createRoom(name, 'Discussion room', currentUser.uid);
    } catch (error) {
      console.error('Failed to create room:', error);
    }
  };

  if (loading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-[#0f172a]">
        <motion.div 
          animate={{ scale: [1, 1.2, 1], opacity: [0.5, 1, 0.5] }}
          transition={{ duration: 2, repeat: Infinity }}
          className="w-16 h-16 bg-indigo-600 rounded-2xl shadow-xl"
        />
      </div>
    );
  }

  if (!currentUser) {
    return (
      <AuthScreen />
    );
  }

  return (
    <div className="flex h-screen w-screen bg-transparent overflow-hidden">
      {/* Server Rail */}
      <aside className="w-20 glass-dark flex flex-col items-center py-6 gap-4 z-10 shrink-0">
        <div 
          onClick={() => { setActiveView('chat'); setActiveRoom(null); }}
          className={cn(
            "w-12 h-12 rounded-2xl flex items-center justify-center transition-all cursor-pointer shadow-lg",
            activeView === 'chat' ? "bg-indigo-600 shadow-indigo-500/20" : "bg-white/10 text-white/40 hover:bg-white/20"
          )}
        >
          <MessageSquare className="w-6 h-6 text-white" />
        </div>
        
        <div className="flex flex-col gap-4 mt-4 flex-1">
          {rooms.slice(0, 3).map((room) => (
            <div 
              key={room.id}
              onClick={() => { setActiveRoom(room); setActiveView('chat'); }}
              className={cn(
                "w-12 h-12 rounded-2xl transition-all cursor-pointer flex items-center justify-center font-bold text-lg",
                activeRoom?.id === room.id ? "bg-white/20" : "bg-white/10 opacity-60 hover:opacity-100 hover:bg-white/20"
              )}
            >
              {room.name[0]}
            </div>
          ))}
          <div 
            onClick={handleCreateRoom}
            className="w-12 h-12 border-2 border-dashed border-white/20 rounded-2xl flex items-center justify-center cursor-pointer hover:border-white/40 transition-all"
          >
            <Plus className="w-6 h-6 text-white/40" />
          </div>
        </div>

        <div className="mt-auto flex flex-col gap-4">
          {userProfile?.role === 'admin' && (
            <button 
              onClick={() => setActiveView(activeView === 'chat' ? 'admin' : 'chat')}
              className={cn(
                "w-12 h-12 rounded-2xl flex items-center justify-center transition-all cursor-pointer",
                activeView === 'admin' ? "bg-amber-500/20 text-amber-500" : "bg-white/10 text-white/60 hover:bg-white/20"
              )}
              title="Admin Dashboard"
            >
              <Shield className="w-6 h-6" />
            </button>
          )}
          <div className="w-12 h-12 bg-white/10 rounded-2xl flex items-center justify-center cursor-pointer hover:bg-white/20 text-white/60 transition-all">
            <Settings className="w-6 h-6" />
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex overflow-hidden">
        <AnimatePresence mode="wait">
          {activeView === 'chat' ? (
            <motion.div 
              key="chat"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="flex flex-1 overflow-hidden"
            >
              {/* Chat Sidebar */}
              <aside className="w-72 glass-dark flex flex-col border-r border-white/5 shrink-0">
                <header className="p-6 flex items-center justify-between">
                  <h1 className="text-xl font-bold tracking-tight">Rooms</h1>
                  <span onClick={handleCreateRoom} className="bg-white/10 p-2 rounded-lg cursor-pointer hover:bg-white/20 transition-all">
                    <Plus className="w-4 h-4" />
                  </span>
                </header>
                
                <div className="px-4 mb-4">
                  <div className="relative">
                    <input 
                      type="text" 
                      placeholder="Search rooms..." 
                      className="w-full bg-white/5 border border-white/10 rounded-xl py-2 px-10 text-sm focus:outline-none focus:border-indigo-500/50 transition-all"
                    />
                    <Search className="w-4 h-4 absolute left-3 top-2.5 text-white/30" />
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto scrollbar-hide px-2 space-y-1">
                  {rooms.length === 0 ? (
                    <div className="p-8 text-center text-white/20 italic text-sm">No rooms found...</div>
                  ) : (
                    rooms.map((room) => (
                      <div 
                        key={room.id}
                        onClick={() => setActiveRoom(room)}
                        className={cn(
                          "flex items-center gap-3 p-3 rounded-xl cursor-pointer transition-all border border-transparent",
                          activeRoom?.id === room.id ? "bg-white/10 border-white/10 translate-x-1" : "hover:bg-white/5 opacity-70 hover:opacity-100"
                        )}
                      >
                        <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center font-bold">{room.name[0]}</div>
                        <div className="flex-1 min-w-0">
                          <p className="truncate text-sm font-medium">{room.name}</p>
                          <p className="text-[10px] opacity-40 truncate">{room.description}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <footer className="p-4 glass m-4 rounded-2xl flex items-center gap-3">
                  <img src={currentUser.photoURL || ''} className="w-10 h-10 rounded-full border-2 border-white/10" alt="" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold truncate">{currentUser.displayName}</p>
                    <p className="text-[10px] text-green-400 capitalize">{userProfile?.role || 'User'}</p>
                  </div>
                  <LogOut 
                    onClick={() => logout()}
                    className="w-5 h-5 text-white/40 cursor-pointer hover:text-white transition-all shrink-0" 
                  />
                </footer>
              </aside>

              {/* Chat Window */}
              <main className="flex-1 flex flex-col glass relative">
                {activeRoom ? (
                  <>
                    <header className="h-20 border-b border-white/10 flex items-center px-8 justify-between glass shrink-0">
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-xl bg-indigo-500/20 flex items-center justify-center font-bold text-indigo-400">{activeRoom.name[0]}</div>
                        <div>
                          <h2 className="font-bold">{activeRoom.name}</h2>
                          <p className="text-xs text-white/40">{activeRoom.members.length} members &bull; Status: Active</p>
                        </div>
                      </div>
                      <div className="flex gap-6">
                        <Video className="w-5 h-5 text-white/60 cursor-pointer hover:text-white transition-all" />
                        <Phone className="w-5 h-5 text-white/60 cursor-pointer hover:text-white transition-all" />
                        <Info className="w-5 h-5 text-white/60 cursor-pointer hover:text-white transition-all" />
                      </div>
                    </header>

                    <div className="flex-1 overflow-y-auto p-8 space-y-6 scrollbar-hide">
                      {messages.length === 0 ? (
                        <div className="h-full flex flex-col items-center justify-center opacity-10 space-y-4">
                          <MessageSquare className="w-16 h-16" />
                          <p className="font-bold tracking-widest uppercase text-xs">No messages yet</p>
                        </div>
                      ) : (
                        messages.map((msg) => (
                          <div 
                            key={msg.id}
                            className={cn(
                              "flex items-end gap-3 max-w-[85%]",
                              msg.senderId === currentUser.uid ? "flex-row-reverse ml-auto" : ""
                            )}
                          >
                            <div className={cn(
                              "w-8 h-8 rounded-full shrink-0 flex items-center justify-center text-[10px] font-bold",
                              msg.senderId === currentUser.uid ? "bg-indigo-600" : "bg-white/10"
                            )}>
                              {msg.senderName[0]}
                            </div>
                            <div className={msg.senderId === currentUser.uid ? "text-right" : ""}>
                              <div className="flex items-center gap-2 mb-1 px-1">
                                <p className="text-[10px] text-white/40">{msg.senderName}</p>
                                <p className="text-[10px] text-white/20">&bull; {msg.createdAt ? format(msg.createdAt.toDate(), 'HH:mm') : '...'}</p>
                              </div>
                              <div className={cn(
                                "p-4 text-sm leading-relaxed",
                                msg.senderId === currentUser.uid ? "message-bubble-self" : "message-bubble"
                              )}>
                                {msg.text}
                                {msg.fileURL && (
                                  <a 
                                    href={msg.fileURL} 
                                    target="_blank" 
                                    rel="noreferrer"
                                    className="mt-3 block bg-white/10 p-3 rounded-xl flex items-center gap-3 hover:bg-white/20 transition-all"
                                  >
                                    <Paperclip className="w-4 h-4" />
                                    <div className="text-left">
                                      <p className="text-xs font-bold truncate max-w-[200px]">{msg.fileName}</p>
                                      <p className="text-[10px] opacity-40 uppercase">{msg.fileType?.split('/')[1] || 'File'}</p>
                                    </div>
                                  </a>
                                )}
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                      <div ref={messageEndRef} />
                    </div>

                    <footer className="p-6">
                      <form 
                        onSubmit={handleSendMessage}
                        className="glass rounded-2xl p-2 flex items-center gap-2"
                      >
                        <label className="p-3 hover:bg-white/10 rounded-xl transition-all cursor-pointer relative">
                          <Paperclip className="w-5 h-5 text-white/40" />
                          <input type="file" className="hidden" onChange={handleFileUpload} disabled={isUploading} />
                          {isUploading && (
                            <motion.div 
                              animate={{ rotate: 360 }}
                              transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                              className="absolute inset-0 flex items-center justify-center bg-black/40 rounded-xl"
                            >
                              <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full" />
                            </motion.div>
                          )}
                        </label>
                        <input 
                          type="text" 
                          value={newMessage}
                          onChange={(e) => setNewMessage(e.target.value)}
                          placeholder="Type a message..." 
                          className="flex-1 bg-transparent px-2 py-3 text-sm focus:outline-none"
                        />
                        <div className="flex items-center gap-1 pr-2">
                          <button type="button" className="p-3 hover:bg-white/10 rounded-xl transition-all">
                            <Smile className="w-5 h-5 text-white/40" />
                          </button>
                          <button 
                            type="submit"
                            disabled={!newMessage.trim() && !isUploading}
                            className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 p-3 rounded-xl shadow-lg shadow-indigo-500/30 transition-all"
                          >
                            <Send className="w-5 h-5 text-white" />
                          </button>
                        </div>
                      </form>
                    </footer>
                  </>
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center p-12 text-center overflow-hidden">
                    <motion.div 
                      initial={{ scale: 0.9, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className="glass p-12 rounded-[3rem] relative"
                    >
                      <div className="absolute -top-12 -left-12 w-32 h-32 bg-indigo-500/10 blur-3xl rounded-full" />
                      <MessageSquare className="w-24 h-24 text-indigo-500/20 mb-8 mx-auto" />
                      <h2 className="text-3xl font-black tracking-tight mb-4">NO ROOM SELECTED</h2>
                      <p className="text-white/40 max-w-sm mb-12">Select a room from the sidebar or create a new one to start collaborating.</p>
                      <button 
                        onClick={handleCreateRoom}
                        className="bg-indigo-600 hover:bg-indigo-500 px-8 py-3 rounded-2xl font-bold flex items-center gap-3 mx-auto transition-all"
                      >
                        <Plus className="w-5 h-5" />
                        Create New Room
                      </button>
                    </motion.div>
                  </div>
                )}
              </main>

              {/* Members List */}
              {activeRoom && (
                <aside className="w-64 glass-dark hidden lg:flex flex-col border-l border-white/5 shrink-0">
                  <div className="p-6">
                    <h3 className="text-xs font-bold uppercase tracking-widest text-white/40 mb-6 flex items-center gap-2">
                      <Users className="w-3 h-3" />
                      MEMBERS — {activeRoom.members.length}
                    </h3>
                    <ul className="space-y-4">
                      {/* Active members placeholder - in production would fetch member profiles */}
                      <li className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-indigo-500/20 flex items-center justify-center text-[10px] font-bold text-indigo-400">
                          {currentUser.displayName?.[0]}
                        </div>
                        <span className="text-sm font-medium">{currentUser.displayName}</span>
                        <div className="w-2 h-2 rounded-full status-online ml-auto" />
                      </li>
                    </ul>
                  </div>
                  
                  <div className="p-6 mt-auto glass m-4 rounded-3xl">
                      <div className="flex items-center justify-between mb-2">
                          <span className="text-xs font-bold tracking-tight">Cloud Storage</span>
                          <span className="text-[10px] text-white/40">24%</span>
                      </div>
                      <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                          <div className="w-[24%] h-full bg-white/40"></div>
                      </div>
                      <p className="text-[10px] text-white/30 mt-2">Active Room Backup: Enabled</p>
                  </div>
                </aside>
              )}
            </motion.div>
          ) : (
            <motion.div 
              key="admin"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.05 }}
              className="flex-1 p-8 overflow-y-auto scrollbar-hide glass"
            >
              <div className="max-w-6xl mx-auto">
                <header className="flex flex-col md:flex-row justify-between items-start md:items-end mb-12 gap-6">
                  <div>
                    <h1 className="text-5xl font-black tracking-tighter mb-3 leading-none underline decoration-amber-500 decoration-8 underline-offset-8">ADMIN</h1>
                    <p className="text-white/40 flex items-center gap-2">
                      <Lock className="w-4 h-4" />
                      Access: {userProfile?.displayName} &bull; Permissions: Global Admin
                    </p>
                  </div>
                  <div className="glass px-6 py-4 rounded-3xl border-amber-500/20">
                    <p className="text-[10px] uppercase font-bold tracking-widest text-amber-500/60 mb-1">Status</p>
                    <div className="flex items-center gap-3">
                      <motion.div 
                        animate={{ opacity: [1, 0.4, 1] }}
                        transition={{ duration: 1.5, repeat: Infinity }}
                        className="w-2 h-2 rounded-full status-online" 
                      />
                      <span className="text-sm font-black tracking-widest">LIVE SYNC ACTIVE</span>
                    </div>
                  </div>
                </header>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-12">
                  {[
                    { label: 'Total Users', value: metrics.totalUsers, icon: Users, color: 'text-indigo-400' },
                    { label: 'Online Now', value: metrics.onlineUsers, icon: Clock, color: 'text-green-400' },
                    { label: 'Active Rooms', value: metrics.activeRooms, icon: LayoutDashboard, color: 'text-purple-400' },
                    { label: 'Flagged Content', value: reports.length, icon: AlertCircle, color: 'text-amber-400' }
                  ].map((stat, i) => (
                    <div key={i} className="glass p-8 rounded-[2.5rem] group hover:bg-white/10 transition-all border-none">
                      <stat.icon className={cn("w-5 h-5 mb-4", stat.color)} />
                      <p className="text-[10px] font-black text-white/30 uppercase tracking-[0.2em] mb-1">{stat.label}</p>
                      <p className="text-4xl font-black">{stat.value}</p>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
                  <section className="glass rounded-[3rem] p-10 border-none">
                    <div className="flex justify-between items-center mb-10">
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-2xl bg-indigo-500/20 flex items-center justify-center">
                          <LayoutDashboard className="w-5 h-5 text-indigo-400" />
                        </div>
                        <h3 className="text-2xl font-black tracking-tight italic">Active Rooms</h3>
                      </div>
                      <button 
                        onClick={handleCreateRoom}
                        className="bg-white/5 hover:bg-white/10 p-3 rounded-2xl transition-all"
                      >
                        <Plus className="w-5 h-5" />
                      </button>
                    </div>
                    <div className="space-y-4">
                      {rooms.map((room) => (
                        <div key={room.id} className="flex items-center justify-between p-6 bg-white/5 rounded-3xl hover:bg-white/10 transition-all cursor-pointer group">
                          <div className="flex items-center gap-5">
                            <div className="w-12 h-12 rounded-2xl bg-white/5 flex items-center justify-center font-black text-xl">{room.name[0]}</div>
                            <div>
                              <p className="font-black text-base">{room.name}</p>
                              <p className="text-xs opacity-30">{room.members.length} members &bull; {room.isPrivate ? 'Private' : 'Public'}</p>
                            </div>
                          </div>
                          <div className="flex gap-2">
                             <button className="text-[10px] font-black tracking-widest text-red-400/40 hover:text-red-400 transition-all">DELETE</button>
                             <ChevronRight className="w-5 h-5 opacity-20" />
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>

                  <section className="glass rounded-[3rem] p-10 border-none relative overflow-hidden">
                    <div className="flex items-center gap-4 mb-10">
                      <div className="w-10 h-10 rounded-2xl bg-amber-500/20 flex items-center justify-center">
                        <AlertCircle className="w-5 h-5 text-amber-500" />
                      </div>
                      <h3 className="text-2xl font-black tracking-tight italic">Mod Queue</h3>
                    </div>
                    <div className="space-y-6">
                      {reports.length === 0 ? (
                        <div className="p-12 text-center border-2 border-dashed border-white/5 rounded-[2rem]">
                          <CheckCircle2 className="w-12 h-12 text-white/5 mx-auto mb-4" />
                          <p className="text-sm font-bold opacity-20 uppercase tracking-widest">Queue Clear</p>
                        </div>
                      ) : (
                        reports.map((report) => (
                          <div key={report.id} className="p-6 bg-amber-500/10 border border-amber-500/20 rounded-3xl">
                            <div className="flex justify-between items-start mb-4">
                               <div className="flex items-center gap-3">
                                  <span className="bg-amber-500 text-black text-[10px] font-black px-2 py-1 rounded-lg uppercase tracking-tight">Report</span>
                                  <span className="text-[10px] opacity-40 font-mono">{format(report.createdAt.toDate(), 'HH:mm')}</span>
                               </div>
                               <div className="flex gap-4">
                                  <button className="text-xs font-black text-red-400 hover:scale-105 transition-all">ACTION</button>
                                  <button className="text-xs font-black opacity-30 hover:opacity-100 transition-all">CLOSE</button>
                               </div>
                            </div>
                            <p className="text-sm italic opacity-80 leading-relaxed">"{report.messageText}"</p>
                            <p className="mt-4 text-[10px] font-bold opacity-30 uppercase tracking-widest">Reporter: {report.reporterName}</p>
                          </div>
                        ))
                      )}
                    </div>
                  </section>
                </div>

                <footer className="mt-12 p-8 border-t border-white/5 flex flex-col md:flex-row justify-between items-center gap-6">
                   <div className="text-[10px] font-black tracking-[0.3em] opacity-30 uppercase">Lumina Security Operations v2.0</div>
                   <div className="flex gap-12 text-[10px] font-black tracking-widest text-white/40 uppercase">
                      <a href="#" className="hover:text-white transition-all">Audit Logs</a>
                      <a href="#" className="hover:text-white transition-all">User List</a>
                      <a href="#" className="hover:text-white transition-all">System Config</a>
                   </div>
                </footer>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
